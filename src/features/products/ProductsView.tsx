"use client";

import { Boxes, FileText, Package } from "lucide-react";
import { useRouter } from "next/navigation";
import { productsApi, type Category, type StockFilter } from "@/lib/contracts";
import { useQuery } from "@/lib/hooks/useQuery";
import { useUrlState } from "@/lib/hooks/useUrlState";
import { money, moneyCompact, number } from "@/lib/format";
import { ButtonLink, Card, EmptyState, ErrorState, FilterChip, PageHeader, ProductThumb, SearchInput, Select, StatusPill, Tag } from "@/components/ui/primitives";
import { nextSort, Table, TableSkeleton, Td, Th, THead, Tr } from "@/components/ui/table";

const STOCK: { value: StockFilter; label: string }[] = [
  { value: "all", label: "All stock" },
  { value: "low", label: "Low stock" },
  { value: "out", label: "Out of stock" },
];

export function ProductsView() {
  const url = useUrlState();
  const router = useRouter();
  const q = url.get("q");
  const category = (url.get("category") || "all") as Category | "all";
  const status = (url.get("status") || "all") as "all" | "active" | "draft";
  const stock = (url.get("stock") || "all") as StockFilter;
  const sort = url.get("sort", "revenue");
  const dir = (url.get("dir", "desc") as "asc" | "desc") || "desc";
  const list = useQuery(`products:${q}:${category}:${status}:${stock}:${sort}:${dir}`, () => productsApi.list({ q, category, status, stock, sort: sort as never, dir }));
  const rows = list.data?.items ?? [];

  return (
    <>
      <PageHeader
        title="Products"
        description="Catalog from the commerce platform. Price and stock live there; Builder only decides where products are featured."
        actions={
          <ButtonLink href="/inventory" icon={Boxes}>
            Inventory
          </ButtonLink>
        }
      />
      <div className="flex flex-wrap items-end gap-3">
        <SearchInput className="w-full max-w-xs" value={q} onChange={(v) => url.set({ q: v })} placeholder="Product name or SKU" />
        <Select
          label="Category"
          hideLabel
          className="w-48"
          value={category}
          onChange={(v) => url.set({ category: v === "all" ? undefined : v })}
          options={[{ value: "all" as const, label: "All categories" }, ...(list.data?.categories ?? []).map((c) => ({ value: c, label: c }))]}
        />
        <Select label="Status" hideLabel className="w-36" value={status} onChange={(v) => url.set({ status: v === "all" ? undefined : v })} options={[{ value: "all", label: "Any status" }, { value: "active", label: "Active" }, { value: "draft", label: "Draft" }]} />
        <div className="flex gap-2">
          {STOCK.map((s) => (
            <FilterChip key={s.value} label={s.label} active={stock === s.value} onClick={() => url.set({ stock: s.value === "all" ? undefined : s.value })} />
          ))}
        </div>
      </div>

      <Card padded={false} className="mt-4">
        {list.error ? (
          <ErrorState error={list.error} onRetry={list.refetch} />
        ) : !list.data ? (
          <TableSkeleton cols={6} />
        ) : rows.length === 0 ? (
          <EmptyState icon={Package} title="No products match" body="Try another category or clear the stock filter." />
        ) : (
          <Table>
            <THead>
              <tr>
                <Th sortKey="title" sort={sort} dir={dir} onSort={(k) => url.set(nextSort({ sort, dir }, k))}>
                  Product
                </Th>
                <Th>Status</Th>
                <Th align="right" sortKey="available" sort={sort} dir={dir} onSort={(k) => url.set(nextSort({ sort, dir }, k))}>
                  Available
                </Th>
                <Th align="right" sortKey="price" sort={sort} dir={dir} onSort={(k) => url.set(nextSort({ sort, dir }, k))}>
                  Price
                </Th>
                <Th align="right" sortKey="revenue" sort={sort} dir={dir} onSort={(k) => url.set(nextSort({ sort, dir }, k))}>
                  Sales, 30 days
                </Th>
                <Th>Featured in Builder</Th>
              </tr>
            </THead>
            <tbody>
              {rows.map((p) => (
                <Tr key={p.id} onClick={() => router.push(`/products/${p.id}`)}>
                  <Td>
                    <div className="flex items-center gap-3">
                      <ProductThumb src={p.imageUrl} alt={p.imageAlt} category={p.category} />
                      <div className="min-w-0">
                        <div className="font-medium text-ink">{p.title}</div>
                        <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate">
                          {p.category} · {p.variantCount} variants
                          {p.badges.map((b) => (
                            <Tag key={b} tone="sand">
                              {b}
                            </Tag>
                          ))}
                        </div>
                      </div>
                    </div>
                  </Td>
                  <Td>
                    <StatusPill tone={p.status === "active" ? "success" : "neutral"}>{p.status === "active" ? "Active" : p.status === "draft" ? "Draft" : "Archived"}</StatusPill>
                  </Td>
                  <Td align="right">
                    <span className={p.available <= 0 ? "font-medium text-danger" : p.available <= 25 ? "font-medium text-[color-mix(in_srgb,var(--fn-color-warning)_80%,black)]" : ""}>{p.available <= 0 ? "Out of stock" : number(p.available)}</span>
                    {p.variantsOut > 0 && p.available > 0 && <div className="text-xs text-slate">{p.variantsOut} variant{p.variantsOut > 1 ? "s" : ""} out</div>}
                  </Td>
                  <Td align="right">
                    {p.priceMin === p.priceMax ? money(p.priceMin) : `${money(p.priceMin)}–${money(p.priceMax)}`}
                    {p.compareAt && <div className="text-xs text-slate line-through">{money(p.compareAt)}</div>}
                  </Td>
                  <Td align="right">
                    {moneyCompact(p.revenue30d)}
                    <div className="text-xs text-slate">{number(p.unitsSold30d)} units</div>
                  </Td>
                  <Td>
                    {p.featuredIn > 0 ? (
                      <span className="inline-flex items-center gap-1.5 text-sm">
                        <FileText className="size-3.5 text-slate" aria-hidden />
                        {p.featuredIn} {p.featuredIn === 1 ? "entry" : "entries"}
                        {p.available <= 10 && <StatusPill tone={p.available <= 0 ? "danger" : "warning"}>{p.available <= 0 ? "Sold out" : "Low"}</StatusPill>}
                      </span>
                    ) : (
                      <span className="text-sm text-slate">Not featured</span>
                    )}
                  </Td>
                </Tr>
              ))}
            </tbody>
          </Table>
        )}
      </Card>
    </>
  );
}
