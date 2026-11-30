import { auth } from "@clerk/nextjs";
import { redirect } from "next/navigation";

import prismadb from "@/lib/prismadb";
import { hasOwnMpesa, mpesaSelect } from "@/lib/mpesa-config";
import { secretsAvailable } from "@/lib/secrets";

import { MpesaForm } from "./components/mpesa-form";

const MpesaPage = async ({ params }: { params: { storeId: string } }) => {
  const { userId } = auth();
  if (!userId) redirect("/sign-in");
  const store = await prismadb.store.findFirst({
    where: { id: params.storeId, userId },
    select: { ...mpesaSelect, mpesaVerifiedAt: true },
  });
  if (!store) redirect("/");

  // Only non-secret fields go to the browser; secrets are reported as saved or not.
  return (
    <div className="flex-col">
      <div className="mx-auto max-w-7xl space-y-4 p-4 sm:p-6 lg:p-8">
        <MpesaForm
          initial={{
            type: store.mpesaType === "till" ? "till" : "paybill",
            env: store.mpesaEnv === "production" ? "production" : "sandbox",
            shortcode: store.mpesaShortcode,
            till: store.mpesaTill,
          }}
          connected={hasOwnMpesa(store)}
          usesPlatform={store.mpesaUsePlatform}
          verifiedAt={store.mpesaVerifiedAt?.toISOString() ?? null}
          available={secretsAvailable()}
        />
      </div>
    </div>
  );
};

export default MpesaPage;
