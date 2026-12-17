/** Pure helpers that derive UI facts from the Db. No mutation here. */
import type { ContentEntry, ContentStatus, Db, InventoryLevel, Order, OrderDisplayStatus, Product, ReturnRequest } from "./types";

export const SLA_HOURS = 48;
export const RETURN_WINDOW_DAYS = 30;
export const LOW_STOCK_PROMO_THRESHOLD = 10;

const HOUR = 3600_000;
const DAY = 24 * HOUR;

export function orderDisplayStatus(o: Order): OrderDisplayStatus {
  if (o.cancelledAt) return "cancelled";
  // Pro orders are on net-30 terms: they ship before they're paid, so their
  // shipping state is what matters. Everyone else waits for payment first.
  if (o.channel !== "pro" && (o.financialStatus === "pending" || o.financialStatus === "authorized")) return "awaiting_payment";
  if (o.fulfillmentStatus === "unfulfilled") return "unfulfilled";
  if (o.deliveredAt) return "delivered";
  return "fulfilled";
}

export function isAwaitingPayment(o: Order) {
  return !o.cancelledAt && (o.financialStatus === "pending" || o.financialStatus === "authorized");
}

export function hasFailedPayment(o: Order) {
  return isAwaitingPayment(o) && o.channel !== "pro" && o.events.some((e) => e.type === "payment_failed");
}

export function needsFulfillment(o: Order) {
  return !o.cancelledAt && o.fulfillmentStatus === "unfulfilled" && orderDisplayStatus(o) !== "awaiting_payment";
}

export function hoursSince(iso: string, now: number) {
  return (now - new Date(iso).getTime()) / HOUR;
}

export function isPastSla(o: Order, now: number) {
  return needsFulfillment(o) && hoursSince(o.createdAt, now) > SLA_HOURS;
}

export function unitsOf(o: Order) {
  return o.lineItems.reduce((s, li) => s + li.quantity, 0);
}

export function refundableQuantity(o: Order, lineItemId: string) {
  const li = o.lineItems.find((l) => l.id === lineItemId);
  if (!li) return 0;
  const refunded = o.refunds.flatMap((r) => r.lineItems).filter((x) => x.lineItemId === lineItemId).reduce((s, x) => s + x.quantity, 0);
  return li.quantity - refunded;
}

export function available(level: InventoryLevel) {
  return level.onHand - level.committed;
}

export function stockForProduct(db: Db, product: Product) {
  const ids = new Set(product.variants.map((v) => v.id));
  const levels = db.inventory.filter((l) => ids.has(l.variantId));
  const onHand = levels.reduce((s, l) => s + l.onHand, 0);
  const avail = levels.reduce((s, l) => s + available(l), 0);
  const variantsOut = product.variants.filter((v) => levels.filter((l) => l.variantId === v.id).reduce((s, l) => s + available(l), 0) <= 0).length;
  return { onHand, available: avail, variantsOut, variantCount: product.variants.length };
}

export function contentStatus(e: ContentEntry, now: number): ContentStatus {
  if (e.published === "draft") return "draft";
  if (e.startDate && new Date(e.startDate).getTime() > now) return "scheduled";
  if (e.endDate && new Date(e.endDate).getTime() < now) return "expired";
  return "live";
}

export function isOutsideReturnWindow(r: ReturnRequest, order: Order | undefined) {
  if (r.kind === "repair" || !order?.deliveredAt) return false;
  return new Date(r.requestedAt).getTime() - new Date(order.deliveredAt).getTime() > RETURN_WINDOW_DAYS * DAY;
}

export function customerName(c: { firstName: string; lastName: string }) {
  return `${c.firstName} ${c.lastName}`;
}

export function lowStockLevels(db: Db) {
  return db.inventory.filter((l) => {
    const loc = db.locations.find((x) => x.id === l.locationId);
    return loc?.kind === "warehouse" && available(l) <= l.reorderPoint;
  });
}
