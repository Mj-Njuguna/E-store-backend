"use client";

import { useAdminTemplate } from "@/components/admin-template";

import Image from "next/image";
import Link from "next/link";
import { useParams } from "next/navigation";

import { SetupHeader } from "@/components/setup-header";

import { CellAction } from "./cell-action";
import { BillboardColumn } from "./columns";

/** The banners themselves, at their real 3:1 shape, and which brands use each. */
export const BillboardClient = ({ data }: { data: BillboardColumn[] }) => {
  const params = useParams();
  const { w } = useAdminTemplate();
  const base = `/${params.storeId}/billboards`;

  return (
    <>
      <SetupHeader
        title="Billboards"
        description={`Banners at the top of ${w.group} pages: an image, and an optional short video. Each ${w.group} uses one.`}
        addLabel="Add billboard"
        addHref={`${base}/new`}
      />
      {data.length === 0 ? (
        <p className="border border-dashed border-border p-8 text-center text-muted-foreground">No billboards yet. Every {w.group} needs one.</p>
      ) : (
        <ul className="grid gap-5 md:grid-cols-2">
          {data.map((b) => (
            <li key={b.id} className="relative">
              <Link href={`${base}/${b.id}`} className="group block">
                <span className="relative block aspect-[3/1] overflow-hidden border border-border bg-muted">
                  {b.imageUrl && <Image src={b.imageUrl} alt="" fill sizes="(min-width: 768px) 50vw, 100vw" className="object-cover transition-transform duration-500 group-hover:scale-[1.02]" />}
                  {b.hasVideo && <span className="absolute bottom-2 left-2 bg-background px-2 py-0.5 text-xs font-bold">Video</span>}
                </span>
                <span className="mt-2 flex items-baseline justify-between gap-3">
                  <span className="truncate font-semibold group-hover:underline">{b.label || "Untitled billboard"}</span>
                  <span className="shrink-0 text-sm text-muted-foreground">
                    {b.usedBy && b.usedBy.length ? (
                      <>Used by <span className="capitalize">{b.usedBy.join(", ")}</span></>
                    ) : (
                      "Not used yet"
                    )}
                  </span>
                </span>
              </Link>
              <div className="absolute right-2 top-2 bg-background/90">
                <CellAction data={b} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
};
