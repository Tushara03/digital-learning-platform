<?php
namespace App\Controllers;

use App\Services\MongoDBService;
use App\Utils\Response;

class ProgressController {
    private $mongo;
    private $auth;

    private const SUBJECTS = [
        ['code' => 'hindi', 'name' => 'Hindi', 'color' => '#F59E0B'],
        ['code' => 'english', 'name' => 'English', 'color' => '#38BDF8'],
        ['code' => 'kannada', 'name' => 'Kannada', 'color' => '#EC4899'],
        ['code' => 'mathematics', 'name' => 'Mathematics', 'color' => '#10B981'],
        ['code' => 'environmentalStudies', 'name' => 'Environmental Studies', 'color' => '#C8F535'],
        ['code' => 'biology', 'name' => 'Biology', 'color' => '#A855F7'],
        ['code' => 'computerScience', 'name' => 'Computer Science', 'color' => '#2BD1C7'],
        ['code' => 'generalKnowledge', 'name' => 'General Knowledge', 'color' => '#F97316'],
    ];

    public function __construct() {
        $this->mongo = new MongoDBService();
        $this->auth = new AuthController();
    }

    private function requireAuth() {
        $user = $this->auth->getAuthenticatedUser();
        if (!$user) {
            Response::error('Authentication required.', 401);
            exit;
        }
        return $user;
    }

    public function normalizeDateKey($raw = null) {
        $candidate = is_string($raw) ? trim($raw) : '';
        if (preg_match('/^\d{4}-\d{2}-\d{2}$/', $candidate)) {
            $dt = \DateTimeImmutable::createFromFormat('Y-m-d', $candidate);
            if ($dt && $dt->format('Y-m-d') === $candidate) {
                return $candidate;
            }
        }
        return gmdate('Y-m-d');
    }

    /**
     * Record a unique learning activity for a specific calendar day without duplicates.
     * Never called on login or page view — only on genuine completed learning tasks.
     */
    public function recordDailyActivity($studentId, $dateKey, $activityKey, $activityType, $title, $subjectName = '') {
        if (empty($studentId) || empty($dateKey) || empty($activityKey)) {
            return;
        }
        $collection = $this->mongo->getCollection('student_daily_activity');
        if (!$collection) {
            return;
        }

        $existing = $collection->findOne(['studentId' => $studentId, 'dateKey' => $dateKey]);
        if ($existing) {
            $keys = (array)($existing['activityKeys'] ?? []);
            if (in_array($activityKey, $keys, true)) {
                return; // Prevent duplicate credit for the exact same activity on the same day
            }
            $activities = (array)($existing['activities'] ?? []);
            $activities[] = [
                'key' => $activityKey,
                'type' => $activityType,
                'title' => $title,
                'subjectName' => $subjectName,
                'recordedAt' => date('c')
            ];
            $keys[] = $activityKey;
            $collection->updateOne(
                ['studentId' => $studentId, 'dateKey' => $dateKey],
                ['$set' => [
                    'activityKeys' => array_values($keys),
                    'activities' => $activities,
                    'updated_at' => date('c')
                ]]
            );
        } else {
            $this->mongo->insertOne('student_daily_activity', [
                'studentId' => $studentId,
                'dateKey' => $dateKey,
                'activityKeys' => [$activityKey],
                'activities' => [[
                    'key' => $activityKey,
                    'type' => $activityType,
                    'title' => $title,
                    'subjectName' => $subjectName,
                    'recordedAt' => date('c')
                ]]
            ]);
        }
    }

