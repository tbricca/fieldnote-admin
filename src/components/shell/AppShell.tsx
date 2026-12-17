"use client";

import { Bell, Boxes, ChevronRight, FileText, Home, Package, Search, ShoppingBag, Undo2, Users } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useEffect, useState, type ReactNode } from "react";
import { alertsApi, CURRENT_USER } from "@/lib/contracts";
import { useQuery } from "@/lib/hooks/useQuery";
import { Avatar, cn } from "@/components/ui/primitives";
import { ToastProvider } from "@/components/ui/toast";
import { CommandPalette } from "./CommandPalette";
import { AlertsDrawer } from "./AlertsDrawer";

/** Only sections that exist. No "Soon" items: hide what isn't built. */
const NAV = [
  { href: "/", label: "Home", icon: Home, exact: true },
  { href: "/orders", label: "Orders", icon: ShoppingBag, children: [{ href: "/returns", label: "Returns", icon: Undo2 }] },
  { href: "/products", label: "Products", icon: Package, children: [{ href: "/inventory", label: "Inventory", icon: Boxes }] },
  { href: "/customers", label: "Customers", icon: Users },
  { href: "/content", label: "Content", icon: FileText },
];

const TITLES: Record<string, string> = { "": "Home", orders: "Orders", returns: "Returns", products: "Products", inventory: "Inventory", customers: "Customers", content: "Content" };

function isActive(pathname: string, href: string, exact?: boolean) {
  return exact ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);
}

function NavLinks() {
  const pathname = usePathname();
  return (
    <>
      {NAV.map((item) => {
          const active = isActive(pathname, item.href, item.exact);
          const childActive = item.children?.some((c) => isActive(pathname, c.href));
          return (
            <div key={item.href}>
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn("flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors", active ? "bg-white/12 text-white" : "text-white/75 hover:bg-white/8 hover:text-white")}
              >
                <item.icon className="size-4" aria-hidden />
                {item.label}
              </Link>
              {item.children && (active || childActive) && (
                <div className="mt-0.5 mb-1 ml-7 space-y-0.5 border-l border-white/15 pl-2">
                  {item.children.map((c) => (
                    <Link
                      key={c.href}
                      href={c.href}
                      aria-current={isActive(pathname, c.href) ? "page" : undefined}
                      className={cn("block rounded-md px-3 py-1.5 text-sm transition-colors", isActive(pathname, c.href) ? "bg-white/12 text-white" : "text-white/65 hover:bg-white/8 hover:text-white")}
                    >
                      {c.label}
                    </Link>
                  ))}
                </div>
              )}
            </div>
          );
        })}
    </>
  );
}

function StaticNavLinks() {
  return (
    <>
      {NAV.map((item) => (
        <Link key={item.href} href={item.href} className="flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium text-white/75">
          <item.icon className="size-4" aria-hidden />
          {item.label}
        </Link>
      ))}
    </>
  );
}

function Sidebar() {
  return (
    <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col bg-primary text-white lg:flex">
      <Link href="/" className="block px-5 pt-6 pb-7">
        <div className="font-display text-xl leading-none font-medium tracking-tight">Fieldnote</div>
        <div className="mt-1 text-xs text-white/60">Ops console</div>
      </Link>
      <nav aria-label="Main" className="flex-1 space-y-0.5 px-3">
        <Suspense fallback={<StaticNavLinks />}>
          <NavLinks />
        </Suspense>
      </nav>
      <div className="m-3 flex items-center gap-3 rounded-md border-t border-white/10 px-2 pt-4 pb-1">
        <Avatar name={CURRENT_USER.name} size="sm" />
        <div className="min-w-0 text-sm">
          <div className="truncate font-medium">{CURRENT_USER.name}</div>
          <div className="truncate text-xs text-white/60">{CURRENT_USER.role}</div>
        </div>
      </div>
      <div className="px-5 pb-4 text-[11px] text-white/45">Demo data · resets on reload</div>
    </aside>
  );
}

