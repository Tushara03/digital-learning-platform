<?php
namespace App\Controllers;

use App\Config\JWTConfig;
use App\Services\EmailService;
use App\Services\MongoDBService;
use App\Utils\Response;

class AuthController {
    private $mongo;
    private $secretKey;
    private $emailService;

    public function __construct() {
        $this->mongo = new MongoDBService();
        $this->secretKey = JWTConfig::getSecret();
        $this->emailService = new EmailService();
    }

    // Student & Admin login verifying against MongoDB
    public function login() {
        $input = json_decode(file_get_contents('php://input'), true) ?: [];
        $email = strtolower(trim($input['email'] ?? ''));
        $password = $input['password'] ?? '';
        $role = trim($input['role'] ?? 'student');

        if (empty($email) || empty($password)) {
            Response::error('Email and password are required', 400);
            return;
        }

        if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
            Response::error('Please enter a valid email address', 400);
            return;
        }

        if ($role === 'admin') {
            $user = $this->mongo->findOne('admins', ['email' => $email]);
            $isEduIn = (bool)preg_match('/@edu\.in$/i', $email);
            if (!$isEduIn && !$user) {
                Response::error('Administrator access is restricted to authorized @edu.in accounts.', 403);
                return;
            }
            if (!$user) {
                Response::error('Invalid administrator credentials', 401);
                return;
            }

            $hash = $user['passwordHash'] ?? $user['password_hash'] ?? '';
            if (empty($hash) || !password_verify($password, $hash)) {
                Response::error('Invalid administrator credentials', 401);
                return;
            }

            $userRole = 'admin';
        } else {
            $user = $this->mongo->findOne('students', ['email' => $email]);
            if (!$user) {
                Response::error('Invalid student email or password. Please check your credentials or register.', 401);
                return;
            }

            if (isset($user['status']) && $user['status'] === 'disabled') {
                Response::error('Your student account has been deactivated by the administrator. Please contact your school.', 403);
                return;
            }

            $hash = $user['passwordHash'] ?? $user['password_hash'] ?? '';
            if (empty($hash) || !password_verify($password, $hash)) {
                Response::error('Invalid student email or password', 401);
                return;
            }

            // Preserve permanent rollNumber and USN; backfill only if a legacy account lacked USN
            if (empty($user['usn']) && !empty($user['classId'])) {
                $gradeNum = max(1, (int)preg_replace('/\D/', '', $user['classId']));
                $roll = !empty($user['rollNumber']) ? $user['rollNumber'] : "{$gradeNum}-001";
                $suffix = preg_match('/-(\d+)$/', $roll, $m) ? str_pad($m[1], 3, '0', STR_PAD_LEFT) : '001';
                $usn = "LS26C{$gradeNum}{$suffix}";
                $user['usn'] = $usn;
                $user['rollNumber'] = $roll;
                try {
                    $this->mongo->updateOne('students', ['id' => $user['id']], [
                        'usn' => $usn,
                        'rollNumber' => $roll
                    ]);
                } catch (\Throwable $e) {
                    // non-fatal
                }
            }

            $userRole = 'student';
        }

        unset($user['passwordHash']);
        unset($user['password_hash']);

        $issuedAt = time();
        $expiresAt = $issuedAt + JWTConfig::$expiration;
        $userId = $user['id'] ?? $user['studentId'] ?? $user['adminId'];
        $payload = [
            'id' => $userId,
            'email' => $user['email'],
            'role' => $userRole,
            'jti' => bin2hex(random_bytes(8)),
            'iat' => $issuedAt,
            'exp' => $expiresAt
        ];

        $tokenPayloadEncoded = rtrim(strtr(base64_encode(json_encode($payload)), '+/', '-_'), '=');
        $signature = hash_hmac('sha256', $tokenPayloadEncoded, $this->secretKey);
        $sessionToken = "{$tokenPayloadEncoded}.{$signature}";

        // Save active session in MongoDB sessions collection
        try {
            $this->mongo->insertOne('sessions', [
                'userId' => $userId,
                'email' => $payload['email'],
                'role' => $userRole,
                'tokenHash' => hash('sha256', $sessionToken),
                'expiresAt' => date('c', $expiresAt),
                'ip' => $_SERVER['REMOTE_ADDR'] ?? '127.0.0.1'
            ]);
        } catch (\Throwable $e) {
            error_log('Session store warning: ' . $e->getMessage());
        }

        // Send HTML login notification email ONLY after successful student authentication
        $emailResult = null;
        if ($userRole === 'student') {
            $emailResult = $this->emailService->sendLoginNotification($user);
        }

