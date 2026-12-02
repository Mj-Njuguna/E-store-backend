import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs";

import { isGender } from "@/lib/gender";
import prismadb from "@/lib/prismadb";
import { corsHeaders } from "@/lib/api-response";
import { variantInclude, withInventory } from "@/lib/inventory";
import { checkProductFields, parseVariants, sizesBelongToStore, syncVariants } from "@/lib/product-input";
import { refreshStorefront } from "@/lib/storefront-refresh";

export async function GET(
  req: Request,
  { params }: { params: { productId: string } }
) {
  try {
    if (!params.productId) {
      return new NextResponse("Product id is required", { status: 400 });
    }

    const product = await prismadb.product.findUnique({
      where: {
        id: params.productId
      },
      include: {
        images: true,
        category: true,
        size: true,
        color: true,
        ...variantInclude,
      }
    });

    if (!product) {
      return NextResponse.json(null, { headers: corsHeaders });
    }
    const [shaped] = await withInventory([product]);
    return NextResponse.json(shaped, { headers: corsHeaders });
  } catch (error) {
    console.error('[PRODUCT_GET]', error);
    return new NextResponse("Internal error", { status: 500 });
  }
};

export async function DELETE(
  req: Request,
  { params }: { params: { productId: string, storeId: string } }
) {
  try {
    const { userId } = auth();

    if (!userId) {
      return new NextResponse("Unauthenticated", { status: 403 });
    }

    if (!params.productId) {
      return new NextResponse("Product id is required", { status: 400 });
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

    // The product must belong to this store, not just any store the user owns.
    const ownedProduct = await prismadb.product.findFirst({
      where: { id: params.productId, storeId: params.storeId },
      select: { id: true },
    });

    if (!ownedProduct) {
      return new NextResponse("Product not found in this store", { status: 404 });
    }

    const product = await prismadb.product.delete({
      where: {
        id: params.productId
      },
    });
  
    await refreshStorefront(params.storeId, ["catalog"]);
    return NextResponse.json(product);
  } catch (error) {
    console.error('[PRODUCT_DELETE]', error);
    return new NextResponse("Internal error", { status: 500 });
  }
};


export async function PATCH(
  req: Request,
  { params }: { params: { productId: string, storeId: string } }
) {
  try {
    const { userId } = auth();

    const body = await req.json();

    const { name, price, categoryId, images, colorId, sizeId, isFeatured, isArchived, gender } = body;

    if (!userId) {
      return new NextResponse("Unauthenticated", { status: 403 });
    }

    if (!params.productId) {
      return new NextResponse("Product id is required", { status: 400 });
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

    const storeByUserId = await prismadb.store.findFirst({
      where: {
        id: params.storeId,
        userId
      }
    });

    if (!storeByUserId) {
      return new NextResponse("Unauthorized", { status: 405 });
    }

    // The product must belong to this store, not just any store the user owns.
    const ownedProduct = await prismadb.product.findFirst({
      where: { id: params.productId, storeId: params.storeId },
      select: { id: true },
    });

    if (!ownedProduct) {
      return new NextResponse("Product not found in this store", { status: 404 });
    }

    if (!(await sizesBelongToStore(params.storeId, variantsInput.variants))) {
      return new NextResponse("A size in the table isn't one of this store's sizes", { status: 400 });
    }

    const fields = await checkProductFields(params.storeId, body);
    if (!fields.ok) {
      return new NextResponse(fields.message, { status: 400 });
    }

    const product = await prismadb.$transaction(async (tx) => {
      await tx.product.update({
        where: { id: params.productId },
        data: {
          name,
          price,
          categoryId,
          colorId,
          gender,
          isFeatured,
          isArchived,
          images: {
            deleteMany: {},
            createMany: { data: fields.images },
          },
        },
      });
      await syncVariants(tx, params.productId, variantsInput.variants);
      return tx.product.findUnique({ where: { id: params.productId }, include: { variants: true } });
    });

    await refreshStorefront(params.storeId, ["catalog"]);
    return NextResponse.json(product);
  } catch (error) {
    console.error('[PRODUCT_PATCH]', error);
    return new NextResponse("Internal error", { status: 500 });
  }
};
