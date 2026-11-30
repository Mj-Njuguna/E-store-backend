import { GENDER_SHORT, isGender } from "@/lib/gender";
import { format } from "date-fns";

import prismadb from "@/lib/prismadb";

import { ProductsClient } from "./components/client";
import { ProductColumn } from "./components/columns";
import { compareSizes } from "@/lib/templates";

const ProductsPage = async ({
  params
}: {
  params: { storeId: string }
}) => {
  const products = await prismadb.product.findMany({
    where: {
      storeId: params.storeId
    },
    include: {
      category: true,
      color: true,
      images: { take: 1 },
      variants: { include: { size: true } },
    },
    orderBy: {
      createdAt: 'desc'
    }
  });

  const formattedProducts: ProductColumn[] = products.map((item) => ({
    id: item.id,
    name: item.name,
    imageUrl: item.images[0]?.url ?? "",
    isFeatured: item.isFeatured,
    isArchived: item.isArchived,
    priceValue: item.price.toNumber(),
    categoryId: item.categoryId,
    category: item.category.name,
    gender: isGender(item.gender) ? GENDER_SHORT[item.gender] : "Unisex",
    sizes: item.variants
      .map((v) => ({ value: v.size.value, name: v.size.name, stock: v.stock }))
      .sort((a, b) => compareSizes(a.value, b.value)),
    totalStock: item.variants.reduce((n, v) => n + v.stock, 0),
    colorId: item.colorId,
    colorName: item.color.name,
    color: item.color.value,
    createdAt: format(item.createdAt, 'd MMM yyyy'),
  }));

  return (
    <div className="flex-col">
      <div className="mx-auto max-w-7xl space-y-4 p-4 sm:p-6 lg:p-8">
        <ProductsClient data={formattedProducts} />
      </div>
    </div>
  );
};

export default ProductsPage;
