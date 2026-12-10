<?php

declare(strict_types=1);

use App\Models\Category;
use App\Models\Product;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Inertia\Testing\AssertableInertia as Assert;

test('partial reload of shared props skips product page queries', function (): void {
    $category = Category::factory()->create();
    $product = Product::factory()->for($category)->create();
    $this->actingAs(User::factory()->create());

    $this->get(route('client.products.show', $product))
        ->assertOk()
        ->assertInertia(function (Assert $page) use ($product): void {
            $page->component('client/product/Show')
                ->where('product.id', $product->id)
                ->has('breadcrumbs')
                ->has('paramProducts');

            DB::enableQueryLog();

            $page->reloadOnly(['auth', 'flash'], fn (Assert $reload) => $reload
                ->missing('product')
                ->missing('breadcrumbs')
                ->missing('paramProducts')
            );
        });

    $pageQueries = collect(DB::getQueryLog())
        ->filter(fn (array $query) => str_contains($query['query'], 'from "categories"')
            || str_contains($query['query'], 'from "param_product"')
            || str_contains($query['query'], 'from "images"'));

    expect($pageQueries)->toBeEmpty();
});
