<?php

declare(strict_types=1);

use App\Models\Product;
use App\Models\User;
use Illuminate\Support\Facades\DB;

test('updating a cart item changes its quantity without reloading the cart', function (): void {
    $user = User::factory()->create();
    $product = Product::factory()->create();
    $cart = $user->carts()->create(['product_id' => $product->id, 'qty' => 1]);
    $this->actingAs($user);

    DB::enableQueryLog();

    $this->from(route('client.products.show', $product))
        ->patch(route('client.carts.update', $cart), ['qty' => 3])
        ->assertRedirect(route('client.products.show', $product))
        ->assertSessionHas('success');

    $cartSelects = collect(DB::getQueryLog())
        ->filter(fn (array $query) => str_starts_with($query['query'], 'select * from "carts" where "id" ='));

    expect($cartSelects)->toHaveCount(1)
        ->and($cart->refresh()->qty)->toBe(3);
});
