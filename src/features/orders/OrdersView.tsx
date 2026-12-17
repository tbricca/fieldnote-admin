"use client";

import { AlertTriangle, Download, PackageCheck, ShoppingBag, Tag as TagIcon, Timer } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ordersApi, type Channel, type FinancialStatus, type OrderTab } from "@/lib/contracts";
import { useMutation, useQuery } from "@/lib/hooks/useQuery";
import { useUrlState } from "@/lib/hooks/useUrlState";
import { useNow } from "@/lib/hooks/useNow";
import { downloadCsv, money, relative, shortDate, time } from "@/lib/format";
import { CHANNEL_LABEL, OrderStatusPill, PaymentPill } from "@/components/status";
import { Button, ButtonLink, Card, Checkbox, EmptyState, ErrorState, FilterChip, Input, PageHeader, Pagination, SearchInput, Tabs } from "@/components/ui/primitives";
import { nextSort, Table, TableSkeleton, Td, Th, THead, Tr } from "@/components/ui/table";
import { ConfirmDialog, Dialog } from "@/components/ui/overlay";
import { useToast } from "@/components/ui/toast";

const TABS: OrderTab[] = ["all", "unfulfilled", "awaiting_payment", "fulfilled", "delivered", "cancelled"];
const TAB_LABEL: Record<OrderTab, string> = { all: "All", unfulfilled: "Unfulfilled", awaiting_payment: "Awaiting payment", fulfilled: "Shipped", delivered: "Delivered", cancelled: "Cancelled" };
const CHANNELS: Channel[] = ["web", "store", "pro"];
const PAYMENTS: { value: FinancialStatus; label: string }[] = [
  { value: "paid", label: "Paid" },
  { value: "pending", label: "Pending" },
  { value: "partially_refunded", label: "Partially refunded" },
  { value: "refunded", label: "Refunded" },
];
const DAY_OPTIONS = [1, 7, 30, 90];

