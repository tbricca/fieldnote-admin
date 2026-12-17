"use client";

import { AlertTriangle, ChevronLeft, ChevronRight, Footprints, Layers, Package, Search, Shirt, Tent, Watch, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { forwardRef, useEffect, useRef, useState, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode } from "react";
import { initials } from "@/lib/format";

export function cn(...parts: (string | false | null | undefined)[]) {
  return parts.filter(Boolean).join(" ");
}

/* ---------------------------------- Button --------------------------------- */

type ButtonVariant = "primary" | "secondary" | "ghost" | "danger" | "danger-outline";
const BUTTON: Record<ButtonVariant, string> = {
  primary: "bg-primary text-white hover:bg-[color-mix(in_srgb,var(--fn-color-primary)_88%,white)] border border-primary",
  secondary: "bg-surface text-ink border border-line hover:bg-surface-alt",
  ghost: "text-ink hover:bg-[color-mix(in_srgb,var(--fn-color-ink)_6%,transparent)] border border-transparent",
  danger: "bg-danger text-white border border-danger hover:bg-[color-mix(in_srgb,var(--fn-color-danger)_88%,white)]",
  "danger-outline": "bg-surface text-danger border border-[color-mix(in_srgb,var(--fn-color-danger)_35%,transparent)] hover:bg-[color-mix(in_srgb,var(--fn-color-danger)_6%,white)]",
};

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: "sm" | "md";
  icon?: LucideIcon;
  loading?: boolean;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = "secondary", size = "md", icon: Icon, loading, className, children, disabled, ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      disabled={disabled || loading}
      className={cn(
        "inline-flex items-center justify-center gap-1.5 rounded-md font-medium whitespace-nowrap transition-colors disabled:cursor-not-allowed disabled:opacity-50",
        size === "sm" ? "h-8 px-3 text-sm" : "h-10 px-4 text-sm",
        BUTTON[variant],
        className,
      )}
      {...rest}
    >
      {loading ? <span className="size-3.5 animate-spin rounded-full border-2 border-current border-r-transparent" aria-hidden /> : Icon ? <Icon className="size-4" aria-hidden /> : null}
      {children}
    </button>
  );
});

export function ButtonLink({ href, children, variant = "secondary", size = "md", icon: Icon, className, external }: { href: string; children: ReactNode; variant?: ButtonVariant; size?: "sm" | "md"; icon?: LucideIcon; className?: string; external?: boolean }) {
  const cls = cn("inline-flex items-center justify-center gap-1.5 rounded-md font-medium whitespace-nowrap transition-colors", size === "sm" ? "h-8 px-3 text-sm" : "h-10 px-4 text-sm", BUTTON[variant], className);
  if (external)
    return (
      <a href={href} target="_blank" rel="noreferrer" className={cls}>
        {Icon && <Icon className="size-4" aria-hidden />}
        {children}
      </a>
    );
  return (
    <Link href={href} className={cls}>
      {Icon && <Icon className="size-4" aria-hidden />}
      {children}
    </Link>
  );
}

/* ----------------------------------- Card ---------------------------------- */

export function Card({ children, className, padded = true }: { children: ReactNode; className?: string; padded?: boolean }) {
  return <section className={cn("rounded-lg border border-line bg-surface", padded && "p-5", className)}>{children}</section>;
}

