<?php

// ============================================================
// FILE: database/seeders/DatabaseSeeder.php
// ============================================================
namespace Database\Seeders;

use App\Models\Category;
use App\Models\Customer;
use App\Models\Product;
use App\Models\ProductBatch;
use App\Models\Service;
use App\Models\Supplier;
use App\Models\User;
use App\Models\Vehicle;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        // Default admin user
        $user = User::create([
            'name'              => 'Admin Sinar Cahaya',
            'email'             => 'admin@sinarcahaya.com',
            'password'          => Hash::make('password'),
            'email_verified_at' => now(),
        ]);

        // Kategori
        $categories = [
            ['name' => 'Oli & Pelumas',     'slug' => 'oli-pelumas'],
            ['name' => 'Spare Part Mesin',  'slug' => 'spare-part-mesin'],
            ['name' => 'Ban & Velg',        'slug' => 'ban-velg'],
            ['name' => 'Kelistrikan',       'slug' => 'kelistrikan'],
            ['name' => 'Aksesoris',         'slug' => 'aksesoris'],
            ['name' => 'Filter',            'slug' => 'filter'],
        ];
        foreach ($categories as $cat) {
            Category::create($cat);
        }

        // Supplier
        $suppliers = [
            ['name' => 'PT Indopart', 'phone' => '021-1234567', 'address' => 'Jakarta Pusat'],
            ['name' => 'CV Maju Motor', 'phone' => '022-7654321', 'address' => 'Bandung'],
            ['name' => 'UD Sparepart Jaya', 'phone' => '024-9876543', 'address' => 'Semarang'],
        ];
        foreach ($suppliers as $s) {
            Supplier::create($s);
        }

        // Produk
        $products = [
            [
                'category_id'   => 1,
                'code'          => 'OLI-001',
                'name'          => 'Oli Mesin Enduro 10W-40 1L',
                'unit'          => 'botol',
                'purchase_price' => 45000,
                'selling_price' => 65000,
                'stock'         => 50,
                'minimum_stock' => 10,
            ],
            [
                'category_id'   => 1,
                'code'          => 'OLI-002',
                'name'          => 'Oli Mesin Shell Helix 15W-40 1L',
                'unit'          => 'botol',
                'purchase_price' => 55000,
                'selling_price' => 78000,
                'stock'         => 30,
                'minimum_stock' => 8,
            ],
            [
                'category_id'   => 6,
                'code'          => 'FLT-001',
                'name'          => 'Filter Oli Honda Beat',
                'unit'          => 'pcs',
                'purchase_price' => 15000,
                'selling_price' => 25000,
                'stock'         => 20,
                'minimum_stock' => 5,
            ],
            [
                'category_id'   => 2,
                'code'          => 'SPM-001',
                'name'          => 'Busi NGK CR7HSA',
                'unit'          => 'pcs',
                'purchase_price' => 18000,
                'selling_price' => 28000,
                'stock'         => 3, // stok rendah (untuk demo)
                'minimum_stock' => 5,
            ],
            [
                'category_id'   => 4,
                'code'          => 'ELK-001',
                'name'          => 'Aki Yuasa YTZ5S',
                'unit'          => 'pcs',
                'purchase_price' => 180000,
                'selling_price' => 250000,
                'stock'         => 15,
                'minimum_stock' => 3,
            ],
        ];

        foreach ($products as $p) {
            $product = Product::create($p);

            // Buat initial batch untuk FIFO
            ProductBatch::create([
                'product_id'         => $product->id,
                'purchase_item_id'   => null,
                'initial_quantity'   => $p['stock'],
                'remaining_quantity' => $p['stock'],
                'purchase_price'     => $p['purchase_price'],
                'batch_date'         => now()->subDays(30),
            ]);
        }

        // Jasa
        $services = [
            ['name' => 'Ganti Oli', 'price' => 15000, 'description' => 'Servis ganti oli mesin'],
            ['name' => 'Tune Up Motor', 'price' => 75000, 'description' => 'Tune up komplet: karburator, busi, filter'],
            ['name' => 'Ganti Ban Depan', 'price' => 25000, 'description' => 'Jasa pasang ban depan'],
            ['name' => 'Ganti Ban Belakang', 'price' => 30000, 'description' => 'Jasa pasang ban belakang'],
            ['name' => 'Servis Rem', 'price' => 50000, 'description' => 'Servis & adjustment rem'],
            ['name' => 'Ganti Aki', 'price' => 20000, 'description' => 'Jasa pasang aki'],
            ['name' => 'Cuci Motor', 'price' => 15000, 'description' => 'Cuci motor standar'],
        ];
        foreach ($services as $s) {
            Service::create($s);
        }

        // Sample customers
        $customers = [
            ['name' => 'Budi Santoso', 'phone' => '08123456789', 'address' => 'Jl. Merdeka No. 1'],
            ['name' => 'Siti Rahayu', 'phone' => '08987654321', 'address' => 'Jl. Pahlawan No. 5'],
            ['name' => 'Ahmad Fauzi', 'phone' => '08555555555', 'address' => 'Jl. Sudirman No. 10'],
        ];
        foreach ($customers as $c) {
            $customer = Customer::create($c);
            Vehicle::create([
                'customer_id'  => $customer->id,
                'plate_number' => 'B ' . rand(1000, 9999) . ' XY',
                'brand'        => 'Honda',
                'model'        => 'Beat',
                'year'         => rand(2018, 2023),
                'color'        => 'Hitam',
            ]);
        }
    }
}
