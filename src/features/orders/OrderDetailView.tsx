"use client";

import { AlertTriangle, ArrowLeft, Ban, CreditCard, PackageCheck, Printer, ReceiptText, Timer, Undo2 } from "lucide-react";
import Link from "next/link";
import { use, useState } from "react";
import { ordersApi, REASON_LABEL, refundableQuantity, type Order, type OrderDetail } from "@/lib/contracts";
import { useMutation, useQuery } from "@/lib/hooks/useQuery";
import { useNow } from "@/lib/hooks/useNow";
import { date, dateTime, money, relative } from "@/lib/format";
import { CHANNEL_LABEL, OrderStatusPill, PaymentPill, ReturnStatusPill } from "@/components/status";
import { Avatar, Button, Card, CardHeader, Checkbox, cn, ErrorState, Input, PageHeader, ProductThumb, Select, Skeleton, Tag } from "@/components/ui/primitives";
import { Dialog } from "@/components/ui/overlay";
import { useToast } from "@/components/ui/toast";

export function OrderDetailView({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const detail = useQuery(`order:${id}`, () => ordersApi.get(id));
  const [dialog, setDialog] = useState<"fulfill" | "refund" | "cancel" | null>(null);
  const now = useNow();

  if (detail.error)
    return (
      <Card>
        <ErrorState error={detail.error} onRetry={detail.refetch} />
        <div className="pb-6 text-center">
          <Link href="/orders" className="text-sm font-medium text-primary hover:underline">
            Back to orders
          </Link>
        </div>
      </Card>
    );
  if (!detail.data) return <DetailSkeleton />;

  const d = detail.data;
  const o = d.order;
  const canFulfill = d.displayStatus === "unfulfilled";
  const canRefund = !o.cancelledAt && o.financialStatus !== "pending" && o.financialStatus !== "voided" && o.totalRefunded < o.total - 0.01;
  const canCancel = !o.cancelledAt && o.fulfillmentStatus === "unfulfilled";
  const failed = o.events.some((e) => e.type === "payment_failed") && o.financialStatus === "pending";

  return (
    <>
      <Link href="/orders" className="mb-3 inline-flex items-center gap-1 text-sm text-slate hover:text-ink">
        <ArrowLeft className="size-4" aria-hidden />
        Orders
      </Link>
      <PageHeader
        title={o.name}
        badge={
          <span className="flex flex-wrap items-center gap-2">
            <PaymentPill status={o.financialStatus} channel={o.channel} failed={failed} />
            <OrderStatusPill status={d.displayStatus === "awaiting_payment" ? "unfulfilled" : d.displayStatus} />
            {o.tags.map((t) => (
              <Tag key={t}>{t}</Tag>
            ))}
          </span>
        }
        description={`${dateTime(o.createdAt)} · ${CHANNEL_LABEL[o.channel]}${o.storeLocationId ? ` · ${d.locations.find((l) => l.id === o.storeLocationId)?.name}` : ""}`}
        actions={
          <>
            <Button icon={Printer} onClick={() => window.print()}>
              Print
            </Button>
            {canCancel && (
              <Button variant="danger-outline" icon={Ban} onClick={() => setDialog("cancel")}>
                Cancel order
              </Button>
            )}
            {canRefund && (
              <Button icon={Undo2} onClick={() => setDialog("refund")}>
                Refund
              </Button>
            )}
            {canFulfill && (
              <Button variant="primary" icon={PackageCheck} onClick={() => setDialog("fulfill")}>
                Fulfill
              </Button>
            )}
          </>
        }
      />

      <div className="mb-6 space-y-2 empty:hidden">
        {d.pastSla && <Banner tone="danger" icon={Timer} title="Past the 48-hour fulfillment SLA" body={now ? `Placed ${Math.floor((now - Date.parse(o.createdAt)) / 3600000)} hours ago and still unfulfilled.` : "Still unfulfilled."} />}
        {o.riskLevel === "high" && !o.cancelledAt && <Banner tone="danger" icon={AlertTriangle} title="High risk of fraud" body="Billing and shipping addresses don't match and the card was used from a new device. Review before fulfilling, or cancel to refund." />}
        {failed && <Banner tone="warning" icon={CreditCard} title="Payment failed" body="The card was declined. The customer was emailed a link to retry. Don't ship until payment is captured." />}
        {o.channel === "pro" && o.financialStatus === "pending" && <Banner tone="info" icon={ReceiptText} title="Net 30 invoice" body={`Due ${date(new Date(Date.parse(o.createdAt) + 30 * 86400_000).toISOString())}. Trade orders ship before payment.`} />}
        {o.cancelledAt && <Banner tone="neutral" icon={Ban} title={`Cancelled ${dateTime(o.cancelledAt)}`} body={o.cancelReason ?? ""} />}
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <div className="space-y-6 xl:col-span-2">
          <LineItems d={d} />
          <PaymentSummary o={o} />
          <Timeline o={o} />
        </div>
        <div className="space-y-6">
          <CustomerCard d={d} />
          {d.returns.length > 0 && (
            <Card>
              <CardHeader title="Returns" action={<Link href="/returns?tab=all" className="text-sm font-medium text-primary hover:underline">All returns</Link>} />
              <ul className="space-y-2">
                {d.returns.map((r) => {
                  const li = o.lineItems.find((l) => l.id === r.items[0].lineItemId);
                  return (
                    <li key={r.id} className="rounded-md border border-line p-3 text-sm">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium">{r.name}</span>
                        <ReturnStatusPill status={r.status} kind={r.kind} />
                      </div>
                      <div className="mt-1 text-slate">
                        {li?.title} · {REASON_LABEL[r.reason]}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </Card>
          )}
        </div>
      </div>

      {dialog === "fulfill" && <FulfillDialog d={d} onClose={() => setDialog(null)} />}
      {dialog === "refund" && <RefundDialog o={o} onClose={() => setDialog(null)} />}
      {dialog === "cancel" && <CancelDialog o={o} onClose={() => setDialog(null)} />}
    </>
  );
}

function Banner({ tone, icon: Icon, title, body }: { tone: "danger" | "warning" | "info" | "neutral"; icon: typeof Timer; title: string; body: string }) {
  const cls = {
    danger: "border-[color-mix(in_srgb,var(--fn-color-danger)_30%,transparent)] bg-[color-mix(in_srgb,var(--fn-color-danger)_6%,white)] text-danger",
    warning: "border-[color-mix(in_srgb,var(--fn-color-warning)_35%,transparent)] bg-[color-mix(in_srgb,var(--fn-color-warning)_8%,white)] text-[color-mix(in_srgb,var(--fn-color-warning)_80%,black)]",
    info: "border-[color-mix(in_srgb,var(--fn-color-primary)_20%,transparent)] bg-[color-mix(in_srgb,var(--fn-color-primary)_5%,white)] text-primary",
    neutral: "border-line bg-surface text-slate",
  }[tone];
  return (
    <div role="status" className={cn("flex gap-3 rounded-md border px-4 py-3", cls)}>
      <Icon className="mt-0.5 size-4 shrink-0" aria-hidden />
      <div className="text-sm">
        <div className="font-medium">{title}</div>
        {body && <div className="mt-0.5 text-ink/80">{body}</div>}
      </div>
    </div>
  );
}

function LineItems({ d }: { d: OrderDetail }) {
  const o = d.order;
  const f = o.fulfillments[0];
  const loc = f ? d.locations.find((l) => l.id === f.locationId) : undefined;
  return (
    <Card padded={false}>
      <div className="flex items-center justify-between gap-4 border-b border-line px-5 py-4">
        <div className="flex items-center gap-2">
          <OrderStatusPill status={d.displayStatus === "awaiting_payment" ? "unfulfilled" : d.displayStatus} />
          <span className="text-sm text-slate">
            {f ? (
              <>
                {f.carrier === "In store" ? `Picked up at ${loc?.name}` : `${loc?.name} · ${f.carrier}`} {f.trackingNumber && <span className="font-medium text-ink tabular-nums">{f.trackingNumber}</span>}
              </>
            ) : o.cancelledAt ? (
              "Not shipped"
            ) : (
              "Ships from Reno warehouse"
            )}
          </span>
        </div>
        {f && <span className="text-sm text-slate">{o.deliveredAt && f.carrier !== "In store" ? `Delivered ${date(o.deliveredAt)}` : date(f.createdAt)}</span>}
      </div>
      <ul className="divide-y divide-line">
        {o.lineItems.map((li) => {
          const refunded = li.quantity - refundableQuantity(o, li.id);
          return (
            <li key={li.id} className="flex items-center gap-4 px-5 py-3">
              <ProductThumb src={d.products[li.productId]?.imageUrl} category={d.products[li.productId]?.category} alt={li.title} size="md" />
              <div className="min-w-0 flex-1">
                <Link href={`/products/${li.productId}`} className="text-sm font-medium text-ink hover:underline">
                  {li.title}
                </Link>
                <div className="text-xs text-slate">
                  {li.variantTitle} · SKU {li.sku}
                  {refunded > 0 && <span className="ml-2 font-medium text-danger">{refunded} refunded</span>}
                </div>
              </div>
              <div className="text-sm text-slate tabular-nums">
                {money(li.price)} × {li.quantity}
              </div>
              <div className="w-24 text-right text-sm font-medium tabular-nums">{money(li.price * li.quantity)}</div>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

function PaymentSummary({ o }: { o: Order }) {
  const rows: [string, string, string?][] = [
    ["Subtotal", money(o.subtotal), `${o.lineItems.reduce((s, l) => s + l.quantity, 0)} items`],
    ...(o.discount ? ([["Discount", `−${money(o.discount)}`, o.discountCode]] as [string, string, string?][]) : []),
    ["Shipping", o.shipping ? money(o.shipping) : "Free", o.channel === "store" ? "In store" : o.channel === "pro" ? "Freight" : "Standard"],
    ["Tax", money(o.tax), "8.25%"],
  ];
  return (
    <Card>
      <CardHeader title="Payment" subtitle={o.paymentMethod} />
      <dl className="space-y-2 text-sm">
        {rows.map(([k, v, note]) => (
          <div key={k} className="flex items-center gap-4">
            <dt className="w-24 text-slate">{k}</dt>
            <dd className="flex-1 text-slate">{note}</dd>
            <dd className="text-right tabular-nums">{v}</dd>
          </div>
        ))}
        <div className="flex items-center gap-4 border-t border-line pt-2 font-medium">
          <dt className="flex-1">Total</dt>
          <dd className="tabular-nums">{money(o.total)}</dd>
        </div>
        {o.refunds.map((r) => (
          <div key={r.id} className="flex items-center gap-4 text-slate">
            <dt className="flex-1">
              Refunded {date(r.createdAt)} · {r.reason}
            </dt>
            <dd className="tabular-nums">−{money(r.amount)}</dd>
          </div>
        ))}
        {o.totalRefunded > 0 && (
          <div className="flex items-center gap-4 border-t border-line pt-2 font-medium">
            <dt className="flex-1">Net payment</dt>
            <dd className="tabular-nums">{money(o.total - o.totalRefunded)}</dd>
          </div>
        )}
      </dl>
    </Card>
  );
}

function Timeline({ o }: { o: Order }) {
  const [note, setNote] = useState("");
  const add = useMutation(ordersApi.addNote);
  const now = useNow();
  const events = [...o.events].reverse();
  return (
    <Card>
      <CardHeader title="Timeline" />
      <form
        className="mb-5 flex gap-2"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!note.trim()) return;
          await add.mutate(o.id, note.trim());
          setNote("");
        }}
      >
        <label className="flex-1">
          <span className="sr-only">Add an internal note</span>
          <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Add an internal note…" className="h-10 w-full rounded-md border border-line px-3 text-sm focus:border-primary focus:outline-none" />
        </label>
        <Button type="submit" disabled={!note.trim()} loading={add.pending}>
          Post
        </Button>
      </form>
      <ol className="relative space-y-4 border-l border-line pl-5">
        {events.map((e) => (
          <li key={e.id} className="relative">
            <span className={cn("absolute top-1.5 -left-[25px] size-2.5 rounded-full border-2 border-surface", e.type === "note" ? "bg-accent" : e.type === "payment_failed" || e.type === "cancelled" ? "bg-danger" : "bg-primary")} aria-hidden />
            <div className={cn("text-sm", e.type === "note" ? "rounded-md bg-surface-alt px-3 py-2" : "")}>
              <span className="text-ink">{e.message}</span>
            </div>
            <div className="mt-0.5 text-xs text-slate">
              {e.actor} · {now && now - Date.parse(e.at) < 86400_000 ? relative(e.at, now) : dateTime(e.at)}
            </div>
          </li>
        ))}
      </ol>
    </Card>
  );
}

function CustomerCard({ d }: { d: OrderDetail }) {
  const c = d.customer;
  const name = `${c.firstName} ${c.lastName}`;
  const a = d.order.shippingAddress;
  return (
    <Card>
      <CardHeader title="Customer" />
      <Link href={`/customers?customer=${c.id}`} className="flex items-center gap-3 rounded-md hover:bg-surface-alt">
        <Avatar name={name} tone={c.isPro ? "dark" : "sand"} />
        <div className="min-w-0">
          <div className="font-medium text-ink">{name}</div>
          <div className="truncate text-sm text-slate">{c.email}</div>
        </div>
      </Link>
      <div className="mt-3 text-sm text-slate">
        {d.customerOrderCount} order{d.customerOrderCount === 1 ? "" : "s"} · {money(d.customerSpend)} lifetime
        {c.company && <div className="mt-1">{c.company} (Pro)</div>}
      </div>
      {a && (
        <div className="mt-5 border-t border-line pt-4 text-sm">
          <div className="mb-1 font-medium">Shipping address</div>
          <address className="leading-relaxed text-slate not-italic">
            {a.name}
            <br />
            {a.line1}
            <br />
            {a.city}, {a.region} {a.postalCode}
            <br />
            {a.country}
          </address>
        </div>
      )}
    </Card>
  );
}

function FulfillDialog({ d, onClose }: { d: OrderDetail; onClose: () => void }) {
  const toast = useToast();
  const [locationId, setLocationId] = useState("loc-reno");
  const [carrier, setCarrier] = useState("UPS");
  const [tracking, setTracking] = useState("");
  const [notify, setNotify] = useState(true);
  const fulfill = useMutation(ordersApi.fulfill);
  const units = d.order.lineItems.reduce((s, l) => s + l.quantity, 0);
  const submit = async () => {
    try {
      await fulfill.mutate(d.order.id, { locationId, carrier, trackingNumber: tracking.trim(), notify });
      toast.show({ tone: "success", message: `${d.order.name} fulfilled${notify ? " · customer notified" : ""}` });
      onClose();
    } catch {
      /* error shown inline */
    }
  };
  return (
    <Dialog
      open
      onClose={onClose}
      title={`Fulfill ${d.order.name}`}
      description={`${units} item${units === 1 ? "" : "s"} to ${d.order.shippingAddress?.city ?? "customer"}`}
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="primary" icon={PackageCheck} loading={fulfill.pending} onClick={submit}>
            Fulfill {units} item{units === 1 ? "" : "s"}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Select label="Ship from" value={locationId} onChange={setLocationId} options={d.locations.map((l) => ({ value: l.id, label: l.name }))} />
        <div className="grid grid-cols-2 gap-3">
          <Select label="Carrier" value={carrier} onChange={setCarrier} options={["UPS", "USPS", "FedEx"].map((c) => ({ value: c, label: c }))} />
          <Input label="Tracking number" value={tracking} onChange={(e) => setTracking(e.target.value)} placeholder="Optional" />
        </div>
        <label className="flex items-center gap-2 text-sm">
          <Checkbox label="Notify customer" checked={notify} onChange={setNotify} />
          Send the customer a shipping confirmation email
        </label>
        {fulfill.error && <p className="text-sm text-danger">{fulfill.error.message}</p>}
      </div>
    </Dialog>
  );
}

const REFUND_REASONS = ["Customer return", "Damaged in transit", "Item missing", "Price adjustment", "Goodwill"];

function RefundDialog({ o, onClose }: { o: Order; onClose: () => void }) {
  const toast = useToast();
  const [qty, setQty] = useState<Record<string, number>>({});
  const [refundShipping, setRefundShipping] = useState(false);
  const [restock, setRestock] = useState(true);
  const [reason, setReason] = useState(REFUND_REASONS[0]);
  const [confirming, setConfirming] = useState(false);
  const refund = useMutation(ordersApi.refund);
  const items = o.lineItems.map((li) => ({ lineItemId: li.id, quantity: qty[li.id] ?? 0 }));
  const quote = ordersApi.quoteRefund(o, items, refundShipping);
  const submit = async () => {
    try {
      const r = await refund.mutate(o.id, { items, refundShipping, reason, restock });
      toast.show({ tone: "success", message: `Refunded ${money(r.total)} on ${o.name}` });
      onClose();
    } catch {
      setConfirming(false);
    }
  };
  return (
    <Dialog
      open
      onClose={onClose}
      size="lg"
      title={`Refund ${o.name}`}
      description={`Up to ${money(o.total - o.totalRefunded)} left to refund · ${o.paymentMethod}`}
      footer={
        confirming ? (
          <>
            <span className="mr-auto self-center text-sm text-slate">This sends {money(quote.total)} back to {o.paymentMethod}. It can&apos;t be undone.</span>
            <Button onClick={() => setConfirming(false)}>Back</Button>
            <Button variant="danger" loading={refund.pending} onClick={submit} data-autofocus>
              Confirm refund
            </Button>
          </>
        ) : (
          <>
            <Button onClick={onClose}>Cancel</Button>
            <Button variant="primary" disabled={quote.total <= 0} onClick={() => setConfirming(true)}>
              Refund {money(quote.total)}
            </Button>
          </>
        )
      }
    >
      <ul className="divide-y divide-line rounded-md border border-line">
        {o.lineItems.map((li) => {
          const max = refundableQuantity(o, li.id);
          return (
            <li key={li.id} className="flex items-center gap-3 px-3 py-2.5">
              <div className="min-w-0 flex-1 text-sm">
                <div className="font-medium">{li.title}</div>
                <div className="text-xs text-slate">
                  {li.variantTitle} · {money(li.price)} · {max} of {li.quantity} refundable
                </div>
              </div>
              <label className="flex items-center gap-2 text-sm">
                <span className="sr-only">Quantity to refund for {li.title}</span>
                <input
                  type="number"
                  min={0}
                  max={max}
                  disabled={max === 0}
                  value={qty[li.id] ?? 0}
                  onChange={(e) => setQty((q) => ({ ...q, [li.id]: Math.max(0, Math.min(max, Number(e.target.value) || 0)) }))}
                  className="h-9 w-16 rounded-md border border-line px-2 text-right tabular-nums disabled:opacity-40"
                />
                <span className="text-slate">/ {max}</span>
              </label>
            </li>
          );
        })}
      </ul>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <div className="space-y-3">
          <Select label="Reason" value={reason} onChange={setReason} options={REFUND_REASONS.map((r) => ({ value: r, label: r }))} />
          {o.shipping > 0 && (
            <label className="flex items-center gap-2 text-sm">
              <Checkbox label="Refund shipping" checked={refundShipping} onChange={setRefundShipping} />
              Refund shipping ({money(o.shipping)})
            </label>
          )}
          <label className="flex items-center gap-2 text-sm">
            <Checkbox label="Restock items" checked={restock} onChange={setRestock} />
            Restock items at Reno warehouse
          </label>
        </div>
        <dl className="space-y-1.5 rounded-md bg-surface-alt p-4 text-sm">
          <div className="flex justify-between">
            <dt className="text-slate">Items (after discount)</dt>
            <dd className="tabular-nums">{money(quote.items)}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-slate">Tax</dt>
            <dd className="tabular-nums">{money(quote.tax)}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-slate">Shipping</dt>
            <dd className="tabular-nums">{money(quote.shipping)}</dd>
          </div>
          <div className="flex justify-between border-t border-line pt-1.5 font-medium">
            <dt>Refund total</dt>
            <dd className="tabular-nums">{money(quote.total)}</dd>
          </div>
        </dl>
      </div>
      {refund.error && <p className="mt-3 text-sm text-danger">{refund.error.message}</p>}
    </Dialog>
  );
}

const CANCEL_REASONS = ["Customer changed their mind", "Ordered the wrong size", "Suspected fraud", "Item out of stock", "Other"];

function CancelDialog({ o, onClose }: { o: Order; onClose: () => void }) {
  const toast = useToast();
  const [reason, setReason] = useState(CANCEL_REASONS[0]);
  const cancel = useMutation(ordersApi.cancel);
  const paid = o.financialStatus === "paid";
  return (
    <Dialog
      open
      size="sm"
      onClose={onClose}
      title={`Cancel ${o.name}?`}
      description={paid ? `The customer is refunded ${money(o.total - o.totalRefunded)} and reserved stock is released. This can't be undone.` : "The payment is voided and reserved stock is released. This can't be undone."}
      footer={
        <>
          <Button onClick={onClose}>Keep order</Button>
          <Button
            variant="danger"
            loading={cancel.pending}
            onClick={async () => {
              try {
                await cancel.mutate(o.id, reason);
                toast.show({ tone: "success", message: `${o.name} cancelled` });
                onClose();
              } catch {
                /* shown inline */
              }
            }}
          >
            Cancel order
          </Button>
        </>
      }
    >
      <Select label="Reason" value={reason} onChange={setReason} options={CANCEL_REASONS.map((r) => ({ value: r, label: r }))} />
      {cancel.error && <p className="mt-3 text-sm text-danger">{cancel.error.message}</p>}
    </Dialog>
  );
}

function DetailSkeleton() {
  return (
    <div aria-busy="true">
      <Skeleton className="h-4 w-20" />
      <Skeleton className="mt-4 h-8 w-48" />
      <div className="mt-8 grid gap-6 xl:grid-cols-3">
        <div className="space-y-6 xl:col-span-2">
          <Skeleton className="h-48" />
          <Skeleton className="h-40" />
        </div>
        <Skeleton className="h-64" />
      </div>
    </div>
  );
}
