import { cn } from "@/lib/utils";

/**
 * A grey placeholder block in the shape of content that is still loading.
 * Pulses gently; stays still for people who asked for reduced motion.
 */
export const Skeleton = ({ className }: { className?: string }) => (
  <div aria-hidden="true" className={cn("bg-muted motion-safe:animate-pulse", className)} />
);

/** Screen-reader announcement for a loading page; the blocks themselves are hidden from assistive tech. */
export const LoadingLabel = ({ children = "Loading" }: { children?: string }) => (
  <span role="status" className="sr-only">
    {children}
  </span>
);
