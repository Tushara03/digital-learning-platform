<?php
namespace App\Controllers;

use App\Services\MongoDBService;
use App\Utils\Response;

class HomeworkController {
    private $mongo;
    private $auth;

    public function __construct() {
        $this->mongo = new MongoDBService();
        $this->auth = new AuthController();
    }

    private function requireAdmin() {
        $user = $this->auth->getAuthenticatedUser();
        if (!$user || ($user['role'] ?? '') !== 'admin') {
            Response::error('Access denied. Administrator privileges required.', 403);
            exit;
        }
        return $user;
    }

    private function requireAuth() {
        $user = $this->auth->getAuthenticatedUser();
        if (!$user) {
            Response::error('Authentication required.', 401);
            exit;
        }
        return $user;
    }

    public function index() {
        $classId = $_GET['classId'] ?? null;
        $filter = [];
        if ($classId) $filter['classId'] = $classId;

        $hw = $this->mongo->find('homework', $filter);
        Response::success($hw);
    }

    public function store() {
        $this->requireAdmin();
        $input = json_decode(file_get_contents('php://input'), true) ?: [];
        if (empty($input['classId']) || empty($input['title']) || empty($input['instructions'])) {
            Response::error('Class, title, and instructions are required', 400);
        }

        $input['assignedDate'] = date('Y-m-d');
        $input['status'] = 'Assigned';
        $hw = $this->mongo->insertOne('homework', $input);
        Response::success($hw, 'Homework assigned to entire class', 201);
    }

    public function submit() {
        $user = $this->requireAuth();
        $input = json_decode(file_get_contents('php://input'), true) ?: [];
        if (empty($input['homeworkId']) || empty($input['studentId'])) {
            Response::error('Homework ID and student ID are required', 400);
        }
        if (($user['role'] ?? '') !== 'admin' && ($user['id'] ?? '') !== $input['studentId']) {
            Response::error('Access denied.', 403);
        }

        $studentId = $user['role'] === 'admin' ? $input['studentId'] : $user['id'];
        $hwId = trim($input['homeworkId']);
        $hwDoc = $this->mongo->findOne('homework', ['id' => $hwId]);
        $existingSub = $this->mongo->findOne('homework_submissions', [
            'homeworkId' => $hwId,
            'studentId' => $studentId
        ]);

        $dateKey = (isset($input['dateKey']) && preg_match('/^\d{4}-\d{2}-\d{2}$/', $input['dateKey']))
            ? $input['dateKey']
            : gmdate('Y-m-d');

        if ($existingSub) {
            $this->mongo->updateOne('homework_submissions', ['id' => $existingSub['id']], [
                'submissionText' => $input['submissionText'] ?? '',
                'fileName' => $input['fileName'] ?? ($existingSub['fileName'] ?? 'homework_solution.pdf'),
                'submittedAt' => date('Y-m-d H:i:s'),
                'status' => 'Submitted'
            ]);
            $sub = $this->mongo->findOne('homework_submissions', ['id' => $existingSub['id']]);
        } else {
            $input['studentId'] = $studentId;
            $input['submittedAt'] = date('Y-m-d H:i:s');
            $input['status'] = 'Submitted';
            $sub = $this->mongo->insertOne('homework_submissions', $input);

            $progress = new ProgressController();
            $progress->recordDailyActivity(
                $studentId,
                $dateKey,
                "homework:{$hwId}",
                'homework',
                $hwDoc['title'] ?? 'Homework Submission',
                $hwDoc['subjectName'] ?? ''
            );
        }
        Response::success($sub, 'Homework submitted successfully', 201);
    }

    public function getSubmissions() {
        $user = $this->requireAuth();
        $homeworkId = $_GET['homeworkId'] ?? null;
        $studentId = $_GET['studentId'] ?? null;

        $filter = [];
        if ($homeworkId) $filter['homeworkId'] = $homeworkId;
        if (($user['role'] ?? '') !== 'admin') {
            $filter['studentId'] = $user['id'];
        } elseif ($studentId) {
            $filter['studentId'] = $studentId;
        }

        $subs = $this->mongo->find('homework_submissions', $filter);
        Response::success($subs);
    }

    public function grade($id) {
        $this->requireAdmin();
        $input = json_decode(file_get_contents('php://input'), true) ?: [];
        $marks = $input['marks'] ?? 0;
        $feedback = $input['feedback'] ?? '';

        $this->mongo->updateOne('homework_submissions', ['id' => $id], [
            'marks' => $marks,
            'feedback' => $feedback,
            'status' => 'Reviewed',
            'gradedAt' => date('Y-m-d H:i:s')
        ]);

        Response::success([], 'Submission graded successfully');
    }
}
