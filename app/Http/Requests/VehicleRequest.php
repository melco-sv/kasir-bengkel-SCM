<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class VehicleRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        $vehicleId = $this->route('vehicle')?->id;

        return [
            'plate_number' => "required|string|max:20|unique:vehicles,plate_number,{$vehicleId}",
            'brand'        => 'required|string|max:100',
            'model'        => 'required|string|max:100',
            'year'         => 'nullable|integer|min:1900|max:' . (date('Y') + 1),
            'color'        => 'nullable|string|max:50',
            'notes'        => 'nullable|string|max:500',
        ];
    }

    public function messages(): array
    {
        return [
            'plate_number.required' => 'Plat nomor wajib diisi.',
            'plate_number.unique'   => 'Plat nomor sudah terdaftar.',
            'brand.required'        => 'Merek kendaraan wajib diisi.',
            'model.required'        => 'Model kendaraan wajib diisi.',
        ];
    }
}