    /**
     * Mark a lesson unit complete cleanly (idempotent per student + unitId).
     */
    public function completeLesson() {
        $user = $this->requireAuth();
        if (($user['role'] ?? '') === 'admin') {
            Response::error('Student account required to complete lessons.', 403);
            return;
        }

        $input = json_decode(file_get_contents('php://input'), true) ?: [];
        $unitId = trim($input['unitId'] ?? '');
        $classId = trim($input['classId'] ?? ($user['classId'] ?? ''));
        $subjectCode = trim($input['subjectCode'] ?? '');
        $subjectName = trim($input['subjectName'] ?? '');
        $unitNumber = (int)($input['unitNumber'] ?? 0);
        $unitTitle = trim($input['unitTitle'] ?? '');
        $dateKey = $this->normalizeDateKey($input['dateKey'] ?? null);

        if (empty($unitId) || empty($classId) || empty($subjectCode) || $unitNumber <= 0) {
            Response::error('Unit details are required to mark a lesson complete.', 400);
            return;
        }

        $studentId = $user['id'];
        $existing = $this->mongo->findOne('student_activities', [
            'studentId' => $studentId,
            'activityType' => 'lesson',
            'targetId' => $unitId
        ]);

        $alreadyCompleted = (bool)$existing;
        if (!$existing) {
            $this->mongo->insertOne('student_activities', [
                'studentId' => $studentId,
                'classId' => $classId,
                'subjectCode' => $subjectCode,
                'subjectName' => $subjectName ?: $subjectCode,
                'unitNumber' => $unitNumber,
                'targetId' => $unitId,
                'activityType' => 'lesson',
                'title' => $unitTitle ?: "Unit {$unitNumber}",
                'dateKey' => $dateKey,
                'completedAt' => date('c')
            ]);

            $this->recordDailyActivity(
                $studentId,
                $dateKey,
                "lesson:{$unitId}",
                'lesson',
                $unitTitle ?: "Unit {$unitNumber} Lesson",
                $subjectName ?: $subjectCode
            );
        }

        $summary = $this->buildStudentProgressData($studentId, $classId, $dateKey);
        Response::success([
            'alreadyCompleted' => $alreadyCompleted,
            'progress' => $summary
        ], $alreadyCompleted ? 'Lesson already marked as completed.' : 'Lesson marked as completed!');
    }

    /**
     * Evaluate/store unit quiz attempt and credit unit completion if score >= 70%.
     */
    public function recordQuiz() {
        $user = $this->requireAuth();
        if (($user['role'] ?? '') === 'admin') {
            Response::error('Student account required.', 403);
            return;
        }

        $input = json_decode(file_get_contents('php://input'), true) ?: [];
        $unitId = trim($input['unitId'] ?? '');
        $classId = trim($input['classId'] ?? ($user['classId'] ?? ''));
        $subjectCode = trim($input['subjectCode'] ?? '');
        $subjectName = trim($input['subjectName'] ?? $subjectCode);
        $unitNumber = (int)($input['unitNumber'] ?? 0);
        $unitTitle = trim($input['unitTitle'] ?? "Unit {$unitNumber}");
        $score = (int)($input['score'] ?? 0);
        $total = max(1, (int)($input['total'] ?? 5));
        $percentage = (int)round(($score / $total) * 100);
        $passed = $percentage >= 70;
        $dateKey = $this->normalizeDateKey($input['dateKey'] ?? null);

        if (empty($unitId) || empty($classId) || empty($subjectCode) || $unitNumber <= 0) {
            Response::error('Valid quiz attempt details are required.', 400);
            return;
        }

        $studentId = $user['id'];
        $attemptId = uniqid('att_');
        $attempt = [
            'id' => $attemptId,
            'attemptId' => $attemptId,
            'studentId' => $studentId,
            'classId' => $classId,
            'subjectCode' => $subjectCode,
            'subjectName' => $subjectName,
            'unitNumber' => $unitNumber,
            'unitId' => $unitId,
            'unitTitle' => $unitTitle,
            'score' => $score,
            'total' => $total,
            'totalQuestions' => $total,
            'correctCount' => $score,
            'percentage' => $percentage,
            'passed' => $passed,
            'dateKey' => $dateKey,
            'attemptedAt' => $dateKey,
            'completedAt' => date('c')
        ];

        $this->mongo->insertOne('quiz_attempts', $attempt);

        // Log daily learning activity once per unit quiz per day (even on practice attempts)
        $this->recordDailyActivity(
            $studentId,
            $dateKey,
            "quiz_day:{$unitId}",
            'quiz',
            "{$unitTitle} Quiz ({$percentage}%)",
            $subjectName
        );

        $newBadges = [];
        if ($passed) {
            $existingMastery = $this->mongo->findOne('student_activities', [
                'studentId' => $studentId,
                'activityType' => 'quiz',
                'targetId' => $unitId
            ]);
            if (!$existingMastery) {
                $this->mongo->insertOne('student_activities', [
                    'studentId' => $studentId,
                    'classId' => $classId,
                    'subjectCode' => $subjectCode,
                    'subjectName' => $subjectName,
                    'unitNumber' => $unitNumber,
                    'targetId' => $unitId,
                    'activityType' => 'quiz',
                    'title' => $unitTitle,
                    'percentage' => $percentage,
                    'passed' => true,
                    'dateKey' => $dateKey,
                    'completedAt' => date('c')
                ]);
            }
            $newBadges = $this->awardBadgesForMilestone($studentId, $classId, $subjectCode, $subjectName, $unitNumber, $percentage);
        }

        $summary = $this->buildStudentProgressData($studentId, $classId, $dateKey);
        Response::success([
            'attempt' => $attempt,
            'newBadges' => $newBadges,
            'progress' => $summary
        ], 'Quiz progress recorded successfully.');
    }

