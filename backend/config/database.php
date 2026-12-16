<?php
namespace App\Config;

if (file_exists(__DIR__ . '/../vendor/autoload.php')) {
    require_once __DIR__ . '/../vendor/autoload.php';
}

class Database {
    private static $instance = null;
    private $client = null;
    private $database = null;

    private $host = '127.0.0.1';
    private $port = '27017';
    private $dbName = 'rural_learning_platform';

    private function __construct() {
        $uri = getenv('MONGODB_URI') ?: ($_ENV['MONGODB_URI'] ?? "mongodb://{$this->host}:{$this->port}");
        $dbName = getenv('MONGODB_DATABASE') ?: ($_ENV['MONGODB_DATABASE'] ?? $this->dbName);
        $this->dbName = trim($dbName);

        if (class_exists('MongoDB\Client')) {
            try {
                $this->client = new \MongoDB\Client($uri, [
                    'serverSelectionTimeoutMS' => 5000,
                    'connectTimeoutMS' => 5000,
                ]);
                $this->database = $this->client->selectDatabase($this->dbName);
            } catch (\Throwable $e) {
                error_log("MongoDB Connection Error: " . $e->getMessage());
            }
        }
    }

    public function ensureIndexes() {
        try {
            if ($this->database) {
                // Enforce unique email addresses through a MongoDB unique index
                $this->database->selectCollection('students')->createIndex(
                    ['email' => 1],
                    ['unique' => true, 'name' => 'unique_student_email']
                );
                $this->database->selectCollection('admins')->createIndex(
                    ['email' => 1],
                    ['unique' => true, 'name' => 'unique_admin_email']
                );
            }
        } catch (\Throwable $e) {
            error_log("MongoDB Index Warning: " . $e->getMessage());
        }
    }

    public function ping() {
        if (!$this->database) {
            return false;
        }
        try {
            $this->database->command(['ping' => 1]);
            return true;
        } catch (\Throwable $e) {
            return false;
        }
    }

    public static function getInstance() {
        if (self::$instance === null) {
            self::$instance = new self();
        }
        return self::$instance;
    }

    public function getDatabase() {
        return $this->database;
    }

    public function getClient() {
        return $this->client;
    }

    public function getDbName() {
        return $this->dbName;
    }
}
