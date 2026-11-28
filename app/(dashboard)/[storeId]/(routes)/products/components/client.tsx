"use client";

import { useMemo, useState } from "react";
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

import { ProductColumn, columns } from "./columns";

interface ProductsClientProps {
  data: ProductColumn[];
};

type Status = "for-sale" | "archived" | "featured";
const STATUS_LABELS: Record<Status, string> = { "for-sale": "For sale", archived: "Archived", featured: "Featured" };
const statusMatch: Record<Status, (p: ProductColumn) => boolean> = {
  "for-sale": (p) => !p.isArchived,
  archived: (p) => p.isArchived,
  featured: (p) => p.isFeatured,
};

type Dim = "brand" | "size" | "color" | "status" | "price";

export const ProductsClient: React.FC<ProductsClientProps> = ({
  data
}) => {
  const params = useParams();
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
      size: (p) => sizes.length === 0 || sizes.includes(p.sizeValue),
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
    const sizeCounts = count("size", (p) => p.sizeValue);
    const colorCounts = count("color", (p) => p.colorId);

    const brand: FilterOption[] = unique((p) => p.categoryId)
      .map((p) => ({ value: p.categoryId, label: p.category, count: brandCounts.get(p.categoryId) ?? 0 }))
      .sort((a, b) => a.label.localeCompare(b.label));
    const size: FilterOption[] = unique((p) => p.sizeValue)
      .map((p) => ({ value: p.sizeValue, label: `EU ${p.sizeValue}`, count: sizeCounts.get(p.sizeValue) ?? 0 }))
      .sort((a, b) => parseFloat(a.value) - parseFloat(b.value));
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
  }, [data, matches]);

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
    ...sizes.map((v) => ({ key: `s-${v}`, label: `EU ${v}`, onRemove: () => setSizes(sizes.filter((x) => x !== v)) })),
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
        <Heading title="Products" description="Every pair in your store. Archived pairs are hidden from shoppers." />
        <Button onClick={() => router.push(`/${params.storeId}/products/new`)}>
          <Plus className="mr-2 h-4 w-4" /> Add product
        </Button>
      </div>
      <FilterBar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search name, brand or colour"
        chips={chips}
        onClearAll={clearAll}
        shown={visible.length}
        total={data.length}
        noun={["product", "products"]}
      >
        <MultiSelectFilter label="Brand" options={options.brand} selected={brands} onChange={setBrands} searchable />
        <MultiSelectFilter label="Size" options={options.size} selected={sizes} onChange={setSizes} />
        <MultiSelectFilter label="Colour" options={options.color} selected={colors} onChange={setColors} searchable />
        <MultiSelectFilter label="Status" options={options.status} selected={statuses} onChange={(v) => setStatuses(v as Status[])} />
        <PriceFilter min={price.min} max={price.max} bounds={options.bounds} onChange={setPrice} />
      </FilterBar>
      <DataTable
        columns={columns}
        data={visible}
        emptyText={
          data.length === 0
            ? "No products yet. Add your first pair to start selling."
            : "No products match these filters. Remove a filter or clear them all."
        }
      />
    </>
  );
};
