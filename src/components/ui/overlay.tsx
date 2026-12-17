"use client";

import { X } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useMounted } from "@/lib/hooks/useMounted";
import { Button, cn } from "./primitives";

function useEscape(open: boolean, onClose: () => void) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);
}

function useFocusOnOpen(open: boolean) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement as HTMLElement | null;
    // Prefer the element marked data-autofocus (e.g. the confirm button), then the first field or button.
    const el =
      ref.current?.querySelector<HTMLElement>("[data-autofocus]") ??
      ref.current?.querySelector<HTMLElement>("input, select, textarea, button:not([aria-label='Close'])");
    el?.focus();
    return () => previous?.focus?.();
  }, [open]);
  return ref;
}

export function Dialog({ open, onClose, title, description, children, footer, size = "md" }: { open: boolean; onClose: () => void; title: string; description?: ReactNode; children?: ReactNode; footer?: ReactNode; size?: "sm" | "md" | "lg" }) {
  useEscape(open, onClose);
  const ref = useFocusOnOpen(open);
  const mounted = useMounted();
  if (!open || !mounted) return null;
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-ink/40 p-4 pt-[10vh]" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={ref} role="dialog" aria-modal="true" aria-labelledby="dialog-title" className={cn("w-full rounded-lg bg-surface shadow-xl", size === "sm" ? "max-w-md" : size === "lg" ? "max-w-2xl" : "max-w-lg")}>
        <div className="flex items-start justify-between gap-4 border-b border-line px-5 py-4">
          <div>
            <h2 id="dialog-title" className="font-display text-lg font-medium">
              {title}
            </h2>
            {description && <div className="mt-1 text-sm text-slate">{description}</div>}
          </div>
          <button onClick={onClose} aria-label="Close" className="grid size-8 place-items-center rounded-md text-slate hover:bg-surface-alt">
            <X className="size-4" />
          </button>
        </div>
        {children && <div className="px-5 py-4">{children}</div>}
        {footer && <div className="flex justify-end gap-2 border-t border-line px-5 py-3">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  body,
  confirmLabel,
  tone = "danger",
  pending,
  children,
  confirmDisabled,
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  body: ReactNode;
  confirmLabel: string;
  tone?: "danger" | "primary";
  pending?: boolean;
  children?: ReactNode;
  confirmDisabled?: boolean;
}) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={title}
      size="sm"
      description={body}
      footer={
        <>
          {/* Destructive confirms focus Cancel, so Enter can't delete by accident. */}
          <Button onClick={onClose} variant="secondary" data-autofocus={tone === "danger" ? true : undefined}>
            Cancel
          </Button>
          <Button onClick={onConfirm} variant={tone === "danger" ? "danger" : "primary"} loading={pending} disabled={confirmDisabled} data-autofocus={tone === "danger" ? undefined : true}>
            {confirmLabel}
          </Button>
        </>
      }
    >
      {children}
    </Dialog>
  );
}

export function Drawer({ open, onClose, title, subtitle, children, footer, width = "md" }: { open: boolean; onClose: () => void; title: ReactNode; subtitle?: ReactNode; children: ReactNode; footer?: ReactNode; width?: "md" | "lg" }) {
  useEscape(open, onClose);
  const ref = useFocusOnOpen(open);
  const mounted = useMounted();
  if (!open || !mounted) return null;
  return createPortal(
    <div className="fixed inset-0 z-40 flex justify-end bg-ink/30" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={ref} role="dialog" aria-modal="true" className={cn("flex h-full w-full flex-col bg-surface shadow-xl", width === "lg" ? "max-w-2xl" : "max-w-md")}>
        <div className="flex items-start justify-between gap-4 border-b border-line px-5 py-4">
          <div className="min-w-0">
            <h2 className="truncate font-display text-lg font-medium">{title}</h2>
            {subtitle && <div className="mt-0.5 text-sm text-slate">{subtitle}</div>}
          </div>
          <button onClick={onClose} aria-label="Close" className="grid size-8 shrink-0 place-items-center rounded-md text-slate hover:bg-surface-alt">
            <X className="size-4" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>
        {footer && <div className="flex flex-wrap justify-end gap-2 border-t border-line px-5 py-3">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}
