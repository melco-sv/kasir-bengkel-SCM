<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** Barang yang ditambahkan cepat dari kasir dan datanya belum dilengkapi. */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('products', function (Blueprint $table) {
            $table->boolean('is_incomplete')->default(false);
            $table->foreignId('added_by')->nullable()->constrained('users');
        });
    }

    public function down(): void
    {
        Schema::table('products', function (Blueprint $table) {
            $table->dropConstrainedForeignId('added_by');
            $table->dropColumn('is_incomplete');
        });
    }
};
