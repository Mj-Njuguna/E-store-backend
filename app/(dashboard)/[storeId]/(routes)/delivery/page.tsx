import { auth } from "@clerk/nextjs";
import { redirect } from "next/navigation";

import prismadb from "@/lib/prismadb";
import { parseDeliveryOptions } from "@/lib/delivery";

import { DeliveryForm } from "./components/delivery-form";

const DeliveryPage = async ({ params }: { params: { storeId: string } }) => {
  const { userId } = auth();
  if (!userId) redirect("/sign-in");
  const store = await prismadb.store.findFirst({ where: { id: params.storeId, userId }, select: { deliveryOptions: true } });
  if (!store) redirect("/");
  return (
    <div className="flex-col">
      <div className="mx-auto max-w-7xl space-y-4 p-4 sm:p-6 lg:p-8">
        <DeliveryForm initialOptions={parseDeliveryOptions(store.deliveryOptions)} />
      </div>
    </div>
  );
};

export default DeliveryPage;
