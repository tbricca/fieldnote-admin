/**
 * Domain types for the Fieldnote admin.
 *
 * Commerce types (orders, products, inventory) are shaped after Shopify's
 * Admin GraphQL API: gid:// ids, financialStatus / fulfillmentStatus enums,
 * line items, fulfillments, refunds. Swapping the mock for a real Admin API
 * client should only need a mapping layer, not new screens.
 */

export type Money = number; // USD, 2dp

export type Channel = "web" | "pro" | "store";

export type FinancialStatus =
  | "pending" // awaiting payment (Pro net terms, failed card)
  | "authorized"
  | "paid"
  | "partially_refunded"
  | "refunded"
  | "voided";

export type FulfillmentStatus = "unfulfilled" | "fulfilled";

/** The single status the UI shows in tabs and pills. Derived, never stored. */
export type OrderDisplayStatus =
  | "awaiting_payment"
  | "unfulfilled"
  | "fulfilled"
  | "delivered"
  | "cancelled";

export type RiskLevel = "low" | "medium" | "high";

export interface Location {
  id: string;
  name: string;
  kind: "warehouse" | "store";
  city: string;
}

export interface Variant {
  id: string;
  productId: string;
  sku: string;
  title: string; // "M / Moss", "Default"
  price: Money;
  compareAtPrice?: Money;
}

export type Category =
  | "Outerwear"
  | "Packs & Bags"
  | "Footwear"
  | "Layers"
  | "Accessories"
  | "Camp & Travel";

export type ProductBadge = "Best Seller" | "New" | "Limited" | "Pro Only";

export interface Product {
  id: string;
  handle: string;
  title: string;
  category: Category;
  status: "active" | "draft" | "archived";
  badges: ProductBadge[];
  imageUrl?: string;
  imageAlt: string;
  description: string;
  variants: Variant[];
  createdAt: string;
  /** Relative sales weight used only by the seed. */
  popularity: number;
}

export interface InventoryLevel {
  variantId: string;
  locationId: string;
  onHand: number;
  committed: number;
  reorderPoint: number;
}

export type CustomerTier = "basic" | "trail" | "summit";
export type CustomerStatus = "active" | "inactive" | "pending";

export interface Customer {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  tier: CustomerTier;
  status: CustomerStatus;
  verified: boolean;
  isPro: boolean;
  company?: string;
  city: string;
  createdAt: string;
  lastLoginAt?: string;
  verificationSentAt?: string;
}

export interface Address {
  name: string;
  line1: string;
  city: string;
  region: string;
  postalCode: string;
  country: string;
}

export interface LineItem {
  id: string;
  productId: string;
  variantId: string;
  title: string;
  variantTitle: string;
  sku: string;
  quantity: number;
  price: Money;
}

export interface Fulfillment {
  id: string;
  createdAt: string;
  locationId: string;
  carrier: string;
  trackingNumber: string;
  lineItems: { lineItemId: string; quantity: number }[];
}

export interface Refund {
  id: string;
  createdAt: string;
  amount: Money;
  reason: string;
  shipping: Money;
  lineItems: { lineItemId: string; quantity: number }[];
}

export type OrderEventType =
  | "placed"
  | "paid"
  | "payment_failed"
  | "fulfilled"
  | "delivered"
  | "refunded"
  | "cancelled"
  | "note"
  | "return_requested"
  | "return_updated"
  | "tagged";

export interface OrderEvent {
  id: string;
  at: string;
  type: OrderEventType;
  message: string;
  actor: string; // "Customer", "System", staff name
}

export interface Order {
  id: string;
  name: string; // "#1042"
  createdAt: string;
  customerId: string;
  channel: Channel;
  storeLocationId?: string;
  lineItems: LineItem[];
  subtotal: Money;
  discount: Money;
  discountCode?: string;
  shipping: Money;
  tax: Money;
  total: Money;
  totalRefunded: Money;
  financialStatus: FinancialStatus;
  fulfillmentStatus: FulfillmentStatus;
  deliveredAt?: string;
  cancelledAt?: string;
  cancelReason?: string;
  riskLevel: RiskLevel;
  paymentMethod: string;
  shippingAddress?: Address;
  fulfillments: Fulfillment[];
  refunds: Refund[];
  events: OrderEvent[];
  tags: string[];
}

export type ReturnReason =
  | "wrong_size"
  | "damaged"
  | "not_as_described"
  | "changed_mind"
  | "repair";

export type ReturnStatus = "requested" | "approved" | "received" | "refunded" | "exchanged" | "denied";

export interface ReturnRequest {
  id: string;
  name: string; // "R-1042"
  orderId: string;
  customerId: string;
  requestedAt: string;
  updatedAt: string;
  items: { lineItemId: string; quantity: number }[];
  reason: ReturnReason;
  kind: "return" | "repair";
  status: ReturnStatus;
  customerNote?: string;
  labelNumber?: string;
  denyReason?: string;
}

export type ContentModel = "page" | "landing-page" | "promo-slot" | "article";
export type ContentStatus = "draft" | "scheduled" | "live" | "expired";

export interface ContentEntry {
  id: string;
  model: ContentModel;
  name: string;
  urlPath?: string;
  slotId?: "pdp-upper" | "plp-tile" | "cart-upsell" | "global-banner";
  locale: string; // "en-US"
  /** Builder's published state; "live" past endDate is a governance problem. */
  published: "draft" | "published";
  startDate?: string;
  endDate?: string;
  featuredProductIds: string[];
  heroImageAlt?: string | null;
  campaignCode?: string;
  updatedAt: string;
  updatedBy: string;
}

export interface DailyTraffic {
  date: string; // YYYY-MM-DD
  sessions: number;
}

export interface AuditEvent {
  id: string;
  at: string;
  actor: string;
  action: string;
  targetType: "order" | "customer" | "return" | "inventory";
  targetId: string;
  summary: string;
}

export interface Db {
  /** Start of "today" when the seed was generated. All dates are relative to it. */
  now: string;
  locations: Location[];
  products: Product[];
  inventory: InventoryLevel[];
  customers: Customer[];
  orders: Order[];
  returns: ReturnRequest[];
  content: ContentEntry[];
  traffic: DailyTraffic[];
  audit: AuditEvent[];
}

export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}
