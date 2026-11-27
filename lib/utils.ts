import { type ClassValue, clsx } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/** Full KES amount, e.g. "Ksh 1,250.00". */
export const formatter = new Intl.NumberFormat('en-KE', {
  style: 'currency',
  currency: 'KES',
});

/** KES for reports: whole shillings when exact ("Ksh 1,250"), else cents ("Ksh 359.80"). */
export const formatKes = (value: number) => {
  const cents = Math.round(value * 100) / 100;
  const whole = cents % 1 === 0;
  return new Intl.NumberFormat('en-KE', {
    style: 'currency',
    currency: 'KES',
    minimumFractionDigits: whole ? 0 : 2,
    maximumFractionDigits: whole ? 0 : 2,
  }).format(cents);
};

/**
 * KES tick formatter for one chart axis. One style per axis: compact for the
 * whole axis once it reaches 10,000 ("Ksh 12K"), otherwise in full ("Ksh 7,000").
 */
export const kesAxisFormatter = (axisMax: number) => {
  const compact = axisMax >= 10_000;
  const format = new Intl.NumberFormat('en-KE', {
    style: 'currency',
    currency: 'KES',
    notation: compact ? 'compact' : 'standard',
    maximumFractionDigits: compact ? 1 : 0,
  });
  return (value: number) => format.format(value);
};

export const formatNumber = (value: number) =>
  new Intl.NumberFormat('en-KE').format(value);
