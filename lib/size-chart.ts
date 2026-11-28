/**
 * Standard sneaker size conversion (Nike-style unisex chart, UK 3–13).
 * Brands differ by up to half a size, so the EU value a chart row suggests
 * stays editable in the admin.
 */

export type SizeRegion = "uk" | "us-mens" | "us-womens" | "eu";

export const REGIONS: { value: SizeRegion; label: string; prefix: string }[] = [
  { value: "uk", label: "UK", prefix: "uk" },
  { value: "us-mens", label: "US Men's", prefix: "us mens" },
  { value: "us-womens", label: "US Women's", prefix: "us womens" },
  { value: "eu", label: "EU", prefix: "eu" },
];

export type ChartRow = { uk: number; usMens: number; usWomens: number; eu: number };

// UK -> EU on the Nike chart.
const UK_TO_EU: [number, number][] = [
  [3, 36], [3.5, 36.5], [4, 37.5], [4.5, 38], [5, 38.5], [5.5, 39], [6, 40], [6.5, 40.5],
  [7, 41], [7.5, 42], [8, 42.5], [8.5, 43], [9, 44], [9.5, 44.5], [10, 45], [10.5, 45.5],
  [11, 46], [11.5, 47], [12, 47.5], [12.5, 48], [13, 48.5],
];

export const SIZE_CHART: ChartRow[] = UK_TO_EU.map(([uk, eu]) => ({
  uk,
  usMens: uk + 1,
  usWomens: uk + 2.5,
  eu,
}));

const fmt = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));

/** The number a row shows for a region. */
export const regionSize = (row: ChartRow, region: SizeRegion) =>
  fmt(region === "uk" ? row.uk : region === "us-mens" ? row.usMens : region === "us-womens" ? row.usWomens : row.eu);

/** Stored name, lowercase, e.g. "uk 7", "us mens 8", "us womens 9.5", "eu 41". The storefront formats it. */
export const sizeName = (region: SizeRegion, size: string) =>
  `${REGIONS.find((r) => r.value === region)?.prefix ?? region} ${size}`;

/** Read region and number back from a stored name ("usa 8" and "us 8" are treated as US Men's). */
export const parseSizeName = (name: string): { region: SizeRegion; size: string } | null => {
  const match = name.trim().toLowerCase().match(/^(uk|eu|usa?(?:\s+(mens|womens))?)\s+([\d.]+)$/);
  if (!match) return null;
  const [, regionWord, gender, size] = match;
  if (regionWord === "uk") return { region: "uk", size };
  if (regionWord === "eu") return { region: "eu", size };
  return { region: gender === "womens" ? "us-womens" : "us-mens", size };
};

/** Chart row for a region + size, if the chart has it. */
export const findRow = (region: SizeRegion, size: string) =>
  SIZE_CHART.find((row) => regionSize(row, region) === size);
