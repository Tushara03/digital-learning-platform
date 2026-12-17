<?php
require_once __DIR__ . '/config/env.php';
require_once __DIR__ . '/config/cors.php';
require_once __DIR__ . '/config/database.php';
require_once __DIR__ . '/config/jwt.php';
require_once __DIR__ . '/utils/Response.php';
require_once __DIR__ . '/services/MongoDBService.php';
require_once __DIR__ . '/services/EmailService.php';
require_once __DIR__ . '/controllers/AuthController.php';
require_once __DIR__ . '/controllers/QuizController.php';
require_once __DIR__ . '/controllers/HomeworkController.php';
require_once __DIR__ . '/controllers/StudentController.php';
require_once __DIR__ . '/controllers/ProgressController.php';
require_once __DIR__ . '/config/grok.php';
require_once __DIR__ . '/services/GrokService.php';
require_once __DIR__ . '/controllers/TutorController.php';

use App\Config\Cors;
use App\Config\Database;
use App\Utils\Response;
use App\Controllers\AuthController;
use App\Controllers\QuizController;
use App\Controllers\HomeworkController;
use App\Controllers\StudentController;
use App\Controllers\ProgressController;
use App\Controllers\TutorController;

Cors::handle();

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
$path = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/';
$action = $_GET['action'] ?? '';

// Health check endpoint (verifies PHP + MongoDB connectivity without leaking secrets)
if (strpos($path, 'health') !== false || $action === 'health') {
    $db = Database::getInstance();
    $dbConnected = $db->ping();
    Response::success([
        'status' => $dbConnected ? 'online' : 'degraded',
        'database' => $dbConnected ? 'connected' : 'disconnected',
        'mongodbExtension' => extension_loaded('mongodb'),
        'timestamp' => time(),
        'server' => 'PHP REST API + MongoDB'
    ]);
}

// Auth routes
if ($action === 'login' || strpos($path, 'auth/login') !== false) {
    $auth = new AuthController();
    $auth->login();
} elseif ($action === 'logout' || strpos($path, 'auth/logout') !== false) {
    $auth = new AuthController();
    $auth->logout();
} elseif ($action === 'me' || strpos($path, 'auth/me') !== false) {
    $auth = new AuthController();
    $auth->me();
} elseif ($action === 'forgot_password' || strpos($path, 'auth/forgot-password') !== false) {
    $auth = new AuthController();
    $auth->forgotPassword();
} elseif ($action === 'reset_password' || strpos($path, 'auth/reset-password') !== false) {
    $auth = new AuthController();
    $auth->resetPassword();
}

// Students routes
if ($action === 'students' || strpos($path, 'students') !== false) {
    $studentCtrl = new StudentController();
    $sub = $_GET['sub'] ?? '';
    $id = $_GET['id'] ?? null;

    if ($method === 'GET') {
        if ($sub === 'stats') {
            $studentCtrl->stats();
        } else {
            $studentCtrl->index();
        }
    } elseif ($method === 'POST') {
        if ($sub === 'register') {
            $studentCtrl->register();
        }
    } elseif ($method === 'PUT') {
        if ($sub === 'toggle_status' && $id) {
            $studentCtrl->toggleStatus($id);
        } elseif ($sub === 'update_class' && $id) {
            $studentCtrl->updateClass($id);
        }
    }
    Response::error('Invalid student route or method', 400);
}

// Quizzes and Units routes
if ($action === 'quizzes' || $action === 'units' || strpos($path, 'quizzes') !== false || strpos($path, 'units') !== false) {
    $quizCtrl = new QuizController();
    if ($method === 'GET') {
        $id = $_GET['id'] ?? null;
        if ($id) {
            $quizCtrl->show($id);
        } else {
            $quizCtrl->index();
        }
    } elseif ($method === 'POST') {
        $subAction = $_GET['sub'] ?? '';
        $id = $_GET['id'] ?? null;
        if ($subAction === 'submit' && $id) {
            $quizCtrl->submit($id);
        } else {
            $quizCtrl->store();
        }
    } elseif ($method === 'PUT') {
        $id = $_GET['id'] ?? null;
        $quizCtrl->update($id);
    } elseif ($method === 'DELETE') {
        $id = $_GET['id'] ?? null;
        $quizCtrl->destroy($id);
    }
    Response::error('Invalid quiz route or method', 400);
}

// Homework routes
if ($action === 'homework' || strpos($path, 'homework') !== false) {
    $hwCtrl = new HomeworkController();
    if ($method === 'GET') {
        $sub = $_GET['sub'] ?? '';
        if ($sub === 'submissions') {
            $hwCtrl->getSubmissions();
        } else {
            $hwCtrl->index();
        }
    } elseif ($method === 'POST') {
        $sub = $_GET['sub'] ?? '';
        if ($sub === 'submit') {
            $hwCtrl->submit();
        } elseif ($sub === 'grade') {
            $id = $_GET['id'] ?? '';
            $hwCtrl->grade($id);
        } else {
            $hwCtrl->store();
        }
    }
    Response::error('Invalid homework route or method', 400);
}

// Student progress, daily/weekly metrics & learning streak routes
if ($action === 'progress' || strpos($path, 'progress') !== false) {
    $progressCtrl = new ProgressController();
    $sub = $_GET['sub'] ?? '';
    if ($method === 'GET') {
        if ($sub === 'admin_overview') {
            $progressCtrl->adminOverview();
        } else {
            $progressCtrl->index();
        }
    } elseif ($method === 'POST') {
        if ($sub === 'complete_lesson') {
            $progressCtrl->completeLesson();
        } elseif ($sub === 'record_quiz') {
            $progressCtrl->recordQuiz();
        }
    }
    Response::error('Invalid progress route or method', 400);
}

// AI Tutor routes
if ($action === 'tutor' || strpos($path, 'tutor') !== false) {
    $tutorCtrl = new TutorController();
    $tutorCtrl->chat();
}

// Fallback operational status
Response::success([
    'service' => 'Rural Digital Learning Platform API',
    'status' => 'operational',
    'routes' => [
        'GET /index.php?action=health',
        'POST /index.php?action=login',
        'POST /index.php?action=logout',
        'GET /index.php?action=me',
        'GET /index.php?action=students',
        'POST /index.php?action=students&sub=register',
        'GET /index.php?action=students&sub=stats',
        'PUT /index.php?action=students&sub=toggle_status&id={id}',
        'PUT /index.php?action=students&sub=update_class&id={id}',
        'GET /index.php?action=quizzes',
        'POST /index.php?action=quizzes&sub=submit&id={quizId}',
        'GET /index.php?action=homework',
        'POST /index.php?action=homework&sub=submit',
        'POST /index.php?action=homework&sub=grade&id={submissionId}',
        'POST /index.php?action=tutor'
    ]
]);
