#!/bin/sh
set -e

# Configure Apache port for Render / Railway dynamic $PORT
PORT_TO_USE="${PORT:-80}"
sed -ri -e "s/^Listen 80$/Listen ${PORT_TO_USE}/" /etc/apache2/ports.conf
sed -ri -e "s/:80>/:${PORT_TO_USE}>/g" /etc/apache2/sites-available/*.conf

# Idempotent database seed/index check when MONGODB_URI is configured
if [ "${AUTO_SEED:-true}" = "true" ] && [ -n "${MONGODB_URI:-}" ]; then
  php /var/www/html/seed.php || echo "Warning: seed skipped or failed; check MONGODB_URI"
fi

exec apache2-foreground