    private function awardBadgesForMilestone($studentId, $classId, $subjectCode, $subjectName, $unitNumber, $percentage) {
        $existingBadges = $this->mongo->find('student_badges', ['studentId' => $studentId]);
        $owned = [];
        foreach ($existingBadges as $b) {
            $owned[$b['badgeId']] = true;
        }

        $gradeNum = (int)preg_replace('/\D/', '', $classId);
        $className = $gradeNum > 0 ? "Class {$gradeNum}" : $classId;

        $color = '#C8F535';
        foreach (self::SUBJECTS as $s) {
            if ($s['code'] === $subjectCode) {
                $color = $s['color'];
                break;
            }
        }

        $newlyAwarded = [];
        $today = gmdate('Y-m-d');

        $candidates = [];
        $candidates[] = [
            'badgeId' => "badge_{$classId}_{$subjectCode}_u{$unitNumber}",
            'studentId' => $studentId,
            'classId' => $classId,
            'className' => $className,
            'subjectCode' => $subjectCode,
            'subjectName' => $subjectName,
            'unitNumber' => $unitNumber,
            'badgeType' => 'unit',
            'title' => "{$subjectName}: Unit {$unitNumber} Pioneer",
            'description' => "Passed Unit {$unitNumber} quiz in {$subjectName} ({$className}).",
            'icon' => 'Award',
            'color' => $color,
            'earnedAt' => $today
        ];

        if ($percentage >= 90) {
            $candidates[] = [
                'badgeId' => "badge_excellence_{$classId}_{$subjectCode}_u{$unitNumber}",
                'studentId' => $studentId,
                'classId' => $classId,
                'className' => $className,
                'subjectCode' => $subjectCode,
                'subjectName' => $subjectName,
                'unitNumber' => $unitNumber,
                'badgeType' => 'excellence',
                'title' => "Perfectionist: {$subjectName} Unit {$unitNumber}",
                'description' => "Achieved {$percentage}% score on {$subjectName} Unit {$unitNumber}.",
                'icon' => 'Trophy',
                'color' => '#F59E0B',
                'earnedAt' => $today
            ];
        }

        foreach ($candidates as $badge) {
            if (empty($owned[$badge['badgeId']])) {
                $this->mongo->insertOne('student_badges', $badge);
                $newlyAwarded[] = $badge;
                $owned[$badge['badgeId']] = true;
            }
        }

        // Check subject mastery (all 25 units passed)
        $subjectPassed = $this->mongo->find('student_activities', [
            'studentId' => $studentId,
            'classId' => $classId,
            'subjectCode' => $subjectCode,
            'activityType' => 'quiz'
        ]);
        if (count($subjectPassed) >= 25) {
            $masterId = "badge_{$classId}_{$subjectCode}_master";
            if (empty($owned[$masterId])) {
                $masterBadge = [
                    'badgeId' => $masterId,
                    'studentId' => $studentId,
                    'classId' => $classId,
                    'className' => $className,
                    'subjectCode' => $subjectCode,
                    'subjectName' => $subjectName,
                    'badgeType' => 'subject',
                    'title' => "{$subjectName} Grand Master",
                    'description' => "Completed all 25 units in {$subjectName} for {$className}.",
                    'icon' => 'Crown',
                    'color' => '#10B981',
                    'earnedAt' => $today
                ];
                $this->mongo->insertOne('student_badges', $masterBadge);
                $newlyAwarded[] = $masterBadge;
            }
        }

        return $newlyAwarded;
    }

