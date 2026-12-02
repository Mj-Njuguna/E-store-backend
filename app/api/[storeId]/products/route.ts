import { NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs';

import prismadb from '@/lib/prismadb';
import { corsHeaders } from "@/lib/api-response";
import { isGender, isShopGender, matchesGender } from "@/lib/gender";
import { variantInclude, withInventory } from "@/lib/inventory";
import { checkProductFields, parseVariants, sizesBelongToStore } from "@/lib/product-input";
import { refreshStorefront } from "@/lib/storefront-refresh";
import { isId } from "@/lib/saved";

export async function POST(
  req: Request,
  { params }: { params: { storeId: string } }
) {
  try {
    const { userId } = auth();

    const body = await req.json();

    const { name, price, categoryId, colorId, sizeId, images, isFeatured, isArchived, gender } = body;

    if (!userId) {
      return new NextResponse("Unauthenticated", { status: 403 });
    }

    if (!name) {
      return new NextResponse("Name is required", { status: 400 });
    }

    if (!images || !images.length) {
      return new NextResponse("Images are required", { status: 400 });
    }

    if (!price) {
      return new NextResponse("Price is required", { status: 400 });
    }

    if (!categoryId) {
      return new NextResponse("Category id is required", { status: 400 });
    }

    if (!colorId) {
      return new NextResponse("Color id is required", { status: 400 });
    }

    // The size table; older admin builds send a single sizeId (one pair).
    const variantsInput = parseVariants(body.variants ?? (sizeId ? [{ sizeId, stock: 1 }] : undefined));
    if (!variantsInput.ok) {
      return new NextResponse(variantsInput.message, { status: 400 });
    }

    if (gender !== undefined && !isGender(gender)) {
      return new NextResponse("Gender must be male, female, kids or unisex", { status: 400 });
    }

    if (!params.storeId) {
      return new NextResponse("Store id is required", { status: 400 });
    }

    const storeByUserId = await prismadb.store.findFirst({
      where: {
        id: params.storeId,
        userId
      }
    });

    if (!storeByUserId) {
      return new NextResponse("Unauthorized", { status: 405 });
    }

    if (!(await sizesBelongToStore(params.storeId, variantsInput.variants))) {
      return new NextResponse("A size in the table isn't one of this store's sizes", { status: 400 });
    }

    const fields = await checkProductFields(params.storeId, body);
    if (!fields.ok) {
      return new NextResponse(fields.message, { status: 400 });
    }

    const { variants } = variantsInput;
    const product = await prismadb.product.create({
      data: {
        name,
        price,
        isFeatured,
        isArchived,
        categoryId,
        colorId,
        sizeId: variants[0].sizeId,
        gender,
        storeId: params.storeId,
        variants: {
          createMany: {
            data: variants.map((v) => ({ sizeId: v.sizeId, stock: v.stock, price: v.price })),
          },
        },
        images: {
          createMany: { data: fields.images },
        },
      },
    });
  
    await refreshStorefront(params.storeId, ["catalog"]);
    return NextResponse.json(product);
  } catch (error) {
    console.error('[PRODUCTS_POST]', error);
    return new NextResponse("Internal error", { status: 500 });
  }
};

export async function GET(
  req: Request,
  { params }: { params: { storeId: string } },
) {
  try {
    const { searchParams } = new URL(req.url)
    const categoryId = searchParams.get('categoryId') || undefined;
    const colorId = searchParams.get('colorId') || undefined;
    const sizeId = searchParams.get('sizeId') || undefined;
    const isFeatured = searchParams.get('isFeatured');
    const genderParam = searchParams.get('gender');
    const gender = isShopGender(genderParam) ? genderParam : undefined;
    // ids=a,b,c: just these products (the bag and the saved list refresh a few items, not the catalog).
    const idsParam = searchParams.get('ids');
    const ids = idsParam === null ? undefined : idsParam.split(',').map((s) => s.trim()).filter(isId).slice(0, 100);

    if (!params.storeId) {
      return new NextResponse("Store id is required", { status: 400 });
    }

    const products = await prismadb.product.findMany({
      where: {
        storeId: params.storeId,
        ...(ids ? { id: { in: ids } } : {}),
        categoryId,
        colorId,
        isFeatured: isFeatured ? true : undefined,
        isArchived: false,
      },
      include: {
        images: true,
        category: true,
        color: true,
        size: true,
        ...variantInclude,
      },
      orderBy: {
        createdAt: 'desc',
      }
    });
  
    // sizeId (legacy filter): products with that size in stock.
    const withStock = await withInventory(products);
    const bySize = sizeId
      ? withStock.filter((p) => p.variants.some((v) => v.sizeId === sizeId && v.available > 0))
      : withStock;
    const shown = gender ? bySize.filter((p) => matchesGender(p.gender, gender)) : bySize;

    return NextResponse.json(shown, { headers: corsHeaders });
  } catch (error) {
    console.error('[PRODUCTS_GET]', error);
    return new NextResponse("Internal error", { status: 500 });
  }
};