function MobileNav() {
  const pathname = usePathname();
  const items = NAV.flatMap((n) => [{ href: n.href, label: n.label, exact: Boolean(n.exact) }, ...(n.children ?? []).map((c) => ({ href: c.href, label: c.label, exact: false }))]);
  return (
    <nav aria-label="Main" className="flex gap-1 overflow-x-auto border-b border-line bg-primary px-3 py-2 lg:hidden">
      {items.map((i) => (
        <Link key={i.href} href={i.href} className={cn("shrink-0 rounded-md px-3 py-1.5 text-sm", isActive(pathname, i.href, i.exact) ? "bg-white/15 text-white" : "text-white/70")}>
          {i.label}
        </Link>
      ))}
    </nav>
  );
}

function Breadcrumb() {
  const pathname = usePathname();
  const parts = pathname.split("/").filter(Boolean);
  const section = parts[0] ?? "";
  return (
    <div className="flex min-w-0 items-center gap-1.5 text-sm">
      <Link href="/" className="text-slate hover:text-ink">
        Admin
      </Link>
      <ChevronRight className="size-3.5 text-slate" aria-hidden />
      {parts.length > 1 ? (
        <>
          <Link href={`/${section}`} className="text-slate hover:text-ink">
            {TITLES[section] ?? section}
          </Link>
          <ChevronRight className="size-3.5 text-slate" aria-hidden />
          <span className="truncate font-medium text-ink">Details</span>
        </>
      ) : (
        <span className="font-medium text-ink">{TITLES[section] ?? section}</span>
      )}
    </div>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [alertsOpen, setAlertsOpen] = useState(false);
  const alerts = useQuery("alerts", () => alertsApi.list());
  const unread = alerts.data?.filter((a) => !a.read).length ?? 0;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((o) => !o);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <ToastProvider>
      <div className="flex min-h-screen">
        <Sidebar />
        <div className="flex min-w-0 flex-1 flex-col">
          <Suspense fallback={<div className="h-12 bg-primary lg:hidden" />}>
            <MobileNav />
          </Suspense>
          <header className="sticky top-0 z-30 flex h-16 items-center gap-4 border-b border-line bg-surface/95 px-6 backdrop-blur">
            <Suspense fallback={<span className="text-sm text-slate">Admin</span>}>
              <Breadcrumb />
            </Suspense>
            <div className="ml-auto flex items-center gap-2">
              <button
                onClick={() => setPaletteOpen(true)}
                className="flex h-10 w-64 items-center gap-2 rounded-md border border-line bg-surface px-3 text-sm text-slate transition-colors hover:border-[color-mix(in_srgb,var(--fn-color-ink)_25%,transparent)] max-md:w-10 max-md:justify-center max-md:px-0"
                aria-label="Search orders, customers and products"
              >
                <Search className="size-4 shrink-0" aria-hidden />
                <span className="flex-1 text-left max-md:hidden">Search…</span>
                <kbd className="rounded-sm border border-line bg-surface-alt px-1.5 text-[11px] font-medium max-md:hidden">⌘K</kbd>
              </button>
              <button onClick={() => setAlertsOpen(true)} className="relative grid size-10 place-items-center rounded-md text-slate hover:bg-surface-alt hover:text-ink" aria-label={`Alerts, ${unread} unread`}>
                <Bell className="size-5" aria-hidden />
                {unread > 0 && <span className="absolute top-1 right-1 grid min-w-[18px] place-items-center rounded-full bg-accent px-1 text-[11px] leading-[18px] font-semibold text-white tabular-nums">{unread}</span>}
              </button>
            </div>
          </header>
          <main className="mx-auto w-full max-w-[1400px] flex-1 px-6 py-8">{children}</main>
        </div>
      </div>
      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />
      <AlertsDrawer open={alertsOpen} onClose={() => setAlertsOpen(false)} alerts={alerts.data ?? []} loading={alerts.loading} />
    </ToastProvider>
  );
}
