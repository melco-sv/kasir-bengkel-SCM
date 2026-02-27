<?php
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::create('product_batches', function (Blueprint $table) {
            $table->id();
            $table->foreignId('product_id')->constrained()->cascadeOnDelete();
            $table->foreignId('purchase_item_id')->nullable()->constrained()->nullOnDelete();
            $table->integer('initial_quantity');
            $table->integer('remaining_quantity');
            $table->decimal('purchase_price', 15, 2);
            $table->date('batch_date');
            $table->timestamps();
            $table->index(['product_id', 'remaining_quantity', 'batch_date']);
            $table->index('purchase_item_id');
        });
    }
    public function down(): void { Schema::dropIfExists('product_batches'); }
};
