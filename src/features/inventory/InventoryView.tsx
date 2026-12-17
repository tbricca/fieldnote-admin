"use client";

import { Boxes } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { inventoryApi, type InventoryRow, type StockFilter } from "@/lib/contracts";
import { useQuery } from "@/lib/hooks/useQuery";
import { useUrlState } from "@/lib/hooks/useUrlState";
import { Button, Card, cn, EmptyState, ErrorState, PageHeader, Pagination, ProductThumb, SearchInput, Select, StatusPill, Tabs } from "@/components/ui/primitives";
import { Table, TableSkeleton, Td, Th, THead, Tr } from "@/components/ui/table";
import { AdjustDialog } from "./AdjustDialog";

const TABS: StockFilter[] = ["all", "low", "out"];
const TAB_LABEL: Record<StockFilter, string> = { all: "All", low: "Low stock", out: "Out of stock" };
const PAGE = 30;

export function InventoryView() {
  const url = useUrlState();
  const stock = (TABS.includes(url.get("stock") as StockFilter) ? url.get("stock") : "all") as StockFilter;
  const q = url.get("q");
  const locationId = url.get("location") || "loc-reno";
  const page = Number(url.get("page", "1")) || 1;
  const locations = useQuery("locations", () => inventoryApi.locations());
  const list = useQuery(`inventory:${stock}:${q}:${locationId}`, () => inventoryApi.list({ stock, q, locationId }));
  const [adjust, setAdjust] = useState<InventoryRow | null>(null);
  const rows = list.data?.items ?? [];
  const pageRows = rows.slice((page - 1) * PAGE, page * PAGE);

  return (
    <>
      <PageHeader title="Inventory" description="Stock by SKU and location. Committed units are reserved for open orders and can't be adjusted away." />
      <Tabs label="Stock level" value={stock} onChange={(v) => url.set({ stock: v === "all" ? undefined : v })} tabs={TABS.map((t) => ({ value: t, label: TAB_LABEL[t], count: list.data?.counts[t] }))} />
      <div className="mt-4 flex flex-wrap items-end gap-3">
        <SearchInput className="w-full max-w-xs" value={q} onChange={(v) => url.set({ q: v })} placeholder="Product, SKU or variant" />
        <Select
          label="Location"
          hideLabel
          className="w-56"
          value={locationId}
          onChange={(v) => url.set({ location: v === "loc-reno" ? undefined : v })}
          options={[...(locations.data ?? []).map((l) => ({ value: l.id, label: l.name })), { value: "all", label: "All locations" }]}
        />
      </div>
      <Card padded={false} className="mt-4">
        {list.error ? (
          <ErrorState error={list.error} onRetry={list.refetch} />
        ) : !list.data ? (
          <TableSkeleton cols={7} />
        ) : rows.length === 0 ? (
          <EmptyState icon={Boxes} title={stock === "out" ? "Nothing is out of stock here" : stock === "low" ? "Nothing is running low here" : "No SKUs match"} body="Try another location or clear the search." />
        ) : (
          <>
            <Table>
              <THead>
                <tr>
                  <Th>Product</Th>
                  <Th>SKU</Th>
                  <Th>Location</Th>
                  <Th align="right">On hand</Th>
                  <Th align="right">Committed</Th>
                  <Th align="right">Available</Th>
                  <Th align="right">Reorder at</Th>
                  <Th>
                    <span className="sr-only">Actions</span>
                  </Th>
                </tr>
              </THead>
              <tbody>
                {pageRows.map((r) => (
                  <Tr key={`${r.variantId}-${r.locationId}`}>
                    <Td>
                      <div className="flex items-center gap-3">
                        <ProductThumb src={r.imageUrl} alt="" category={r.category} size="sm" />
                        <div>
                          <Link href={`/products/${r.productId}`} className="font-medium text-ink hover:underline">
                            {r.productTitle}
                          </Link>
                          <div className="text-xs text-slate">{r.variantTitle}</div>
                        </div>
                      </div>
                    </Td>
                    <Td className="whitespace-nowrap text-slate tabular-nums">{r.sku}</Td>
                    <Td className="whitespace-nowrap text-slate">{r.locationName}</Td>
                    <Td align="right">{r.onHand}</Td>
                    <Td align="right" className="text-slate">
                      {r.committed}
                    </Td>
                    <Td align="right">
                      <span className={cn("inline-flex items-center justify-end gap-2", r.state === "out" ? "font-medium text-danger" : r.state === "low" ? "font-medium" : "")}>
                        {r.state !== "ok" && <StatusPill tone={r.state === "out" ? "danger" : "warning"}>{r.state === "out" ? "Out" : "Low"}</StatusPill>}
                        {r.available}
                      </span>
                    </Td>
                    <Td align="right" className="text-slate">
                      {r.reorderPoint}
                    </Td>
                    <Td className="text-right">
                      <Button size="sm" onClick={() => setAdjust(r)}>
                        Adjust
                      </Button>
                    </Td>
                  </Tr>
                ))}
              </tbody>
            </Table>
            <div className="border-t border-line">
              <Pagination page={page} pageSize={PAGE} total={rows.length} onPage={(p) => url.set({ page: p })} noun="SKUs" />
            </div>
          </>
        )}
      </Card>
      {adjust && <AdjustDialog row={adjust} onClose={() => setAdjust(null)} />}
    </>
  );
}
