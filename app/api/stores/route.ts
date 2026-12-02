import { NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs';

import prismadb from '@/lib/prismadb';
import { uniqueSlug } from '@/lib/shop-address';
import { allowsMultiShop, canAddShop, cannotAddShopMessage, isPlatformAdmin } from '@/lib/platform';

export async function POST(
  req: Request,
) {
  try {
    const { userId } = auth();
    const body = await req.json();

    const { name } = body;

    if (!userId) {
      return new NextResponse("Unauthorized", { status: 403 });
    }

    if (!name) {
      return new NextResponse("Name is required", { status: 400 });
    }

    const existing = await prismadb.store.findMany({ where: { userId }, select: { status: true } });
    const statuses = existing.map((s) => s.status);
    const multiShop = await allowsMultiShop(userId);
    if (!canAddShop(statuses, await isPlatformAdmin(userId), multiShop)) {
      return NextResponse.json({ message: cannotAddShopMessage(statuses, multiShop) }, { status: 403 });
    }

    // New shops get a free address and wait for platform approval (status "pending").
    const store = await prismadb.store.create({
      data: {
        name,
        userId,
        slug: await uniqueSlug(String(name)),
      }
    });
  
    return NextResponse.json(store);
  } catch (error) {
    console.error('[STORES_POST]', error);
    return new NextResponse("Internal error", { status: 500 });
  }
};
