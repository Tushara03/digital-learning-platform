<?php
namespace App\Controllers;

use App\Services\EmailService;
use App\Services\MongoDBService;
use App\Utils\Response;

class StudentController {
    private $mongo;
    private $auth;

    public function __construct() {
        $this->mongo = new MongoDBService();
        $this->auth = new AuthController();
    }

    // Role check helper: Ensures only Admin can access administrative endpoints
    private function requireAdmin() {
        $user = $this->auth->getAuthenticatedUser();
        if (!$user || ($user['role'] ?? '') !== 'admin') {
            Response::error('Access denied. Administrator privileges required.', 403);
            exit;
        }
        return $user;
    }

    // Generate unique permanent Roll Number (e.g. 5-001) and USN (e.g. LS26C5001) once at registration
    private function generatePermanentIdentifiers($classId) {
        $gradeNum = (int)preg_replace('/\D/', '', $classId);
        if ($gradeNum < 1 || $gradeNum > 7) {
            $gradeNum = 1;
        }

        $studentsInClass = $this->mongo->find('students', ['classId' => $classId]);
        $maxSeq = 0;
        $existingRolls = [];
        foreach ($studentsInClass as $s) {
            if (!empty($s['rollNumber'])) {
                $existingRolls[$s['rollNumber']] = true;
                if (preg_match('/^' . $gradeNum . '-(\d+)$/', $s['rollNumber'], $m)) {
                    $num = (int)$m[1];
                    if ($num > $maxSeq) $maxSeq = $num;
                }
            }
        }
        if (count($studentsInClass) > $maxSeq) {
            $maxSeq = count($studentsInClass);
        }

        // Atomically advance sequence for this class and guarantee uniqueness
        do {
            $seq = $this->mongo->getNextSequence("roll_{$classId}", $maxSeq);
            $padded = str_pad((string)$seq, 3, '0', STR_PAD_LEFT);
            $rollNumber = "{$gradeNum}-{$padded}";
            $usn = "LS26C{$gradeNum}{$padded}";
            $maxSeq = $seq;
        } while (
            isset($existingRolls[$rollNumber]) ||
            $this->mongo->findOne('students', ['rollNumber' => $rollNumber]) ||
            $this->mongo->findOne('students', ['usn' => $usn])
        );

        return [
            'rollNumber' => $rollNumber,
            'usn' => $usn,
        ];
    }

    // List all registered students strictly filtered by classId when specified (Admin Only)
    public function index() {
        $this->requireAdmin();

        $classId = $_GET['classId'] ?? null;
        $search = $_GET['search'] ?? null;

        $filter = [];
        if ($classId && $classId !== 'all') {
            $filter['classId'] = $classId;
        }

        $students = $this->mongo->find('students', $filter);

        // Enforce strict class isolation in memory as well
        if ($classId && $classId !== 'all') {
            $students = array_values(array_filter($students, function($s) use ($classId) {
                return ($s['classId'] ?? '') === $classId;
            }));
        }

        if ($search) {
            $searchLower = strtolower($search);
            $students = array_values(array_filter($students, function($s) use ($searchLower) {
                return (isset($s['name']) && strpos(strtolower($s['name']), $searchLower) !== false) ||
                       (isset($s['email']) && strpos(strtolower($s['email']), $searchLower) !== false) ||
                       (isset($s['usn']) && strpos(strtolower($s['usn']), $searchLower) !== false) ||
                       (isset($s['rollNumber']) && strpos(strtolower($s['rollNumber']), $searchLower) !== false);
            }));
        }

        foreach ($students as &$s) {
            unset($s['passwordHash']);
            unset($s['password_hash']);
        }

        Response::success($students);
    }

    // Get registration stats (Admin Only)
    public function stats() {
        $this->requireAdmin();

        $students = $this->mongo->find('students', []);
        $total = count($students);

        $classCounts = [
            'c1' => 0, 'c2' => 0, 'c3' => 0, 'c4' => 0,
            'c5' => 0, 'c6' => 0, 'c7' => 0, 'unassigned' => 0
        ];

        $activeCount = 0;
        $disabledCount = 0;

        foreach ($students as $s) {
            $cId = $s['classId'] ?? null;
            if ($cId && isset($classCounts[$cId])) {
                $classCounts[$cId]++;
            } else {
                $classCounts['unassigned']++;
            }

            $status = $s['status'] ?? 'active';
            if ($status === 'disabled') {
                $disabledCount++;
            } else {
                $activeCount++;
            }
        }

        Response::success([
            'totalRegistered' => $total,
            'activeCount' => $activeCount,
            'disabledCount' => $disabledCount,
            'classCounts' => $classCounts
        ]);
    }

