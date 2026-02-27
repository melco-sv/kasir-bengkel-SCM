<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::create('sale_item_batches', function (Blueprint $table) {
            $table->id();
            $table->foreignId('sale_item_id')->constrained()->cascadeOnDelete();
            $table->foreignId('product_batch_id')->constrained()->restrictOnDelete();
            $table->integer('quantity_used');
            $table->decimal('unit_cost', 15, 2);
            $table->decimal('total_cost', 15, 2);
            $table->timestamps();
            $table->index('sale_item_id');
            $table->index('product_batch_id');
        });
    }
    public function down(): void
    {
        Schema::dropIfExists('sale_item_batches');
    }
};
