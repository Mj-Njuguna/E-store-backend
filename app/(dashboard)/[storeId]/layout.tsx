import { redirect } from 'next/navigation';
import { auth } from '@clerk/nextjs';

import Navbar from '@/components/navbar'
import { ShopStatusBanner } from '@/components/shop-status-banner'
import prismadb from '@/lib/prismadb';
import { AdminTemplateProvider } from '@/components/admin-template';
import { templateFor } from '@/lib/templates';
import { storefrontBase } from '@/lib/storefront-refresh';
import { tabIconUrl } from '@/lib/tab-icon';

/** The tab shows the shop's own icon, the same one shoppers see on the storefront. */
export async function generateMetadata({ params }: { params: { storeId: string } }) {
  const { userId } = auth();
  if (!userId) return {};
  const store = await prismadb.store.findFirst({ where: { id: params.storeId, userId } });
  if (!store) return {};
  const icon = tabIconUrl(store, await storefrontBase(store.id, store.storefrontUrl));
  return icon ? { icons: { icon } } : {};
}

export default async function DashboardLayout({
  children,
  params
}: {
  children: React.ReactNode
  params: { storeId: string }
}) {
  const { userId } = auth();

  if (!userId) {
    redirect('/sign-in');
  }

  const store = await prismadb.store.findFirst({ 
    where: {
      id: params.storeId,
      userId,
    }
   });

  if (!store) {
    redirect('/');
  };

  return (
    <AdminTemplateProvider template={templateFor(store.template)}>
      <Navbar storeId={store.id} />
      <ShopStatusBanner storeId={store.id} status={store.status} appliedAt={store.appliedAt} reviewNote={store.reviewNote} />
      {children}
    </AdminTemplateProvider>
  );
};
