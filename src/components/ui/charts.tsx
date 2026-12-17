"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { cn } from "./primitives";

/*
 * Small hand-rolled SVG charts (no chart library). Rules followed:
 * one axis, 2px lines, hairline solid gridlines, a crosshair tooltip on
 * lines, per-bar tooltips on bars, a legend for two series, and a table
 * view so no value is tooltip-only. The current period is brand green;
 * the previous period is context gray.
 */

const CURRENT = "var(--fn-color-primary)";
const PREVIOUS = "color-mix(in srgb, var(--fn-color-slate) 45%, white)";

function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    if (!ref.current) return;
    const ro = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, []);
  return { ref, width };
}

function niceMax(v: number) {
  if (v <= 0) return 1;
  const exp = Math.pow(10, Math.floor(Math.log10(v)));
  const n = v / exp;
  const step = n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10;
  return step * exp;
}

/** Evenly spaced axis labels, always including the last one, never crowding it. */
function showLabel(i: number, n: number, every: number) {
  if (i === n - 1) return true;
  return i % every === 0 && n - 1 - i >= every * 0.75;
}

export interface LinePoint {
  label: string;
  value: number; // NaN = not happened yet
  previous?: number;
}

function Legend({ items }: { items: { label: string; color: string }[] }) {
  return (
    <div className="flex items-center gap-4 text-xs text-slate">
      {items.map((i) => (
        <span key={i.label} className="inline-flex items-center gap-1.5">
          <span className="h-0.5 w-4 rounded-full" style={{ background: i.color }} aria-hidden />
          {i.label}
        </span>
      ))}
    </div>
  );
}

function TableToggle({ showTable, onToggle }: { showTable: boolean; onToggle: () => void }) {
  return (
    <button onClick={onToggle} className="text-xs font-medium text-slate underline-offset-2 hover:text-ink hover:underline">
      {showTable ? "View chart" : "View as table"}
    </button>
  );
}

