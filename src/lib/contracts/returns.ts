/** returnsApi. TODO(backend): Admin GraphQL `returns`, `returnApprove`, `returnDecline`, `returnProcess`. */
import { backend, mock, USE_MOCKS } from "./config";
import { customerName, isOutsideReturnWindow } from "./derive";
import { ordersApi } from "./orders";
import { audit, emit, getDb, CURRENT_USER } from "./store";
import type { Order, ReturnReason, ReturnRequest, ReturnStatus } from "./types";

export type ReturnTab = "open" | ReturnStatus | "all";

export const REASON_LABEL: Record<ReturnReason, string> = {
  wrong_size: "Wrong size",
  damaged: "Damaged",
  not_as_described: "Not as described",
  changed_mind: "Changed mind",
  repair: "Repair request",
};

export interface ReturnRow extends ReturnRequest {
  orderName: string;
  customerName: string;
  itemTitle: string;
  itemVariant: string;
  itemPrice: number;
  outsideWindow: boolean;
  deliveredAt?: string;
}

const OPEN: ReturnStatus[] = ["requested", "approved", "received"];

function toRow(r: ReturnRequest, orders: Map<string, Order>): ReturnRow {
  const db = getDb();
  const order = orders.get(r.orderId)!;
  const c = db.customers.find((x) => x.id === r.customerId)!;
  const li = order.lineItems.find((l) => l.id === r.items[0].lineItemId)!;
  return {
    ...r,
    orderName: order.name,
    customerName: customerName(c),
    itemTitle: li.title,
    itemVariant: li.variantTitle,
    itemPrice: li.price,
    outsideWindow: isOutsideReturnWindow(r, order),
    deliveredAt: order.deliveredAt,
  };
}

export function listReturnsSync(tab: ReturnTab = "open", q?: string) {
  const db = getDb();
  const orders = new Map(db.orders.map((o) => [o.id, o]));
  const query = q?.trim().toLowerCase();
  const rows = db.returns
    .map((r) => toRow(r, orders))
    .filter((r) => !query || `${r.name} ${r.orderName} ${r.customerName} ${r.itemTitle}`.toLowerCase().includes(query));
  const tabs: ReturnTab[] = ["open", "requested", "approved", "received", "refunded", "exchanged", "denied", "all"];
  const counts = Object.fromEntries(
    tabs.map((t) => [t, rows.filter((r) => (t === "all" ? true : t === "open" ? OPEN.includes(r.status) : r.status === t)).length]),
  ) as Record<ReturnTab, number>;
  const items = rows.filter((r) => (tab === "all" ? true : tab === "open" ? OPEN.includes(r.status) : r.status === tab));
  return { items, counts };
}

function find(id: string) {
  const r = getDb().returns.find((x) => x.id === id);
  if (!r) throw new Error(`Return ${id} not found`);
  return r;
}

function update(r: ReturnRequest, status: ReturnStatus, message: string) {
  r.status = status;
  r.updatedAt = new Date().toISOString();
  const order = getDb().orders.find((o) => o.id === r.orderId)!;
  order.events.push({ id: `${order.id}-e${order.events.length + 1}-${Date.now()}`, at: r.updatedAt, type: "return_updated", message, actor: CURRENT_USER.name });
  audit({ action: `return.${status}`, targetType: "return", targetId: r.id, summary: message });
}

export const returnsApi = {
  list(tab: ReturnTab = "open", q?: string) {
    if (!USE_MOCKS) return backend<ReturnType<typeof listReturnsSync>>("GET /admin/returns");
    return mock(() => listReturnsSync(tab, q));
  },

  get(id: string): Promise<ReturnRow> {
    if (!USE_MOCKS) return backend<never>(`GET /admin/returns/${id}`);
    return mock(() => {
      const db = getDb();
      return toRow(find(id), new Map(db.orders.map((o) => [o.id, o])));
    });
  },

  approve(id: string) {
    if (!USE_MOCKS) return backend<never>(`POST /admin/returns/${id}/approve`);
    return mock(() => {
      const r = find(id);
      if (r.status !== "requested") throw new Error(`${r.name} is already ${r.status}`);
      r.labelNumber = `RL${String(Date.now()).slice(-8)}`;
      update(r, "approved", `${r.name} approved · return label ${r.labelNumber} emailed`);
      emit();
      return { labelNumber: r.labelNumber };
    });
  },

  markReceived(id: string) {
    if (!USE_MOCKS) return backend<never>(`POST /admin/returns/${id}/receive`);
    return mock(() => {
      const r = find(id);
      if (r.status !== "approved") throw new Error(`${r.name} isn't waiting to be received`);
      update(r, "received", `${r.name} received at Reno warehouse`);
      emit();
      return { ok: true };
    });
  },

  async refund(id: string) {
    if (!USE_MOCKS) return backend<never>(`POST /admin/returns/${id}/refund`);
    const r = find(id);
    if (r.status !== "received") throw new Error(`Receive ${r.name} before refunding it`);
    const quote = await ordersApi.refund(r.orderId, { items: r.items, refundShipping: false, reason: `Return ${r.name}`, restock: true });
    return mock(() => {
      update(r, "refunded", `${r.name} refunded $${quote.total.toFixed(2)}`);
      emit();
      return quote;
    });
  },

  exchange(id: string) {
    if (!USE_MOCKS) return backend<never>(`POST /admin/returns/${id}/exchange`);
    return mock(() => {
      const r = find(id);
      if (r.status !== "received") throw new Error(`Receive ${r.name} before exchanging it`);
      update(r, "exchanged", r.kind === "repair" ? `${r.name} repaired and shipped back` : `${r.name} exchanged · replacement shipped`);
      emit();
      return { ok: true };
    });
  },

  deny(id: string, reason: string) {
    if (!USE_MOCKS) return backend<never>(`POST /admin/returns/${id}/deny`);
    return mock(() => {
      const r = find(id);
      if (!OPEN.includes(r.status)) throw new Error(`${r.name} is already closed`);
      r.denyReason = reason;
      update(r, "denied", `${r.name} denied: ${reason}`);
      emit();
      return { ok: true };
    });
  },
};
