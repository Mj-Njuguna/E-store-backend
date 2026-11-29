import prismadb from "@/lib/prismadb";
import { getSetupStats } from "@/lib/setup-stats";

import { CategoryColumn } from "./components/columns";
import { CategoriesClient } from "./components/client";

const CategoriesPage = async ({ params }: { params: { storeId: string } }) => {
  const [store, categories, stats] = await Promise.all([
    prismadb.store.findUnique({ where: { id: params.storeId }, select: { storefrontUrl: true } }),
    prismadb.category.findMany({
      where: { storeId: params.storeId },
      include: { billboard: true },
      orderBy: { name: "asc" },
    }),
    getSetupStats(params.storeId),
  ]);

  const rows: CategoryColumn[] = categories.map((item) => {
    const usage = stats.category(item.id);
    return {
      id: item.id,
      name: item.name,
      billboardLabel: item.billboard.label,
      billboardImage: item.billboard.imageUrl,
      hasVideo: Boolean(item.billboard.videoUrl),
      createdAt: item.createdAt.toISOString(),
      products: usage.products,
      pairs: usage.pairs,
      shopUrl: store?.storefrontUrl ? `${store.storefrontUrl}/category/${item.id}` : undefined,
    };
  });

  return (
    <div className="flex-col">
      <div className="mx-auto max-w-7xl space-y-4 p-4 sm:p-6 lg:p-8">
        <CategoriesClient data={rows} totalProducts={stats.totalProducts} />
      </div>
    </div>
  );
};

export default CategoriesPage;
