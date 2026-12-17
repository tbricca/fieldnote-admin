"use client";

import { ArrowLeftRight, Check, PackageOpen, Undo2, Wrench, X } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { REASON_LABEL, returnsApi, RETURN_WINDOW_DAYS, type ReturnRow, type ReturnTab } from "@/lib/contracts";
import { useMutation, useQuery } from "@/lib/hooks/useQuery";
import { useUrlState } from "@/lib/hooks/useUrlState";
import { useNow } from "@/lib/hooks/useNow";
import { date, money, relative } from "@/lib/format";
import { ReturnStatusPill } from "@/components/status";
import { Button, Card, EmptyState, ErrorState, PageHeader, SearchInput, Select, StatusPill, Tabs } from "@/components/ui/primitives";
import { Table, TableSkeleton, Td, Th, THead, Tr } from "@/components/ui/table";
import { ConfirmDialog, Dialog, Drawer } from "@/components/ui/overlay";
import { useToast } from "@/components/ui/toast";

const TABS: ReturnTab[] = ["open", "requested", "approved", "received", "refunded", "exchanged", "denied", "all"];
const TAB_LABEL: Record<ReturnTab, string> = { open: "Open", requested: "Requested", approved: "Approved", received: "Received", refunded: "Refunded", exchanged: "Exchanged", denied: "Denied", all: "All" };
const DENY_REASONS = ["Outside the 30-day return window", "Item shows wear beyond normal use", "Missing original tags", "Final sale item"];

export function ReturnsView() {
  const url = useUrlState();
  const now = useNow();
  const tab = (TABS.includes(url.get("tab") as ReturnTab) ? url.get("tab") : "open") as ReturnTab;
  const q = url.get("q");
  const openId = url.get("return");
  const list = useQuery(`returns:${tab}:${q}`, () => returnsApi.list(tab, q));
  const rows = list.data?.items ?? [];

  return (
    <>
      <PageHeader title="Returns" description={`Return and repair requests. Returns are accepted within ${RETURN_WINDOW_DAYS} days of delivery; repairs any time (lifetime repair promise).`} />
      <Tabs label="Return status" value={tab} onChange={(v) => url.set({ tab: v === "open" ? undefined : v })} tabs={TABS.map((t) => ({ value: t, label: TAB_LABEL[t], count: list.data?.counts[t] }))} />
      <div className="mt-4">
        <SearchInput className="w-full max-w-sm" value={q} onChange={(v) => url.set({ q: v })} placeholder="Return #, order #, customer, product" />
      </div>
      <Card padded={false} className="mt-4">
        {list.error ? (
          <ErrorState error={list.error} onRetry={list.refetch} />
        ) : !list.data ? (
          <TableSkeleton cols={7} />
        ) : rows.length === 0 ? (
          <EmptyState icon={Undo2} title={tab === "open" ? "No open returns" : "No returns here"} body={q ? `Nothing matches "${q}".` : "Requests show up here as soon as a customer starts one."} />
        ) : (
          <Table>
            <THead>
              <tr>
                <Th>Return</Th>
                <Th>Order</Th>
                <Th>Customer</Th>
                <Th>Item</Th>
                <Th>Reason</Th>
                <Th>Requested</Th>
                <Th>Status</Th>
              </tr>
            </THead>
            <tbody>
              {rows.slice(0, 200).map((r) => (
                <Tr key={r.id} onClick={() => url.set({ return: r.id }, { resetPage: false })}>
                  <Td className="font-medium whitespace-nowrap text-ink">{r.name}</Td>
                  <Td>
                    <Link href={`/orders/${r.orderId}`} onClick={(e) => e.stopPropagation()} className="text-primary hover:underline">
                      {r.orderName}
                    </Link>
                  </Td>
                  <Td className="whitespace-nowrap">{r.customerName}</Td>
                  <Td>
                    <div className="whitespace-nowrap text-ink">{r.itemTitle}</div>
                    <div className="text-xs text-slate">{r.itemVariant}</div>
                  </Td>
                  <Td>
                    <span className="inline-flex flex-wrap items-center gap-1.5">
                      <span className="whitespace-nowrap">{REASON_LABEL[r.reason]}</span>
                      {r.kind === "repair" && <StatusPill tone="info" dot={false}>Lifetime repair</StatusPill>}
                      {r.outsideWindow && <StatusPill tone="danger" dot={false}>Outside window</StatusPill>}
                    </span>
                  </Td>
                  <Td className="whitespace-nowrap text-slate">{now && now - Date.parse(r.requestedAt) < 7 * 86400_000 ? relative(r.requestedAt, now) : date(r.requestedAt)}</Td>
                  <Td>
                    <ReturnStatusPill status={r.status} kind={r.kind} />
                  </Td>
                </Tr>
              ))}
            </tbody>
          </Table>
        )}
        {rows.length > 200 && <p className="border-t border-line px-4 py-3 text-sm text-slate">Showing the 200 most recent. Search to find older returns.</p>}
      </Card>
      {openId && <ReturnDrawerLoader id={openId} onClose={() => url.set({ return: undefined }, { resetPage: false })} />}
    </>
  );
}

