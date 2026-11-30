import prismadb from "@/lib/prismadb";

import { getStoreTemplate } from "@/lib/store-template";

import { SimpleSizeForm } from "./components/simple-size-form";
import { SizeForm } from "./components/size-form";

const SizePage = async ({
  params
}: {
  params: { sizeId: string; storeId: string }
}) => {
  const [size, template] = await Promise.all([
    prismadb.size.findFirst({ where: { id: params.sizeId, storeId: params.storeId } }),
    getStoreTemplate(params.storeId),
  ]);

  return ( 
    <div className="flex-col">
      <div className="mx-auto max-w-7xl space-y-4 p-4 sm:p-6 lg:p-8">
        {template.sizes.system === "shoe" ? (
          <SizeForm initialData={size} />
        ) : (
          <SimpleSizeForm initialData={size} label={template.sizes.label} presets={template.sizes.presets} />
        )}
      </div>
    </div>
  );
}

export default SizePage;
