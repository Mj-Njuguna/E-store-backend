import { NextResponse } from 'next/server';

import prismadb from '@/lib/prismadb';
import { corsHeaders } from "@/lib/api-response";
import { auth } from '@clerk/nextjs';
import { checkColor } from "@/lib/catalog-input";
import { refreshStorefront } from "@/lib/storefront-refresh";
 
export async function POST(
  req: Request,
  { params }: { params: { storeId: string } }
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

    const color = await prismadb.color.create({
      data: {
        name,
        value,
        storeId: params.storeId
      }
    });
  
    await refreshStorefront(params.storeId, ["catalog"]);
    return NextResponse.json(color);
  } catch (error) {
    console.error('[COLORS_POST]', error);
    return new NextResponse("Internal error", { status: 500 });
  }
};

export async function GET(
  req: Request,
  { params }: { params: { storeId: string } }
) {
  try {
    if (!params.storeId) {
      return new NextResponse("Store id is required", { status: 400 });
    }

    const colors = await prismadb.color.findMany({
      where: {
        storeId: params.storeId
      }
    });
  
    return NextResponse.json(colors, { headers: corsHeaders });
  } catch (error) {
    console.error('[COLORS_GET]', error);
    return new NextResponse("Internal error", { status: 500 });
  }
};
