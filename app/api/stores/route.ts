import { NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs';

import prismadb from '@/lib/prismadb';
import { uniqueSlug } from '@/lib/shop-address';
import { CANNOT_ADD_SHOP, canAddShop, isPlatformAdmin } from '@/lib/platform';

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
    if (!canAddShop(existing.map((s) => s.status), await isPlatformAdmin(userId))) {
      return NextResponse.json({ message: CANNOT_ADD_SHOP }, { status: 403 });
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
    console.log('[STORES_POST]', error);
    return new NextResponse("Internal error", { status: 500 });
  }
};
