"use client";

import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";
import Link from "next/link";
import { change, formatChange, money, number, percent } from "@/lib/format";
import { cn, Skeleton } from "./primitives";

export function KpiTile({
  label,
  value,
  previous,
  format,
  goodWhen = "up",
  caption,
  href,
}: {
  label: string;
  value: number;
  previous?: number;
  format: "money" | "number" | "percent";
  goodWhen?: "up" | "down";
  caption?: string;
  href?: string;
}) {
  const fmt = format === "money" ? (n: number) => (n >= 10000 ? money(Math.round(n)).replace(/\.00$/, "") : money(n)) : format === "percent" ? (n: number) => percent(n, 2) : number;
  const c = previous === undefined ? undefined : change(value, previous);
  const good = c === undefined || c === null || c === 0 ? null : (c > 0) === (goodWhen === "up");
  const Icon = c === undefined || c === null || Math.abs(c) < 0.0005 ? Minus : c > 0 ? ArrowUpRight : ArrowDownRight;
  const body = (
    <>
      <div className="text-sm text-slate">{label}</div>
      <div className="mt-1.5 font-display text-xl font-medium tracking-tight text-ink tabular-nums">{fmt(value)}</div>
      <div className="mt-1 flex items-center gap-1.5 text-xs">
        {c !== undefined && (
          <span className={cn("inline-flex items-center gap-0.5 font-medium tabular-nums", good === null ? "text-slate" : good ? "text-success" : "text-danger")}>
            <Icon className="size-3.5" aria-hidden />
            {formatChange(c)}
          </span>
        )}
        <span className="truncate text-slate">{caption ?? "vs previous period"}</span>
      </div>
    </>
  );
  const cls = "block rounded-lg border border-line bg-surface p-4";
  return href ? (
    <Link href={href} className={cn(cls, "transition-colors hover:border-[color-mix(in_srgb,var(--fn-color-primary)_35%,transparent)]")}>
      {body}
    </Link>
  ) : (
    <div className={cls}>{body}</div>
  );
}

export function KpiSkeleton() {
  return (
    <div className="rounded-lg border border-line bg-surface p-4">
      <Skeleton className="h-4 w-24" />
      <Skeleton className="mt-3 h-6 w-28" />
      <Skeleton className="mt-2 h-3 w-32" />
    </div>
  );
}
