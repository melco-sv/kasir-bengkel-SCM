<?php

namespace App\Exceptions;

use Exception;

class BusinessException extends Exception
{
    protected string $userMessage;

    public function __construct(string $message, string $userMessage = '', int $code = 0, ?\Throwable $previous = null)
    {
        parent::__construct($message, $code, $previous);
        $this->userMessage = $userMessage ?: $message;
    }

    public function getUserMessage(): string
    {
        return $this->userMessage;
    }

    /**
     * Render exception for Inertia responses.
     * Akan ditangkap di controller dengan try-catch, bukan di sini.
     */
}
