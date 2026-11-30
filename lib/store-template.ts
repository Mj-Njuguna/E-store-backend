import prismadb from "@/lib/prismadb";
import { templateFor } from "@/lib/templates";

/** The template of a store (server only). Unknown stores get General. */
export const getStoreTemplate = async (storeId: string) => {
  const store = await prismadb.store.findUnique({ where: { id: storeId }, select: { template: true } });
  return templateFor(store?.template);
};
