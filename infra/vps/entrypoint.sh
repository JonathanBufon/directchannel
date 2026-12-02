#!/bin/sh
set -eu
: "${APP_KEY:?APP_KEY precisa ser configurada no ambiente da VPS}"
: "${DB_PASSWORD:?DB_PASSWORD precisa ser configurada no ambiente da VPS}"
mkdir -p storage/app/private storage/app/public storage/framework/cache/data \
    storage/framework/sessions storage/framework/views storage/logs bootstrap/cache
if [ "$(id -u)" = 0 ]; then
    chown -R www-data:www-data storage bootstrap/cache
fi
php artisan config:cache --no-interaction
php artisan route:cache --no-interaction
exec docker-php-entrypoint "$@"
