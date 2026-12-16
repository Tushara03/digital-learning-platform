<?php
namespace App\Config;

class JWTConfig {
    public static $issuer = 'rural_learning_platform';
    public static $expiration = 86400 * 7; // 7 days

    public static function getSecret() {
        $envSecret = getenv('JWT_SECRET') ?: ($_ENV['JWT_SECRET'] ?? '');
        if (!empty($envSecret)) {
            return trim($envSecret);
        }

        $appEnv = getenv('APP_ENV') ?: 'development';
        if ($appEnv === 'production') {
            error_log('SECURITY WARNING: JWT_SECRET environment variable is not set in production.');
        }

        return 'dev_only_rural_learn_local_secret_change_in_production';
    }
}
