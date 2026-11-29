import { auth } from "@clerk/nextjs";
import { redirect } from "next/navigation";

import { Heading } from "@/components/ui/heading";
import prismadb from "@/lib/prismadb";
import { POLICIES, type ContactAndPolicies } from "@/lib/policies";

import { PoliciesForm } from "./components/policies-form";

const PoliciesPage = async ({ params }: { params: { storeId: string } }) => {
  const { userId } = auth();
  if (!userId) redirect("/sign-in");
  const store = await prismadb.store.findFirst({ where: { id: params.storeId, userId } });
  if (!store) redirect("/");

  const initialData: ContactAndPolicies = {
    contactWhatsapp: store.contactWhatsapp,
    contactHours: store.contactHours,
    contactPhone: store.contactPhone,
    contactEmail: store.contactEmail,
    contactInstagram: store.contactInstagram ? `@${store.contactInstagram}` : "",
    contactTiktok: store.contactTiktok ? `@${store.contactTiktok}` : "",
    contactLocation: store.contactLocation,
    ...(Object.fromEntries(POLICIES.map((p) => [p.field, store[p.field]])) as Pick<ContactAndPolicies, (typeof POLICIES)[number]["field"]>),
  };

  return (
    <div className="flex-col">
      <div className="mx-auto max-w-7xl space-y-4 p-4 sm:p-6 lg:p-8">
        <Heading
          title="Contact and policies"
          description="What shoppers see in the footer and on the Help pages. Empty pages are left out of the shop."
        />
        <PoliciesForm initialData={initialData} />
      </div>
    </div>
  );
};

export default PoliciesPage;
