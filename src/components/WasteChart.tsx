"use client";

import { useState } from "react";
import { fmtDayLong, fmtMoney, fmtWeekday } from "@/lib/inventory";
import type { DaySummary, Item, WasteByItem } from "@/lib/types";
import { Card, SegmentedControl } from "./ui";

type View = "chart" | "table";

const PLOT_HEIGHT = 260;

/** Round the axis up to a clean step so ticks read 0 / 20 / 40 / 60. */
function niceAxis(max: number): { top: number; ticks: number[] } {
  const steps = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000];
  const step = steps.find((s) => Math.ceil(max / s) <= 4) ?? Math.ceil(max / 4);
  const top = Math.max(step, Math.ceil(max / step) * step);
  const ticks: number[] = [];
  for (let t = 0; t <= top; t += step) ticks.push(t);
  return { top, ticks };
}

export function WasteChart({
  week,
  wasteByItem,
  itemsById,
  className,
}: {
  week: DaySummary[];
  wasteByItem: WasteByItem[];
  itemsById: Map<string, Item>;
  className?: string;
}) {
  const [view, setView] = useState<View>("chart");
  const [hover, setHover] = useState<number | null>(null);

  const total = week.reduce((s, d) => s + d.wastedCost, 0);
  const totalUsed = week.reduce((s, d) => s + d.usedCost, 0);
  const max = Math.max(...week.map((d) => d.wastedCost), 1);
  const maxIndex = week.findIndex((d) => d.wastedCost === max);
  const { top, ticks } = niceAxis(max);

  const byItem = wasteByItem
    .map((w) => ({ ...w, name: w.itemId === "other" ? "Other items" : (itemsById.get(w.itemId)?.name ?? w.itemId) }))
    .sort((a, b) => (a.itemId === "other" ? 1 : b.itemId === "other" ? -1 : b.cost - a.cost));
  const maxItem = Math.max(...byItem.map((w) => w.cost), 1);

  return (
    <Card
      title="Waste, last 7 days"
      subtitle={
        <>
          {fmtMoney(total, { cents: false })} wasted, {((total / totalUsed) * 100).toFixed(1)}% of stock used
        </>
      }
      className={className}
      actions={
        <SegmentedControl<View>
          label="Display as"
          value={view}
          onChange={setView}
          options={[
            { value: "chart", label: "Chart" },
            { value: "table", label: "Table" },
          ]}
        />
      }
    >
      <div className="grid flex-1 grid-cols-1 gap-6 border-t border-line px-5 pt-4 pb-5 md:grid-cols-5">
        {/* Daily waste */}
        <div className="md:col-span-3">
          <h3 className="mb-3 text-[13px] font-medium text-ink-2">Waste cost per day</h3>
          {view === "chart" ? (
            <div className="flex gap-2">
              {/* Y axis */}
              <div className="relative w-9 shrink-0 text-right text-[11px] text-muted tabular" style={{ height: PLOT_HEIGHT }}>
                {ticks.map((t) => (
                  <span key={t} className="absolute right-0 leading-none" style={{ bottom: `${(t / top) * 100}%`, transform: "translateY(50%)" }}>
                    ${t}
                  </span>
                ))}
              </div>
              <div className="min-w-0 flex-1">
                <div className="relative" style={{ height: PLOT_HEIGHT }}>
                  {/* Gridlines */}
                  {ticks.map((t) => (
                    <div
                      key={t}
                      aria-hidden
                      className={`absolute inset-x-0 h-px ${t === 0 ? "bg-axis" : "bg-grid"}`}
                      style={{ bottom: `${(t / top) * 100}%` }}
                    />
                  ))}
                  {/* Columns */}
                  <div className="absolute inset-0 flex">
                    {week.map((d, i) => {
                      const h = (d.wastedCost / top) * 100;
                      const active = hover === i;
                      return (
                        <button
                          key={d.date}
                          type="button"
                          aria-label={`${fmtDayLong(d.date)}: ${fmtMoney(d.wastedCost)} wasted, ${((d.wastedCost / d.usedCost) * 100).toFixed(1)}% of ${fmtMoney(d.usedCost, { cents: false })} used`}
                          onMouseEnter={() => setHover(i)}
                          onMouseLeave={() => setHover(null)}
                          onFocus={() => setHover(i)}
                          onBlur={() => setHover(null)}
                          className="group relative flex h-full flex-1 items-end justify-center rounded-md outline-none focus-visible:bg-surface-2"
                        >
                          <span
                            className={`block w-full max-w-6 rounded-t-[4px] bg-series-1 transition-opacity ${
                              hover !== null && !active ? "opacity-40" : ""
                            }`}
                            style={{ height: `${h}%` }}
                          />
                          {i === maxIndex && hover === null && (
                            <span
                              className="tabular absolute left-1/2 -translate-x-1/2 text-[11px] font-medium text-ink-2"
                              style={{ bottom: `calc(${h}% + 4px)` }}
                            >
                              {fmtMoney(d.wastedCost, { cents: false })}
                            </span>
                          )}
                          {active && (
                            <span
                              role="tooltip"
                              className="pointer-events-none absolute left-1/2 z-10 w-max -translate-x-1/2 rounded-lg border border-line bg-surface px-3 py-2 text-left text-xs shadow-lg"
                              style={{ bottom: `calc(${h}% + 8px)` }}
                            >
                              <span className="block font-semibold text-ink">{fmtDayLong(d.date)}</span>
                              <span className="mt-1 block text-ink-2">
                                Wasted <span className="tabular font-medium text-ink">{fmtMoney(d.wastedCost)}</span>
                              </span>
                              <span className="block text-ink-2">
                                {((d.wastedCost / d.usedCost) * 100).toFixed(1)}% of {fmtMoney(d.usedCost, { cents: false })} used
                              </span>
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
                {/* X axis */}
                <div className="mt-2 flex text-[11px] text-muted">
                  {week.map((d) => (
                    <span key={d.date} className="flex-1 text-center">
                      {fmtWeekday(d.date)}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-muted">
                  <th scope="col" className="py-1.5 font-medium">Day</th>
                  <th scope="col" className="py-1.5 text-right font-medium">Wasted</th>
                  <th scope="col" className="py-1.5 text-right font-medium">Used</th>
                  <th scope="col" className="py-1.5 text-right font-medium">Waste %</th>
                </tr>
              </thead>
              <tbody className="tabular divide-y divide-line border-t border-line">
                {week.map((d) => (
                  <tr key={d.date}>
                    <td className="py-1.5 text-ink">{fmtDayLong(d.date)}</td>
                    <td className="py-1.5 text-right text-ink">{fmtMoney(d.wastedCost)}</td>
                    <td className="py-1.5 text-right text-ink-2">{fmtMoney(d.usedCost, { cents: false })}</td>
                    <td className="py-1.5 text-right text-ink-2">{((d.wastedCost / d.usedCost) * 100).toFixed(1)}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {/* Waste by item */}
        <div className="md:col-span-2">
          <h3 className="mb-3 text-[13px] font-medium text-ink-2">Most wasted items</h3>
          <ul className="flex flex-col gap-2.5">
            {byItem.map((w) => (
              <li key={w.itemId} className="text-[13px]">
                <div className="mb-1 flex items-baseline justify-between gap-2">
                  <span className="truncate text-ink">{w.name}</span>
                  <span className="tabular shrink-0 text-ink-2">
                    {fmtMoney(w.cost, { cents: false })}
                    <span className="ml-1.5 text-muted">{((w.cost / total) * 100).toFixed(0)}%</span>
                  </span>
                </div>
                <div className="h-1.5 rounded-full bg-surface-2">
                  <div
                    className={`h-full rounded-full ${w.itemId === "other" ? "bg-axis" : "bg-series-1"}`}
                    style={{ width: `${(w.cost / maxItem) * 100}%` }}
                  />
                </div>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </Card>
  );
}
