<?php

namespace App\Exceptions;

class InvalidTransactionException extends BusinessException
{
    public function __construct(string $reason)
    {
        parent::__construct("Transaksi tidak valid: {$reason}");
    }
}
