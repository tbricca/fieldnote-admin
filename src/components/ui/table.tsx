"use client";

import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";
import type { ReactNode, TdHTMLAttributes, ThHTMLAttributes } from "react";
import { cn, Skeleton } from "./primitives";

export function Table({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn("relative overflow-x-auto", className)}>
      <table className="w-full min-w-[720px] border-collapse text-sm">{children}</table>
    </div>
  );
}

export function THead({ children }: { children: ReactNode }) {
  return <thead className="border-b border-line bg-surface-alt/60 text-left">{children}</thead>;
}

export function Th({ children, className, sortKey, sort, dir, onSort, align = "left", ...rest }: ThHTMLAttributes<HTMLTableCellElement> & { sortKey?: string; sort?: string; dir?: "asc" | "desc"; onSort?: (key: string) => void; align?: "left" | "right" }) {
  const active = sortKey && sort === sortKey;
  const Icon = active ? (dir === "asc" ? ArrowUp : ArrowDown) : ArrowUpDown;
  return (
    <th
      scope="col"
      aria-sort={active ? (dir === "asc" ? "ascending" : "descending") : undefined}
      className={cn("px-3 py-2.5 text-xs font-semibold tracking-wide whitespace-nowrap text-slate uppercase", align === "right" && "text-right", className)}
      {...rest}
    >
      {sortKey && onSort ? (
        <button onClick={() => onSort(sortKey)} className={cn("inline-flex items-center gap-1 uppercase hover:text-ink", active && "text-ink")}>
          {children}
          <Icon className={cn("size-3", !active && "opacity-40")} aria-hidden />
        </button>
      ) : (
        children
      )}
    </th>
  );
}

export function Tr({ children, onClick, selected, className }: { children: ReactNode; onClick?: () => void; selected?: boolean; className?: string }) {
  return (
    <tr
      onClick={onClick}
      className={cn("border-b border-line last:border-0", onClick && "cursor-pointer hover:bg-surface-alt/70", selected && "bg-[color-mix(in_srgb,var(--fn-color-primary)_5%,white)]", className)}
    >
      {children}
    </tr>
  );
}

export function Td({ children, className, align = "left", ...rest }: TdHTMLAttributes<HTMLTableCellElement> & { align?: "left" | "right" }) {
  return (
    <td className={cn("px-3 py-3 align-middle", align === "right" && "text-right tabular-nums", className)} {...rest}>
      {children}
    </td>
  );
}

export function TableSkeleton({ rows = 8, cols = 6 }: { rows?: number; cols?: number }) {
  return (
    <div className="divide-y divide-line" aria-busy="true" aria-label="Loading">
      {Array.from({ length: rows }, (_, r) => (
        <div key={r} className="flex items-center gap-6 px-4 py-4">
          {Array.from({ length: cols }, (_, c) => (
            <Skeleton key={c} className={cn("h-4", c === 0 ? "w-24" : c === 1 ? "w-40" : "w-20")} />
          ))}
        </div>
      ))}
    </div>
  );
}

/** Cycle sort: new key -> desc, same key flips. */
export function nextSort(current: { sort: string; dir: "asc" | "desc" }, key: string): { sort: string; dir: "asc" | "desc" } {
  if (current.sort !== key) return { sort: key, dir: key === "name" || key === "customer" || key === "title" || key === "email" ? "asc" : "desc" };
  return { sort: key, dir: current.dir === "asc" ? "desc" : "asc" };
}
