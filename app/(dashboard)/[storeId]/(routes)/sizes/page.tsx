import prismadb from "@/lib/prismadb";
import { getSetupStats } from "@/lib/setup-stats";
import { getStoreTemplate } from "@/lib/store-template";

import { SizeColumn } from "./components/columns";
import { SizesClient } from "./components/client";
import { compareSizes } from "@/lib/templates";

const SizesPage = async ({ params }: { params: { storeId: string } }) => {
  const [sizes, stats, template] = await Promise.all([
    prismadb.size.findMany({ where: { storeId: params.storeId } }),
    getSetupStats(params.storeId),
    getStoreTemplate(params.storeId),
  ]);

  // Shelf order: XS to 5XL, then numbers (EU sizes, waists).
  const rows: SizeColumn[] = sizes
    .map((item) => {
      const usage = stats.size(item.id);
      return { id: item.id, name: item.name, value: item.value, createdAt: item.createdAt.toISOString(), products: usage.products, pairs: usage.pairs };
    })
    .sort((a, b) => compareSizes(a.value, b.value) || a.name.localeCompare(b.name));

  return (
    <div className="flex-col">
      <div className="mx-auto max-w-7xl space-y-4 p-4 sm:p-6 lg:p-8">
        <SizesClient
          data={rows}
          system={template.sizes.system}
          label={template.sizes.label}
          items={template.words.items}
          presets={template.sizes.presets}
        />
      </div>
    </div>
  );
};

export default SizesPage;
