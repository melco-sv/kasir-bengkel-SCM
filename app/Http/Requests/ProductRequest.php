<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class ProductRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        $productId = $this->route('product')?->id;

        return [
            'category_id'      => 'required|exists:categories,id',
            'code'             => "required|string|max:100|unique:products,code,{$productId}",
            'name'             => 'required|string|max:255',
            'unit'             => 'required|string|max:50',
            'purchase_price'   => 'nullable|numeric|min:0',  // ← tambahkan ini
            'selling_price'    => 'required|numeric|min:0',
            'minimum_stock'    => 'required|integer|min:0',
            'stock'            => 'integer|min:0',
            'stock_adjustment' => 'integer|min:0',
            'stock_set'        => 'integer|min:0',
            'stock_mode'       => 'in:add,set',
            'image'            => 'nullable|image|max:2048',
            'is_active'        => 'boolean',
            'extra_barcodes'   => 'nullable',
            'remove_barcodes'  => 'nullable',
        ];
    }
    public function messages(): array
    {
        return [
            'category_id.required' => 'Kategori wajib dipilih.',
            'category_id.exists'   => 'Kategori tidak valid.',
            'code.required'        => 'Kode produk wajib diisi.',
            'code.unique'          => 'Kode produk sudah digunakan.',
            'name.required'        => 'Nama produk wajib diisi.',
            'unit.required'        => 'Satuan wajib diisi.',
            'selling_price.required' => 'Harga jual wajib diisi.',
            'selling_price.min'    => 'Harga jual tidak boleh negatif.',
            'image.image'          => 'File harus berupa gambar.',
            'image.max'            => 'Ukuran gambar maksimal 2MB.',
        ];
    }
}
