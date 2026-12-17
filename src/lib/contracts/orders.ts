/**
 * ordersApi: list, read and change orders.
 *
 * TODO(backend): each function names the Shopify Admin GraphQL operation it
 * stands in for. With USE_MOCKS=false they call the admin backend instead.
 */
import { backend, mock, USE_MOCKS } from "./config";
import { customerName, hasFailedPayment, isAwaitingPayment, isPastSla, needsFulfillment, orderDisplayStatus, refundableQuantity, unitsOf } from "./derive";
import { TAX_RATE } from "./seed";
import { audit, emit, getDb, CURRENT_USER } from "./store";
import type { Channel, Customer, FinancialStatus, Location, Order, OrderDisplayStatus, Page, ReturnRequest } from "./types";

export type OrderTab = "all" | "unfulfilled" | "awaiting_payment" | "fulfilled" | "delivered" | "cancelled";

export interface OrderListQuery {
  tab?: OrderTab;
  q?: string;
  channel?: Channel[];
  payment?: FinancialStatus[];
  /** Only orders past the 48h fulfillment SLA. */
  sla?: boolean;
  /** Only orders with a failed card payment. */
  failed?: boolean;
  risk?: "high";
  days?: number;
  sort?: "date" | "total" | "customer" | "name";
  dir?: "asc" | "desc";
  page?: number;
  pageSize?: number;
}

export interface OrderRow {
  id: string;
  name: string;
  createdAt: string;
  customerId: string;
  customerName: string;
  customerEmail: string;
  channel: Channel;
  total: number;
  totalRefunded: number;
  financialStatus: FinancialStatus;
  displayStatus: OrderDisplayStatus;
  units: number;
  pastSla: boolean;
  failedPayment: boolean;
  riskLevel: Order["riskLevel"];
  tags: string[];
}

export interface OrderList extends Page<OrderRow> {
  counts: Record<OrderTab, number>;
}

export interface OrderDetail {
  order: Order;
  customer: Customer;
  customerOrderCount: number;
  customerSpend: number;
  returns: ReturnRequest[];
  locations: Location[];
  displayStatus: OrderDisplayStatus;
  pastSla: boolean;
  products: Record<string, { imageUrl?: string; category: string }>;
}

const r2 = (n: number) => Math.round(n * 100) / 100;

function matchesTab(o: Order, tab: OrderTab) {
  if (tab === "all") return true;
  if (tab === "awaiting_payment") return isAwaitingPayment(o);
  if (tab === "unfulfilled") return needsFulfillment(o);
  return orderDisplayStatus(o) === tab;
}

function toRow(o: Order, customers: Map<string, Customer>, now: number): OrderRow {
  const c = customers.get(o.customerId)!;
  return {
    id: o.id,
    name: o.name,
    createdAt: o.createdAt,
    customerId: o.customerId,
    customerName: customerName(c),
    customerEmail: c.email,
    channel: o.channel,
    total: o.total,
    totalRefunded: o.totalRefunded,
    financialStatus: o.financialStatus,
    displayStatus: orderDisplayStatus(o),
    units: unitsOf(o),
    pastSla: isPastSla(o, now),
    failedPayment: hasFailedPayment(o),
    riskLevel: o.riskLevel,
    tags: o.tags,
  };
}

