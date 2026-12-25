<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/** Pengaman untuk kasir di API Rust: checkout tidak bisa tercatat dua kali dan stok tidak bisa minus. */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('sales', function (Blueprint $table) {
            $table->uuid('checkout_key')->nullable()->unique();
        });

        if (DB::getDriverName() === 'pgsql') {
            DB::statement('ALTER TABLE products ADD CONSTRAINT products_stock_check CHECK (stock >= 0)');
            DB::statement('ALTER TABLE product_batches ADD CONSTRAINT product_batches_remaining_check CHECK (remaining_quantity BETWEEN 0 AND initial_quantity)');
        }
    }

    public function down(): void
    {
        if (DB::getDriverName() === 'pgsql') {
            DB::statement('ALTER TABLE product_batches DROP CONSTRAINT product_batches_remaining_check');
            DB::statement('ALTER TABLE products DROP CONSTRAINT products_stock_check');
        }

        Schema::table('sales', function (Blueprint $table) {
            $table->dropUnique(['checkout_key']);
            $table->dropColumn('checkout_key');
        });
    }
};
