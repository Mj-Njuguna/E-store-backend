import { redirect } from 'next/navigation';
import { auth } from '@clerk/nextjs';

import Navbar from '@/components/navbar'
import { ShopStatusBanner } from '@/components/shop-status-banner'
import prismadb from '@/lib/prismadb';
import { AdminTemplateProvider } from '@/components/admin-template';
import { templateFor } from '@/lib/templates';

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
