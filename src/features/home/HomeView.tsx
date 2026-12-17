"use client";

import { AlertOctagon, AlertTriangle, ArrowRight, Boxes, CreditCard, Download, ExternalLink, FileText, Receipt, ShieldAlert, Timer, Truck, Undo2, UserCheck } from "lucide-react";
import Link from "next/link";
import { analyticsApi, contentApi, ordersApi, RANGE_LABEL, type RangeKey } from "@/lib/contracts";
import { groupAlertsByProduct } from "@/features/content/groupAlerts";
import { useQuery } from "@/lib/hooks/useQuery";
import { useUrlState } from "@/lib/hooks/useUrlState";
import { useNow } from "@/lib/hooks/useNow";
import { downloadCsv, money, moneyCompact, number, shortDate } from "@/lib/format";
import { CHANNEL_LABEL } from "@/components/status";
import { Button, ButtonLink, Card, CardHeader, cn, ErrorState, PageHeader, ProductThumb, Segmented, Skeleton } from "@/components/ui/primitives";
import { KpiSkeleton, KpiTile } from "@/components/ui/kpi";
import { LineChart, ShareBars } from "@/components/ui/charts";
import { useToast } from "@/components/ui/toast";
import { CURRENT_USER } from "@/lib/contracts";

const RANGES: RangeKey[] = ["today", "7d", "30d", "90d"];

function greeting(now: number) {
  const h = new Date(now || Date.parse("2000-01-01T12:00:00")).getHours();
  return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
}

