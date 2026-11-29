import Link from "next/link";

/** Tells a vendor whose shop isn't live why, and what to do next. Nothing for live shops. */
export const ShopStatusBanner = ({
  storeId,
  status,
  appliedAt,
  reviewNote,
}: {
  storeId: string;
  status: string;
  appliedAt: Date | null;
  reviewNote: string;
}) => {
  if (status === "live") return null;
  const suspended = status === "suspended";
  return (
    <div role="status" className={suspended ? "border-b border-destructive bg-destructive/10" : "border-b border-border bg-brand/15"}>
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm sm:px-6 lg:px-8">
        <p>
          <span className="font-semibold">
            {suspended ? "Your shop is suspended." : appliedAt ? "Your shop is waiting for approval." : "Your shop isn't live yet."}
          </span>{" "}
          {suspended
            ? reviewNote || "Shoppers can't see it."
            : appliedAt
              ? "Shoppers can't see it yet. You can keep adding products."
              : "Finish setting it up and send it for approval."}
        </p>
        <Link href={`/${storeId}/onboarding`} className="font-semibold underline underline-offset-4">
          {appliedAt || suspended ? "View setup" : "Set up your shop"}
        </Link>
      </div>
    </div>
  );
};
