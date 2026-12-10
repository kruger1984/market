<?php

declare(strict_types=1);

namespace App\Http\Controllers\Client;

use App\Http\Controllers\Controller;
use App\Http\Resources\Category\CategoryWithUrlResource;
use App\Http\Resources\Product\ProductResource;
use App\Http\Resources\Product\ProductWithGroupedParamResource;
use App\Models\Product;
use App\Services\CategoryService;
use App\Services\ParamProductService;
use Inertia\Response;

class ProductController extends Controller
{
    public function index(): Response
    {
        $products = ProductResource::collection(Product::whereNull('parent_id')->withResourceRelations()->get())->resolve();

        return inertia('client/product/Index', compact('products'));
    }

    public function show(Product $product): Response
    {
        return inertia('client/product/Show', [
            'product' => fn (): array => ProductWithGroupedParamResource::make($product)->resolve(),
            'breadcrumbs' => fn (): array => CategoryWithUrlResource::collection(
                CategoryService::getCategoryParents($product->category)->push($product->category)
            )->resolve(),
            'paramProducts' => fn (): array => ParamProductService::getGroupedByParamArray($product),
        ]);
    }
}
