"use client";

import { Check, Download, MailCheck, UserX, Users } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { customersApi, type CustomerRow, type CustomerTab } from "@/lib/contracts";
import { useMutation, useQuery } from "@/lib/hooks/useQuery";
import { useUrlState } from "@/lib/hooks/useUrlState";
import { useNow } from "@/lib/hooks/useNow";
import { date, downloadCsv, money, relative, shortDate } from "@/lib/format";
import { CustomerStatusPill, OrderStatusPill } from "@/components/status";
import { Avatar, Button, Card, Checkbox, EmptyState, ErrorState, PageHeader, Pagination, SearchInput, Skeleton, Tabs, Tag } from "@/components/ui/primitives";
import { nextSort, Table, TableSkeleton, Td, Th, THead, Tr } from "@/components/ui/table";
import { KpiSkeleton, KpiTile } from "@/components/ui/kpi";
import { BarChart } from "@/components/ui/charts";
import { ConfirmDialog, Drawer } from "@/components/ui/overlay";
import { useToast } from "@/components/ui/toast";

const TABS: CustomerTab[] = ["all", "active", "inactive", "pending", "pro"];
const TAB_LABEL: Record<CustomerTab, string> = { all: "All", active: "Active", inactive: "Inactive", pending: "Pending", pro: "Pro" };
const TIER_LABEL = { basic: "Basic", trail: "Trail", summit: "Summit" };

