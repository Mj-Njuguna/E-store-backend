import Link from "next/link";
import { Plus } from "lucide-react";

import { cn } from "@/lib/utils";

/** Title, one line on what the page is for, and the add action, named for what it adds. */
export const SetupHeader = ({
  title,
  description,
  addLabel,
  addHref,
}: {
  title: string;
  description: string;
  addLabel: string;
  addHref: string;
}) => (
  <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
    <div>
      <h1 className="wide text-2xl font-black sm:text-3xl">{title}</h1>
      <p className="mt-1 text-sm text-muted-foreground">{description}</p>
    </div>
    <Link
      href={addHref}
      className={cn(
        "inline-flex h-10 shrink-0 items-center gap-2 self-start bg-foreground px-4 text-sm font-semibold text-background transition-opacity hover:opacity-90 sm:self-auto",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
      )}
    >
      <Plus className="h-4 w-4" aria-hidden="true" />
      {addLabel}
    </Link>
  </div>
);

/** A small number with its label, as used in the setup lists. */
export const Stat = ({ label, value, note }: { label: string; value: number | string; note?: string }) => (
  <div>
    <p className="text-xs text-muted-foreground">{label}</p>
    <p className="wide tabular text-xl font-black leading-tight">{value}</p>
    {note && <p className="text-xs text-amber-700 dark:text-amber-400">{note}</p>}
  </div>
);
