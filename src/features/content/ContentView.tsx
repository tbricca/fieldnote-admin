"use client";

import { AlertOctagon, AlertTriangle, CalendarDays, ChevronLeft, ChevronRight, ExternalLink, FileText, ImageOff, Timer } from "lucide-react";
import Link from "next/link";
import { useMemo } from "react";
import { contentApi, type ContentRow, type ContentStatus } from "@/lib/contracts";
import { useQuery } from "@/lib/hooks/useQuery";
import { useUrlState } from "@/lib/hooks/useUrlState";
import { useNow } from "@/lib/hooks/useNow";
import { date, relative, shortDate } from "@/lib/format";
import { ContentStatusPill } from "@/components/status";
import { Button, ButtonLink, Card, CardHeader, cn, EmptyState, ErrorState, FilterChip, PageHeader, Segmented, Skeleton, StatusPill } from "@/components/ui/primitives";
import { Table, Td, Th, THead, Tr } from "@/components/ui/table";
import { Drawer } from "@/components/ui/overlay";
import { groupAlertsByProduct } from "./groupAlerts";

const MODEL_LABEL: Record<ContentRow["model"], string> = { page: "Page", "landing-page": "Landing page", "promo-slot": "Promo slot", article: "Article" };
/* Model identity is carried by the text label in every chip; the fill only groups. */
const MODEL_CHIP: Record<ContentRow["model"], string> = {
  page: "bg-sand text-ink",
  "landing-page": "bg-primary text-white",
  "promo-slot": "bg-[color-mix(in_srgb,var(--fn-color-accent)_16%,white)] text-[color-mix(in_srgb,var(--fn-color-accent)_80%,black)]",
  article: "bg-surface-alt text-ink border border-line",
};
const STATUS_FILTERS: (ContentStatus | "all")[] = ["all", "live", "scheduled", "expired", "draft"];
const STATUS_LABEL: Record<ContentStatus | "all", string> = { all: "All", live: "Live", scheduled: "Scheduled", expired: "Ended", draft: "Draft" };

