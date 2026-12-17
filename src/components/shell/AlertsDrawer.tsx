"use client";

import { AlertOctagon, AlertTriangle, CircleCheck, Info } from "lucide-react";
import Link from "next/link";
import { alertsApi, type Alert } from "@/lib/contracts";
import { Button, cn, Skeleton } from "@/components/ui/primitives";
import { Drawer } from "@/components/ui/overlay";

const ICON = { critical: AlertOctagon, warning: AlertTriangle, info: Info };
const COLOR = { critical: "text-danger", warning: "text-warning", info: "text-primary" };

export function AlertsDrawer({ open, onClose, alerts, loading }: { open: boolean; onClose: () => void; alerts: Alert[]; loading: boolean }) {
  const unread = alerts.filter((a) => !a.read);
  const groups = ["Commerce + content", "Orders", "Integrations"] as const;
  return (
    <Drawer
      open={open}
      onClose={onClose}
      title="Alerts"
      subtitle={`${unread.length} unread`}
      footer={
        <Button size="sm" variant="ghost" disabled={!unread.length} onClick={() => alertsApi.markRead(unread.map((a) => a.id))}>
          Mark all as read
        </Button>
      }
    >
      {loading ? (
        <div className="space-y-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-16" />
          ))}
        </div>
      ) : (
        <div className="space-y-6">
          {groups.map((g) => {
            const items = alerts.filter((a) => a.group === g);
            if (!items.length) return null;
            return (
              <section key={g}>
                <h3 className="mb-2 text-xs font-semibold tracking-wide text-slate uppercase">{g}</h3>
                <ul className="space-y-2">
                  {items.map((a) => {
                    const Icon = g === "Integrations" ? CircleCheck : ICON[a.severity];
                    return (
                      <li key={a.id} className={cn("relative rounded-md border border-line p-3", !a.read && "bg-surface-alt")}>
                        <div className="flex gap-3">
                          <Icon className={cn("mt-0.5 size-4 shrink-0", g === "Integrations" ? "text-success" : COLOR[a.severity])} aria-hidden />
                          <div className="min-w-0 flex-1">
                            <Link href={a.href} onClick={() => { alertsApi.markRead([a.id]); onClose(); }} className="text-sm font-medium text-ink after:absolute after:inset-0 hover:underline">
                              {a.title}
                            </Link>
                            <p className="mt-0.5 text-sm text-slate">{a.body}</p>
                          </div>
                          {g !== "Integrations" && (
                            <button
                              onClick={() => alertsApi.markRead([a.id], !a.read)}
                              className="relative z-10 self-start text-xs text-slate hover:text-ink"
                              aria-label={a.read ? "Mark as unread" : "Mark as read"}
                            >
                              {a.read ? "Unread" : "Read"}
                            </button>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </section>
            );
          })}
        </div>
      )}
    </Drawer>
  );
}
