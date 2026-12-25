<?php

namespace App\Providers;

use Illuminate\Support\Facades\Route;
use Illuminate\Support\Facades\Vite;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        //
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        Vite::prefetch(concurrency: 3);

        // ID yang bukan angka menghasilkan 404 (PostgreSQL menolaknya dengan error)
        foreach (['customer', 'product', 'purchase', 'sale', 'service', 'supplier', 'vehicle'] as $parameter) {
            Route::pattern($parameter, '[0-9]+');
        }
    }
}
