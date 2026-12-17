<?php
namespace App\Config;

class GrokConfig {
    private static function readKeyFromSources($envNames) {
        foreach ($envNames as $name) {
            $val = getenv($name) ?: ($_ENV[$name] ?? null);
            if (!empty($val) && strpos(trim($val), 'your_') !== 0 && trim($val) !== 'disabled') {
                return trim($val);
            }
        }

        $envFile = dirname(__DIR__) . '/.env';
        if (file_exists($envFile)) {
            $lines = file($envFile, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES);
            foreach ($lines as $line) {
                $line = trim($line);
                if (empty($line) || $line[0] === '#' || strpos($line, '=') === false) continue;
                list($k, $v) = explode('=', $line, 2);
                $k = trim($k);
                $v = trim($v, " \t\n\r\0\x0B\"'");
                if (in_array($k, $envNames, true) && !empty($v) && strpos($v, 'your_') !== 0 && $v !== 'disabled') {
                    return $v;
                }
            }
        }
        return '';
    }

    public static function getApiKey() {
        return self::readKeyFromSources(['GROK_API_KEY', 'XAI_API_KEY']);
    }

    public static function getGroqApiKey() {
        return self::readKeyFromSources(['GROQ_API_KEY']);
    }

    public static function getGeminiApiKey() {
        return self::readKeyFromSources(['GEMINI_API_KEY', 'GOOGLE_API_KEY']);
    }

    public static function getOpenRouterApiKey() {
        return self::readKeyFromSources(['OPENROUTER_API_KEY']);
    }

    public static function getPollinationsApiKey() {
        return self::readKeyFromSources(['POLLINATIONS_API_KEY']);
    }

    public static function getEndpoint() {
        return 'https://api.x.ai/v1/responses';
    }

    public static function getModel() {
        return 'grok-4.7';
    }

    public static function getTimeout() {
        return 30;
    }
}
