FROM php:8.4-apache

RUN apt-get update && apt-get install -y --no-install-recommends \
    git unzip libpq-dev libzip-dev libonig-dev libjpeg62-turbo-dev libpng-dev \
    && for extension in pdo_pgsql zip mbstring opcache pcntl; do \
         php -r "exit(extension_loaded('$extension') ? 0 : 1);" || docker-php-ext-install "$extension"; \
       done \
    && docker-php-ext-configure gd --with-jpeg \
    && docker-php-ext-install gd \
    && php -r 'exit(extension_loaded("gd") && gd_info()["JPEG Support"] ? 0 : 1);' \
    && a2enmod rewrite headers setenvif \
    && rm -rf /var/lib/apt/lists/*

COPY --from=composer:2 /usr/bin/composer /usr/bin/composer
WORKDIR /var/www/html
ENV COMPOSER_ALLOW_SUPERUSER=1
COPY backend/composer.json backend/composer.lock ./
RUN composer install --no-dev --prefer-dist --no-interaction --no-progress --no-scripts --no-autoloader
COPY backend/ ./
COPY infra/vps/apache.conf /etc/apache2/sites-available/000-default.conf
COPY infra/vps/php.ini /usr/local/etc/php/conf.d/directchannel.ini
COPY infra/vps/entrypoint.sh /usr/local/bin/directchannel-entrypoint
RUN mkdir -p storage/app/private storage/app/public storage/framework/cache/data \
      storage/framework/sessions storage/framework/views storage/logs bootstrap/cache \
    && composer dump-autoload --no-dev --classmap-authoritative --no-interaction \
    && composer check-platform-reqs --no-dev \
    && chown -R www-data:www-data storage bootstrap/cache \
    && chmod +x /usr/local/bin/directchannel-entrypoint

EXPOSE 80
HEALTHCHECK --interval=15s --timeout=5s --start-period=30s --retries=5 \
  CMD curl -fsS http://127.0.0.1/up >/dev/null || exit 1
ENTRYPOINT ["directchannel-entrypoint"]
CMD ["apache2-foreground"]