export function CardHeader({ title, subtitle, action }: { title: ReactNode; subtitle?: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-4 flex items-start justify-between gap-4">
      <div>
        <h2 className="font-display text-lg font-medium text-ink">{title}</h2>
        {subtitle && <p className="mt-0.5 text-sm text-slate">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

/* -------------------------------- StatusPill ------------------------------- */

export type Tone = "success" | "warning" | "danger" | "neutral" | "info" | "accent";
const TONE: Record<Tone, string> = {
  success: "bg-[color-mix(in_srgb,var(--fn-color-success)_12%,white)] text-success border-[color-mix(in_srgb,var(--fn-color-success)_25%,transparent)]",
  warning: "bg-[color-mix(in_srgb,var(--fn-color-warning)_14%,white)] text-[color-mix(in_srgb,var(--fn-color-warning)_80%,black)] border-[color-mix(in_srgb,var(--fn-color-warning)_30%,transparent)]",
  danger: "bg-[color-mix(in_srgb,var(--fn-color-danger)_10%,white)] text-danger border-[color-mix(in_srgb,var(--fn-color-danger)_25%,transparent)]",
  neutral: "bg-surface-alt text-slate border-line",
  info: "bg-[color-mix(in_srgb,var(--fn-color-primary)_8%,white)] text-primary border-[color-mix(in_srgb,var(--fn-color-primary)_20%,transparent)]",
  accent: "bg-[color-mix(in_srgb,var(--fn-color-accent)_12%,white)] text-[color-mix(in_srgb,var(--fn-color-accent)_85%,black)] border-[color-mix(in_srgb,var(--fn-color-accent)_30%,transparent)]",
};
const DOT: Record<Tone, string> = { success: "bg-success", warning: "bg-warning", danger: "bg-danger", neutral: "bg-slate", info: "bg-primary", accent: "bg-accent" };

export function StatusPill({ tone, children, dot = true, className }: { tone: Tone; children: ReactNode; dot?: boolean; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-xs font-medium whitespace-nowrap", TONE[tone], className)}>
      {dot && <span className={cn("size-1.5 rounded-full", DOT[tone])} aria-hidden />}
      {children}
    </span>
  );
}

export function Tag({ children, tone = "neutral" }: { children: ReactNode; tone?: "neutral" | "sand" }) {
  return <span className={cn("inline-flex items-center rounded-sm px-1.5 py-0.5 text-xs font-medium", tone === "sand" ? "bg-sand text-ink" : "bg-surface-alt text-slate")}>{children}</span>;
}

/* --------------------------------- Checkbox -------------------------------- */

export function Checkbox({ checked, indeterminate, onChange, label, className }: { checked: boolean; indeterminate?: boolean; onChange: (checked: boolean) => void; label: string; className?: string }) {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (ref.current) ref.current.indeterminate = Boolean(indeterminate);
  }, [indeterminate]);
  return (
    <input
      ref={ref}
      type="checkbox"
      aria-label={label}
      checked={checked}
      onChange={(e) => onChange(e.target.checked)}
      onClick={(e) => e.stopPropagation()}
      className={cn("size-4 cursor-pointer rounded-sm accent-[var(--fn-color-primary)]", className)}
    />
  );
}

/* ---------------------------------- Inputs --------------------------------- */

export function SearchInput({ value, onChange, placeholder, className, autoFocus }: { value: string; onChange: (v: string) => void; placeholder: string; className?: string; autoFocus?: boolean }) {
  // Local state so typing feels instant; the URL updates after a short pause.
  const [local, setLocal] = useState(value);
  const [synced, setSynced] = useState(value);
  if (value !== synced) {
    setSynced(value);
    setLocal(value);
  }
  useEffect(() => {
    if (local === value) return;
    const t = setTimeout(() => onChange(local), 250);
    return () => clearTimeout(t);
  }, [local, value, onChange]);
  return (
    <label className={cn("relative block", className)}>
      <span className="sr-only">{placeholder}</span>
      <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate" aria-hidden />
      <input
        value={local}
        autoFocus={autoFocus}
        onChange={(e) => setLocal(e.target.value)}
        placeholder={placeholder}
        className="h-10 w-full rounded-md border border-line bg-surface pr-3 pl-9 text-sm placeholder:text-slate focus:border-primary focus:outline-none"
      />
    </label>
  );
}

export function Input({ label, hint, className, ...rest }: InputHTMLAttributes<HTMLInputElement> & { label: string; hint?: string }) {
  return (
    <label className={cn("block", className)}>
      <span className="mb-1 block text-sm font-medium text-ink">{label}</span>
      <input {...rest} className="h-10 w-full rounded-md border border-line bg-surface px-3 text-sm focus:border-primary focus:outline-none" />
      {hint && <span className="mt-1 block text-xs text-slate">{hint}</span>}
    </label>
  );
}

export function Select<T extends string>({ label, value, onChange, options, className, hideLabel }: { label: string; value: T; onChange: (v: T) => void; options: { value: T; label: string }[]; className?: string; hideLabel?: boolean }) {
  return (
    <label className={cn("block", className)}>
      <span className={cn("mb-1 block text-sm font-medium text-ink", hideLabel && "sr-only")}>{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value as T)} className="h-10 w-full rounded-md border border-line bg-surface px-3 text-sm focus:border-primary focus:outline-none">
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}

export function Segmented<T extends string>({ value, onChange, options, label }: { value: T; onChange: (v: T) => void; options: { value: T; label: string }[]; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex rounded-md border border-line bg-surface p-0.5">
      {options.map((o) => (
        <button
          key={o.value}
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn("h-8 rounded-[6px] px-3 text-sm font-medium transition-colors", value === o.value ? "bg-primary text-white" : "text-slate hover:text-ink")}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/* -------------------------------- Filter chip ------------------------------ */

export function FilterChip({ label, active, onClick, onRemove }: { label: ReactNode; active?: boolean; onClick?: () => void; onRemove?: () => void }) {
  return (
    <span className={cn("inline-flex h-8 items-center gap-1 rounded-full border text-sm", active ? "border-primary bg-[color-mix(in_srgb,var(--fn-color-primary)_8%,white)] text-primary" : "border-line bg-surface text-slate")}>
      <button onClick={onClick} className={cn("h-full rounded-full", onRemove ? "pl-3" : "px-3")}>
        {label}
      </button>
      {onRemove && (
        <button onClick={onRemove} aria-label={`Remove filter`} className="mr-1 grid size-6 place-items-center rounded-full hover:bg-[color-mix(in_srgb,var(--fn-color-primary)_12%,white)]">
          ×
        </button>
      )}
    </span>
  );
}

/* ----------------------------------- Tabs ---------------------------------- */

export function Tabs<T extends string>({ value, onChange, tabs, label }: { value: T; onChange: (v: T) => void; tabs: { value: T; label: string; count?: number }[]; label: string }) {
  return (
    <div role="tablist" aria-label={label} className="flex gap-1 overflow-x-auto border-b border-line">
      {tabs.map((t) => {
        const active = t.value === value;
        return (
          <button
            key={t.value}
            role="tab"
            aria-selected={active}
            onClick={() => onChange(t.value)}
            className={cn("-mb-px flex shrink-0 items-center gap-2 border-b-2 px-3 py-2.5 text-sm font-medium transition-colors", active ? "border-primary text-ink" : "border-transparent text-slate hover:text-ink")}
          >
            {t.label}
            {t.count !== undefined && (
              <span className={cn("rounded-full px-1.5 py-px text-xs tabular-nums", active ? "bg-primary text-white" : "bg-surface-alt text-slate")}>{t.count.toLocaleString()}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}

/* -------------------------------- Pagination ------------------------------- */

export function Pagination({ page, pageSize, total, onPage, noun = "results" }: { page: number; pageSize: number; total: number; onPage: (p: number) => void; noun?: string }) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(total, page * pageSize);
  return (
    <div className="flex items-center justify-between gap-4 px-4 py-3 text-sm text-slate">
      <span className="tabular-nums">
        {from.toLocaleString()}–{to.toLocaleString()} of {total.toLocaleString()} {noun}
      </span>
      <div className="flex items-center gap-1">
        <Button size="sm" variant="ghost" icon={ChevronLeft} disabled={page <= 1} onClick={() => onPage(page - 1)} aria-label="Previous page" />
        <span className="px-2 tabular-nums">
          Page {page} of {pages}
        </span>
        <Button size="sm" variant="ghost" icon={ChevronRight} disabled={page >= pages} onClick={() => onPage(page + 1)} aria-label="Next page" />
      </div>
    </div>
  );
}

/* --------------------------------- States ---------------------------------- */

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("animate-pulse rounded-md bg-[color-mix(in_srgb,var(--fn-color-ink)_7%,transparent)]", className)} aria-hidden />;
}

export function EmptyState({ icon: Icon = Package, title, body, action }: { icon?: LucideIcon; title: string; body?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
      <div className="mb-3 grid size-11 place-items-center rounded-full bg-surface-alt text-slate">
        <Icon className="size-5" aria-hidden />
      </div>
      <p className="font-medium text-ink">{title}</p>
      {body && <p className="mt-1 max-w-sm text-sm text-slate">{body}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function ErrorState({ error, onRetry }: { error: Error; onRetry?: () => void }) {
  return (
    <div role="alert" className="flex flex-col items-center justify-center px-6 py-14 text-center">
      <div className="mb-3 grid size-11 place-items-center rounded-full bg-[color-mix(in_srgb,var(--fn-color-danger)_10%,white)] text-danger">
        <AlertTriangle className="size-5" aria-hidden />
      </div>
      <p className="font-medium text-ink">Couldn&apos;t load this</p>
      <p className="mt-1 max-w-md text-sm text-slate">{error.message}</p>
      {onRetry && (
        <Button className="mt-4" size="sm" onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  );
}

/* ---------------------------------- Avatar --------------------------------- */

export function Avatar({ name, size = "md", tone = "sand" }: { name: string; size?: "sm" | "md"; tone?: "sand" | "dark" }) {
  return (
    <span className={cn("grid shrink-0 place-items-center rounded-full font-medium", size === "sm" ? "size-7 text-[11px]" : "size-9 text-xs", tone === "dark" ? "bg-primary text-white" : "bg-sand text-ink")} aria-hidden>
      {initials(name)}
    </span>
  );
}

/* -------------------------------- ProductThumb ----------------------------- */

const CATEGORY_ICON: Record<string, LucideIcon> = {
  Outerwear: Shirt,
  "Packs & Bags": Package,
  Footwear: Footprints,
  Layers: Layers,
  Accessories: Watch,
  "Camp & Travel": Tent,
};

export function ProductThumb({ src, alt, category, size = "md" }: { src?: string; alt: string; category?: string; size?: "sm" | "md" | "lg" }) {
  const [failed, setFailed] = useState(false);
  const Icon = (category && CATEGORY_ICON[category]) || Package;
  const dim = size === "sm" ? "size-8" : size === "lg" ? "size-20" : "size-10";
  if (src && !failed) {
    // eslint-disable-next-line @next/next/no-img-element -- remote demo imagery, no optimizer needed
    return <img src={src} alt={alt} onError={() => setFailed(true)} className={cn(dim, "shrink-0 rounded-md border border-line object-cover")} />;
  }
  return (
    <span className={cn(dim, "grid shrink-0 place-items-center rounded-md border border-line bg-surface-alt text-slate")} role="img" aria-label={alt}>
      <Icon className={size === "lg" ? "size-7" : "size-4"} aria-hidden />
    </span>
  );
}

/* ------------------------------- Page header ------------------------------- */

export function PageHeader({ title, description, actions, badge }: { title: ReactNode; description?: ReactNode; actions?: ReactNode; badge?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <div className="flex items-center gap-3">
          <h1 className="font-display text-2xl font-medium tracking-tight text-ink">{title}</h1>
          {badge}
        </div>
        {description && <p className="mt-1 text-sm text-slate">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}
