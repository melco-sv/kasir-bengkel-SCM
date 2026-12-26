# Migration database masih milik Laravel; image ini hanya dipakai untuk menjalankannya.
FROM php:8.4-cli-bookworm

RUN apt-get update \
    && apt-get install -y --no-install-recommends libpq-dev unzip \
    && docker-php-ext-install pdo_pgsql
COPY --from=composer:2 /usr/bin/composer /usr/bin/composer

WORKDIR /app
COPY composer.json composer.lock ./
RUN composer install --no-dev --no-scripts --no-autoloader --no-interaction --prefer-dist
COPY . .
RUN mkdir -p bootstrap/cache storage/framework/cache/data storage/framework/sessions storage/framework/views storage/logs \
    && composer dump-autoload --no-dev --no-scripts --optimize \
    && chown -R www-data bootstrap/cache storage

ENV APP_ENV=production LOG_CHANNEL=stderr CACHE_STORE=array SESSION_DRIVER=array
USER www-data
CMD ["php", "artisan", "migrate", "--force"]
