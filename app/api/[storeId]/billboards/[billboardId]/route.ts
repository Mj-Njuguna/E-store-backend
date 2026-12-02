import { isBillboardVideoUrl } from "@/lib/billboard";
import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs";

import prismadb from "@/lib/prismadb";
import { corsHeaders } from "@/lib/api-response";
import { checkBillboard } from "@/lib/catalog-input";
import { refreshStorefront } from "@/lib/storefront-refresh";
import { removeUnusedUploads } from "@/lib/cloudinary-cleanup";
import { getStoreTemplate } from "@/lib/store-template";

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
    console.error('[BILLBOARD_GET]', error);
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
      select: { id: true, imageUrl: true, videoUrl: true, mobileImageUrl: true, categories: { select: { name: true } } },
    });

    if (!ownedBillboard) {
      return new NextResponse("Billboard not found in this store", { status: 404 });
    }

    // Every brand needs a billboard: the database refuses to delete one in use, so say which.
    if (ownedBillboard.categories.length > 0) {
      const { words } = await getStoreTemplate(params.storeId);
      const names = ownedBillboard.categories.map((c) => c.name).join(", ");
      return new NextResponse(
        `This billboard is used by ${names}. Give ${ownedBillboard.categories.length === 1 ? `that ${words.group}` : `those ${words.groups}`} another billboard first.`,
        { status: 409 }
      );
    }

    const billboard = await prismadb.billboard.delete({
      where: {
        id: params.billboardId,
      }
    });
  
    await refreshStorefront(params.storeId, ["catalog"]);
    // Its files go from Cloudinary too, unless something else still uses them.
    await removeUnusedUploads([ownedBillboard.imageUrl, ownedBillboard.videoUrl, ownedBillboard.mobileImageUrl]);
    return NextResponse.json(billboard);
  } catch (error) {
    console.error('[BILLBOARD_DELETE]', error);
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
      select: { id: true, imageUrl: true, videoUrl: true, mobileImageUrl: true },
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
        videoUrl,
        mobileImageUrl
      }
    });
  
    await refreshStorefront(params.storeId, ["catalog"]);
    // A replaced or removed image or video goes from Cloudinary, unless something else uses it.
    await removeUnusedUploads(
      [ownedBillboard.imageUrl, ownedBillboard.videoUrl, ownedBillboard.mobileImageUrl].filter((u) => u && u !== billboard.imageUrl && u !== billboard.videoUrl && u !== billboard.mobileImageUrl)
    );
    return NextResponse.json(billboard);
  } catch (error) {
    console.error('[BILLBOARD_PATCH]', error);
    return new NextResponse("Internal error", { status: 500 });
  }
};