export function listOrdersSync(query: OrderListQuery = {}): OrderList {
  const db = getDb();
  const now = Date.now();
  const customers = new Map(db.customers.map((c) => [c.id, c]));
  const q = query.q?.trim().toLowerCase().replace(/^#/, "");
  const since = query.days ? now - query.days * 86400_000 : 0;
  const base = db.orders.filter((o) => {
    if (since && new Date(o.createdAt).getTime() < since) return false;
    if (query.channel?.length && !query.channel.includes(o.channel)) return false;
    if (query.payment?.length && !query.payment.includes(o.financialStatus)) return false;
    if (query.sla && !isPastSla(o, now)) return false;
    if (query.failed && !hasFailedPayment(o)) return false;
    if (query.risk && o.riskLevel !== query.risk) return false;
    if (q) {
      const c = customers.get(o.customerId)!;
      const hay = `${o.name.slice(1)} ${c.firstName} ${c.lastName} ${c.email} ${c.company ?? ""}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
  const tabs: OrderTab[] = ["all", "unfulfilled", "awaiting_payment", "fulfilled", "delivered", "cancelled"];
  const counts = Object.fromEntries(tabs.map((t) => [t, base.filter((o) => matchesTab(o, t)).length])) as Record<OrderTab, number>;
  const tab = query.tab ?? "all";
  let rows = base.filter((o) => matchesTab(o, tab)).map((o) => toRow(o, customers, now));
  const dir = query.dir === "asc" ? 1 : -1;
  const sort = query.sort ?? "date";
  rows = rows.sort((a, b) => {
    if (sort === "total") return (a.total - b.total) * dir;
    if (sort === "customer") return a.customerName.localeCompare(b.customerName) * dir;
    return a.createdAt.localeCompare(b.createdAt) * dir; // name order == date order
  });
  const pageSize = query.pageSize ?? 25;
  const page = Math.max(1, query.page ?? 1);
  return { items: rows.slice((page - 1) * pageSize, page * pageSize), total: rows.length, page, pageSize, counts };
}

function findOrder(id: string) {
  const o = getDb().orders.find((x) => x.id === id || x.name === `#${id}` || x.name === id);
  if (!o) throw new Error(`Order ${id} not found`);
  return o;
}

function addEvent(o: Order, type: Order["events"][number]["type"], message: string, actor = CURRENT_USER.name) {
  o.events.push({ id: `${o.id}-e${o.events.length + 1}-${Date.now()}`, at: new Date().toISOString(), type, message, actor });
}

export const ordersApi = {
  /** TODO(backend): Admin GraphQL `orders(first, query, sortKey)` */
  list(query: OrderListQuery = {}): Promise<OrderList> {
    if (!USE_MOCKS) return backend<never>("GET /admin/orders");
    return mock(() => listOrdersSync(query));
  },

  /** TODO(backend): Admin GraphQL `order(id)` */
  get(id: string): Promise<OrderDetail> {
    if (!USE_MOCKS) return backend<never>(`GET /admin/orders/${id}`);
    return mock(() => {
      const db = getDb();
      const order = findOrder(id);
      const customer = db.customers.find((c) => c.id === order.customerId)!;
      const theirs = db.orders.filter((o) => o.customerId === customer.id && !o.cancelledAt);
      return {
        order,
        customer,
        customerOrderCount: theirs.length,
        customerSpend: r2(theirs.reduce((s, o) => s + o.total - o.totalRefunded, 0)),
        returns: db.returns.filter((r) => r.orderId === order.id),
        locations: db.locations,
        displayStatus: orderDisplayStatus(order),
        pastSla: isPastSla(order, Date.now()),
        products: Object.fromEntries(
          order.lineItems.map((li) => {
            const p = db.products.find((x) => x.id === li.productId)!;
            return [li.productId, { imageUrl: p.imageUrl, category: p.category }];
          }),
        ),
      };
    });
  },

  /** TODO(backend): Admin GraphQL `fulfillmentCreate` */
  fulfill(id: string, input: { locationId: string; carrier: string; trackingNumber: string; notify: boolean }) {
    if (!USE_MOCKS) return backend<never>(`POST /admin/orders/${id}/fulfillments`);
    return mock(() => {
      const o = findOrder(id);
      if (!needsFulfillment(o)) throw new Error(`${o.name} can't be fulfilled right now`);
      const db = getDb();
      o.fulfillmentStatus = "fulfilled";
      o.fulfillments.push({
        id: `${o.id}-f${o.fulfillments.length + 1}`,
        createdAt: new Date().toISOString(),
        locationId: input.locationId,
        carrier: input.carrier,
        trackingNumber: input.trackingNumber,
        lineItems: o.lineItems.map((li) => ({ lineItemId: li.id, quantity: li.quantity })),
      });
      // Shipping releases the committed stock.
      for (const li of o.lineItems) {
        const level = db.inventory.find((l) => l.variantId === li.variantId && l.locationId === input.locationId);
        if (level) {
          level.onHand = Math.max(0, level.onHand - li.quantity);
          level.committed = Math.max(0, level.committed - li.quantity);
        }
      }
      const loc = db.locations.find((l) => l.id === input.locationId)?.name ?? input.locationId;
      const units = unitsOf(o);
      addEvent(o, "fulfilled", `Fulfilled ${units} item${units > 1 ? "s" : ""} from ${loc} via ${input.carrier}${input.trackingNumber ? ` ${input.trackingNumber}` : ""}${input.notify ? " · customer notified" : ""}`);
      audit({ action: "order.fulfilled", targetType: "order", targetId: o.id, summary: `Fulfilled ${o.name}` });
      emit();
      return { ok: true };
    });
  },

  /** Preview a refund before confirming. Pure. */
  quoteRefund(order: Order, items: { lineItemId: string; quantity: number }[], refundShipping: boolean) {
    const itemsAmount = items.reduce((sum, item) => {
      const li = order.lineItems.find((l) => l.id === item.lineItemId);
      if (!li || item.quantity <= 0) return sum;
      const share = (li.price * item.quantity) / order.subtotal;
      return sum + (order.subtotal - order.discount) * share;
    }, 0);
    const tax = itemsAmount * TAX_RATE;
    const shipping = refundShipping ? order.shipping : 0;
    const max = order.total - order.totalRefunded;
    return { items: r2(itemsAmount), tax: r2(tax), shipping, total: r2(Math.min(max, itemsAmount + tax + shipping)) };
  },

  /** TODO(backend): Admin GraphQL `refundCreate` */
  refund(id: string, input: { items: { lineItemId: string; quantity: number }[]; refundShipping: boolean; reason: string; restock: boolean }) {
    if (!USE_MOCKS) return backend<never>(`POST /admin/orders/${id}/refunds`);
    return mock(() => {
      const o = findOrder(id);
      const items = input.items.filter((i) => i.quantity > 0);
      for (const i of items) {
        if (i.quantity > refundableQuantity(o, i.lineItemId)) throw new Error("Refund quantity is more than what's left on the order");
      }
      const quote = ordersApi.quoteRefund(o, items, input.refundShipping);
      if (quote.total <= 0) throw new Error("Nothing to refund");
      o.refunds.push({ id: `${o.id}-r${o.refunds.length + 1}`, createdAt: new Date().toISOString(), amount: quote.total, reason: input.reason, shipping: quote.shipping, lineItems: items });
      o.totalRefunded = r2(o.totalRefunded + quote.total);
      o.financialStatus = o.totalRefunded >= o.total - 0.01 ? "refunded" : "partially_refunded";
      if (input.restock) {
        const db = getDb();
        for (const i of items) {
          const li = o.lineItems.find((l) => l.id === i.lineItemId)!;
          const level = db.inventory.find((l) => l.variantId === li.variantId && l.locationId === "loc-reno");
          if (level) level.onHand += i.quantity;
        }
      }
      addEvent(o, "refunded", `Refunded $${quote.total.toFixed(2)}: ${input.reason}${input.restock ? " · items restocked" : ""}`);
      audit({ action: "order.refunded", targetType: "order", targetId: o.id, summary: `Refunded $${quote.total.toFixed(2)} on ${o.name}` });
      emit();
      return quote;
    });
  },

  /** TODO(backend): Admin GraphQL `orderCancel` */
  cancel(id: string, reason: string) {
    if (!USE_MOCKS) return backend<never>(`POST /admin/orders/${id}/cancel`);
    return mock(() => {
      const o = findOrder(id);
      if (o.cancelledAt || o.fulfillmentStatus === "fulfilled") throw new Error(`${o.name} can't be cancelled`);
      o.cancelledAt = new Date().toISOString();
      o.cancelReason = reason;
      const wasPaid = o.financialStatus === "paid";
      if (wasPaid) {
        o.refunds.push({ id: `${o.id}-r${o.refunds.length + 1}`, createdAt: o.cancelledAt, amount: o.total - o.totalRefunded, reason: "Order cancelled", shipping: o.shipping, lineItems: o.lineItems.map((li) => ({ lineItemId: li.id, quantity: li.quantity })) });
        o.totalRefunded = o.total;
        o.financialStatus = "refunded";
      } else {
        o.financialStatus = "voided";
      }
      const db = getDb();
      for (const li of o.lineItems) {
        const level = db.inventory.find((l) => l.variantId === li.variantId && l.locationId === "loc-reno");
        if (level) level.committed = Math.max(0, level.committed - li.quantity);
      }
      addEvent(o, "cancelled", `Order cancelled: ${reason}${wasPaid ? ` · $${o.total.toFixed(2)} refunded` : ""}`);
      audit({ action: "order.cancelled", targetType: "order", targetId: o.id, summary: `Cancelled ${o.name}` });
      emit();
      return { ok: true };
    });
  },

  /** TODO(backend): Admin GraphQL `orderUpdate(note)` */
  addNote(id: string, text: string) {
    if (!USE_MOCKS) return backend<never>(`POST /admin/orders/${id}/notes`);
    return mock(() => {
      const o = findOrder(id);
      addEvent(o, "note", text);
      emit();
      return { ok: true };
    });
  },

  /** Bulk "mark as fulfilled" from the list. Ships from the warehouse with no tracking. */
  async bulkFulfill(ids: string[]) {
    if (!USE_MOCKS) return backend<never>("POST /admin/orders/bulk-fulfill");
    let done = 0;
    for (const id of ids) {
      const o = findOrder(id);
      if (!needsFulfillment(o)) continue;
      await ordersApi.fulfill(id, { locationId: "loc-reno", carrier: "UPS", trackingNumber: "", notify: false });
      done += 1;
    }
    return { fulfilled: done, skipped: ids.length - done };
  },

  /** TODO(backend): Admin GraphQL `tagsAdd` */
  addTag(ids: string[], tag: string) {
    if (!USE_MOCKS) return backend<never>("POST /admin/orders/tags");
    return mock(() => {
      for (const id of ids) {
        const o = findOrder(id);
        if (!o.tags.includes(tag)) {
          o.tags.push(tag);
          addEvent(o, "tagged", `Tagged "${tag}"`);
        }
      }
      emit();
      return { ok: true };
    });
  },
};