export function OrdersView() {
  const url = useUrlState();
  const router = useRouter();
  const toast = useToast();
  const now = useNow();
  const tab = (TABS.includes(url.get("tab") as OrderTab) ? url.get("tab") : "all") as OrderTab;
  const q = url.get("q");
  const channel = url.getList("channel") as Channel[];
  const payment = url.getList("payment") as FinancialStatus[];
  const sla = url.get("sla") === "1";
  const failed = url.get("failed") === "1";
  const risk = url.get("risk") === "high" ? ("high" as const) : undefined;
  const days = Number(url.get("days")) || undefined;
  const sort = url.get("sort", "date");
  const dir = (url.get("dir", "desc") as "asc" | "desc") || "desc";
  const page = Number(url.get("page", "1")) || 1;

  const query = { tab, q, channel, payment, sla, failed, risk, days, sort: sort as never, dir, page };
  const list = useQuery(`orders:${JSON.stringify(query)}`, () => ordersApi.list(query));
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [confirmFulfill, setConfirmFulfill] = useState(false);
  const [tagOpen, setTagOpen] = useState(false);
  const [tag, setTag] = useState("");
  const bulkFulfill = useMutation(ordersApi.bulkFulfill);
  const addTag = useMutation(ordersApi.addTag);

  const rows = list.data?.items ?? [];
  const allOnPage = rows.length > 0 && rows.every((r) => selected.has(r.id));
  const toggle = (id: string, on: boolean) =>
    setSelected((s) => {
      const n = new Set(s);
      if (on) n.add(id);
      else n.delete(id);
      return n;
    });

  const toggleIn = <T extends string>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
  const activeFilters = channel.length + payment.length + (sla ? 1 : 0) + (failed ? 1 : 0) + (risk ? 1 : 0) + (days ? 1 : 0);

  const doBulkFulfill = async () => {
    const r = await bulkFulfill.mutate([...selected]);
    setConfirmFulfill(false);
    setSelected(new Set());
    toast.show({ tone: "success", message: `Marked ${r.fulfilled} order${r.fulfilled === 1 ? "" : "s"} as fulfilled${r.skipped ? ` · ${r.skipped} skipped (already shipped, cancelled or unpaid)` : ""}` });
  };

  const doTag = async () => {
    if (!tag.trim()) return;
    await addTag.mutate([...selected], tag.trim());
    toast.show({ tone: "success", message: `Tagged ${selected.size} order${selected.size === 1 ? "" : "s"} "${tag.trim()}"` });
    setTagOpen(false);
    setTag("");
    setSelected(new Set());
  };

  const exportCsv = async (onlySelected: boolean) => {
    const all = await ordersApi.list({ ...query, page: 1, pageSize: 100000 });
    const items = onlySelected ? all.items.filter((r) => selected.has(r.id)) : all.items;
    downloadCsv(
      `fieldnote-orders-${tab}.csv`,
      items.map((o) => ({ order: o.name, date: o.createdAt, customer: o.customerName, email: o.customerEmail, channel: o.channel, items: o.units, total: o.total, refunded: o.totalRefunded, payment: o.financialStatus, status: o.displayStatus, tags: o.tags.join(" ") })),
    );
    toast.show({ tone: "success", message: `Exported ${items.length.toLocaleString()} orders` });
  };

  return (
    <>
      <PageHeader
        title="Orders"
        description="Every order from the online store, Pro trade portal and retail stores."
        actions={
          <>
            <Button icon={Download} onClick={() => exportCsv(false)}>
              Export
            </Button>
            <ButtonLink href="/returns" icon={ShoppingBag}>
              Returns
            </ButtonLink>
          </>
        }
      />

      <Tabs
        label="Order status"
        value={tab}
        onChange={(v) => {
          setSelected(new Set());
          url.set({ tab: v === "all" ? undefined : v });
        }}
        tabs={TABS.map((t) => ({ value: t, label: TAB_LABEL[t], count: list.data?.counts[t] }))}
      />

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <SearchInput className="w-full max-w-[240px]" value={q} onChange={(v) => url.set({ q: v })} placeholder="Order #, customer, email" />
        {CHANNELS.map((c) => (
          <FilterChip key={c} label={CHANNEL_LABEL[c]} active={channel.includes(c)} onClick={() => url.set({ channel: toggleIn(channel, c) })} />
        ))}
        <span className="mx-1 h-5 w-px bg-line" aria-hidden />
        {PAYMENTS.map((p) => (
          <FilterChip key={p.value} label={p.label} active={payment.includes(p.value)} onClick={() => url.set({ payment: toggleIn(payment, p.value) })} />
        ))}
        <span className="mx-1 h-5 w-px bg-line" aria-hidden />
        <select
          aria-label="Date range"
          value={days ?? ""}
          onChange={(e) => url.set({ days: e.target.value || undefined })}
          className="h-8 rounded-full border border-line bg-surface px-3 text-sm text-slate"
        >
          <option value="">Any date</option>
          {DAY_OPTIONS.map((d) => (
            <option key={d} value={d}>
              {d === 1 ? "Last 24 hours" : `Last ${d} days`}
            </option>
          ))}
        </select>
      </div>

      {(sla || failed || risk || activeFilters > 0) && (
        <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
          <span className="text-slate">Filtered by</span>
          {sla && <FilterChip active label={<span className="inline-flex items-center gap-1"><Timer className="size-3.5" />Past 48h SLA</span>} onRemove={() => url.set({ sla: undefined })} />}
          {failed && <FilterChip active label="Payment failed" onRemove={() => url.set({ failed: undefined })} />}
          {risk && <FilterChip active label="High risk" onRemove={() => url.set({ risk: undefined })} />}
          {days && <FilterChip active label={days === 1 ? "Last 24 hours" : `Last ${days} days`} onRemove={() => url.set({ days: undefined })} />}
          {channel.map((c) => (
            <FilterChip key={c} active label={CHANNEL_LABEL[c]} onRemove={() => url.set({ channel: channel.filter((x) => x !== c) })} />
          ))}
          {payment.map((p) => (
            <FilterChip key={p} active label={PAYMENTS.find((x) => x.value === p)?.label ?? p} onRemove={() => url.set({ payment: payment.filter((x) => x !== p) })} />
          ))}
          <button className="ml-1 text-sm font-medium text-primary hover:underline" onClick={() => url.set({ channel: undefined, payment: undefined, sla: undefined, failed: undefined, risk: undefined, days: undefined })}>
            Clear all
          </button>
        </div>
      )}

      {selected.size > 0 && (
        <div className="mt-4 flex flex-wrap items-center gap-2 rounded-md border border-line bg-surface px-3 py-2">
          <span className="text-sm font-medium">{selected.size} selected</span>
          <Button size="sm" variant="primary" icon={PackageCheck} onClick={() => setConfirmFulfill(true)}>
            Mark as fulfilled
          </Button>
          <Button size="sm" icon={TagIcon} onClick={() => setTagOpen(true)}>
            Add tag
          </Button>
          <Button size="sm" icon={Download} onClick={() => exportCsv(true)}>
            Export selected
          </Button>
          <button className="ml-auto text-sm text-slate hover:text-ink" onClick={() => setSelected(new Set())}>
            Clear selection
          </button>
        </div>
      )}

      <Card padded={false} className="mt-4">
        {list.error ? (
          <ErrorState error={list.error} onRetry={list.refetch} />
        ) : !list.data ? (
          <TableSkeleton cols={7} />
        ) : rows.length === 0 ? (
          <EmptyState
            icon={ShoppingBag}
            title={tab === "unfulfilled" && !q ? "Nothing left to fulfill" : "No orders match"}
            body={q ? `No orders match "${q}".` : "Try another tab or clear the filters."}
            action={activeFilters || q ? <Button size="sm" onClick={() => url.set({ q: undefined, channel: undefined, payment: undefined, sla: undefined, failed: undefined, risk: undefined, days: undefined })}>Clear filters</Button> : undefined}
          />
        ) : (
          <>
            <Table>
              <THead>
                <tr>
                  <Th className="w-10">
                    <Checkbox label="Select all on this page" checked={allOnPage} indeterminate={!allOnPage && rows.some((r) => selected.has(r.id))} onChange={(on) => rows.forEach((r) => toggle(r.id, on))} />
                  </Th>
                  <Th sortKey="date" sort={sort} dir={dir} onSort={(k) => url.set(nextSort({ sort, dir }, k))}>
                    Order
                  </Th>
                  <Th>Date</Th>
                  <Th sortKey="customer" sort={sort} dir={dir} onSort={(k) => url.set(nextSort({ sort, dir }, k))}>
                    Customer
                  </Th>
                  <Th>Channel</Th>
                  <Th align="right" sortKey="total" sort={sort} dir={dir} onSort={(k) => url.set(nextSort({ sort, dir }, k))}>
                    Total
                  </Th>
                  <Th>Payment</Th>
                  <Th>Fulfillment</Th>
                  <Th align="right">Items</Th>
                </tr>
              </THead>
              <tbody>
                {rows.map((o) => (
                  <Tr key={o.id} onClick={() => router.push(`/orders/${o.id}`)} selected={selected.has(o.id)}>
                    <Td>
                      <Checkbox label={`Select order ${o.name}`} checked={selected.has(o.id)} onChange={(on) => toggle(o.id, on)} />
                    </Td>
                    <Td className="font-medium whitespace-nowrap text-ink">
                      <span className="inline-flex items-center gap-1.5">
                        {o.name}
                        {o.riskLevel === "high" && <AlertTriangle className="size-3.5 text-danger" aria-label="High risk" />}
                      </span>
                      {o.tags.filter((t) => t !== "trade").length > 0 && <div className="text-xs font-normal text-slate">{o.tags.filter((t) => t !== "trade").join(", ")}</div>}
                    </Td>
                    <Td className="whitespace-nowrap text-slate">
                      {now - new Date(o.createdAt).getTime() < 86400_000 ? relative(o.createdAt, now) : `${shortDate(o.createdAt)}, ${time(o.createdAt)}`}
                    </Td>
                    <Td>
                      <div className="whitespace-nowrap text-ink">{o.customerName}</div>
                    </Td>
                    <Td className="whitespace-nowrap text-slate">{CHANNEL_LABEL[o.channel]}</Td>
                    <Td align="right">
                      {money(o.total)}
                      {o.totalRefunded > 0 && <div className="text-xs text-slate">−{money(o.totalRefunded)}</div>}
                    </Td>
                    <Td>
                      <PaymentPill status={o.financialStatus} channel={o.channel} failed={o.failedPayment} />
                    </Td>
                    <Td>
                      <span className="inline-flex items-center gap-1.5">
                        <OrderStatusPill status={o.displayStatus === "awaiting_payment" ? "unfulfilled" : o.displayStatus} />
                        {o.pastSla && <span className="text-xs font-medium text-danger">Past SLA</span>}
                      </span>
                    </Td>
                    <Td align="right">{o.units}</Td>
                  </Tr>
                ))}
              </tbody>
            </Table>
            <div className="border-t border-line">
              <Pagination page={list.data.page} pageSize={list.data.pageSize} total={list.data.total} onPage={(p) => url.set({ page: p })} noun="orders" />
            </div>
          </>
        )}
      </Card>

      <ConfirmDialog
        open={confirmFulfill}
        onClose={() => setConfirmFulfill(false)}
        onConfirm={doBulkFulfill}
        pending={bulkFulfill.pending}
        tone="primary"
        title={`Mark ${selected.size} order${selected.size === 1 ? "" : "s"} as fulfilled?`}
        body="Ships from Reno warehouse with no tracking number, and customers won't be notified. Orders that are already shipped, cancelled or unpaid are skipped."
        confirmLabel="Mark as fulfilled"
      />

      <Dialog
        open={tagOpen}
        onClose={() => setTagOpen(false)}
        title={`Tag ${selected.size} order${selected.size === 1 ? "" : "s"}`}
        size="sm"
        footer={
          <>
            <Button onClick={() => setTagOpen(false)}>Cancel</Button>
            <Button variant="primary" disabled={!tag.trim()} loading={addTag.pending} onClick={doTag}>
              Add tag
            </Button>
          </>
        }
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            doTag();
          }}
        >
          <Input label="Tag" value={tag} onChange={(e) => setTag(e.target.value)} placeholder="e.g. gift-wrap, vip, backorder" />
        </form>
      </Dialog>
    </>
  );
}
