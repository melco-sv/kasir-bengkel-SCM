<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class CheckoutRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'payment_method' => 'required|in:cash,qris,debit',
            'amount_paid'    => 'required_if:payment_method,cash|numeric|min:0',
            'notes'          => 'nullable|string|max:500',
        ];
    }

    public function messages(): array
    {
        return [
            'payment_method.required'     => 'Metode pembayaran wajib dipilih.',
            'payment_method.in'           => 'Metode pembayaran tidak valid.',
            'amount_paid.required_if'     => 'Jumlah uang tunai wajib diisi.',
            'amount_paid.min'             => 'Jumlah uang tidak valid.',
        ];
    }
}
