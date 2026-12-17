"use client";

import { AlertOctagon, AlertTriangle, ArrowLeft, ExternalLink, SlidersHorizontal } from "lucide-react";
import Link from "next/link";
import { use, useState } from "react";
import { productsApi, type InventoryRow } from "@/lib/contracts";
import { useQuery } from "@/lib/hooks/useQuery";
import { date, money, moneyCompact, number, shortDate } from "@/lib/format";
import { ContentStatusPill } from "@/components/status";
import { ButtonLink, Card, CardHeader, cn, ErrorState, PageHeader, ProductThumb, Skeleton, StatusPill, Tag } from "@/components/ui/primitives";
import { KpiTile } from "@/components/ui/kpi";
import { BarChart } from "@/components/ui/charts";
import { AdjustDialog } from "@/features/inventory/AdjustDialog";
import { CONTENT_MODEL_LABEL } from "@/features/content/groupAlerts";

export function ProductDetailView({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const detail = useQuery(`product:${id}`, () => productsApi.get(id));
  const [adjust, setAdjust] = useState<InventoryRow | null>(null);

  if (detail.error)
    return (
      <Card>
        <ErrorState error={detail.error} onRetry={detail.refetch} />
      </Card>
    );
  if (!detail.data)
    return (
      <div>
        <Skeleton className="h-10 w-72" />
        <Skeleton className="mt-6 h-28" />
        <Skeleton className="mt-6 h-72" />
      </div>
    );

  const { product: p, levels, locations, featuredIn, unitsSold30d, revenue30d, dailyUnits } = detail.data;
  const avail = (variantId: string, locationId: string) => {
    const l = levels.find((x) => x.variantId === variantId && x.locationId === locationId);
    return l ? l.onHand - l.committed : 0;
  };
  const total = levels.reduce((s, l) => s + l.onHand - l.committed, 0);
  const activeFeatures = featuredIn.filter((e) => e.status === "live" || e.status === "scheduled");
  const days = dailyUnits.map((d) => ({ label: d.date, value: d.units }));

  return (
    <>
      <Link href="/products" className="mb-3 inline-flex items-center gap-1 text-sm text-slate hover:text-ink">
        <ArrowLeft className="size-4" aria-hidden />
        Products
      </Link>
      <div className="mb-6 flex flex-wrap items-start gap-4">
        <ProductThumb src={p.imageUrl} alt={p.imageAlt} category={p.category} size="lg" />
        <div className="min-w-0 flex-1">
          <PageHeader
            title={p.title}
            badge={
              <span className="flex flex-wrap gap-1.5">
                <StatusPill tone={p.status === "active" ? "success" : "neutral"}>{p.status === "active" ? "Active" : "Draft"}</StatusPill>
                {p.badges.map((b) => (
                  <Tag key={b} tone="sand">
                    {b}
                  </Tag>
                ))}
              </span>
            }
            description={`${p.category} · ${p.variants.length} variants · ${p.description}`}
          />
        </div>
      </div>

      {activeFeatures.length > 0 && total <= 10 && (
        <div role="status" className={cn("mb-6 flex gap-3 rounded-md border px-4 py-3 text-sm", total <= 0 ? "border-[color-mix(in_srgb,var(--fn-color-danger)_30%,transparent)] bg-[color-mix(in_srgb,var(--fn-color-danger)_6%,white)]" : "border-[color-mix(in_srgb,var(--fn-color-warning)_35%,transparent)] bg-[color-mix(in_srgb,var(--fn-color-warning)_8%,white)]")}>
          {total <= 0 ? <AlertOctagon className="mt-0.5 size-4 shrink-0 text-danger" aria-hidden /> : <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden />}
          <div>
            <div className="font-medium text-ink">{total <= 0 ? "Sold out, but still featured in Builder content" : `Only ${total} left, and it's featured in Builder content`}</div>
            <div className="mt-0.5 text-ink/80">
              {activeFeatures.map((e) => e.name).join(", ")}. Restock, or ask the content team to swap the product or end the promo early.
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <KpiTile label="Units sold, 30 days" value={unitsSold30d} format="number" caption="all channels" />
        <KpiTile label="Revenue, 30 days" value={revenue30d} format="money" caption="after discounts" />
        <KpiTile label="Available now" value={total} format="number" caption={`across ${locations.length} locations`} />
        <KpiTile label="Featured in Builder" value={activeFeatures.length} format="number" caption="live or scheduled entries" />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        <Card padded={false} className="xl:col-span-2">
          <div className="flex items-center justify-between px-5 pt-5 pb-3">
            <div>
              <h2 className="font-display text-lg font-medium">Stock by variant</h2>
              <p className="text-sm text-slate">Available = on hand minus committed to open orders.</p>
            </div>
            <ButtonLink size="sm" href={`/inventory?q=${encodeURIComponent(p.title)}`} icon={SlidersHorizontal}>
              Open in inventory
            </ButtonLink>
          </div>
          <div className="relative overflow-x-auto">
            <table className="w-full min-w-[640px] text-sm">
              <thead className="border-y border-line bg-surface-alt/60 text-left text-xs font-semibold tracking-wide text-slate uppercase">
                <tr>
                  <th className="px-5 py-2.5">Variant</th>
                  <th className="px-3 py-2.5 text-right">Price</th>
                  {locations.map((l) => (
                    <th key={l.id} className="px-3 py-2.5 text-right whitespace-nowrap">
                      {l.name.replace(" store", "").replace(" warehouse", "")}
                    </th>
                  ))}
                  <th className="px-5 py-2.5 text-right">Total</th>
                </tr>
              </thead>
              <tbody>
                {p.variants.map((v) => {
                  const t = locations.reduce((s, l) => s + avail(v.id, l.id), 0);
                  return (
                    <tr key={v.id} className="border-b border-line last:border-0">
                      <td className="px-5 py-2.5">
                        <div className="font-medium">{v.title}</div>
                        <div className="text-xs text-slate">{v.sku}</div>
                      </td>
                      <td className="px-3 py-2.5 text-right tabular-nums">{money(v.price)}</td>
                      {locations.map((l) => {
                        const a = avail(v.id, l.id);
                        const level = levels.find((x) => x.variantId === v.id && x.locationId === l.id)!;
                        return (
                          <td key={l.id} className="px-3 py-2.5 text-right tabular-nums">
                            <button
                              onClick={() =>
                                setAdjust({
                                  variantId: v.id,
                                  productId: p.id,
                                  productTitle: p.title,
                                  imageUrl: p.imageUrl,
                                  category: p.category,
                                  sku: v.sku,
                                  variantTitle: v.title,
                                  locationId: l.id,
                                  locationName: l.name,
                                  onHand: level.onHand,
                                  committed: level.committed,
                                  available: a,
                                  reorderPoint: level.reorderPoint,
                                  state: a <= 0 ? "out" : a <= level.reorderPoint ? "low" : "ok",
                                })
                              }
                              className={cn("rounded-sm px-1.5 py-0.5 hover:bg-surface-alt", a <= 0 ? "text-danger" : a <= level.reorderPoint ? "font-medium text-[color-mix(in_srgb,var(--fn-color-warning)_80%,black)]" : "text-ink")}
                              aria-label={`Adjust ${v.sku} at ${l.name}, ${a} available`}
                            >
                              {a}
                            </button>
                          </td>
                        );
                      })}
                      <td className={cn("px-5 py-2.5 text-right font-medium tabular-nums", t <= 0 && "text-danger")}>{t}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>

        <Card>
          <CardHeader title="Featured in Builder content" subtitle="Where marketing is promoting this product." />
          {featuredIn.length === 0 ? (
            <p className="py-4 text-sm text-slate">Not featured in any entry.</p>
          ) : (
            <ul className="space-y-2">
              {featuredIn.map((e) => (
                <li key={e.id} className="rounded-md border border-line p-3 text-sm">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-medium text-ink">{e.name}</div>
                      <div className="text-xs text-slate">
                        {CONTENT_MODEL_LABEL[e.model]}
                        {e.slotId ? ` · ${e.slotId}` : e.urlPath ? ` · ${e.urlPath}` : ""} · {e.locale}
                      </div>
                    </div>
                    <ContentStatusPill status={e.status} />
                  </div>
                  <div className="mt-2 flex items-center justify-between text-xs text-slate">
                    <span>{e.startDate ? `${shortDate(e.startDate)} – ${e.endDate ? shortDate(e.endDate) : "no end"}` : "Always on"}</span>
                    <a href={`https://builder.io/content/${e.id}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-medium text-primary hover:underline">
                      Open in Builder <ExternalLink className="size-3" aria-hidden />
                    </a>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <Card className="mt-6">
        <BarChart
          header={
            <div>
              <h2 className="font-display text-lg font-medium">Units sold per day</h2>
              <p className="text-sm text-slate">
                {number(unitsSold30d)} units · {moneyCompact(revenue30d)} in the last 30 days
              </p>
            </div>
          }
          data={days}
          valueLabel="Units"
          formatLabel={(l) => shortDate(`${l}T12:00:00`)}
          formatTooltipLabel={(l) => date(`${l}T12:00:00`)}
        />
      </Card>

      {adjust && <AdjustDialog row={adjust} onClose={() => setAdjust(null)} />}
    </>
  );
}