export function ContentView() {
  const url = useUrlState();
  const now = useNow();
  const view = url.get("view") === "list" ? "list" : "calendar";
  const status = (STATUS_FILTERS.includes(url.get("status") as ContentStatus) ? url.get("status") : "all") as ContentStatus | "all";
  const monthOffset = Number(url.get("month") || 0);
  const openId = url.get("entry");
  const data = useQuery("content", () => contentApi.overview());
  const entries = (data.data?.entries ?? []).filter((e) => status === "all" || e.status === status);
  const open = data.data?.entries.find((e) => e.id === openId);

  return (
    <>
      <PageHeader
        title="Content"
        description="Builder Content entries seen from the ops side: what's live, what's coming, and what needs a fix."
        actions={
          <>
            <Segmented
              label="View"
              value={view}
              onChange={(v) => url.set({ view: v === "calendar" ? undefined : v })}
              options={[
                { value: "calendar", label: "Calendar" },
                { value: "list", label: "List" },
              ]}
            />
            <ButtonLink href="https://builder.io/content" external icon={ExternalLink}>
              Open Builder
            </ButtonLink>
          </>
        }
      />

      {data.data && data.data.source !== "builder" && (
        <p className="-mt-3 mb-5 text-xs text-slate">
          {data.data.source === "demo-fallback" ? "Builder Content API didn't respond, so these are the demo entries." : "Showing demo entries. Set NEXT_PUBLIC_CONTENT_SOURCE=builder to read the real Fieldnote space."}
        </p>
      )}

      {data.error ? (
        <Card>
          <ErrorState error={data.error} onRetry={data.refetch} />
        </Card>
      ) : !data.data ? (
        <div className="grid gap-6 xl:grid-cols-3">
          <Skeleton className="h-[520px] xl:col-span-2" />
          <Skeleton className="h-[520px]" />
        </div>
      ) : (
        <div className="grid gap-6 xl:grid-cols-3">
          <div className="xl:col-span-2">
            <div className="mb-3 flex flex-wrap gap-2">
              {STATUS_FILTERS.map((s) => (
                <FilterChip
                  key={s}
                  active={status === s}
                  onClick={() => url.set({ status: s === "all" ? undefined : s })}
                  label={
                    <>
                      {STATUS_LABEL[s]}
                      <span className="ml-1.5 text-xs tabular-nums opacity-70">{s === "all" ? data.data!.entries.length : data.data!.entries.filter((e) => e.status === s).length}</span>
                    </>
                  }
                />
              ))}
            </div>
            {view === "calendar" ? (
              <Calendar entries={entries} now={now} monthOffset={monthOffset} onMonth={(m) => url.set({ month: m || undefined })} onOpen={(id) => url.set({ entry: id })} />
            ) : (
              <EntryList entries={entries} onOpen={(id) => url.set({ entry: id })} />
            )}
          </div>
          <div className="space-y-6">
            <Card>
              <CardHeader title="Promos vs. stock" subtitle="Featured products that are running out." />
              {data.data.stockAlerts.length === 0 ? (
                <p className="text-sm text-slate">All featured products have healthy stock.</p>
              ) : (
                <ul className="space-y-2">
                  {groupAlertsByProduct(data.data.stockAlerts).map((g) => (
                    <li key={g.productId} className="rounded-md border border-line p-3 text-sm">
                      <div className="flex items-start gap-2">
                        {g.severity === "critical" ? <AlertOctagon className="mt-0.5 size-4 shrink-0 text-danger" aria-label="Critical" /> : <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warning" aria-label="Warning" />}
                        <div className="min-w-0">
                          <Link href={`/products/${g.productId}`} className="font-medium text-ink hover:underline">
                            {g.productTitle}
                          </Link>
                          <span className={cn("ml-2 tabular-nums", g.available <= 0 ? "font-medium text-danger" : "text-ink")}>{g.available <= 0 ? "Sold out" : `${g.available} left`}</span>
                          <div className="mt-1 flex flex-wrap gap-1">
                            {g.entries.map((e) => (
                              <button key={e.id} onClick={() => url.set({ entry: e.id })} className="rounded-sm bg-surface-alt px-1.5 py-0.5 text-left text-xs text-slate hover:bg-sand hover:text-ink">
                                {e.name}
                                {e.status === "scheduled" && " (scheduled)"}
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
            <Card>
              <CardHeader title="Content checks" subtitle="Fix these in Builder before they reach customers." />
              {data.data.governance.length === 0 ? (
                <p className="text-sm text-slate">No issues found.</p>
              ) : (
                <ul className="space-y-2">
                  {data.data.governance.map((g) => {
                    const Icon = g.kind === "missing_alt" ? ImageOff : g.kind === "ended_still_published" ? AlertTriangle : Timer;
                    return (
                      <li key={`${g.entryId}-${g.kind}`}>
                        <button onClick={() => url.set({ entry: g.entryId })} className="flex w-full gap-2 rounded-md border border-line p-3 text-left text-sm hover:bg-surface-alt">
                          <Icon className={cn("mt-0.5 size-4 shrink-0", g.kind === "scheduled_soon" ? "text-primary" : "text-warning")} aria-hidden />
                          <span>
                            <span className="font-medium text-ink">{g.entryName}</span>
                            <span className="block text-slate">{g.message}</span>
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </Card>
          </div>
        </div>
      )}

      {open && <EntryDrawer e={open} now={now} onClose={() => url.set({ entry: undefined })} />}
    </>
  );
}

function Calendar({ entries, now, monthOffset, onMonth, onOpen }: { entries: ContentRow[]; now: number; monthOffset: number; onMonth: (m: number) => void; onOpen: (id: string) => void }) {
  const base = now || Date.parse("2026-01-01T12:00:00");
  const { days, label, todayKey } = useMemo(() => {
    const t = new Date(base);
    const first = new Date(t.getFullYear(), t.getMonth() + monthOffset, 1);
    const start = new Date(first);
    start.setDate(1 - first.getDay());
    const days = Array.from({ length: 42 }, (_, i) => {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      return d;
    });
    const k = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
    return { days, label: first.toLocaleDateString("en-US", { month: "long", year: "numeric" }), month: first.getMonth(), todayKey: k(t) };
  }, [base, monthOffset]);
  const monthIndex = new Date(new Date(base).getFullYear(), new Date(base).getMonth() + monthOffset, 1).getMonth();
  const dated = entries.filter((e) => e.startDate);
  const undated = entries.filter((e) => !e.startDate);

  const onDay = (d: Date) => {
    const dayStart = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
    const dayEnd = dayStart + 86400_000;
    return dated.filter((e) => {
      // Entries with no end date show on their start day only ("goes live"),
      // otherwise always-on slots would fill every cell.
      const s = e.startDate ? Date.parse(e.startDate) : -Infinity;
      const en = e.endDate ? Date.parse(e.endDate) : s;
      return s < dayEnd && en >= dayStart;
    });
  };

  return (
    <Card padded={false}>
      <div className="flex items-center justify-between border-b border-line px-4 py-3">
        <h2 className="font-display text-lg font-medium">{label}</h2>
        <div className="flex items-center gap-1">
          <Button size="sm" variant="ghost" icon={ChevronLeft} onClick={() => onMonth(monthOffset - 1)} aria-label="Previous month" />
          <Button size="sm" variant="ghost" onClick={() => onMonth(0)} disabled={monthOffset === 0}>
            Today
          </Button>
          <Button size="sm" variant="ghost" icon={ChevronRight} onClick={() => onMonth(monthOffset + 1)} aria-label="Next month" />
        </div>
      </div>
      <div className="grid grid-cols-7 border-b border-line text-center text-xs font-semibold tracking-wide text-slate uppercase">
        {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
          <div key={d} className="py-2">
            {d}
          </div>
        ))}
      </div>
      <div className="grid grid-cols-7">
        {days.map((d, i) => {
          const list = onDay(d);
          const isToday = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}` === todayKey;
          const inMonth = d.getMonth() === monthIndex;
          return (
            <div key={i} className={cn("min-h-[104px] border-r border-b border-line p-1.5 [&:nth-child(7n)]:border-r-0", !inMonth && "bg-surface-alt/60")}>
              <div className={cn("mb-1 inline-grid size-6 place-items-center rounded-full text-xs tabular-nums", isToday ? "bg-accent font-semibold text-white" : inMonth ? "text-ink" : "text-slate")}>{d.getDate()}</div>
              <div className="space-y-1">
                {list.slice(0, 3).map((e) => (
                  <button key={e.id} onClick={() => onOpen(e.id)} title={`${e.name} (${MODEL_LABEL[e.model]})`} className={cn("block w-full truncate rounded-sm px-1.5 py-0.5 text-left text-[11px] leading-4 font-medium", MODEL_CHIP[e.model], e.status === "expired" && "opacity-60", e.status === "draft" && "border border-dashed")}>
                    {e.name}
                  </button>
                ))}
                {list.length > 3 && <div className="px-1 text-[11px] text-slate">+{list.length - 3} more</div>}
              </div>
            </div>
          );
        })}
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 text-xs text-slate">
        {(Object.keys(MODEL_LABEL) as ContentRow["model"][]).map((m) => (
          <span key={m} className="inline-flex items-center gap-1.5">
            <span className={cn("inline-block h-3 w-5 rounded-sm", MODEL_CHIP[m])} aria-hidden />
            {MODEL_LABEL[m]}
          </span>
        ))}
        {undated.length > 0 && <span className="ml-auto">{undated.length} always-on entries are in the list view</span>}
      </div>
    </Card>
  );
}

function EntryList({ entries, onOpen }: { entries: ContentRow[]; onOpen: (id: string) => void }) {
  if (!entries.length)
    return (
      <Card>
        <EmptyState icon={FileText} title="No entries" body="Nothing matches this filter." />
      </Card>
    );
  const sorted = [...entries].sort((a, b) => (a.startDate ?? "").localeCompare(b.startDate ?? "") * -1);
  return (
    <Card padded={false}>
      <Table>
        <THead>
          <tr>
            <Th>Entry</Th>
            <Th>Model</Th>
            <Th>Market</Th>
            <Th>Dates</Th>
            <Th>Status</Th>
          </tr>
        </THead>
        <tbody>
          {sorted.map((e) => (
            <Tr key={e.id} onClick={() => onOpen(e.id)}>
              <Td>
                <div className="font-medium text-ink">{e.name}</div>
                <div className="text-xs text-slate">{e.slotId ?? e.urlPath}</div>
              </Td>
              <Td className="whitespace-nowrap text-slate">{MODEL_LABEL[e.model]}</Td>
              <Td className="text-slate">{e.locale}</Td>
              <Td className="whitespace-nowrap text-slate">{e.startDate ? `${shortDate(e.startDate)} – ${e.endDate ? shortDate(e.endDate) : "no end"}` : "Always on"}</Td>
              <Td>
                <ContentStatusPill status={e.status} />
              </Td>
            </Tr>
          ))}
        </tbody>
      </Table>
    </Card>
  );
}

function EntryDrawer({ e, now, onClose }: { e: ContentRow; now: number; onClose: () => void }) {
  return (
    <Drawer
      open
      onClose={onClose}
      title={e.name}
      subtitle={`${MODEL_LABEL[e.model]}${e.slotId ? ` · ${e.slotId}` : e.urlPath ? ` · ${e.urlPath}` : ""}`}
      footer={
        <ButtonLink href={e.editorUrl} external variant="primary" icon={ExternalLink}>
          Open in Builder
        </ButtonLink>
      }
    >
      <div className="space-y-5 text-sm">
        <div className="flex flex-wrap gap-2">
          <ContentStatusPill status={e.status} />
          {e.published === "published" && e.status === "expired" && <StatusPill tone="warning">Still published</StatusPill>}
          {e.heroImageAlt === null && e.status !== "draft" && <StatusPill tone="warning">Missing alt text</StatusPill>}
        </div>
        <dl className="grid grid-cols-2 gap-x-4 gap-y-2">
          <dt className="text-slate">Market</dt>
          <dd className="text-right">{e.locale}</dd>
          <dt className="text-slate">Starts</dt>
          <dd className="text-right">{e.startDate ? date(e.startDate) : "Immediately"}</dd>
          <dt className="text-slate">Ends</dt>
          <dd className="text-right">{e.endDate ? `${date(e.endDate)}${now ? ` (${relative(e.endDate, now)})` : ""}` : "No end date"}</dd>
          {e.campaignCode && (
            <>
              <dt className="text-slate">Campaign</dt>
              <dd className="text-right tabular-nums">{e.campaignCode}</dd>
            </>
          )}
          <dt className="text-slate">Last edited</dt>
          <dd className="text-right">
            {date(e.updatedAt)} by {e.updatedBy}
          </dd>
        </dl>
        <section>
          <h3 className="mb-2 font-medium">Featured products</h3>
          {e.featured.length === 0 ? (
            <p className="rounded-md bg-surface-alt p-3 text-slate">This entry doesn&apos;t feature specific products.</p>
          ) : (
            <ul className="divide-y divide-line rounded-md border border-line">
              {e.featured.map((f) => (
                <li key={f.id}>
                  <Link href={`/products/${f.id}`} className="flex items-center justify-between gap-3 px-3 py-2.5 hover:bg-surface-alt">
                    <span className="font-medium text-ink">{f.title}</span>
                    <span className={cn("tabular-nums", f.available <= 0 ? "font-medium text-danger" : f.available <= 10 ? "font-medium" : "text-slate")}>{f.available <= 0 ? "Sold out" : `${f.available} available`}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
        <p className="flex items-start gap-2 rounded-md bg-surface-alt p-3 text-slate">
          <CalendarDays className="mt-0.5 size-4 shrink-0" aria-hidden />
          Dates, targeting and the content itself are edited in Builder. This view is read-only so the two never disagree.
        </p>
      </div>
    </Drawer>
  );
}


