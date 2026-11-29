import { LoadingLabel, Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

/** Same page frame as every admin page, so nothing jumps when the content arrives. */
const Page = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <div className="mx-auto max-w-7xl space-y-4 p-4 sm:p-6 lg:p-8">
    <LoadingLabel>{label}</LoadingLabel>
    {children}
  </div>
);

const Title = ({ action = true }: { action?: boolean }) => (
  <div className="flex items-end justify-between gap-4">
    <div className="space-y-2">
      <Skeleton className="h-8 w-44 sm:h-9" />
      <Skeleton className="h-4 w-64 max-w-[60vw]" />
    </div>
    {action && <Skeleton className="h-10 w-32 shrink-0" />}
  </div>
);

/**
 * A list page: title, add button, search and filter row, then table rows.
 * `thumbs` draws an image square at the start of each row (products, billboards).
 */
export const TableSkeleton = ({
  label,
  columns = 4,
  rows = 8,
  thumbs = false,
  filters = false,
}: {
  label: string;
  columns?: number;
  rows?: number;
  thumbs?: boolean;
  filters?: boolean;
}) => (
  <Page label={label}>
    <Title />
    <div className="border-t border-border pt-4">
      <div className="flex flex-wrap gap-2">
        <Skeleton className="h-10 w-full max-w-xs" />
        {filters && (
          <>
            <Skeleton className="h-10 w-24" />
            <Skeleton className="h-10 w-24" />
            <Skeleton className="h-10 w-28" />
          </>
        )}
      </div>
    </div>
    <div className="border border-border">
      <div className="flex gap-6 border-b border-border px-4 py-3">
        {Array.from({ length: columns }, (_, i) => (
          <Skeleton key={i} className={cn("h-3", i === 0 ? "w-28 flex-[2]" : "w-16 flex-1")} />
        ))}
      </div>
      {Array.from({ length: rows }, (_, r) => (
        <div key={r} className="flex items-center gap-6 border-b border-border px-4 py-3 last:border-b-0">
          <div className="flex flex-[2] items-center gap-3">
            {thumbs && <Skeleton className="h-12 w-12 shrink-0" />}
            <div className="w-full space-y-2">
              {/* Varied widths read as real text, not a grid of identical bars. */}
              <Skeleton className={cn("h-4", ["w-3/4", "w-1/2", "w-2/3", "w-3/5"][r % 4])} />
              {thumbs && <Skeleton className="h-3 w-16" />}
            </div>
          </div>
          {Array.from({ length: columns - 1 }, (_, c) => (
            <Skeleton key={c} className={cn("h-4 flex-1", c === columns - 2 ? "max-w-[2rem]" : "max-w-[6rem]")} />
          ))}
        </div>
      ))}
    </div>
  </Page>
);

const Field = ({ wide = false }: { wide?: boolean }) => (
  <div className="space-y-2">
    <Skeleton className="h-4 w-24" />
    <Skeleton className={cn("h-10", wide ? "w-full" : "w-full max-w-md")} />
  </div>
);

/** A create or edit form: title, optional image area, then fields in a grid. */
export const FormSkeleton = ({ label, image = false, fields = 3 }: { label: string; image?: boolean; fields?: number }) => (
  <Page label={label}>
    <Title action={false} />
    <div className="space-y-8 border-t border-border pt-6">
      {image && (
        <div className="space-y-2">
          <Skeleton className="h-4 w-20" />
          <div className="flex gap-4">
            <Skeleton className="h-40 w-40" />
            <Skeleton className="h-40 w-40" />
          </div>
        </div>
      )}
      <div className="grid gap-8 md:grid-cols-3">
        {Array.from({ length: fields }, (_, i) => (
          <Field key={i} wide />
        ))}
      </div>
      <Skeleton className="h-10 w-28" />
    </div>
  </Page>
);

/** Settings: grouped sections with the explanation on the left and fields on the right. */
export const SettingsSkeleton = () => (
  <Page label="Loading settings">
    <Title action={false} />
    {[2, 3, 2, 1].map((n, s) => (
      <section key={s} className="grid gap-6 border-t border-border py-8 lg:grid-cols-[18rem_1fr]">
        <div className="space-y-2">
          <Skeleton className="h-5 w-28" />
          <Skeleton className="h-3 w-56" />
          <Skeleton className="h-3 w-40" />
        </div>
        <div className="space-y-6">
          {s === 1 && (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
              {Array.from({ length: 5 }, (_, i) => (
                <Skeleton key={i} className="h-24" />
              ))}
            </div>
          )}
          {Array.from({ length: n }, (_, i) => (
            <Field key={i} />
          ))}
        </div>
      </section>
    ))}
  </Page>
);

const Panel = ({ children, className }: { children: React.ReactNode; className?: string }) => (
  <div className={cn("space-y-4 border border-border p-4 sm:p-6", className)}>
    <div className="space-y-2">
      <Skeleton className="h-5 w-40" />
      <Skeleton className="h-3 w-56" />
    </div>
    {children}
  </div>
);

const Bars = () => (
  <div className="space-y-3">
    {["w-full", "w-4/5", "w-3/5", "w-2/5", "w-1/4"].map((w) => (
      <div key={w} className="space-y-1.5">
        <Skeleton className="h-3 w-24" />
        <Skeleton className={cn("h-3", w)} />
      </div>
    ))}
  </div>
);

/** Overview: KPI strip, revenue chart, then two rows of panels. */
export const OverviewSkeleton = () => (
  <Page label="Loading overview">
    <Title />
    <div className="grid grid-cols-2 border border-border lg:grid-cols-4">
      {Array.from({ length: 4 }, (_, i) => (
        <div key={i} className={cn("space-y-3 p-4 sm:p-5", i > 0 && "border-l border-border", i === 2 && "max-lg:border-l-0 max-lg:border-t", i === 3 && "max-lg:border-t")}>
          <Skeleton className="h-3 w-20" />
          <Skeleton className="h-8 w-28" />
          <Skeleton className="h-3 w-16" />
        </div>
      ))}
    </div>
    <Panel>
      <div className="flex h-56 items-end gap-2">
        {[40, 55, 35, 70, 50, 85, 60, 75, 45, 90, 65, 80].map((h, i) => (
          <div key={i} className="flex-1" style={{ height: `${h}%` }}>
            <Skeleton className="h-full w-full" />
          </div>
        ))}
      </div>
    </Panel>
    <div className="grid items-start gap-4 lg:grid-cols-2">
      <Panel><Bars /></Panel>
      <Panel><Bars /></Panel>
    </div>
  </Page>
);

/** Anywhere else (store setup): a title and a block of content. */
export const BasicSkeleton = () => (
  <Page label="Loading">
    <Title action={false} />
    <Skeleton className="h-64 w-full" />
  </Page>
);
