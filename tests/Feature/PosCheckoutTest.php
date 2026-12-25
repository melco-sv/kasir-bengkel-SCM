<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\Product;
use App\Models\ProductBatch;
use App\Models\Sale;
use App\Models\User;
use App\Services\ProductService;
use App\Services\SaleService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class PosCheckoutTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->actingAs(User::factory()->create());
    }

    public function test_discount_reduces_gross_profit(): void
    {
        $product = $this->createProduct();

        $this->addToCart($product);
        $this->post('/pos/update-meta', ['discount_amount' => 30000]);
        $this->checkout();

        $sale = Sale::sole();
        $this->assertEquals(70000, $sale->total);
        $this->assertEquals(60000, $sale->total_cogs);
        $this->assertEquals(10000, $sale->gross_profit);
    }

    public function test_tax_is_not_counted_as_profit(): void
    {
        $product = $this->createProduct();

        $this->addToCart($product);
        $this->post('/pos/update-meta', ['discount_amount' => 20000, 'tax_percentage' => 10]);
        $this->checkout();

        $sale = Sale::sole();
        $this->assertEquals(8000, $sale->tax_amount);
        $this->assertEquals(88000, $sale->total);
        $this->assertEquals(20000, $sale->gross_profit);
    }

    public function test_checkout_uses_oldest_batch_first(): void
    {
        $product = $this->createProduct(stock: 3);
        ProductBatch::sole()->update(['batch_date' => '2026-02-01']);
        ProductBatch::create([
            'product_id'         => $product->id,
            'initial_quantity'   => 5,
            'remaining_quantity' => 5,
            'purchase_price'     => 50000,
            'batch_date'         => '2026-01-01',
        ]);
        $product->update(['stock' => 8]);

        $this->addToCart($product, 6);
        $this->checkout();

        $this->assertEquals(5 * 50000 + 60000, Sale::sole()->total_cogs);
        $this->assertSame([2, 0], ProductBatch::orderBy('id')->pluck('remaining_quantity')->all());
        $this->assertStockMatchesBatches($product, 2);
    }

    public function test_invoice_number_of_deleted_sale_is_not_reused(): void
    {
        $product = $this->createProduct();
        $this->addToCart($product);
        $this->checkout();
        Sale::sole()->delete();

        $this->addToCart($product);
        $this->checkout();

        $this->assertStringEndsWith('-0002', Sale::sole()->invoice_number);
    }

    public function test_negative_discount_and_tax_are_rejected(): void
    {
        $this->addToCart($this->createProduct());

        $this->post('/pos/update-meta', ['discount_amount' => -50000, 'tax_percentage' => -10])
            ->assertSessionHasErrors(['discount_amount', 'tax_percentage']);

        $this->assertEquals(100000, app(SaleService::class)->getCartWithTotals()['total']);
    }

    public function test_customer_can_be_removed_from_cart(): void
    {
        $this->post('/pos/update-meta', ['customer_id' => null])->assertSessionHasNoErrors();
    }

    public function test_negotiated_price_is_kept_when_product_is_added_again(): void
    {
        $product = $this->createProduct();

        $this->addToCart($product);
        $this->post('/pos/update-price', ['key' => "product_{$product->id}", 'price' => 80000]);
        $this->addToCart($product);

        $item = app(SaleService::class)->getCart()['items']["product_{$product->id}"];
        $this->assertEquals(80000, $item['price']);
        $this->assertEquals(160000, $item['subtotal']);
        $this->assertTrue($item['is_custom_price']);
    }

    public function test_updating_price_of_missing_item_shows_an_error(): void
    {
        $this->from('/pos')
            ->post('/pos/update-price', ['key' => 'product_999', 'price' => 1000])
            ->assertRedirect('/pos')
            ->assertSessionHasErrors('cart_error');
    }

    public function test_stock_set_higher_can_be_sold(): void
    {
        $product = $this->createProduct(stock: 5);

        $this->setStock($product, 20);
        $this->assertStockMatchesBatches($product, 20);

        $this->addToCart($product, 10);
        $this->checkout();

        $this->assertSame(1, Sale::count());
        $this->assertStockMatchesBatches($product, 10);
    }

    public function test_stock_set_lower_reduces_batches(): void
    {
        $product = $this->createProduct(stock: 10);

        $this->setStock($product, 4);

        $this->assertStockMatchesBatches($product, 4);
    }

    public function test_stock_set_repairs_batches_that_were_already_out_of_sync(): void
    {
        $product = $this->createProduct(stock: 5);
        $product->update(['stock' => 20]);

        $this->setStock($product, 20);

        $this->assertStockMatchesBatches($product, 20);
    }

    public function test_stock_added_creates_a_matching_batch(): void
    {
        $product = $this->createProduct(stock: 5);

        $this->updateProduct($product, ['stock_mode' => 'add', 'stock_adjustment' => 3]);

        $this->assertStockMatchesBatches($product, 8);
    }

    private function createProduct(int $stock = 10): Product
    {
        $category = Category::firstOrCreate(['slug' => 'oli'], ['name' => 'Oli']);

        return app(ProductService::class)->create([
            'category_id'    => $category->id,
            'code'           => 'OLI-1',
            'name'           => 'Oli Mesin',
            'unit'           => 'pcs',
            'purchase_price' => 60000,
            'selling_price'  => 100000,
            'minimum_stock'  => 1,
            'stock'          => $stock,
        ]);
    }

    private function addToCart(Product $product, int $quantity = 1): void
    {
        $this->post('/pos/add-product', ['product_id' => $product->id, 'quantity' => $quantity])
            ->assertSessionHasNoErrors();
    }

    private function checkout(): void
    {
        $this->post('/pos/checkout', ['payment_method' => 'qris', 'amount_paid' => 0])
            ->assertSessionHasNoErrors();
    }

    private function setStock(Product $product, int $stock): void
    {
        $this->updateProduct($product, ['stock_mode' => 'set', 'stock_set' => $stock]);
    }

    private function updateProduct(Product $product, array $data): void
    {
        $this->put("/products/{$product->id}", $data + [
            'category_id'    => $product->category_id,
            'code'           => $product->code,
            'name'           => $product->name,
            'unit'           => $product->unit,
            'purchase_price' => 60000,
            'selling_price'  => 100000,
            'minimum_stock'  => 1,
        ])->assertSessionHasNoErrors();
    }

    private function assertStockMatchesBatches(Product $product, int $expected): void
    {
        $this->assertSame($expected, $product->fresh()->stock);
        $this->assertSame($expected, (int) ProductBatch::where('product_id', $product->id)->sum('remaining_quantity'));
    }
}
