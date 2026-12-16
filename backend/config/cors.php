<?php
namespace App\Config;

class Cors {
    public static function handle() {
        $allowedRaw = getenv('CORS_ALLOWED_ORIGINS') ?: '*';
        $origin = $_SERVER['HTTP_ORIGIN'] ?? '';

        if (trim($allowedRaw) === '*') {
            header("Access-Control-Allow-Origin: *");
        } else {
            $allowedList = array_filter(array_map('trim', explode(',', $allowedRaw)));
            if (!empty($origin) && in_array($origin, $allowedList, true)) {
                header("Access-Control-Allow-Origin: {$origin}");
                header("Vary: Origin");
            } elseif (!empty($allowedList)) {
                header("Access-Control-Allow-Origin: " . $allowedList[0]);
                header("Vary: Origin");
            }
        }

        header("Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS");
        header("Access-Control-Allow-Headers: Content-Type, Authorization, X-Requested-With");
        header("Access-Control-Max-Age: 86400");

        // Security headers
        header("X-Content-Type-Options: nosniff");
        header("X-Frame-Options: DENY");
        header("Referrer-Policy: strict-origin-when-cross-origin");

        if (($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'OPTIONS') {
            http_response_code(200);
            exit();
        }
    }
}