    public function index() {
        $user = $this->requireAuth();
        $requestedStudentId = trim($_GET['studentId'] ?? '');
        $classId = trim($_GET['classId'] ?? '');
        $dateKey = $this->normalizeDateKey($_GET['today'] ?? null);

        if (($user['role'] ?? '') === 'admin' && !empty($requestedStudentId)) {
            $student = $this->mongo->findOne('students', ['id' => $requestedStudentId]);
            if (!$student) {
                Response::error('Student not found.', 404);
                return;
            }
            $targetStudentId = $student['id'];
            if (empty($classId)) {
                $classId = $student['classId'] ?? 'c1';
            }
        } else {
            $targetStudentId = $user['id'];
            if (empty($classId)) {
                $classId = $user['classId'] ?? 'c1';
            }
        }

        $data = $this->buildStudentProgressData($targetStudentId, $classId, $dateKey);
        Response::success($data);
    }

    public function adminOverview() {
        $user = $this->requireAuth();
        if (($user['role'] ?? '') !== 'admin') {
            Response::error('Access denied.', 403);
            return;
        }

        $students = $this->mongo->find('students', []);
        $activities = $this->mongo->find('student_activities', []);
        $attempts = $this->mongo->find('quiz_attempts', []);
        $homework = $this->mongo->find('homework', []);
        $submissions = $this->mongo->find('homework_submissions', []);

        // Index activities per student for class calculations
        $studentUnitKeys = [];
        foreach ($activities as $act) {
            $sid = $act['studentId'] ?? '';
            $cid = $act['classId'] ?? '';
            $tid = $act['targetId'] ?? '';
            if ($sid && $cid && $tid) {
                $studentUnitKeys["{$sid}:{$cid}"][$tid] = true;
            }
        }

        $classStats = [];
        for ($i = 1; $i <= 7; $i++) {
            $cid = "c{$i}";
            $classStudents = array_values(array_filter($students, function ($s) use ($cid) {
                return ($s['classId'] ?? '') === $cid;
            }));
            $count = count($classStudents);
            $sumPct = 0;
            foreach ($classStudents as $cs) {
                $completed = isset($studentUnitKeys["{$cs['id']}:{$cid}"])
                    ? count($studentUnitKeys["{$cs['id']}:{$cid}"])
                    : 0;
                $sumPct += ($completed / 200) * 100;
            }
            $avgRate = $count > 0 ? (int)round($sumPct / $count) : 0;
            $classStats[] = [
                'classId' => $cid,
                'className' => "Class {$i}",
                'studentCount' => $count,
                'averageProgress' => $avgRate
            ];
        }

        $subjectInsights = [];
        foreach (self::SUBJECTS as $subj) {
            $code = $subj['code'];
            $subjAttempts = array_values(array_filter($attempts, function ($a) use ($code) {
                return ($a['subjectCode'] ?? '') === $code;
            }));
            $subjCompletions = array_values(array_filter($activities, function ($act) use ($code) {
                return ($act['subjectCode'] ?? '') === $code;
            }));
            $avgQuizScore = null;
            if (count($subjAttempts) > 0) {
                $totalScore = array_sum(array_map(function ($a) {
                    return (int)($a['percentage'] ?? 0);
                }, $subjAttempts));
                $avgQuizScore = (int)round($totalScore / count($subjAttempts));
            }
            $subjectInsights[] = [
                'subjectCode' => $code,
                'subjectName' => $subj['name'],
                'attemptsCount' => count($subjAttempts),
                'completionsCount' => count($subjCompletions),
                'averageScore' => $avgQuizScore
            ];
        }

        $reviewedCount = count(array_filter($submissions, function ($sub) {
            return ($sub['status'] ?? '') === 'Reviewed';
        }));

        Response::success([
            'totalStudents' => count($students),
            'totalQuizAttempts' => count($attempts),
            'totalHomeworkAssigned' => count($homework),
            'totalHomeworkSubmissions' => count($submissions),
            'totalReviewedSubmissions' => $reviewedCount,
            'classes' => $classStats,
            'subjects' => $subjectInsights
        ]);
    }