        Response::success([
            'user' => $user,
            'token' => $sessionToken,
            'role' => $userRole,
            'loginNotification' => $emailResult,
            'restoredClass' => [
                'classId' => $user['classId'] ?? null,
                'className' => $user['className'] ?? null,
                'classStd' => $user['classStd'] ?? null
            ]
        ], 'Login successful');
    }

    // Request secure password reset link (Student Settings or registered email)
    public function forgotPassword() {
        $input = json_decode(file_get_contents('php://input'), true) ?: [];
        $caller = $this->getAuthenticatedUser();

        $email = '';
        if ($caller && ($caller['role'] ?? '') === 'student') {
            $email = strtolower(trim($caller['email'] ?? ''));
        } elseif (!empty($input['email'])) {
            $email = strtolower(trim($input['email']));
        }

        if (empty($email) || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
            Response::error('Please provide a valid registered student email address.', 400);
            return;
        }

        $student = $this->mongo->findOne('students', ['email' => $email]);
        if (!$student) {
            Response::success([
                'emailSent' => false
            ], 'If a student account exists for this email, a password reset link has been sent.');
            return;
        }

        $rawToken = bin2hex(random_bytes(32));
        $tokenHash = hash('sha256', $rawToken);
        $expiresAt = time() + 1800; // 30 minutes

        $this->mongo->insertOne('password_resets', [
            'studentId' => $student['id'],
            'email' => $student['email'],
            'tokenHash' => $tokenHash,
            'expiresAt' => $expiresAt,
            'used' => false
        ]);

        $resetUrl = $this->emailService->getAppUrl() . '/reset-password?token=' . urlencode($rawToken);
        $sendRes = $this->emailService->sendPasswordResetEmail($student, $resetUrl);

        Response::success([
            'emailSent' => (bool)($sendRes['sent'] ?? false),
            'provider' => $sendRes['provider'] ?? ($sendRes['reason'] ?? 'mail_service')
        ], ($sendRes['sent'] ?? false)
            ? "A secure password reset link has been sent to {$student['email']}."
            : "Password reset link generated for {$student['email']}. Configure SMTP/Resend credentials on the backend to deliver emails to your inbox.");
    }

    // Complete password reset using secure token
    public function resetPassword() {
        $input = json_decode(file_get_contents('php://input'), true) ?: [];
        $token = trim($input['token'] ?? '');
        $newPassword = $input['newPassword'] ?? '';
        $confirmPassword = $input['confirmPassword'] ?? '';

        if (empty($token)) {
            Response::error('Reset token is required.', 400);
            return;
        }

        if (strlen($newPassword) < 6) {
            Response::error('New password must be at least 6 characters long.', 400);
            return;
        }

        if ($newPassword !== $confirmPassword) {
            Response::error('New password and confirm password do not match.', 400);
            return;
        }

        $tokenHash = hash('sha256', $token);
        $resetRecord = $this->mongo->findOne('password_resets', ['tokenHash' => $tokenHash]);

        if (!$resetRecord || !empty($resetRecord['used']) || ($resetRecord['expiresAt'] ?? 0) < time()) {
            Response::error('This password reset link is invalid or has expired.', 400);
            return;
        }

        $studentId = $resetRecord['studentId'] ?? '';
        $hashedPassword = password_hash($newPassword, PASSWORD_BCRYPT);

        $this->mongo->updateOne('students', ['id' => $studentId], [
            'passwordHash' => $hashedPassword
        ]);
        $this->mongo->updateOne('password_resets', ['tokenHash' => $tokenHash], [
            'used' => true,
            'usedAt' => date('c')
        ]);

        // Invalidate previous active sessions for security
        try {
            $collection = $this->mongo->getCollection('sessions');
            if ($collection) {
                $collection->deleteMany(['userId' => $studentId]);
            }
        } catch (\Throwable $e) {
            // non-fatal
        }

        Response::success([], 'Your password has been reset successfully. Please sign in with your new password.');
    }

    // Secure logout - invalidates session in MongoDB
    public function logout() {
        $token = $this->getBearerToken();
        if ($token) {
            try {
                $this->mongo->deleteOne('sessions', ['tokenHash' => hash('sha256', $token)]);
                $this->mongo->deleteOne('sessions', ['token' => $token]);
            } catch (\Throwable $e) {
                // non-fatal
            }
        }
        Response::success([], 'Logged out successfully');
    }

    // Verify session
    public function me() {
        $user = $this->getAuthenticatedUser();
        if (!$user) {
            Response::error('Unauthorized or session expired', 401);
            return;
        }

        unset($user['passwordHash']);
        unset($user['password_hash']);
        Response::success(['user' => $user]);
    }

    // Helper: extract Bearer token from Apache/CGI/Nginx headers
    private function getBearerToken() {
        $authHeader = $_SERVER['HTTP_AUTHORIZATION'] ?? $_SERVER['REDIRECT_HTTP_AUTHORIZATION'] ?? '';
        if (empty($authHeader) && function_exists('apache_request_headers')) {
            $headers = apache_request_headers();
            $authHeader = $headers['Authorization'] ?? $headers['authorization'] ?? '';
        }
        if (preg_match('/Bearer\s+(\S+)/i', $authHeader, $matches)) {
            return $matches[1];
        }
        return $_GET['token'] ?? null;
    }

    // Helper: validate token signature, expiry, active MongoDB session, and user status
    public function getAuthenticatedUser() {
        $token = $this->getBearerToken();
        if (!$token) return null;

        $parts = explode('.', $token);
        if (count($parts) !== 2) return null;

        list($payloadEncoded, $signature) = $parts;
        $expectedSig = hash_hmac('sha256', $payloadEncoded, $this->secretKey);
        if (!hash_equals($expectedSig, $signature)) {
            return null;
        }

        $payload = json_decode(base64_decode(strtr($payloadEncoded, '-_', '+/')), true);
        if (!$payload || !isset($payload['exp']) || $payload['exp'] < time()) {
            return null;
        }

        try {
            $tokenHash = hash('sha256', $token);
            $session = $this->mongo->findOne('sessions', ['tokenHash' => $tokenHash]);
            if (!$session) {
                return null;
            }
        } catch (\Throwable $e) {
            return null;
        }

        $collection = ($payload['role'] === 'admin') ? 'admins' : 'students';
        $user = $this->mongo->findOne($collection, ['id' => $payload['id']]);
        if (!$user) {
            return null;
        }
        if ($collection === 'students' && ($user['status'] ?? 'active') === 'disabled') {
            return null;
        }
        return $user;
    }
}
