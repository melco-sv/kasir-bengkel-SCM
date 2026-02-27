<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class ProductBatch extends Model
{
    protected $fillable = [
        'product_id',
        'purchase_item_id',
        'initial_quantity',
        'remaining_quantity',
        'purchase_price',
        'batch_date',
    ];

    protected $casts = [
        'purchase_price' => 'decimal:2',
        'batch_date'     => 'date',
    ];

    public function product(): BelongsTo
    {
        return $this->belongsTo(Product::class);
    }

    public function purchaseItem(): BelongsTo
    {
        return $this->belongsTo(PurchaseItem::class);
    }

    public function saleItemBatches(): HasMany
    {
        return $this->hasMany(SaleItemBatch::class);
    }

    public function isEmpty(): bool
    {
        return $this->remaining_quantity <= 0;
    }
}
