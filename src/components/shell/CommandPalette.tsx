"use client";

import { ArrowRight, Boxes, FileText, Package, Search, ShoppingBag, Undo2, User, Users } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { searchApi, type SearchResults } from "@/lib/contracts";
import { money } from "@/lib/format";
import { cn, ProductThumb } from "@/components/ui/primitives";
import { useMounted } from "@/lib/hooks/useMounted";

interface Item {
  id: string;
  group: string;
  label: string;
  sub?: string;
  href: string;
  icon: typeof Search;
  thumb?: string;
}

const ACTIONS: Item[] = [
  { id: "a-unfulfilled", group: "Go to", label: "Orders to fulfill", href: "/orders?tab=unfulfilled", icon: ShoppingBag },
  { id: "a-returns", group: "Go to", label: "Return requests", href: "/returns", icon: Undo2 },
  { id: "a-low", group: "Go to", label: "Low-stock inventory", href: "/inventory?stock=low", icon: Boxes },
  { id: "a-pending", group: "Go to", label: "Customers pending verification", href: "/customers?tab=pending", icon: Users },
  { id: "a-content", group: "Go to", label: "Content calendar", href: "/content", icon: FileText },
];

const RECENT_KEY = "fn-admin-recent-search";

function readRecent(): string[] {
  try {
    return JSON.parse(localStorage.getItem(RECENT_KEY) ?? "[]");
  } catch {
    return [];
  }
}

export function CommandPalette({ open, onClose }: { open: boolean; onClose: () => void }) {
  const mounted = useMounted();
  if (!open || !mounted) return null;
  return createPortal(<Palette onClose={onClose} />, document.body);
}

function Palette({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [results, setResults] = useState<SearchResults | null>(null);
  const [active, setActive] = useState(0);
  const [recent] = useState<string[]>(() => readRecent());
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  useEffect(() => {
    let cancelled = false;
    if (!q.trim()) return;
    searchApi.search(q).then((r) => !cancelled && setResults(r));
    return () => {
      cancelled = true;
    };
  }, [q]);

  const items: Item[] = useMemo(() => {
    if (!q.trim() || !results) return ACTIONS;
    return [
      ...results.orders.map((o) => ({ id: `o-${o.id}`, group: "Orders", label: o.name, sub: `${o.customer} · ${money(o.total)}`, href: `/orders/${o.id}`, icon: ShoppingBag })),
      ...results.customers.map((c) => ({ id: `c-${c.id}`, group: "Customers", label: c.name, sub: c.email, href: `/customers?customer=${c.id}`, icon: User })),
      ...results.products.map((p) => ({ id: `p-${p.id}`, group: "Products", label: p.title, sub: p.sku, href: `/products/${p.id}`, icon: Package, thumb: p.imageUrl ?? "" })),
      ...ACTIONS.filter((a) => a.label.toLowerCase().includes(q.trim().toLowerCase())),
    ];
  }, [q, results]);

  const go = (item: Item) => {
    try {
      if (q.trim()) localStorage.setItem(RECENT_KEY, JSON.stringify([q.trim(), ...readRecent().filter((r) => r !== q.trim())].slice(0, 5)));
    } catch {
      /* storage unavailable: fine */
    }
    router.push(item.href);
    onClose();
  };

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") onClose();
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((a) => Math.min(items.length - 1, a + 1));
    }
    if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => Math.max(0, a - 1));
    }
    if (e.key === "Enter" && items[active]) go(items[active]);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-ink/40 p-4 pt-[12vh]" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-label="Search" className="w-full max-w-xl overflow-hidden rounded-lg bg-surface shadow-2xl" onKeyDown={onKey}>
        <div className="flex items-center gap-3 border-b border-line px-4">
          <Search className="size-4 text-slate" aria-hidden />
          <input
            ref={inputRef}
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setActive(0);
            }}
            placeholder="Search orders, customers, products…"
            className="h-14 flex-1 bg-transparent text-base outline-none placeholder:text-slate"
            aria-label="Search"
          />
          <kbd className="rounded-sm border border-line px-1.5 text-[11px] text-slate">Esc</kbd>
        </div>
        <div className="max-h-[60vh] overflow-y-auto py-2" role="listbox">
          {q.trim() && items.length === 0 && <p className="px-4 py-8 text-center text-sm text-slate">No matches for &ldquo;{q}&rdquo;</p>}
          {items.map((item, i) => {
            const header = i === 0 || items[i - 1].group !== item.group ? item.group : null;
            return (
              <div key={item.id}>
                {header && <div className="px-4 pt-2 pb-1 text-xs font-semibold tracking-wide text-slate uppercase">{header}</div>}
                <button
                  role="option"
                  aria-selected={i === active}
                  onMouseEnter={() => setActive(i)}
                  onClick={() => go(item)}
                  className={cn("flex w-full items-center gap-3 px-4 py-2 text-left text-sm", i === active && "bg-surface-alt")}
                >
                  {item.thumb !== undefined ? <ProductThumb src={item.thumb || undefined} alt="" size="sm" /> : <item.icon className="size-4 shrink-0 text-slate" aria-hidden />}
                  <span className="min-w-0 flex-1">
                    <span className="font-medium text-ink">{item.label}</span>
                    {item.sub && <span className="ml-2 truncate text-slate">{item.sub}</span>}
                  </span>
                  {i === active && <ArrowRight className="size-4 text-slate" aria-hidden />}
                </button>
              </div>
            );
          })}
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-line px-4 py-2.5 text-xs text-slate">
          <span>
            <kbd className="font-semibold">#</kbd> orders
          </span>
          <span>
            <kbd className="font-semibold">@</kbd> customers
          </span>
          <span>
            <kbd className="font-semibold">$</kbd> products
          </span>
          {recent.length > 0 && !q && (
            <span className="ml-auto flex items-center gap-1">
              Recent:
              {recent.slice(0, 3).map((r) => (
                <button key={r} onClick={() => setQ(r)} className="rounded-sm bg-surface-alt px-1.5 py-0.5 text-ink hover:bg-sand">
                  {r}
                </button>
              ))}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
