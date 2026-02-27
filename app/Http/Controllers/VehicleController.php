<?php

namespace App\Http\Controllers;

use App\Http\Requests\VehicleRequest;
use App\Models\Customer;
use App\Models\Vehicle;
use Illuminate\Http\RedirectResponse;
use Inertia\Inertia;
use Inertia\Response;

class VehicleController extends Controller
{
    public function index(Customer $customer): Response
    {
        return Inertia::render('Vehicles/Index', [
            'customer' => $customer->load('vehicles'),
        ]);
    }

    public function store(VehicleRequest $request, Customer $customer): RedirectResponse
    {
        $customer->vehicles()->create($request->validated());
        return redirect()->route('customers.vehicles.index', $customer)->with('success', 'Kendaraan berhasil ditambahkan.');
    }

    public function update(VehicleRequest $request, Customer $customer, Vehicle $vehicle): RedirectResponse
    {
        $vehicle->update($request->validated());
        return redirect()->route('customers.vehicles.index', $customer)->with('success', 'Kendaraan berhasil diperbarui.');
    }

    public function destroy(Customer $customer, Vehicle $vehicle): RedirectResponse
    {
        $vehicle->delete();
        return redirect()->route('customers.vehicles.index', $customer)->with('success', 'Kendaraan berhasil dihapus.');
    }
}
