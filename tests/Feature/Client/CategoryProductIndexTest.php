<?php

declare(strict_types=1);

use App\Models\Category;
use App\Models\Product;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Inertia\Testing\AssertableInertia as Assert;

test('category children include their parent without reloading it', function (): void {
    $root = Category::factory()->create();
    $child = Category::factory()->nested($root)->create();
    $this->actingAs(User::factory()->create());

    DB::enableQueryLog();

    $this->get(route('client.categories.products.index', $root))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('client/product/ProductIndex')
            ->where('categoryChildren.0.id', $child->id)
            ->where('categoryChildren.0.category.id', $root->id)
            ->where('categoryChildren.0.category.category', null)
        );

    $rootLookups = collect(DB::getQueryLog())
        ->filter(fn (array $query) => str_contains($query['query'], "where \"categories\".\"id\" in ({$root->id})"));

    expect($rootLookups)->toBeEmpty();
});

test('products reuse the loaded category tree instead of querying categories again', function (): void {
    $root = Category::factory()->create();
    $child = Category::factory()->nested($root)->create();
    $parentProduct = Product::factory()->for($child)->create();
    Product::factory()->for($child)->nested($parentProduct)->create();
    $this->actingAs(User::factory()->create());

    DB::enableQueryLog();

    $this->get(route('client.categories.products.index', $root))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->has('products', 1)
            ->where('products.0.category.id', $child->id)
            ->where('products.0.category.category.id', $root->id)
            ->where('products.0.category.category.category', null)
        );

    $categoryLookupsById = collect(DB::getQueryLog())
        ->filter(fn (array $query) => str_contains($query['query'], 'from "categories" where "categories"."id" in'));

    expect($categoryLookupsById)->toBeEmpty();
});