    public function buildStudentProgressData($studentId, $classId, $todayDateKey) {
        $activities = $this->mongo->find('student_activities', [
            'studentId' => $studentId,
            'classId' => $classId
        ]);
        $attempts = $this->mongo->find('quiz_attempts', ['studentId' => $studentId]);
        $dailyDocs = $this->mongo->find('student_daily_activity', ['studentId' => $studentId]);
        $homeworkList = $this->mongo->find('homework', ['classId' => $classId]);
        $submissions = $this->mongo->find('homework_submissions', ['studentId' => $studentId]);
        $badges = $this->mongo->find('student_badges', ['studentId' => $studentId]);

        // Sort attempts newest first
        usort($attempts, function ($a, $b) {
            return strcmp((string)($b['completedAt'] ?? $b['created_at'] ?? ''), (string)($a['completedAt'] ?? $a['created_at'] ?? ''));
        });

        $lessonsBySubj = [];
        $quizzesBySubj = [];
        $unitCompletedBySubj = [];
        $uniqueLessonTargets = [];
        $uniqueQuizTargets = [];
        $uniqueAllUnitTargets = [];

        foreach ($activities as $act) {
            $type = $act['activityType'] ?? '';
            $subj = $act['subjectCode'] ?? '';
            $targetId = $act['targetId'] ?? '';
            $unitNum = (int)($act['unitNumber'] ?? 0);

            if ($type === 'lesson' && $targetId) {
                $uniqueLessonTargets[$targetId] = true;
                if ($subj && $unitNum > 0) {
                    $lessonsBySubj[$subj][$targetId] = true;
                    $unitCompletedBySubj[$subj][$unitNum] = true;
                }
                $uniqueAllUnitTargets[$targetId] = true;
            } elseif ($type === 'quiz' && $targetId) {
                $uniqueQuizTargets[$targetId] = true;
                if ($subj && $unitNum > 0) {
                    $quizzesBySubj[$subj][$targetId] = true;
                    $unitCompletedBySubj[$subj][$unitNum] = true;
                }
                $uniqueAllUnitTargets[$targetId] = true;
            }
        }

        // Deduplicated homework submissions belonging to this class
        $hwIdsInClass = [];
        foreach ($homeworkList as $hw) {
            if (!empty($hw['id'])) {
                $hwIdsInClass[$hw['id']] = $hw;
            }
        }
        $submittedHwIdsInClass = [];
        foreach ($submissions as $sub) {
            $hwId = $sub['homeworkId'] ?? '';
            if ($hwId && isset($hwIdsInClass[$hwId])) {
                $submittedHwIdsInClass[$hwId] = $sub;
            }
        }

        // Per-subject stats
        $subjectProgress = [];
        $classAttempts = array_values(array_filter($attempts, function ($a) use ($classId) {
            return empty($a['classId']) || $a['classId'] === $classId;
        }));

        foreach (self::SUBJECTS as $subj) {
            $code = $subj['code'];
            $unitNums = isset($unitCompletedBySubj[$code]) ? array_keys($unitCompletedBySubj[$code]) : [];
            sort($unitNums);
            $lessonIds = isset($lessonsBySubj[$code]) ? array_keys($lessonsBySubj[$code]) : [];
            $quizIds = isset($quizzesBySubj[$code]) ? array_keys($quizzesBySubj[$code]) : [];

            $subjAttempts = array_values(array_filter($classAttempts, function ($a) use ($code) {
                return ($a['subjectCode'] ?? '') === $code;
            }));
            $avgScore = null;
            if (count($subjAttempts) > 0) {
                $avgScore = (int)round(array_sum(array_map(function ($a) {
                    return (int)($a['percentage'] ?? 0);
                }, $subjAttempts)) / count($subjAttempts));
            }

            $completedCount = count($unitNums);
            $subjectProgress[] = [
                'subjectCode' => $code,
                'subjectName' => $subj['name'],
                'color' => $subj['color'],
                'completedUnits' => $unitNums,
                'completedLessonIds' => $lessonIds,
                'passedQuizIds' => $quizIds,
                'completedCount' => $completedCount,
                'totalUnits' => 25,
                'progressPercentage' => (int)round(($completedCount / 25) * 100),
                'attemptsCount' => count($subjAttempts),
                'averageScore' => $avgScore
            ];
        }

        $completedUnitsCount = count($uniqueAllUnitTargets);
        $assignedHomeworkCount = count($homeworkList);
        $submittedHomeworkCount = count($submittedHwIdsInClass);
        $pendingHomeworkCount = max(0, $assignedHomeworkCount - $submittedHomeworkCount);

        $totalAvailable = 200 + $assignedHomeworkCount;
        $completedCombined = $completedUnitsCount + $submittedHomeworkCount;
        $overallPct = $totalAvailable > 0 ? (int)round(($completedCombined / $totalAvailable) * 100) : 0;

        // Daily & Weekly activity indexing
        $dailyByDate = [];
        foreach ($dailyDocs as $doc) {
            $dk = $doc['dateKey'] ?? '';
            if (!$dk) continue;
            $keys = array_values(array_unique((array)($doc['activityKeys'] ?? [])));
            if (count($keys) === 0) continue;
            $dailyByDate[$dk] = [
                'dateKey' => $dk,
                'count' => count($keys),
                'keys' => $keys,
                'activities' => (array)($doc['activities'] ?? [])
            ];
        }

        $dailyTarget = 3;
        $todayEntry = $dailyByDate[$todayDateKey] ?? ['count' => 0, 'keys' => [], 'activities' => []];
        $lessonsToday = 0;
        $quizzesToday = 0;
        $homeworkToday = 0;
        foreach ($todayEntry['activities'] as $actItem) {
            $t = $actItem['type'] ?? '';
            if ($t === 'lesson') $lessonsToday++;
            elseif ($t === 'quiz') $quizzesToday++;
            elseif ($t === 'homework') $homeworkToday++;
        }
        $completedToday = (int)$todayEntry['count'];
        $dailyPct = min(100, (int)round(($completedToday / $dailyTarget) * 100));

        // Recent active learning days (newest first, up to 7)
        $sortedDatesDesc = array_keys($dailyByDate);
        rsort($sortedDatesDesc);
        $recentActivityDays = [];
        foreach (array_slice($sortedDatesDesc, 0, 7) as $dk) {
            $entry = $dailyByDate[$dk];
            $recentActivityDays[] = [
                'dateKey' => $dk,
                'count' => $entry['count'],
                'activities' => array_slice($entry['activities'], 0, 5)
            ];
        }

        // Weekly progress strictly Monday -> Sunday of the week containing $todayDateKey
        $todayDt = new \DateTimeImmutable($todayDateKey);
        $isoDow = (int)$todayDt->format('N'); // 1 (Mon) .. 7 (Sun)
        $mondayDt = $todayDt->modify('-' . ($isoDow - 1) . ' days');
        $weeklyDays = [];
        $weeklyCompleted = 0;
        $activeDaysThisWeek = 0;

        for ($offset = 0; $offset < 7; $offset++) {
            $dayDt = $mondayDt->modify("+{$offset} days");
            $dk = $dayDt->format('Y-m-d');
            $entry = $dailyByDate[$dk] ?? null;
            $cnt = $entry ? (int)$entry['count'] : 0;
            $weeklyCompleted += $cnt;
            if ($cnt > 0) $activeDaysThisWeek++;

            $weeklyDays[] = [
                'day' => $dayDt->format('D'),
                'fullDay' => $dayDt->format('l'),
                'dateKey' => $dk,
                'completedCount' => $cnt,
                'percentage' => min(100, (int)round(($cnt / $dailyTarget) * 100)),
                'isToday' => ($dk === $todayDateKey)
            ];
        }
        $weeklyTarget = 7 * $dailyTarget;
        $weeklyPct = min(100, (int)round(($weeklyCompleted / $weeklyTarget) * 100));

        // Learning Streak calculation from real active dates
        $activeDatesAsc = array_keys($dailyByDate);
        sort($activeDatesAsc);
        $activeSet = array_flip($activeDatesAsc);

        $currentStreak = 0;
        $cursorDt = isset($activeSet[$todayDateKey])
            ? $todayDt
            : $todayDt->modify('-1 day');
        while (isset($activeSet[$cursorDt->format('Y-m-d')])) {
            $currentStreak++;
            $cursorDt = $cursorDt->modify('-1 day');
        }

        $longestStreak = 0;
        $running = 0;
        $prevDate = null;
        foreach ($activeDatesAsc as $dk) {
            $dt = new \DateTimeImmutable($dk);
            if ($prevDate !== null && $prevDate->modify('+1 day')->format('Y-m-d') === $dk) {
                $running++;
            } else {
                $running = 1;
            }
            if ($running > $longestStreak) {
                $longestStreak = $running;
            }
            $prevDate = $dt;
        }

        // Areas to Improve based solely on real quiz attempts, completions, and homework
        $areasToImprove = [];
        $totalEverActivities = count($activities) + count($attempts) + count($submissions);

        if ($totalEverActivities > 0) {
            // 1. Latest score per attempted unit: flag low scores (< 70% first, then < 80%)
            $latestByUnit = [];
            foreach ($classAttempts as $att) {
                $uid = $att['unitId'] ?? '';
                if ($uid && !isset($latestByUnit[$uid])) {
                    $latestByUnit[$uid] = $att; // attempts are already sorted newest first
                }
            }
            $lowAttempts = array_values(array_filter($latestByUnit, function ($att) {
                return (int)($att['percentage'] ?? 0) < 75;
            }));
            usort($lowAttempts, function ($a, $b) {
                return (int)($a['percentage'] ?? 0) <=> (int)($b['percentage'] ?? 0);
            });

            foreach (array_slice($lowAttempts, 0, 3) as $att) {
                $pct = (int)($att['percentage'] ?? 0);
                $subjName = $att['subjectName'] ?? ($att['subjectCode'] ?? 'Subject');
                $unitTitle = $att['unitTitle'] ?? ('Unit ' . ($att['unitNumber'] ?? ''));
                $areasToImprove[] = [
                    'subjectCode' => $att['subjectCode'] ?? '',
                    'subjectName' => $subjName,
                    'topic' => $unitTitle,
                    'metric' => "Latest quiz score: {$pct}%",
                    'priority' => $pct < 50 ? 'high' : 'medium',
                    'suggestion' => "Review the lesson video and guide for {$unitTitle}, then ask your AI Tutor for step-by-step practice before retaking this quiz."
                ];
            }

            // 2. Unsubmitted homework tasks in this class
            foreach ($homeworkList as $hw) {
                $hwId = $hw['id'] ?? '';
                if ($hwId && !isset($submittedHwIdsInClass[$hwId]) && count($areasToImprove) < 4) {
                    $deadline = $hw['deadline'] ?? '';
                    $isOverdue = $deadline && $deadline < $todayDateKey;
                    $areasToImprove[] = [
                        'subjectCode' => $hw['subjectCode'] ?? '',
                        'subjectName' => $hw['subjectName'] ?? 'Homework',
                        'topic' => $hw['title'] ?? 'Class Homework',
                        'metric' => $isOverdue ? "Pending homework (Past due {$deadline})" : 'Pending class homework',
                        'priority' => $isOverdue ? 'high' : 'medium',
                        'suggestion' => 'Complete and submit your homework in the Homework tab to keep your class progress on track.'
                    ];
                }
            }

            // 3. Untouched subjects once the student has completed >= 2 activities elsewhere
            if (count($activities) >= 2 && count($areasToImprove) < 4) {
                foreach ($subjectProgress as $sp) {
                    if ($sp['completedCount'] === 0 && $sp['attemptsCount'] === 0) {
                        $areasToImprove[] = [
                            'subjectCode' => $sp['subjectCode'],
                            'subjectName' => $sp['subjectName'],
                            'topic' => 'Unit 1 Foundation',
                            'metric' => '0 of 25 units completed',
                            'priority' => 'normal',
                            'suggestion' => "Start Unit 1 in {$sp['subjectName']} and complete the quiz to build balanced progress across all 8 subjects."
                        ];
                        if (count($areasToImprove) >= 4) {
                            break;
                        }
                    }
                }
            }
        }

        return [
            'classId' => $classId,
            'overall' => [
                'completedUnitsCount' => $completedUnitsCount,
                'totalUnits' => 200,
                'completedLessonsCount' => count($uniqueLessonTargets),
                'passedQuizzesCount' => count($uniqueQuizTargets),
                'quizAttemptsCount' => count($classAttempts),
                'submittedHomeworkCount' => $submittedHomeworkCount,
                'assignedHomeworkCount' => $assignedHomeworkCount,
                'pendingHomeworkCount' => $pendingHomeworkCount,
                'completedActivitiesTotal' => $completedCombined,
                'totalAvailableActivities' => $totalAvailable,
                'percentage' => $overallPct
            ],
            'subjectProgress' => $subjectProgress,
            'daily' => [
                'todayDate' => $todayDateKey,
                'completedToday' => $completedToday,
                'dailyTarget' => $dailyTarget,
                'dailyPercentage' => $dailyPct,
                'lessonsToday' => $lessonsToday,
                'quizzesToday' => $quizzesToday,
                'homeworkToday' => $homeworkToday,
                'recentActivityDays' => $recentActivityDays
            ],
            'weekly' => [
                'weekStart' => $mondayDt->format('Y-m-d'),
                'weekEnd' => $mondayDt->modify('+6 days')->format('Y-m-d'),
                'days' => $weeklyDays,
                'weeklyCompletedCount' => $weeklyCompleted,
                'weeklyTarget' => $weeklyTarget,
                'weeklyPercentage' => $weeklyPct,
                'activeDaysThisWeek' => $activeDaysThisWeek
            ],
            'streak' => [
                'currentStreak' => $currentStreak,
                'longestStreak' => $longestStreak,
                'totalActiveDays' => count($activeDatesAsc),
                'completedToday' => isset($activeSet[$todayDateKey])
            ],
            'areasToImprove' => $areasToImprove,
            'hasSufficientData' => $totalEverActivities > 0,
            'badges' => $badges,
            'attempts' => $attempts
        ];
    }
}
