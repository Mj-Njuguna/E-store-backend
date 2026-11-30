"use client";

import { useAdminTemplate } from "@/components/admin-template";

import { useCallback, useMemo, useState } from "react";
import { Plus } from "lucide-react";
import { useParams, useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
import { DataTable } from "@/components/ui/data-table";
import { Heading } from "@/components/ui/heading";
import { FilterBar } from "@/components/filters/filter-bar";
import { MultiSelectFilter, type FilterOption } from "@/components/filters/multi-select-filter";
import { PriceFilter } from "@/components/filters/price-filter";
import type { ActiveChip } from "@/components/filters/active-filter-chips";
import { formatKes } from "@/lib/utils";

import { LOW_STOCK, ProductColumn, makeColumns } from "./columns";
import { compareSizes } from "@/lib/templates";

interface ProductsClientProps {
  data: ProductColumn[];
};

type Status = "for-sale" | "low-stock" | "sold-out" | "hidden" | "featured";
const STATUS_LABELS: Record<Status, string> = {
  "for-sale": "For sale",
  "low-stock": "Low stock",
  "sold-out": "Sold out",
  hidden: "Hidden",
  featured: "Featured",
};
const statusMatch: Record<Status, (p: ProductColumn) => boolean> = {
  "for-sale": (p) => !p.isArchived && p.totalStock > 0,
  "low-stock": (p) => !p.isArchived && p.totalStock > 0 && p.totalStock <= LOW_STOCK,
  "sold-out": (p) => !p.isArchived && p.totalStock === 0,
  hidden: (p) => p.isArchived,
  featured: (p) => p.isFeatured,
};

/** Sizes a product has in stock (the size filter finds products you can still sell in that size). */
const inStock = (p: ProductColumn) => p.sizes.filter((s) => s.stock > 0).map((s) => s.value);

type Dim = "brand" | "size" | "color" | "status" | "price";

export const ProductsClient: React.FC<ProductsClientProps> = ({
  data
}) => {
  const params = useParams();
  const { template, w } = useAdminTemplate();
  const shoeSizes = template.sizes.system === "shoe";
  const sizeText = useCallback((v: string) => (shoeSizes ? `EU ${v}` : v), [shoeSizes]);
  const columns = useMemo(() => makeColumns(template), [template]);
  const router = useRouter();

  const [search, setSearch] = useState("");
  const [brands, setBrands] = useState<string[]>([]);
  const [sizes, setSizes] = useState<string[]>([]);
  const [colors, setColors] = useState<string[]>([]);
  const [statuses, setStatuses] = useState<Status[]>([]);
  const [price, setPrice] = useState<{ min?: number; max?: number }>({});

  // Same rule as the storefront: OR within a filter, AND across filters;
  // each filter's counts ignore its own selection.
  const matches = useMemo(() => {
    const q = search.trim().toLowerCase();
    const tests: Record<Dim, (p: ProductColumn) => boolean> = {
      brand: (p) => brands.length === 0 || brands.includes(p.categoryId),
      size: (p) => sizes.length === 0 || inStock(p).some((v) => sizes.includes(v)),
      color: (p) => colors.length === 0 || colors.includes(p.colorId),
      status: (p) => statuses.length === 0 || statuses.some((s) => statusMatch[s](p)),
      price: (p) =>
        (price.min === undefined || p.priceValue >= price.min) &&
        (price.max === undefined || p.priceValue <= price.max),
    };
    const searchOk = (p: ProductColumn) =>
      !q || `${p.name} ${p.category} ${p.colorName}`.toLowerCase().includes(q);
    return (p: ProductColumn, skip?: Dim) =>
      searchOk(p) && (Object.keys(tests) as Dim[]).every((d) => d === skip || tests[d](p));
  }, [search, brands, sizes, colors, statuses, price]);

  const visible = useMemo(() => data.filter((p) => matches(p)), [data, matches]);

  const options = useMemo(() => {
    const count = (dim: Dim, key: (p: ProductColumn) => string) => {
      const m = new Map<string, number>();
      for (const p of data) if (matches(p, dim)) m.set(key(p), (m.get(key(p)) ?? 0) + 1);
      return m;
    };
    const unique = (key: (p: ProductColumn) => string) =>
      Array.from(new Map(data.map((p) => [key(p), p])).values());

    const brandCounts = count("brand", (p) => p.categoryId);
    const sizeCounts = new Map<string, number>();
    for (const p of data) if (matches(p, "size")) for (const v of inStock(p)) sizeCounts.set(v, (sizeCounts.get(v) ?? 0) + 1);
    const colorCounts = count("color", (p) => p.colorId);

    const brand: FilterOption[] = unique((p) => p.categoryId)
      .map((p) => ({ value: p.categoryId, label: p.category, count: brandCounts.get(p.categoryId) ?? 0 }))
      .sort((a, b) => a.label.localeCompare(b.label));
    const size: FilterOption[] = Array.from(new Set(data.flatMap((p) => p.sizes.map((s) => s.value))))
      .map((value) => ({ value, label: sizeText(value), count: sizeCounts.get(value) ?? 0 }))
      .sort((a, b) => compareSizes(a.value, b.value));
    const color: FilterOption[] = unique((p) => p.colorId)
      .map((p) => ({
        value: p.colorId,
        label: p.colorName,
        count: colorCounts.get(p.colorId) ?? 0,
        swatch: <span aria-hidden="true" className="h-4 w-4 shrink-0 rounded-full border border-foreground/20" style={{ backgroundColor: p.color }} />,
      }))
      .sort((a, b) => a.label.localeCompare(b.label));
    const status: FilterOption[] = (Object.keys(STATUS_LABELS) as Status[]).map((s) => ({
      value: s,
      label: STATUS_LABELS[s],
      count: data.filter((p) => matches(p, "status") && statusMatch[s](p)).length,
    }));
    const priced = data.filter((p) => matches(p, "price")).map((p) => p.priceValue);
    const bounds = priced.length ? { min: Math.min(...priced), max: Math.max(...priced) } : { min: 0, max: 0 };
    return { brand, size, color, status, bounds };
  }, [data, matches, sizeText]);

  const labelOf = (list: FilterOption[], value: string) => list.find((o) => o.value === value)?.label ?? value;
  const priceLabel =
    price.min !== undefined && price.max !== undefined
      ? `${formatKes(price.min)} to ${formatKes(price.max)}`
      : price.min !== undefined
        ? `From ${formatKes(price.min)}`
        : price.max !== undefined
          ? `Up to ${formatKes(price.max)}`
          : "";

  const chips: ActiveChip[] = [
    ...brands.map((v) => ({ key: `b-${v}`, label: labelOf(options.brand, v), onRemove: () => setBrands(brands.filter((x) => x !== v)) })),
    ...sizes.map((v) => ({ key: `s-${v}`, label: sizeText(v), onRemove: () => setSizes(sizes.filter((x) => x !== v)) })),
    ...colors.map((v) => ({ key: `c-${v}`, label: labelOf(options.color, v), onRemove: () => setColors(colors.filter((x) => x !== v)) })),
    ...statuses.map((v) => ({ key: `st-${v}`, label: STATUS_LABELS[v], onRemove: () => setStatuses(statuses.filter((x) => x !== v)) })),
    ...(priceLabel ? [{ key: "price", label: priceLabel, onRemove: () => setPrice({}) }] : []),
  ];

  const clearAll = () => {
    setSearch("");
    setBrands([]);
    setSizes([]);
    setColors([]);
    setStatuses([]);
    setPrice({});
  };

  return (
    <>
      <div className="flex items-center justify-between gap-4">
        <Heading title="Products" description="Every product in your store, with stock per size. Hidden products aren't shown to shoppers." />
        <Button onClick={() => router.push(`/${params.storeId}/products/new`)}>
          <Plus className="mr-2 h-4 w-4" /> Add product
        </Button>
      </div>
      <FilterBar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder={`Search name, ${w.group} or colour`}
        chips={chips}
        onClearAll={clearAll}
        shown={visible.length}
        total={data.length}
        noun={["product", "products"]}
      >
        <MultiSelectFilter label={w.Group} options={options.brand} selected={brands} onChange={setBrands} searchable />
        <MultiSelectFilter label={template.sizes.system === "shoe" ? "Size" : template.sizes.label} options={options.size} selected={sizes} onChange={setSizes} />
        <MultiSelectFilter label="Colour" options={options.color} selected={colors} onChange={setColors} searchable />
        <MultiSelectFilter label="Status" options={options.status} selected={statuses} onChange={(v) => setStatuses(v as Status[])} />
        <PriceFilter min={price.min} max={price.max} bounds={options.bounds} onChange={setPrice} />
      </FilterBar>
      <DataTable
        columns={columns}
        data={visible}
        emptyText={
          data.length === 0
            ? `No products yet. Add your first ${w.item} to start selling.`
            : "No products match these filters. Remove a filter or clear them all."
        }
      />
    </>
  );
};
