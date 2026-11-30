import { auth } from "@clerk/nextjs";
import { redirect } from "next/navigation";

import prismadb from "@/lib/prismadb";
import { readiness } from "@/lib/platform";
import { isTemplateId } from "@/lib/templates";

import { OnboardingForm } from "./components/onboarding-form";

const OnboardingPage = async ({ params }: { params: { storeId: string } }) => {
  const { userId } = auth();
  if (!userId) redirect("/sign-in");
  const store = await prismadb.store.findFirst({ where: { id: params.storeId, userId } });
  if (!store) redirect("/");
  const ready = await readiness(store.id);
  const platformDomain = process.env.NEXT_PUBLIC_PLATFORM_DOMAIN ?? "";
  const previewUrl = platformDomain && store.slug ? `https://${store.slug}.${platformDomain}` : store.storefrontUrl;

  return (
    <div className="mx-auto max-w-7xl space-y-6 p-4 sm:p-6 lg:p-8">
      <div>
        <h1 className="wide text-2xl font-black sm:text-3xl">Set up your shop</h1>
        <p className="mt-1 text-sm text-muted-foreground">Tell us about your shop and send it for approval. It goes live once the platform approves it.</p>
      </div>
      <OnboardingForm
        initial={{
          displayName: store.displayName || store.name,
          slug: store.slug ?? "",
          contactWhatsapp: store.contactWhatsapp,
          contactLocation: store.contactLocation,
          about: store.about,
          template: isTemplateId(store.template) ? store.template : "general",
        }}
        status={(["pending", "live", "suspended"].includes(store.status) ? store.status : "pending") as "pending" | "live" | "suspended"}
        appliedAt={store.appliedAt?.toISOString() ?? null}
        reviewNote={store.reviewNote}
        readiness={ready}
        platformDomain={platformDomain}
        previewUrl={previewUrl}
      />
    </div>
  );
};

export default OnboardingPage;
