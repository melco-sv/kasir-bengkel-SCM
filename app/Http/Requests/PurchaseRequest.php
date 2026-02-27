<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class PurchaseRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'invoice_number'         => 'required|string|unique:purchases,invoice_number',
            'date'                   => 'required|date',
            'supplier_id'            => 'required|exists:suppliers,id',
            'items'                  => 'required|array|min:1',
            'items.*.product_id'     => 'required|exists:products,id',
            'items.*.quantity'       => 'required|integer|min:1',
            'items.*.purchase_price' => 'required|numeric|min:0',
            'notes'                  => 'nullable|string|max:500',
        ];
    }

    public function messages(): array
    {
        return [
            'invoice_number.required'       => 'Nomor invoice wajib diisi.',
            'invoice_number.unique'         => 'Nomor invoice sudah digunakan.',
            'date.required'                 => 'Tanggal wajib diisi.',
            'supplier_id.required'          => 'Supplier wajib dipilih.',
            'items.required'                => 'Minimal satu item barang harus ditambahkan.',
            'items.*.product_id.required'   => 'Produk wajib dipilih.',
            'items.*.quantity.min'          => 'Quantity minimal 1.',
            'items.*.purchase_price.min'    => 'Harga beli tidak boleh negatif.',
        ];
    }
}
