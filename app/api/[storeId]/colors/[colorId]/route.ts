import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs";

import prismadb from "@/lib/prismadb";
import { corsHeaders } from "@/lib/api-response";
import { checkColor } from "@/lib/catalog-input";
import { refreshStorefront } from "@/lib/storefront-refresh";

export async function GET(
  req: Request,
  { params }: { params: { colorId: string } }
) {
  try {
    if (!params.colorId) {
      return new NextResponse("Color id is required", { status: 400 });
    }

    const color = await prismadb.color.findUnique({
      where: {
        id: params.colorId
      }
    });
  
    return NextResponse.json(color, { headers: corsHeaders });
  } catch (error) {
    console.error('[COLOR_GET]', error);
    return new NextResponse("Internal error", { status: 500 });
  }
};

export async function DELETE(
  req: Request,
  { params }: { params: { colorId: string, storeId: string } }
) {
  try {
    const { userId } = auth();

    if (!userId) {
      return new NextResponse("Unauthenticated", { status: 403 });
    }

    if (!params.colorId) {
      return new NextResponse("Color id is required", { status: 400 });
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

    // The color must belong to this store, not just any store the user owns.
    const ownedColor = await prismadb.color.findFirst({
      where: { id: params.colorId, storeId: params.storeId },
      select: { id: true },
    });

    if (!ownedColor) {
      return new NextResponse("Color not found in this store", { status: 404 });
    }

    const color = await prismadb.color.delete({
      where: {
        id: params.colorId
      }
    });
  
    await refreshStorefront(params.storeId, ["catalog"]);
    return NextResponse.json(color);
  } catch (error) {
    console.error('[COLOR_DELETE]', error);
    return new NextResponse("Internal error", { status: 500 });
  }
};


export async function PATCH(
  req: Request,
  { params }: { params: { colorId: string, storeId: string } }
) {
  try {
    const { userId } = auth();

    const body = await req.json();

    const { name, value } = body;

    const invalid = checkColor(body);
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


    if (!params.colorId) {
      return new NextResponse("Color id is required", { status: 400 });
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

    // The color must belong to this store, not just any store the user owns.
    const ownedColor = await prismadb.color.findFirst({
      where: { id: params.colorId, storeId: params.storeId },
      select: { id: true },
    });

    if (!ownedColor) {
      return new NextResponse("Color not found in this store", { status: 404 });
    }

    const color = await prismadb.color.update({
      where: {
        id: params.colorId
      },
      data: {
        name,
        value
      }
    });
  
    await refreshStorefront(params.storeId, ["catalog"]);
    return NextResponse.json(color);
  } catch (error) {
    console.error('[COLOR_PATCH]', error);
    return new NextResponse("Internal error", { status: 500 });
  }
};
