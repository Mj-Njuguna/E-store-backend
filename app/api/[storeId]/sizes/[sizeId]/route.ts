import { NextResponse } from "next/server";

import prismadb from "@/lib/prismadb";
import { corsHeaders } from "@/lib/api-response";
import { auth } from "@clerk/nextjs";
import { checkSize } from "@/lib/catalog-input";
import { refreshStorefront } from "@/lib/storefront-refresh";

export async function GET(
  req: Request,
  { params }: { params: { sizeId: string } }
) {
  try {
    if (!params.sizeId) {
      return new NextResponse("Size id is required", { status: 400 });
    }

    const size = await prismadb.size.findUnique({
      where: {
        id: params.sizeId
      }
    });
  
    return NextResponse.json(size, { headers: corsHeaders });
  } catch (error) {
    console.error('[SIZE_GET]', error);
    return new NextResponse("Internal error", { status: 500 });
  }
};

export async function DELETE(
  req: Request,
  { params }: { params: { sizeId: string, storeId: string } }
) {
  try {
    const { userId } = auth();

    if (!userId) {
      return new NextResponse("Unauthenticated", { status: 403 });
    }

    if (!params.sizeId) {
      return new NextResponse("Size id is required", { status: 400 });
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

    // The size must belong to this store, not just any store the user owns.
    const ownedSize = await prismadb.size.findFirst({
      where: { id: params.sizeId, storeId: params.storeId },
      select: { id: true },
    });

    if (!ownedSize) {
      return new NextResponse("Size not found in this store", { status: 404 });
    }

    const size = await prismadb.size.delete({
      where: {
        id: params.sizeId
      }
    });
  
    await refreshStorefront(params.storeId, ["catalog"]);
    return NextResponse.json(size);
  } catch (error) {
    console.error('[SIZE_DELETE]', error);
    return new NextResponse("Internal error", { status: 500 });
  }
};


export async function PATCH(
  req: Request,
  { params }: { params: { sizeId: string, storeId: string } }
) {
  try {
    const { userId } = auth();

    const body = await req.json();

    const { name, value } = body;

    const invalid = checkSize(body);
    if (invalid) {
      return new NextResponse(invalid, { status: 400 });
    }

    if (!userId) {
      return new NextResponse("Unauthenticated", { status: 403 });
    }

    if (!name) {
      return new NextResponse("Name is required", { status: 400 });
    }

    if (!value) {
      return new NextResponse("Value is required", { status: 400 });
    }


    if (!params.sizeId) {
      return new NextResponse("Size id is required", { status: 400 });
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

    // The size must belong to this store, not just any store the user owns.
    const ownedSize = await prismadb.size.findFirst({
      where: { id: params.sizeId, storeId: params.storeId },
      select: { id: true },
    });

    if (!ownedSize) {
      return new NextResponse("Size not found in this store", { status: 404 });
    }

    const size = await prismadb.size.update({
      where: {
        id: params.sizeId
      },
      data: {
        name,
        value
      }
    });
  
    await refreshStorefront(params.storeId, ["catalog"]);
    return NextResponse.json(size);
  } catch (error) {
    console.error('[SIZE_PATCH]', error);
    return new NextResponse("Internal error", { status: 500 });
  }
};