export function HomeView() {
  const url = useUrlState();
  const range = (RANGES.includes(url.get("range") as RangeKey) ? url.get("range") : "30d") as RangeKey;
  const overview = useQuery(`overview:${range}`, () => analyticsApi.overview(range));
  const tasks = useQuery("tasks", () => analyticsApi.tasks());
  const content = useQuery("content", () => contentApi.overview());
  const toast = useToast();
  const now = useNow();

  const exportOrders = async () => {
    const days = range === "today" ? 1 : parseInt(range, 10);
    const list = await ordersApi.list({ days, pageSize: 100000 });
    downloadCsv(
      `fieldnote-orders-${range}.csv`,
      list.items.map((o) => ({ order: o.name, date: o.createdAt, customer: o.customerName, email: o.customerEmail, channel: o.channel, total: o.total, refunded: o.totalRefunded, payment: o.financialStatus, status: o.displayStatus })),
    );
    toast.show({ tone: "success", message: `Exported ${list.items.length.toLocaleString()} orders` });
  };

  const o = overview.data;
  return (
    <>
      <PageHeader
        title={`${greeting(now)}, ${CURRENT_USER.name.split(" ")[0]}`}
        description="Here's what needs attention and how the store is doing."
        actions={
          <>
            <Segmented label="Date range" value={range} onChange={(v) => url.set({ range: v === "30d" ? undefined : v })} options={RANGES.map((r) => ({ value: r, label: r === "today" ? "Today" : r.toUpperCase().replace("D", "d") }))} />
          </>
        }
      />

      {overview.error ? (
        <Card>
          <ErrorState error={overview.error} onRetry={overview.refetch} />
        </Card>
      ) : (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
          {o
            ? o.kpis.map((k) => (
                <KpiTile
                  key={k.key}
                  label={k.label}
                  value={k.value}
                  previous={k.previous}
                  format={k.format}
                  goodWhen={k.goodWhen}
                  caption={range === "today" ? "vs yesterday" : `vs prior ${range}`}
                  href={k.key === "orders" ? `/orders?days=${range === "today" ? 1 : parseInt(range, 10)}` : undefined}
                />
              ))
            : Array.from({ length: 6 }, (_, i) => <KpiSkeleton key={i} />)}
        </div>
      )}

      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-1">
          <CardHeader title="Needs attention" subtitle="Live counts. Each one opens a filtered list." />
          {tasks.error ? (
            <ErrorState error={tasks.error} onRetry={tasks.refetch} />
          ) : !tasks.data ? (
            <div className="space-y-2">
              {Array.from({ length: 7 }, (_, i) => (
                <Skeleton key={i} className="h-11" />
              ))}
            </div>
          ) : (
            <TaskList t={tasks.data} />
          )}
        </Card>

        <Card className="xl:col-span-2">
          {!o ? (
            <>
              <Skeleton className="h-5 w-40" />
              <Skeleton className="mt-4 h-[240px]" />
            </>
          ) : (
            <LineChart
              header={
                <div>
                  <h2 className="font-display text-lg font-medium">Sales over time</h2>
                  <p className="text-sm text-slate">
                    {money(o.kpis[0].value)} · {RANGE_LABEL[range]}
                  </p>
                </div>
              }
              data={o.sales.map((p) => ({ label: p.label, value: p.value, previous: p.previous }))}
              partialLast={o.partialLast}
              formatValue={moneyCompact}
              currentLabel={range === "today" ? "Today" : "This period"}
              previousLabel={range === "today" ? "Yesterday" : "Previous period"}
              formatLabel={(l) => (o.bucket === "hour" ? new Date(l).toLocaleTimeString("en-US", { hour: "numeric" }) : shortDate(`${l}T12:00:00`))}
              formatTooltipLabel={(l) => (o.bucket === "hour" ? new Date(l).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }) : o.bucket === "week" ? `Week of ${shortDate(`${l}T12:00:00`)}` : new Date(`${l}T12:00:00`).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" }))}
            />
          )}
        </Card>
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        <Card>
          <CardHeader title="Promos vs. stock" subtitle="Products featured in Builder content that are running low." action={<Link href="/content" className="text-sm font-medium text-primary hover:underline">Content</Link>} />
          {content.error ? (
            <ErrorState error={content.error} onRetry={content.refetch} />
          ) : !content.data ? (
            <Skeleton className="h-40" />
          ) : content.data.stockAlerts.length === 0 ? (
            <p className="py-6 text-center text-sm text-slate">Every featured product has healthy stock.</p>
          ) : (
            <ul className="space-y-2">
              {groupAlertsByProduct(content.data.stockAlerts).slice(0, 4).map((g) => (
                <li key={g.productId}>
                  <Link href={`/products/${g.productId}`} className="flex items-start gap-3 rounded-md border border-line p-3 transition-colors hover:bg-surface-alt">
                    {g.severity === "critical" ? <AlertOctagon className="mt-0.5 size-4 shrink-0 text-danger" aria-label="Critical" /> : <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warning" aria-label="Warning" />}
                    <span className="min-w-0 text-sm">
                      <span className="font-medium text-ink">{g.productTitle}</span>
                      <span className={cn("ml-2 font-medium tabular-nums", g.available <= 0 ? "text-danger" : "text-ink")}>{g.available <= 0 ? "Sold out" : `${g.available} left`}</span>
                      <span className="block text-slate">
                        Featured in {g.entries.length === 1 ? `“${g.entries[0].name}”` : `${g.entries.length} entries: ${g.entries.map((e) => e.name).join(", ")}`}
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card>
          <CardHeader title="Sales by channel" subtitle={RANGE_LABEL[range]} />
          {!o ? (
            <Skeleton className="h-40" />
          ) : (
            <ShareBars items={o.byChannel.map((c) => ({ label: CHANNEL_LABEL[c.channel], value: c.sales, sub: `${number(c.orders)} orders` }))} format={moneyCompact} />
          )}
        </Card>

        <Card>
          <CardHeader title="Top products" subtitle={RANGE_LABEL[range]} action={<Link href="/products" className="text-sm font-medium text-primary hover:underline">All products</Link>} />
          {!o ? (
            <Skeleton className="h-40" />
          ) : o.topProducts.length === 0 ? (
            <p className="py-6 text-center text-sm text-slate">No sales yet in this period.</p>
          ) : (
            <ol className="space-y-2.5">
              {o.topProducts.map((p, i) => (
                <li key={p.productId}>
                  <Link href={`/products/${p.productId}`} className="flex items-center gap-3 rounded-md hover:bg-surface-alt">
                    <span className="w-4 text-right text-xs text-slate tabular-nums">{i + 1}</span>
                    <ProductThumb src={p.imageUrl} alt="" size="sm" />
                    <span className="min-w-0 flex-1 truncate text-sm font-medium text-ink">{p.title}</span>
                    <span className="text-right text-sm tabular-nums">
                      {moneyCompact(p.revenue)}
                      <span className="block text-xs text-slate">{number(p.units)} units</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ol>
          )}
        </Card>
      </div>

      <div className="mt-6 flex flex-wrap items-center gap-2">
        <span className="mr-1 text-sm text-slate">Quick actions</span>
        <Button size="sm" icon={Download} onClick={exportOrders}>
          Export orders ({RANGE_LABEL[range].toLowerCase()})
        </Button>
        <ButtonLink size="sm" href="/content" icon={FileText}>
          Content calendar
        </ButtonLink>
        <ButtonLink size="sm" href="https://builder.io/content" external icon={ExternalLink}>
          Open Builder Visual Editor
        </ButtonLink>
      </div>
    </>
  );
}

function TaskList({ t }: { t: NonNullable<ReturnType<typeof useQuery<Awaited<ReturnType<typeof analyticsApi.tasks>>>>["data"]> }) {
  const rows = [
    { label: "Orders to fulfill", count: t.toFulfill, href: "/orders?tab=unfulfilled", icon: Truck, urgent: false },
    { label: "Past 48h fulfillment SLA", count: t.pastSla, href: "/orders?tab=unfulfilled&sla=1", icon: Timer, urgent: true },
    { label: "Failed payments", count: t.failedPayments, href: "/orders?tab=awaiting_payment&failed=1", icon: CreditCard, urgent: true },
    { label: "High-risk orders to review", count: t.highRisk, href: "/orders?tab=unfulfilled&risk=high", icon: ShieldAlert, urgent: true },
    { label: "Return requests", count: t.returnRequests, href: "/returns?tab=requested", icon: Undo2, urgent: false },
    { label: "Pro invoices awaiting payment", count: t.invoicesDue, href: "/orders?tab=awaiting_payment&channel=pro", icon: Receipt, urgent: false },
    { label: "Low-stock SKUs", count: t.lowStockSkus, href: "/inventory?stock=low", icon: Boxes, urgent: false },
    { label: "Customers pending verification", count: t.pendingVerification, href: "/customers?tab=pending", icon: UserCheck, urgent: false },
  ].filter((r) => r.count > 0);
  if (!rows.length) return <p className="py-8 text-center text-sm text-slate">All caught up.</p>;
  return (
    <ul className="-mx-2">
      {rows.map((r) => (
        <li key={r.label}>
          <Link href={r.href} className="group flex items-center gap-3 rounded-md px-2 py-2.5 transition-colors hover:bg-surface-alt">
            <r.icon className={cn("size-4 shrink-0", r.urgent ? "text-accent" : "text-slate")} aria-hidden />
            <span className="flex-1 text-sm text-ink">{r.label}</span>
            <span className={cn("min-w-8 rounded-full px-2 py-0.5 text-center text-xs font-semibold tabular-nums", r.urgent ? "bg-[color-mix(in_srgb,var(--fn-color-accent)_14%,white)] text-[color-mix(in_srgb,var(--fn-color-accent)_85%,black)]" : "bg-surface-alt text-ink")}>
              {r.count.toLocaleString()}
            </span>
            <ArrowRight className="size-4 text-slate opacity-0 transition-opacity group-hover:opacity-100" aria-hidden />
          </Link>
        </li>
      ))}
    </ul>
  );
}
