"use client";

import type { Channel, ContentStatus, CustomerStatus, FinancialStatus, OrderDisplayStatus, ReturnStatus } from "@/lib/contracts";
import { StatusPill, type Tone } from "./ui/primitives";

const ORDER: Record<OrderDisplayStatus, [string, Tone]> = {
  awaiting_payment: ["Awaiting payment", "warning"],
  unfulfilled: ["Unfulfilled", "accent"],
  fulfilled: ["Shipped", "info"],
  delivered: ["Delivered", "success"],
  cancelled: ["Cancelled", "neutral"],
};

export function OrderStatusPill({ status }: { status: OrderDisplayStatus }) {
  const [label, tone] = ORDER[status];
  return <StatusPill tone={tone}>{label}</StatusPill>;
}

const PAYMENT: Record<FinancialStatus, [string, Tone]> = {
  pending: ["Pending", "warning"],
  authorized: ["Authorized", "warning"],
  paid: ["Paid", "neutral"],
  partially_refunded: ["Partially refunded", "neutral"],
  refunded: ["Refunded", "neutral"],
  voided: ["Voided", "neutral"],
};

export function PaymentPill({ status, channel, failed }: { status: FinancialStatus; channel?: Channel; failed?: boolean }) {
  if (failed) return <StatusPill tone="danger">Payment failed</StatusPill>;
  if (status === "pending" && channel === "pro") return <StatusPill tone="warning">Invoice due</StatusPill>;
  const [label, tone] = PAYMENT[status];
  return <StatusPill tone={tone}>{label}</StatusPill>;
}

const RETURN: Record<ReturnStatus, [string, Tone]> = {
  requested: ["Requested", "accent"],
  approved: ["Approved", "info"],
  received: ["Received", "warning"],
  refunded: ["Refunded", "success"],
  exchanged: ["Exchanged", "success"],
  denied: ["Denied", "neutral"],
};

export function ReturnStatusPill({ status, kind }: { status: ReturnStatus; kind?: "return" | "repair" }) {
  const [label, tone] = kind === "repair" && status === "exchanged" ? ["Repaired", "success" as Tone] : RETURN[status];
  return <StatusPill tone={tone}>{label}</StatusPill>;
}

const CONTENT: Record<ContentStatus, [string, Tone]> = {
  live: ["Live", "success"],
  scheduled: ["Scheduled", "info"],
  expired: ["Ended", "neutral"],
  draft: ["Draft", "neutral"],
};

export function ContentStatusPill({ status }: { status: ContentStatus }) {
  const [label, tone] = CONTENT[status];
  return <StatusPill tone={tone}>{label}</StatusPill>;
}

const CUSTOMER: Record<CustomerStatus, [string, Tone]> = {
  active: ["Active", "success"],
  inactive: ["Inactive", "neutral"],
  pending: ["Pending", "accent"],
};

export function CustomerStatusPill({ status }: { status: CustomerStatus }) {
  const [label, tone] = CUSTOMER[status];
  return <StatusPill tone={tone}>{label}</StatusPill>;
}

export const CHANNEL_LABEL: Record<Channel, string> = { web: "Online store", pro: "Pro trade", store: "Retail store" };

export function ChannelLabel({ channel }: { channel: Channel }) {
  return <span className="text-slate">{CHANNEL_LABEL[channel]}</span>;
}
