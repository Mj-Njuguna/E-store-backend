import { isBillboardVideoUrl } from "@/lib/billboard";
import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs";

import prismadb from "@/lib/prismadb";
import { corsHeaders } from "@/lib/api-response";
import { checkBillboard } from "@/lib/catalog-input";
import { refreshStorefront } from "@/lib/storefront-refresh";

export async function GET(
  req: Request,
  { params }: { params: { billboardId: string } }
) {
  try {
    if (!params.billboardId) {
      return new NextResponse("Billboard id is required", { status: 400 });
    }

    const billboard = await prismadb.billboard.findUnique({
      where: {
        id: params.billboardId
      }
    });
  
    return NextResponse.json(billboard, { headers: corsHeaders });
  } catch (error) {
    console.log('[BILLBOARD_GET]', error);
    return new NextResponse("Internal error", { status: 500 });
  }
};

export async function DELETE(
  req: Request,
  { params }: { params: { billboardId: string, storeId: string } }
) {
  try {
    const { userId } = auth();

    if (!userId) {
      return new NextResponse("Unauthenticated", { status: 403 });
    }

    if (!params.billboardId) {
      return new NextResponse("Billboard id is required", { status: 400 });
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

    // The billboard must belong to this store, not just any store the user owns.
    const ownedBillboard = await prismadb.billboard.findFirst({
      where: { id: params.billboardId, storeId: params.storeId },
      select: { id: true },
    });

    if (!ownedBillboard) {
      return new NextResponse("Billboard not found in this store", { status: 404 });
    }

    const billboard = await prismadb.billboard.delete({
      where: {
        id: params.billboardId,
      }
    });
  
    await refreshStorefront(params.storeId, ["catalog"]);
    return NextResponse.json(billboard);
  } catch (error) {
    console.log('[BILLBOARD_DELETE]', error);
    return new NextResponse("Internal error", { status: 500 });
  }
};


export async function PATCH(
  req: Request,
  { params }: { params: { billboardId: string, storeId: string } }
) {
  try {   
    const { userId } = auth();

    const body = await req.json();
    
    const { label, imageUrl, videoUrl = "" } = body;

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

    if (!params.billboardId) {
      return new NextResponse("Billboard id is required", { status: 400 });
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

    // The billboard must belong to this store, not just any store the user owns.
    const ownedBillboard = await prismadb.billboard.findFirst({
      where: { id: params.billboardId, storeId: params.storeId },
      select: { id: true },
    });

    if (!ownedBillboard) {
      return new NextResponse("Billboard not found in this store", { status: 404 });
    }

    const billboard = await prismadb.billboard.update({
      where: {
        id: params.billboardId,
      },
      data: {
        // Internal name only; never shown on the store.
        label: typeof label === "string" ? label.trim().slice(0, 80) : "",
        imageUrl,
        videoUrl
      }
    });
  
    await refreshStorefront(params.storeId, ["catalog"]);
    return NextResponse.json(billboard);
  } catch (error) {
    console.log('[BILLBOARD_PATCH]', error);
    return new NextResponse("Internal error", { status: 500 });
  }
};