export function CustomersView() {
  const url = useUrlState();
  const tab = (TABS.includes(url.get("tab") as CustomerTab) ? url.get("tab") : "all") as CustomerTab;
  const q = url.get("q");
  const sort = url.get("sort", "created");
  const dir = (url.get("dir", "desc") as "asc" | "desc") || "desc";
  const page = Number(url.get("page", "1")) || 1;
  const openId = url.get("customer");
  const toast = useToast();

  const summary = useQuery("customers:summary", () => customersApi.summary(30));
  const list = useQuery(`customers:${tab}:${q}:${sort}:${dir}:${page}`, () => customersApi.list({ tab, q, sort: sort as never, dir, page }));
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [confirm, setConfirm] = useState<{ ids: string[]; names: string } | null>(null);
  const setStatus = useMutation(customersApi.setStatus);
  const resend = useMutation(customersApi.resendVerification);

  const rows = list.data?.items ?? [];
  const allOnPage = rows.length > 0 && rows.every((r) => selected.has(r.id));
  const someOnPage = rows.some((r) => selected.has(r.id));

  const toggle = (id: string, on: boolean) =>
    setSelected((s) => {
      const n = new Set(s);
      if (on) n.add(id);
      else n.delete(id);
      return n;
    });

  const doDeactivate = async () => {
    if (!confirm) return;
    const { changed } = await setStatus.mutate(confirm.ids, "inactive");
    setConfirm(null);
    setSelected(new Set());
    toast.show({
      tone: "success",
      message: `Deactivated ${changed.length} customer${changed.length === 1 ? "" : "s"}`,
      action: changed.length ? { label: "Undo", onClick: () => customersApi.restoreStatus(changed).then(() => toast.show({ tone: "success", message: "Restored" })) } : undefined,
    });
  };

  const reactivate = async (ids: string[]) => {
    const { changed } = await setStatus.mutate(ids, "active");
    setSelected(new Set());
    toast.show({ tone: "success", message: `Reactivated ${changed.length} customer${changed.length === 1 ? "" : "s"}` });
  };

  const onResend = async (row: { id: string; email: string }) => {
    await resend.mutate(row.id);
    toast.show({ tone: "success", message: `Verification email sent to ${row.email}` });
  };

  const exportRows = async (onlySelected: boolean) => {
    const all = await customersApi.list({ tab, q, pageSize: 100000 });
    const items = onlySelected ? all.items.filter((r) => selected.has(r.id)) : all.items;
    downloadCsv(
      `fieldnote-customers-${tab}.csv`,
      items.map((r) => ({ id: r.id, name: r.name, email: r.email, status: r.status, tier: r.tier, verified: r.verified, pro: r.isPro, company: r.company, orders: r.orderCount, spend: r.spend, created: r.createdAt, last_login: r.lastLoginAt })),
    );
    toast.show({ tone: "success", message: `Exported ${items.length.toLocaleString()} customers` });
  };

  const s = summary.data;
  const selectedIds = [...selected];
  return (
    <>
      <PageHeader
        title="Customers"
        description="Review customer accounts, manage access, and resend identity verification."
        actions={
          <Button icon={Download} onClick={() => exportRows(false)}>
            Export CSV
          </Button>
        }
      />

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {s ? (
          <>
            <KpiTile label="Total customers" value={s.total} previous={s.totalPrev} format="number" caption="vs 30 days ago" href="/customers" />
            <KpiTile label="Active" value={s.active} previous={s.activePrev} format="number" caption={`${Math.round((s.active / s.total) * 100)}% of all customers`} href="/customers?tab=active" />
            <KpiTile label="Pending verification" value={s.pending} format="number" caption="Waiting on identity check" href="/customers?tab=pending" />
            <KpiTile label="New in last 30 days" value={s.newThisPeriod} previous={s.newPrevPeriod} format="number" caption="vs prior 30 days" />
          </>
        ) : (
          Array.from({ length: 4 }, (_, i) => <KpiSkeleton key={i} />)
        )}
      </div>

      <Card className="mt-6">
        {!s ? (
          <Skeleton className="h-[220px]" />
        ) : (
          <BarChart
            header={
              <div>
                <h2 className="font-display text-lg font-medium">Signups, last 30 days</h2>
                <p className="text-sm text-slate">{s.newThisPeriod} signups · busiest {shortDate(`${[...s.signups].sort((a, b) => b.count - a.count)[0].date}T12:00:00`)}</p>
              </div>
            }
            data={s.signups.map((d) => ({ label: d.date, value: d.count }))}
            valueLabel="Signups"
            formatLabel={(l) => shortDate(`${l}T12:00:00`)}
            formatTooltipLabel={(l) => new Date(`${l}T12:00:00`).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" })}
          />
        )}
      </Card>

      <div className="mt-8">
        <Tabs
          label="Customer status"
          value={tab}
          onChange={(v) => {
            setSelected(new Set());
            url.set({ tab: v === "all" ? undefined : v });
          }}
          tabs={TABS.map((t) => ({ value: t, label: TAB_LABEL[t], count: list.data?.counts[t] }))}
        />
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <SearchInput className="w-full max-w-sm" value={q} onChange={(v) => url.set({ q: v })} placeholder="Filter by name, email, company or ID" />
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <span className="text-sm text-slate">{selected.size ? `${selected.size} selected` : "Select rows for bulk actions"}</span>
          <Button variant="danger-outline" icon={UserX} disabled={!selected.size} onClick={() => setConfirm({ ids: selectedIds, names: `${selected.size} customer${selected.size === 1 ? "" : "s"}` })}>
            Deactivate
          </Button>
          <Button icon={Check} disabled={!selected.size} onClick={() => reactivate(selectedIds)}>
            Reactivate
          </Button>
          <Button icon={Download} disabled={!selected.size} onClick={() => exportRows(true)}>
            Export selected
          </Button>
        </div>
      </div>

      <Card padded={false} className="mt-4">
        {list.error ? (
          <ErrorState error={list.error} onRetry={list.refetch} />
        ) : !list.data ? (
          <TableSkeleton cols={7} />
        ) : rows.length === 0 ? (
          <EmptyState icon={Users} title="No customers match" body={q ? `Nothing matches "${q}" in this tab.` : "This tab is empty."} action={q ? <Button size="sm" onClick={() => url.set({ q: undefined })}>Clear filter</Button> : undefined} />
        ) : (
          <>
            <Table>
              <THead>
                <tr>
                  <Th className="w-10">
                    <Checkbox label="Select all on this page" checked={allOnPage} indeterminate={!allOnPage && someOnPage} onChange={(on) => rows.forEach((r) => toggle(r.id, on))} />
                  </Th>
                  {(
                    [
                      ["name", "Name"],
                      ["email", "Email"],
                      ["status", "Status"],
                      ["tier", "Tier"],
                      ["orders", "Orders"],
                      ["spend", "Spend"],
                      ["lastLogin", "Last login"],
                    ] as const
                  ).map(([key, label]) => (
                    <Th key={key} sortKey={key} sort={sort} dir={dir} onSort={(k) => url.set(nextSort({ sort, dir }, k))} align={key === "orders" || key === "spend" ? "right" : "left"}>
                      {label}
                    </Th>
                  ))}
                  <Th className="w-0">
                    <span className="sr-only">Actions</span>
                  </Th>
                </tr>
              </THead>
              <tbody>
                {rows.map((r) => (
                  <CustomerTableRow key={r.id} r={r} selected={selected.has(r.id)} onSelect={(on) => toggle(r.id, on)} onOpen={() => url.set({ customer: r.id }, { resetPage: false })} onResend={() => onResend(r)} resending={resend.pending} />
                ))}
              </tbody>
            </Table>
            <div className="border-t border-line">
              <Pagination page={list.data.page} pageSize={list.data.pageSize} total={list.data.total} onPage={(p) => url.set({ page: p })} noun="customers" />
            </div>
          </>
        )}
      </Card>

      <ConfirmDialog
        open={Boolean(confirm)}
        onClose={() => setConfirm(null)}
        onConfirm={doDeactivate}
        pending={setStatus.pending}
        title={`Deactivate ${confirm?.names}?`}
        body="They'll be signed out and won't be able to log in or check out. Order history is kept, and you can reactivate them at any time."
        confirmLabel="Deactivate"
      />

      {openId && (
        <CustomerDrawer
          id={openId}
          onClose={() => url.set({ customer: undefined }, { resetPage: false })}
          onDeactivate={(c) => setConfirm({ ids: [c.id], names: c.name })}
          onReactivate={(id) => reactivate([id])}
          onResend={onResend}
        />
      )}
    </>
  );
}

function CustomerTableRow({ r, selected, onSelect, onOpen, onResend, resending }: { r: CustomerRow; selected: boolean; onSelect: (on: boolean) => void; onOpen: () => void; onResend: () => void; resending: boolean }) {
  return (
    <Tr onClick={onOpen} selected={selected}>
      <Td>
        <Checkbox label={`Select ${r.name}`} checked={selected} onChange={onSelect} />
      </Td>
      <Td>
        <div className="flex items-center gap-3">
          <Avatar name={r.name} size="sm" tone={r.isPro ? "dark" : "sand"} />
          <div className="min-w-0">
            <div className="font-medium whitespace-nowrap text-ink">{r.name}</div>
            {r.company && <div className="truncate text-xs text-slate">{r.company}</div>}
          </div>
        </div>
      </Td>
      <Td className="max-w-[230px] truncate text-slate">{r.email}</Td>
      <Td>
        <CustomerStatusPill status={r.status} />
      </Td>
      <Td>
        <Tag tone="sand">{TIER_LABEL[r.tier]}</Tag>
      </Td>
      <Td align="right">{r.orderCount}</Td>
      <Td align="right">{money(r.spend)}</Td>
      <Td className="whitespace-nowrap text-slate">{r.lastLoginAt ? shortDate(r.lastLoginAt) : "Never"}</Td>
      <Td className="text-right">
        {r.status === "pending" ? (
          <Button
            size="sm"
            icon={MailCheck}
            loading={resending}
            onClick={(e) => {
              e.stopPropagation();
              onResend();
            }}
          >
            Resend
          </Button>
        ) : (
          <span className="text-sm text-primary">View</span>
        )}
      </Td>
    </Tr>
  );
}

function CustomerDrawer({ id, onClose, onDeactivate, onReactivate, onResend }: { id: string; onClose: () => void; onDeactivate: (c: { id: string; name: string }) => void; onReactivate: (id: string) => void; onResend: (c: { id: string; email: string }) => void }) {
  const detail = useQuery(`customer:${id}`, () => customersApi.get(id));
  const d = detail.data;
  const now = useNow();
  const name = d ? `${d.customer.firstName} ${d.customer.lastName}` : "Customer";
  return (
    <Drawer
      open
      onClose={onClose}
      title={name}
      subtitle={d ? d.customer.email : undefined}
      footer={
        d && (
          <>
            {d.customer.status === "pending" && (
              <Button icon={MailCheck} onClick={() => onResend(d.customer)}>
                Resend verification
              </Button>
            )}
            {d.customer.status === "active" && (
              <Button variant="danger-outline" icon={UserX} onClick={() => onDeactivate({ id: d.customer.id, name })}>
                Deactivate
              </Button>
            )}
            {d.customer.status === "inactive" && (
              <Button variant="primary" icon={Check} onClick={() => onReactivate(d.customer.id)}>
                Reactivate
              </Button>
            )}
          </>
        )
      }
    >
      {detail.error ? (
        <ErrorState error={detail.error} onRetry={detail.refetch} />
      ) : !d ? (
        <div className="space-y-3">
          <Skeleton className="h-20" />
          <Skeleton className="h-40" />
        </div>
      ) : (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center gap-2">
            <CustomerStatusPill status={d.customer.status} />
            <Tag tone="sand">{TIER_LABEL[d.customer.tier]} tier</Tag>
            {d.customer.isPro && <Tag>Pro · {d.customer.company}</Tag>}
          </div>
          <dl className="grid grid-cols-3 gap-3">
            {[
              ["Orders", String(d.orders.filter((o) => !o.cancelledAt).length)],
              ["Lifetime spend", money(d.spend)],
              ["Returns", String(d.returns.length)],
            ].map(([k, v]) => (
              <div key={k} className="rounded-md bg-surface-alt p-3">
                <dt className="text-xs text-slate">{k}</dt>
                <dd className="mt-0.5 font-display text-lg font-medium tabular-nums">{v}</dd>
              </div>
            ))}
          </dl>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
            <dt className="text-slate">Customer ID</dt>
            <dd className="text-right tabular-nums">{d.customer.id}</dd>
            <dt className="text-slate">City</dt>
            <dd className="text-right">{d.customer.city}</dd>
            <dt className="text-slate">Customer since</dt>
            <dd className="text-right">{date(d.customer.createdAt)}</dd>
            <dt className="text-slate">Last login</dt>
            <dd className="text-right">{d.customer.lastLoginAt ? relative(d.customer.lastLoginAt, now) : "Never"}</dd>
            <dt className="text-slate">Identity verified</dt>
            <dd className="text-right">{d.customer.verified ? "Yes" : d.customer.verificationSentAt ? `No · email sent ${relative(d.customer.verificationSentAt, now)}` : "No"}</dd>
          </dl>
          <section>
            <h3 className="mb-2 text-sm font-medium">Recent orders</h3>
            {d.orders.length === 0 ? (
              <p className="rounded-md bg-surface-alt p-4 text-sm text-slate">No orders yet.</p>
            ) : (
              <ul className="divide-y divide-line rounded-md border border-line">
                {d.orders.slice(0, 8).map((o) => (
                  <li key={o.id}>
                    <Link href={`/orders/${o.id}`} className="flex items-center gap-3 px-3 py-2.5 text-sm hover:bg-surface-alt">
                      <span className="font-medium text-ink">{o.name}</span>
                      <span className="text-slate">{shortDate(o.createdAt)}</span>
                      <span className="ml-auto">
                        <OrderStatusPill status={o.displayStatus} />
                      </span>
                      <span className="w-20 text-right tabular-nums">{money(o.total)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}
    </Drawer>
  );
}
