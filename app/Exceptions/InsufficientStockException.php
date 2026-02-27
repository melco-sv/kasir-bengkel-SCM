<?php

namespace App\Exceptions;

class InsufficientStockException extends BusinessException
{
    private string $productName;
    private int $requested;
    private int $available;

    public function __construct(string $productName, int $requested, int $available)
    {
        $this->productName = $productName;
        $this->requested = $requested;
        $this->available = $available;

        $message = "Stok tidak mencukupi untuk produk '{$productName}'. "
            . "Diminta: {$requested}, tersedia: {$available}.";

        parent::__construct($message);
    }

    public function getProductName(): string
    {
        return $this->productName;
    }
    public function getRequested(): int
    {
        return $this->requested;
    }
    public function getAvailable(): int
    {
        return $this->available;
    }
}