    // Register a new student (generates permanent sequential rollNumber & USN once)
    public function register() {
        $input = json_decode(file_get_contents('php://input'), true) ?: [];
        $name = trim($input['name'] ?? '');
        $email = strtolower(trim($input['email'] ?? ''));
        $password = $input['password'] ?? '';
        $confirmPassword = $input['confirmPassword'] ?? $input['confirm_password'] ?? '';
        $classId = trim($input['classId'] ?? '');
        $className = trim($input['className'] ?? '');
        $classStd = trim($input['classStd'] ?? '');

        $caller = $this->auth->getAuthenticatedUser();
        $isAdminCaller = ($caller && ($caller['role'] ?? '') === 'admin');

        if (empty($name)) {
            Response::error('Full name is required', 400);
            return;
        }

        if (empty($email) || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
            Response::error('A valid email address is required', 400);
            return;
        }

        if ($isAdminCaller && empty($password) && empty($confirmPassword)) {
            $password = 'Welcome@123';
            $confirmPassword = 'Welcome@123';
        }

        if (empty($password)) {
            Response::error('Password is required', 400);
            return;
        }

        if (strlen($password) < 6) {
            Response::error('Password must be at least 6 characters long', 400);
            return;
        }

        if (empty($confirmPassword)) {
            Response::error('Please confirm your password', 400);
            return;
        }

        if ($password !== $confirmPassword) {
            Response::error('Password and confirm password do not match', 400);
            return;
        }

        $validClasses = [
            'c1' => ['name' => 'Class 1', 'std' => '1st STD'],
            'c2' => ['name' => 'Class 2', 'std' => '2nd STD'],
            'c3' => ['name' => 'Class 3', 'std' => '3rd STD'],
            'c4' => ['name' => 'Class 4', 'std' => '4th STD'],
            'c5' => ['name' => 'Class 5', 'std' => '5th STD'],
            'c6' => ['name' => 'Class 6', 'std' => '6th STD'],
            'c7' => ['name' => 'Class 7', 'std' => '7th STD'],
        ];

        if (empty($classId) || !isset($validClasses[$classId])) {
            Response::error('Please select a valid class between Class 1 and Class 7', 400);
            return;
        }

        if (empty($className)) {
            $className = $validClasses[$classId]['name'];
        }
        if (empty($classStd)) {
            $classStd = $validClasses[$classId]['std'];
        }

        $existing = $this->mongo->findOne('students', ['email' => $email]);
        if ($existing) {
            Response::error('A student account with this email address already exists. Please log in.', 409);
            return;
        }

        $existingAdmin = $this->mongo->findOne('admins', ['email' => $email]);
        if ($existingAdmin) {
            Response::error('This email address is already associated with an existing account.', 409);
            return;
        }

        $hashedPassword = password_hash($password, PASSWORD_BCRYPT);

        // Auto-generate unique permanent Roll Number (e.g. 5-001) and USN (e.g. LS26C5001)
        $identifiers = $this->generatePermanentIdentifiers($classId);

        $studentId = uniqid('s_');
        $newStudent = [
            'id' => $studentId,
            'studentId' => $studentId,
            'name' => $name,
            'email' => $email,
            'emailOrUsername' => $email,
            'passwordHash' => $hashedPassword,
            'role' => 'student',
            'classId' => $classId,
            'selectedClass' => $classId,
            'className' => $className,
            'classStd' => $classStd,
            'rollNumber' => $identifiers['rollNumber'],
            'usn' => $identifiers['usn'],
            'status' => 'active',
            'joinedDate' => date('Y-m-d'),
            'avatar' => $input['avatar'] ?? 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=120&auto=format&fit=crop&q=80'
        ];

        try {
            $this->mongo->insertOne('students', $newStudent);
        } catch (\Throwable $e) {
            if (strpos($e->getMessage(), 'E11000') !== false || $e->getCode() === 11000) {
                Response::error('A student account with this email address already exists (unique index constraint).', 409);
                return;
            }
            error_log('Student registration error: ' . $e->getMessage());
            Response::error('Database error during student registration.', 500);
            return;
        }

        unset($newStudent['passwordHash']);
        unset($newStudent['password_hash']);

        Response::success($newStudent, "Student registration successful! Roll Number: {$identifiers['rollNumber']}", 201);
    }

    // Toggle active / disabled status (Admin Only)
    public function toggleStatus($studentId) {
        $this->requireAdmin();

        $student = $this->mongo->findOne('students', ['id' => $studentId]);
        if (!$student) {
            Response::error('Student not found', 404);
            return;
        }

        $currentStatus = $student['status'] ?? 'active';
        $newStatus = ($currentStatus === 'active') ? 'disabled' : 'active';

        $this->mongo->updateOne('students', ['id' => $studentId], ['status' => $newStatus]);

        Response::success(['id' => $studentId, 'status' => $newStatus], "Student account has been {$newStatus}");
    }

    // Update class assignment (preserves permanent rollNumber & USN)
    public function updateClass($studentId) {
        $caller = $this->auth->getAuthenticatedUser();
        if (!$caller) {
            Response::error('Authentication required.', 401);
            return;
        }
        $callerRole = $caller['role'] ?? '';
        $callerId = $caller['id'] ?? $caller['studentId'] ?? '';
        if ($callerRole !== 'admin' && $callerId !== $studentId) {
            Response::error('Access denied. You may only update your own class.', 403);
            return;
        }

        $input = json_decode(file_get_contents('php://input'), true) ?: [];
        $classId = $input['classId'] ?? null;
        $className = $input['className'] ?? null;
        $classStd = $input['classStd'] ?? null;

        $validClasses = [
            'c1' => ['name' => 'Class 1', 'std' => '1st STD'],
            'c2' => ['name' => 'Class 2', 'std' => '2nd STD'],
            'c3' => ['name' => 'Class 3', 'std' => '3rd STD'],
            'c4' => ['name' => 'Class 4', 'std' => '4th STD'],
            'c5' => ['name' => 'Class 5', 'std' => '5th STD'],
            'c6' => ['name' => 'Class 6', 'std' => '6th STD'],
            'c7' => ['name' => 'Class 7', 'std' => '7th STD'],
        ];

        if (!$classId || !isset($validClasses[$classId])) {
            Response::error('Valid classId (c1-c7) is required.', 400);
            return;
        }

        $className = $className ?: $validClasses[$classId]['name'];
        $classStd = $classStd ?: $validClasses[$classId]['std'];

        $this->mongo->updateOne('students', ['id' => $studentId], [
            'classId' => $classId,
            'selectedClass' => $classId,
            'className' => $className,
            'classStd' => $classStd
        ]);

        Response::success([
            'classId' => $classId,
            'className' => $className,
            'classStd' => $classStd
        ], 'Class updated successfully');
    }
}
