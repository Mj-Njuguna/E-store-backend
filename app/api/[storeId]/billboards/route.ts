import { isBillboardVideoUrl } from "@/lib/billboard";
import { NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs';

import prismadb from '@/lib/prismadb';
import { corsHeaders } from "@/lib/api-response";
import { checkBillboard } from "@/lib/catalog-input";
import { refreshStorefront } from "@/lib/storefront-refresh";
 
export async function POST(
  req: Request,
  { params }: { params: { storeId: string } }
) {
  try {
    const { userId } = auth();

    const body = await req.json();

    const { label, imageUrl, videoUrl = "", mobileImageUrl = "" } = body;

    const invalid = checkBillboard(body);
    if (invalid) {
      return new NextResponse(invalid, { status: 400 });
    }

    if (!userId) {
      return new NextResponse("Unauthenticated", { status: 403 });
    }

    if (!isBillboardVideoUrl(videoUrl)) {
      return new NextResponse("Upload the video with the video button", { status: 400 });
    }

    if (!imageUrl) {
      return new NextResponse("Image URL is required", { status: 400 });
    }

    if (!params.storeId) {
      return new NextResponse("Store id is required", { status: 400 });
    }

    const storeByUserId = await prismadb.store.findFirst({
      where: {
        id: params.storeId,
        userId,
      }
    });

    if (!storeByUserId) {
      return new NextResponse("Unauthorized", { status: 405 });
    }

    const billboard = await prismadb.billboard.create({
      data: {
        // Internal name only; never shown on the store.
        label: typeof label === "string" ? label.trim().slice(0, 80) : "",
        imageUrl,
        videoUrl,
        mobileImageUrl,
        storeId: params.storeId,
      }
    });
  
    await refreshStorefront(params.storeId, ["catalog"]);
    return NextResponse.json(billboard);
  } catch (error) {
    console.error('[BILLBOARDS_POST]', error);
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

    const billboards = await prismadb.billboard.findMany({
      where: {
        storeId: params.storeId
      }
    });
  
    return NextResponse.json(billboards, { headers: corsHeaders });
  } catch (error) {
    console.error('[BILLBOARDS_GET]', error);
    return new NextResponse("Internal error", { status: 500 });
  }
};
