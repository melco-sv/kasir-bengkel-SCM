<?php
// ============================================================
// FILE: routes/web.php
// ============================================================

use App\Http\Controllers\CustomerController;
use App\Http\Controllers\DashboardController;
use App\Http\Controllers\PosController;
use App\Http\Controllers\ProductController;
use App\Http\Controllers\PurchaseController;
use App\Http\Controllers\ReportController;
use App\Http\Controllers\ServiceController;
use App\Http\Controllers\SupplierController;
use App\Http\Controllers\VehicleController;
use Illuminate\Support\Facades\Route;


// Redirect root ke dashboard
Route::redirect('/', '/dashboard');

Route::middleware(['auth', 'verified'])->group(function () {

    // Dashboard
    Route::get('/dashboard', [DashboardController::class, 'index'])->name('dashboard');

    // -------------------------------------------------------
    // POS (Point of Sale)
    // -------------------------------------------------------
    Route::prefix('pos')->name('pos.')->group(function () {
        Route::get('/',               [PosController::class, 'index'])->name('index');
        Route::post('/add-by-scan',   [PosController::class, 'addByScan'])->name('add-by-scan');
        Route::post('/add-product',   [PosController::class, 'addProduct'])->name('add-product');
        Route::post('/add-service',   [PosController::class, 'addService'])->name('add-service');
        Route::post('/update-item',   [PosController::class, 'updateItem'])->name('update-item');
        Route::post('/remove-item',   [PosController::class, 'removeItem'])->name('remove-item');
        Route::post('/update-meta',   [PosController::class, 'updateMeta'])->name('update-meta');
        Route::post('/checkout',      [PosController::class, 'checkout'])->name('checkout');
        Route::post('/clear-cart',    [PosController::class, 'clearCart'])->name('clear-cart');
        Route::get('/receipt/{sale}', [PosController::class, 'receipt'])->name('receipt');
        // JSON endpoint untuk produk search
        Route::get('/search-products', [PosController::class, 'searchProducts'])->name('search-products');
    });

    // -------------------------------------------------------
    // Produk
    // -------------------------------------------------------
    Route::resource('products', ProductController::class)->except(['show']);

    // -------------------------------------------------------
    // Jasa
    // -------------------------------------------------------
    Route::resource('services', ServiceController::class)->except(['show', 'create', 'edit']);

    // -------------------------------------------------------
    // Pelanggan & Kendaraan
    // -------------------------------------------------------
    Route::resource('customers', CustomerController::class)->except(['create', 'edit']);
    Route::get('/customers/search', [CustomerController::class, 'search'])->name('customers.search');
    Route::resource('customers.vehicles', VehicleController::class)->except(['show', 'create', 'edit']);

    // -------------------------------------------------------
    // Supplier
    // -------------------------------------------------------
    Route::resource('suppliers', SupplierController::class)->except(['show', 'create', 'edit']);

    // -------------------------------------------------------
    // Pembelian
    // -------------------------------------------------------
    Route::resource('purchases', PurchaseController::class)->only(['index', 'create', 'store', 'show']);

    // -------------------------------------------------------
    // Laporan
    // -------------------------------------------------------
    Route::prefix('reports')->name('reports.')->group(function () {
        Route::get('/sales',        [ReportController::class, 'sales'])->name('sales');
        Route::get('/profit-loss',  [ReportController::class, 'profitLoss'])->name('profit-loss');
        Route::get('/stock',        [ReportController::class, 'stock'])->name('stock');
    });
});

// Auth routes (Breeze/Jetstream)
require __DIR__ . '/auth.php';
