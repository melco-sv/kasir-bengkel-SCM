<?php

namespace Tests\Feature;

use App\Models\Customer;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/**
 * Perilaku yang berbeda antara MySQL/SQLite dan PostgreSQL.
 * Jalankan juga dengan DB_CONNECTION=pgsql pada database uji yang kosong.
 */
class PostgresCompatibilityTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->actingAs(User::factory()->create());
    }

    public function test_search_ignores_letter_case(): void
    {
        Customer::create(['name' => 'Budi Santoso', 'phone' => '0812']);

        $this->get('/customers/search?q=budi')->assertOk()->assertJsonCount(1);
    }

    public function test_non_numeric_id_returns_not_found(): void
    {
        $this->get('/sales/abc')->assertNotFound();
        $this->get('/products/abc/edit')->assertNotFound();
    }
}
