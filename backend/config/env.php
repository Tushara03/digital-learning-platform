<?php
namespace App\Config;

/**
 * Loads key=value pairs from backend/.env into environment variables
 * without overwriting platform-injected variables (Render, Railway, Docker, etc.).
 */
function loadEnv($envPath = null) {
    $path = $envPath ?: dirname(__DIR__) . '/.env';
    if (!file_exists($path) || !is_readable($path)) {
        return;
    }

    $lines = file($path, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES);
    foreach ($lines as $line) {
        $line = trim($line);
        if ($line === '' || $line[0] === '#') {
            continue;
        }
        if (strpos($line, '=') === false) {
            continue;
        }
        list($name, $value) = explode('=', $line, 2);
        $name = trim($name);
        $value = trim($value, " \t\n\r\0\x0B\"'");

        if ($name !== '' && getenv($name) === false && !isset($_ENV[$name])) {
            putenv("{$name}={$value}");
            $_ENV[$name] = $value;
            $_SERVER[$name] = $value;
        }
    }
}

loadEnv();
