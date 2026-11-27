import { cn } from "@/lib/utils";

/** A report section: paper surface, hairline border, title names what is plotted. */
export const Panel = ({
  title,
  description,
  action,
  className,
  children,
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}) => (
  <section className={cn("border border-border bg-card p-4 sm:p-5", className)}>
    <header className="mb-4 flex items-start justify-between gap-4">
      <div>
        <h2 className="text-base font-semibold">{title}</h2>
        {description && <p className="mt-0.5 text-sm text-muted-foreground">{description}</p>}
      </div>
      {action}
    </header>
    {children}
  </section>
);
