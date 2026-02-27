<?php

namespace App\Exceptions;

class ProductNotFoundException extends BusinessException
{
    public function __construct(string $identifier)
    {
        parent::__construct("Produk dengan kode/id '{$identifier}' tidak ditemukan.");
    }
}
