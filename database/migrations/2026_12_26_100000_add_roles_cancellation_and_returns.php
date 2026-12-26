<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/** Hak akses pemilik dan kasir, pembatalan transaksi, dan retur barang. */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->string('role', 20)->default('kasir');
            $table->boolean('is_active')->default(true);
            $table->boolean('can_manage_stock')->default(false);
            $table->boolean('can_view_reports')->default(false);
            $table->boolean('can_refund')->default(false);
        });
        // Pengguna yang sudah ada selama ini bisa membuka semua menu, jadi tetap sebagai pemilik.
        DB::table('users')->update(['role' => 'pemilik']);

        Schema::table('sales', function (Blueprint $table) {
            $table->timestamp('cancelled_at')->nullable();
            $table->foreignId('cancelled_by')->nullable()->constrained('users');
            $table->string('cancel_reason', 500)->nullable();
        });

        Schema::create('sale_returns', function (Blueprint $table) {
            $table->id();
            $table->foreignId('sale_id')->index()->constrained();
            $table->foreignId('user_id')->constrained();
            $table->timestamp('date')->index();
            $table->string('reason', 500);
            $table->string('refund_method', 20);
            // Semua nilai positif dan mengurangi angka penjualan pada tanggal retur.
            $table->decimal('subtotal', 15, 2);
            $table->decimal('discount_amount', 15, 2);
            $table->decimal('tax_amount', 15, 2);
            $table->decimal('total', 15, 2);
            $table->decimal('total_cogs', 15, 2);
            $table->decimal('gross_profit', 15, 2);
            $table->uuid('request_key')->unique();
            $table->timestamps();
        });
        Schema::create('sale_return_items', function (Blueprint $table) {
            $table->id();
            $table->foreignId('sale_return_id')->index()->constrained();
            $table->foreignId('sale_item_id')->index()->constrained();
            $table->integer('quantity');
            $table->boolean('restocked');
            $table->decimal('subtotal', 15, 2);
            $table->decimal('cogs', 15, 2);
        });
        // Batch asal setiap barang yang diretur, supaya batch yang sama tidak dikembalikan dua kali.
        Schema::create('sale_return_batches', function (Blueprint $table) {
            $table->id();
            $table->foreignId('sale_return_item_id')->index()->constrained();
            $table->foreignId('sale_item_batch_id')->index()->constrained();
            $table->integer('quantity');
        });

        if (DB::getDriverName() === 'pgsql') {
            DB::statement("ALTER TABLE users ADD CONSTRAINT users_role_check CHECK (role IN ('pemilik', 'kasir'))");
            DB::statement("ALTER TABLE sale_returns ADD CONSTRAINT sale_returns_refund_method_check CHECK (refund_method IN ('cash', 'qris', 'debit'))");
            DB::statement('ALTER TABLE sale_return_items ADD CONSTRAINT sale_return_items_quantity_check CHECK (quantity > 0)');
            DB::statement('ALTER TABLE sale_return_batches ADD CONSTRAINT sale_return_batches_quantity_check CHECK (quantity > 0)');
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('sale_return_batches');
        Schema::dropIfExists('sale_return_items');
        Schema::dropIfExists('sale_returns');
        Schema::table('sales', function (Blueprint $table) {
            $table->dropConstrainedForeignId('cancelled_by');
            $table->dropColumn(['cancelled_at', 'cancel_reason']);
        });
        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn(['role', 'is_active', 'can_manage_stock', 'can_view_reports', 'can_refund']);
        });
    }
};
