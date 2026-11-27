import prismadb from "@/lib/prismadb";

import { BillboardForm } from "./components/billboard-form";

const BillboardPage = async ({
  params
}: {
  params: { billboardId: string }
}) => {
  const billboard = await prismadb.billboard.findUnique({
    where: {
      id: params.billboardId
    }
  });

  const formattedBillboard = billboard ? {
    id: billboard.id,
    label: billboard.label,
    imageUrl: billboard.imageUrl,
    storeId: billboard.storeId
  } : null;

  return ( 
    <div className="flex-col">
      <div className="mx-auto max-w-7xl space-y-4 p-4 sm:p-6 lg:p-8">
        <BillboardForm initialData={formattedBillboard} />
      </div>
    </div>
  );
}

export default BillboardPage;