/** Loads the return by id so the drawer stays open when its status moves it out of the current tab. */
function ReturnDrawerLoader({ id, onClose }: { id: string; onClose: () => void }) {
  const r = useQuery(`return:${id}`, () => returnsApi.get(id));
  if (r.error)
    return (
      <Drawer open onClose={onClose} title="Return">
        <ErrorState error={r.error} onRetry={r.refetch} />
      </Drawer>
    );
  if (!r.data) return null;
  return <ReturnDrawer r={r.data} onClose={onClose} />;
}

function ReturnDrawer({ r, onClose }: { r: ReturnRow; onClose: () => void }) {
  const toast = useToast();
  const [confirmRefund, setConfirmRefund] = useState(false);
  const [denyOpen, setDenyOpen] = useState(false);
  const [denyReason, setDenyReason] = useState(r.outsideWindow ? DENY_REASONS[0] : DENY_REASONS[1]);
  const approve = useMutation(returnsApi.approve);
  const receive = useMutation(returnsApi.markReceived);
  const refund = useMutation(returnsApi.refund);
  const exchange = useMutation(returnsApi.exchange);
  const deny = useMutation(returnsApi.deny);
  const run = async (fn: () => Promise<unknown>, message: string) => {
    try {
      await fn();
      toast.show({ tone: "success", message });
    } catch (e) {
      toast.show({ tone: "error", message: (e as Error).message });
    }
  };
  const daysSinceDelivery = r.deliveredAt ? Math.floor((Date.parse(r.requestedAt) - Date.parse(r.deliveredAt)) / 86400_000) : null;

  return (
    <Drawer
      open
      onClose={onClose}
      title={`${r.name} · ${r.kind === "repair" ? "Repair" : "Return"}`}
      subtitle={
        <span>
          {r.customerName} ·{" "}
          <Link href={`/orders/${r.orderId}`} className="text-primary hover:underline">
            {r.orderName}
          </Link>
        </span>
      }
      footer={
        <>
          {r.status === "requested" && (
            <>
              <Button variant="danger-outline" icon={X} onClick={() => setDenyOpen(true)}>
                Deny
              </Button>
              <Button variant="primary" icon={Check} loading={approve.pending} onClick={() => run(() => approve.mutate(r.id), `${r.name} approved · label emailed to customer`)}>
                {r.outsideWindow ? "Approve as courtesy" : "Approve & send label"}
              </Button>
            </>
          )}
          {r.status === "approved" && (
            <Button variant="primary" icon={PackageOpen} loading={receive.pending} onClick={() => run(() => receive.mutate(r.id), `${r.name} marked received`)}>
              Mark received
            </Button>
          )}
          {r.status === "received" && r.kind === "repair" && (
            <Button variant="primary" icon={Wrench} loading={exchange.pending} onClick={() => run(() => exchange.mutate(r.id), `${r.name} repaired and shipped back`)}>
              Repair done, ship back
            </Button>
          )}
          {r.status === "received" && r.kind === "return" && (
            <>
              <Button icon={ArrowLeftRight} loading={exchange.pending} onClick={() => run(() => exchange.mutate(r.id), `${r.name} exchanged · replacement shipping`)}>
                Exchange
              </Button>
              <Button variant="primary" icon={Undo2} onClick={() => setConfirmRefund(true)}>
                Refund
              </Button>
            </>
          )}
        </>
      }
    >
      <div className="space-y-5 text-sm">
        <div className="flex flex-wrap items-center gap-2">
          <ReturnStatusPill status={r.status} kind={r.kind} />
          {r.kind === "repair" && <StatusPill tone="info" dot={false}>Lifetime repair</StatusPill>}
          {r.outsideWindow && <StatusPill tone="danger" dot={false}>Outside {RETURN_WINDOW_DAYS}-day window</StatusPill>}
        </div>
        <div className="rounded-md border border-line p-3">
          <div className="font-medium">{r.itemTitle}</div>
          <div className="text-slate">
            {r.itemVariant} · {money(r.itemPrice)} · qty {r.items[0].quantity}
          </div>
        </div>
        <dl className="grid grid-cols-2 gap-x-4 gap-y-2">
          <dt className="text-slate">Reason</dt>
          <dd className="text-right">{REASON_LABEL[r.reason]}</dd>
          <dt className="text-slate">Requested</dt>
          <dd className="text-right">{date(r.requestedAt)}</dd>
          {daysSinceDelivery !== null && r.kind === "return" && (
            <>
              <dt className="text-slate">Since delivery</dt>
              <dd className={r.outsideWindow ? "text-right font-medium text-danger" : "text-right"}>{daysSinceDelivery} days</dd>
            </>
          )}
          {r.labelNumber && (
            <>
              <dt className="text-slate">Return label</dt>
              <dd className="text-right tabular-nums">{r.labelNumber}</dd>
            </>
          )}
          {r.denyReason && (
            <>
              <dt className="text-slate">Denied because</dt>
              <dd className="text-right">{r.denyReason}</dd>
            </>
          )}
        </dl>
        {r.customerNote && (
          <figure className="rounded-md bg-surface-alt p-3">
            <blockquote className="text-ink">&ldquo;{r.customerNote}&rdquo;</blockquote>
            <figcaption className="mt-1 text-xs text-slate">{r.customerName}</figcaption>
          </figure>
        )}
      </div>

      <ConfirmDialog
        open={confirmRefund}
        onClose={() => setConfirmRefund(false)}
        tone="primary"
        pending={refund.pending}
        title={`Refund ${r.name}?`}
        body={`Refunds ${r.itemTitle} (after discount, plus tax) to the original payment method and puts the item back in stock at Reno warehouse.`}
        confirmLabel="Refund"
        onConfirm={async () => {
          await run(() => refund.mutate(r.id), `${r.name} refunded`);
          setConfirmRefund(false);
        }}
      />
      <Dialog
        open={denyOpen}
        onClose={() => setDenyOpen(false)}
        size="sm"
        title={`Deny ${r.name}?`}
        description="The customer gets an email with the reason you pick."
        footer={
          <>
            <Button onClick={() => setDenyOpen(false)}>Cancel</Button>
            <Button
              variant="danger"
              loading={deny.pending}
              onClick={async () => {
                await run(() => deny.mutate(r.id, denyReason), `${r.name} denied`);
                setDenyOpen(false);
              }}
            >
              Deny request
            </Button>
          </>
        }
      >
        <Select label="Reason" value={denyReason} onChange={setDenyReason} options={DENY_REASONS.map((d) => ({ value: d, label: d }))} />
      </Dialog>
    </Drawer>
  );
}
