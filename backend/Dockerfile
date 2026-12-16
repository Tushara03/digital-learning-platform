FROM php:8.2-apache

# Install system dependencies for MongoDB PHP extension & Composer
RUN apt-get update && apt-get install -y --no-install-recommends \
    libssl-dev \
    libcurl4-openssl-dev \
    libzip-dev \
    pkg-config \
    unzip \
    git \
    && pecl install mongodb-1.19.4 \
    && docker-php-ext-install zip \
    && docker-php-ext-enable mongodb \
    && a2enmod rewrite headers \
    && rm -rf /var/lib/apt/lists/*

# Ensure Apache passes Authorization headers and allows .htaccess overrides
RUN printf '<Directory /var/www/html>\n\tAllowOverride All\n\tRequire all granted\n\tCGIPassAuth On\n</Directory>\nServerName localhost\n' > /etc/apache2/conf-available/dlp-api.conf \
    && a2enconf dlp-api

# Install Composer
COPY --from=composer:2 /usr/bin/composer /usr/bin/composer

WORKDIR /var/www/html

# Install PHP dependencies
COPY composer.json composer.lock ./
RUN composer config policy.advisories.block false \
    && composer install --no-dev --no-interaction --optimize-autoloader

# Copy backend source files
COPY . .

# Fix line endings and permissions on entrypoint
RUN sed -i 's/\r$//' /var/www/html/docker-entrypoint.sh \
    && chmod +x /var/www/html/docker-entrypoint.sh \
    && chown -R www-data:www-data /var/www/html

EXPOSE 80

ENTRYPOINT ["/var/www/html/docker-entrypoint.sh"]
