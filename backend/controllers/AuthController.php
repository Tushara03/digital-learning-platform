<?php
namespace App\Controllers;

use App\Config\JWTConfig;
use App\Services\MongoDBService;
use App\Utils\Response;

class AuthController {
    private $mongo;
    private $secretKey;

    public function __construct() {
        $this->mongo = new MongoDBService();
        $this->secretKey = JWTConfig::getSecret();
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

        Response::success([
            'user' => $user,
            'token' => $sessionToken,
            'role' => $userRole,
            'restoredClass' => [
                'classId' => $user['classId'] ?? null,
                'className' => $user['className'] ?? null,
                'classStd' => $user['classStd'] ?? null
            ]
        ], 'Login successful');
    }

    // Secure logout - invalidates session in MongoDB
    public function logout() {
        $token = $this->getBearerToken();
        if ($token) {
            try {
                $this->mongo->deleteOne('sessions', ['tokenHash' => hash('sha256', $token)]);
                // Legacy cleanup if older plain token exists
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

    // Helper: validate token signature, expiry, and active user record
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

        // Verify server-side session has not been logged out / revoked in MongoDB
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