export function LineChart({
  data,
  height = 240,
  formatValue,
  formatLabel,
  formatTooltipLabel,
  currentLabel = "This period",
  previousLabel = "Previous period",
  header,
  partialLast = false,
}: {
  data: LinePoint[];
  height?: number;
  formatValue: (n: number) => string;
  formatLabel: (label: string, i: number) => string;
  formatTooltipLabel?: (label: string) => string;
  currentLabel?: string;
  previousLabel?: string;
  header?: ReactNode;
  /** Draw the last segment dashed: that bucket is still filling up. */
  partialLast?: boolean;
}) {
  const { ref, width } = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const [showTable, setShowTable] = useState(false);
  const hasPrev = data.some((d) => d.previous !== undefined);
  const pad = { top: 12, right: 12, bottom: 26, left: 56 };
  const innerW = Math.max(0, width - pad.left - pad.right);
  const innerH = height - pad.top - pad.bottom;
  const max = niceMax(Math.max(1, ...data.flatMap((d) => [Number.isFinite(d.value) ? d.value : 0, d.previous ?? 0])));
  const x = (i: number) => pad.left + (data.length <= 1 ? innerW / 2 : (i / (data.length - 1)) * innerW);
  const y = (v: number) => pad.top + innerH - (v / max) * innerH;
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => t * max);

  const lastIdx = data.length - 1;
  const path = (key: "value" | "previous", upto = data.length - 1) => {
    let d = "";
    let pen = false;
    data.slice(0, upto + 1).forEach((p, i) => {
      const v = p[key];
      if (v === undefined || !Number.isFinite(v)) {
        pen = false;
        return;
      }
      d += `${pen ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`;
      pen = true;
    });
    return d;
  };

  const labelEvery = Math.max(1, Math.ceil(data.length / Math.max(2, Math.floor(innerW / 90))));
  const onMove = (clientX: number) => {
    const rect = ref.current!.getBoundingClientRect();
    const rel = clientX - rect.left - pad.left;
    const i = Math.round((rel / Math.max(1, innerW)) * (data.length - 1));
    setHover(Math.max(0, Math.min(data.length - 1, i)));
  };
  const hp = hover !== null ? data[hover] : null;

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        {header ?? <span />}
        <div className="flex items-center gap-4">
          {hasPrev && !showTable && (
            <Legend
              items={[
                { label: currentLabel, color: CURRENT },
                { label: previousLabel, color: PREVIOUS },
              ]}
            />
          )}
          <TableToggle showTable={showTable} onToggle={() => setShowTable((s) => !s)} />
        </div>
      </div>
      {showTable ? (
        <div className="max-h-[260px] overflow-y-auto rounded-md border border-line">
          <table className="w-full text-sm">
            <thead className="sticky top-0 bg-surface-alt text-left text-xs text-slate uppercase">
              <tr>
                <th className="px-3 py-2">Period</th>
                <th className="px-3 py-2 text-right">{currentLabel}</th>
                {hasPrev && <th className="px-3 py-2 text-right">{previousLabel}</th>}
              </tr>
            </thead>
            <tbody>
              {data.map((d, i) => (
                <tr key={d.label} className="border-t border-line">
                  <td className="px-3 py-1.5">{(formatTooltipLabel ?? ((l: string) => formatLabel(l, i)))(d.label)}</td>
                  <td className="px-3 py-1.5 text-right tabular-nums">{Number.isFinite(d.value) ? formatValue(d.value) : "—"}</td>
                  {hasPrev && <td className="px-3 py-1.5 text-right text-slate tabular-nums">{d.previous !== undefined ? formatValue(d.previous) : "—"}</td>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div ref={ref} className="relative select-none" style={{ height }} onPointerMove={(e) => onMove(e.clientX)} onPointerLeave={() => setHover(null)}>
          {width > 0 && (
            <svg width={width} height={height} role="img" aria-label={`${currentLabel} chart`}>
              {ticks.map((t) => (
                <g key={t}>
                  <line x1={pad.left} x2={width - pad.right} y1={y(t)} y2={y(t)} stroke="color-mix(in srgb, var(--fn-color-ink) 8%, transparent)" strokeWidth={1} />
                  <text x={pad.left - 8} y={y(t)} dy="0.32em" textAnchor="end" className="fill-slate text-[11px] tabular-nums">
                    {formatValue(t)}
                  </text>
                </g>
              ))}
              {data.map((d, i) =>
                showLabel(i, data.length, labelEvery) ? (
                  <text key={d.label} x={x(i)} y={height - 6} textAnchor={i === 0 ? "start" : i === data.length - 1 ? "end" : "middle"} className="fill-slate text-[11px]">
                    {formatLabel(d.label, i)}
                  </text>
                ) : null,
              )}
              {hasPrev && <path d={path("previous")} fill="none" stroke={PREVIOUS} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />}
              <path d={path("value", partialLast ? lastIdx - 1 : lastIdx)} fill="none" stroke={CURRENT} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
              {partialLast && lastIdx > 0 && Number.isFinite(data[lastIdx].value) && Number.isFinite(data[lastIdx - 1].value) && (
                <path d={`M${x(lastIdx - 1)},${y(data[lastIdx - 1].value)}L${x(lastIdx)},${y(data[lastIdx].value)}`} fill="none" stroke={CURRENT} strokeWidth={2} strokeDasharray="4 4" strokeLinecap="round" />
              )}
              {hp && hover !== null && (
                <g>
                  <line x1={x(hover)} x2={x(hover)} y1={pad.top} y2={pad.top + innerH} stroke="color-mix(in srgb, var(--fn-color-ink) 25%, transparent)" strokeWidth={1} />
                  {hp.previous !== undefined && <circle cx={x(hover)} cy={y(hp.previous)} r={4} fill={PREVIOUS} stroke="white" strokeWidth={2} />}
                  {Number.isFinite(hp.value) && <circle cx={x(hover)} cy={y(hp.value)} r={4.5} fill={CURRENT} stroke="white" strokeWidth={2} />}
                </g>
              )}
            </svg>
          )}
          {hp && hover !== null && (
            <div
              className="pointer-events-none absolute top-1 z-10 min-w-[160px] rounded-md border border-line bg-surface px-3 py-2 text-xs shadow-md"
              style={{ left: Math.min(Math.max(0, x(hover) + 12), Math.max(0, width - 180)) }}
            >
              <div className="mb-1 text-slate">
                {(formatTooltipLabel ?? ((l: string) => formatLabel(l, hover)))(hp.label)}
                {partialLast && hover === lastIdx && " (so far)"}
              </div>
              <div className="flex items-center justify-between gap-4">
                <span className="inline-flex items-center gap-1.5 text-slate">
                  <span className="h-0.5 w-3 rounded-full" style={{ background: CURRENT }} />
                  {currentLabel}
                </span>
                <strong className="text-ink tabular-nums">{Number.isFinite(hp.value) ? formatValue(hp.value) : "—"}</strong>
              </div>
              {hp.previous !== undefined && (
                <div className="mt-0.5 flex items-center justify-between gap-4">
                  <span className="inline-flex items-center gap-1.5 text-slate">
                    <span className="h-0.5 w-3 rounded-full" style={{ background: PREVIOUS }} />
                    {previousLabel}
                  </span>
                  <strong className="text-ink tabular-nums">{formatValue(hp.previous)}</strong>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export function BarChart({
  data,
  height = 180,
  formatLabel,
  formatTooltipLabel,
  valueLabel,
  header,
}: {
  data: { label: string; value: number; previous?: number }[];
  height?: number;
  formatLabel: (label: string, i: number) => string;
  formatTooltipLabel: (label: string) => string;
  valueLabel: string;
  header?: ReactNode;
}) {
  const { ref, width } = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const [showTable, setShowTable] = useState(false);
  const pad = { top: 10, right: 4, bottom: 24, left: 32 };
  const innerW = Math.max(0, width - pad.left - pad.right);
  const innerH = height - pad.top - pad.bottom;
  const max = niceMax(Math.max(1, ...data.map((d) => d.value)));
  const slot = data.length ? innerW / data.length : 0;
  const barW = Math.max(2, Math.min(28, slot - 2)); // 2px surface gap between bars
  const y = (v: number) => pad.top + innerH - (v / max) * innerH;
  const ticks = useMemo(() => (max <= 4 ? Array.from({ length: max + 1 }, (_, i) => i) : [0, max / 2, max]), [max]);
  const labelEvery = Math.max(1, Math.ceil(data.length / Math.max(2, Math.floor(innerW / 70))));

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        {header ?? <span />}
        <TableToggle showTable={showTable} onToggle={() => setShowTable((s) => !s)} />
      </div>
      {showTable ? (
        <div className="max-h-[220px] overflow-y-auto rounded-md border border-line">
          <table className="w-full text-sm">
            <thead className="sticky top-0 bg-surface-alt text-left text-xs text-slate uppercase">
              <tr>
                <th className="px-3 py-2">Day</th>
                <th className="px-3 py-2 text-right">{valueLabel}</th>
              </tr>
            </thead>
            <tbody>
              {data.map((d) => (
                <tr key={d.label} className="border-t border-line">
                  <td className="px-3 py-1.5">{formatTooltipLabel(d.label)}</td>
                  <td className="px-3 py-1.5 text-right tabular-nums">{d.value}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div ref={ref} className="relative" style={{ height }} onPointerLeave={() => setHover(null)}>
          {width > 0 && (
            <svg width={width} height={height} role="img" aria-label={`${valueLabel} by day`}>
              {ticks.map((t) => (
                <g key={t}>
                  <line x1={pad.left} x2={width - pad.right} y1={y(t)} y2={y(t)} stroke="color-mix(in srgb, var(--fn-color-ink) 8%, transparent)" />
                  <text x={pad.left - 6} y={y(t)} dy="0.32em" textAnchor="end" className="fill-slate text-[11px] tabular-nums">
                    {Number.isInteger(t) ? t : t.toFixed(1)}
                  </text>
                </g>
              ))}
              {data.map((d, i) => {
                const cx = pad.left + slot * i + slot / 2;
                const h = Math.max(d.value > 0 ? 2 : 0, innerH - (y(d.value) - pad.top));
                return (
                  <g key={d.label} onPointerEnter={() => setHover(i)} onFocus={() => setHover(i)} tabIndex={0} aria-label={`${formatTooltipLabel(d.label)}: ${d.value}`}>
                    <rect x={cx - slot / 2} y={pad.top} width={slot} height={innerH} fill="transparent" />
                    {/* square at the baseline, 4px rounded data-end */}
                    <path
                      d={h > 0 ? `M${cx - barW / 2},${pad.top + innerH} v${-(h - Math.min(4, h))} q0,${-Math.min(4, h)} ${Math.min(4, barW / 2)},${-Math.min(4, h)} h${barW - 2 * Math.min(4, barW / 2)} q${Math.min(4, barW / 2)},0 ${Math.min(4, barW / 2)},${Math.min(4, h)} v${h - Math.min(4, h)} z` : ""}
                      fill={CURRENT}
                      opacity={hover === null || hover === i ? 1 : 0.55}
                    />
                    {showLabel(i, data.length, labelEvery) && (
                      <text x={cx} y={height - 6} textAnchor={i === 0 ? "start" : i === data.length - 1 ? "end" : "middle"} className="fill-slate text-[11px]">
                        {formatLabel(d.label, i)}
                      </text>
                    )}
                  </g>
                );
              })}
            </svg>
          )}
          {hover !== null && data[hover] && (
            <div className="pointer-events-none absolute top-0 z-10 rounded-md border border-line bg-surface px-3 py-1.5 text-xs shadow-md" style={{ left: Math.min(Math.max(0, pad.left + slot * hover + slot / 2 + 10), Math.max(0, width - 150)) }}>
              <div className="text-slate">{formatTooltipLabel(data[hover].label)}</div>
              <div>
                <strong className="text-ink tabular-nums">{data[hover].value}</strong> <span className="text-slate">{valueLabel.toLowerCase()}</span>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/** Horizontal share bars with direct labels (identity by label, not color). */
export function ShareBars({ items, format }: { items: { label: string; value: number; sub?: string }[]; format: (n: number) => string }) {
  const max = Math.max(1, ...items.map((i) => i.value));
  return (
    <ul className="space-y-3">
      {items.map((i) => (
        <li key={i.label}>
          <div className="mb-1 flex items-baseline justify-between gap-3 text-sm">
            <span className="text-ink">{i.label}</span>
            <span className="tabular-nums">
              <strong className="font-medium text-ink">{format(i.value)}</strong>
              {i.sub && <span className="ml-2 text-xs text-slate">{i.sub}</span>}
            </span>
          </div>
          <div className="h-2 rounded-full bg-surface-alt">
            <div className={cn("h-2 rounded-full bg-primary")} style={{ width: `${(i.value / max) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

/** Tiny inline trend for product rows. Decorative: the number beside it carries the value. */
export function Sparkline({ values, width = 80, height = 24 }: { values: number[]; width?: number; height?: number }) {
  const max = Math.max(1, ...values);
  const d = values.map((v, i) => `${i ? "L" : "M"}${((i / Math.max(1, values.length - 1)) * width).toFixed(1)},${(height - 2 - (v / max) * (height - 4)).toFixed(1)}`).join("");
  return (
    <svg width={width} height={height} aria-hidden>
      <path d={d} fill="none" stroke={CURRENT} strokeWidth={1.5} strokeLinejoin="round" />
    </svg>
  );
}
