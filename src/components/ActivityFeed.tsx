"use client";

import { ChefHat, Hand, PackagePlus, ShoppingBag, Trash2, Video, type LucideIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { EVENT_LABEL, fmtEventTime, fmtQty, fmtRelative, SOURCE_LABEL } from "@/lib/inventory";
import type { EventSource, EventType, Item, StockEvent } from "@/lib/types";
import { buttonGhost, Card, SegmentedControl } from "./ui";
import { useUI } from "./UIProvider";

type SourceFilter = "all" | EventSource;
type TypeFilter = "all" | EventType;

const TYPE_ICON: Record<EventType, LucideIcon> = {
  sold: ShoppingBag,
  wasted: Trash2,
  produced: ChefHat,
  received: PackagePlus,
};

const SOURCE_ICON: Record<EventSource, LucideIcon> = {
  "counter-camera": Video,
  "kitchen-camera": Video,
  manual: Hand,
};

export function ActivityFeed({
  events,
  itemsById,
  className,
  limit = 8,
  showTypeFilter = false,
}: {
  events: StockEvent[];
  itemsById: Map<string, Item>;
  className?: string;
  /** Rows shown before "Show all". Infinity shows everything. */
  limit?: number;
  showTypeFilter?: boolean;
}) {
  const [source, setSource] = useState<SourceFilter>("all");
  const [type, setType] = useState<TypeFilter>("all");
  const [expanded, setExpanded] = useState(false);
  const now = useNow(30_000);

  const newestFirst = [...events].reverse();
  const filtered = newestFirst.filter((e) => (source === "all" || e.source === source) && (type === "all" || e.type === type));
  const shown = expanded ? filtered : filtered.slice(0, limit);

  const lastFrom = (s: EventSource) => newestFirst.find((e) => e.source === s);

  return (
    <Card title="Activity" subtitle="Every change to stock, newest first" className={className}>
      {/* Camera status */}
      <div className="grid grid-cols-2 gap-2 px-5 pb-3">
        {(["counter-camera", "kitchen-camera"] as const).map((s) => {
          const last = lastFrom(s);
          return (
            <div key={s} className="rounded-lg border border-line bg-surface-2/50 px-3 py-2">
              <div className="flex items-center gap-1.5 text-[13px] font-medium text-ink">
                <Video aria-hidden className="size-3.5 text-muted" />
                {SOURCE_LABEL[s]}
              </div>
              <div className="mt-0.5 flex items-center gap-1.5 text-xs text-muted">
                <span aria-hidden className="size-1.5 rounded-full bg-warning" />
                Simulated{last ? ` · ${fmtRelative(last.timestamp, now)}` : ""}
              </div>
            </div>
          );
        })}
      </div>

      <div className="flex flex-wrap gap-2 px-5 pb-3">
        <SegmentedControl<SourceFilter>
          label="Filter by source"
          value={source}
          onChange={(f) => {
            setSource(f);
            setExpanded(false);
          }}
          options={[
            { value: "all", label: "All" },
            { value: "counter-camera", label: "Counter" },
            { value: "kitchen-camera", label: "Kitchen" },
            { value: "manual", label: "Manual" },
          ]}
        />
        {showTypeFilter && (
          <SegmentedControl<TypeFilter>
            label="Filter by type"
            value={type}
            onChange={(t) => {
              setType(t);
              setExpanded(false);
            }}
            options={[
              { value: "all", label: "All types" },
              { value: "sold", label: "Sold" },
              { value: "wasted", label: "Wasted" },
              { value: "produced", label: "Made" },
              { value: "received", label: "Received" },
            ]}
          />
        )}
      </div>

      <EventList events={shown} itemsById={itemsById} empty="No activity matches these filters." className="flex-1" />

      {filtered.length > limit && (
        <div className="border-t border-line px-3 py-2">
          <button type="button" onClick={() => setExpanded((x) => !x)} className={`${buttonGhost} w-full`}>
            {expanded ? "Show less" : `Show all ${filtered.length}`}
          </button>
        </div>
      )}
    </Card>
  );
}

/** A list of stock events. Item names open the item panel unless `linkItems` is false. */
export function EventList({
  events,
  itemsById,
  empty,
  className = "",
  linkItems = true,
}: {
  events: StockEvent[];
  itemsById: Map<string, Item>;
  empty: string;
  className?: string;
  linkItems?: boolean;
}) {
  const { openItem } = useUI();
  return (
    <ol className={`divide-y divide-line border-t border-line ${className}`}>
      {events.map((e) => {
        const item = itemsById.get(e.itemId);
        const Icon = TYPE_ICON[e.type];
        const SourceIcon = SOURCE_ICON[e.source];
        const sign = e.type === "received" || e.type === "produced" ? "+" : "−";
        return (
          <li key={e.id} className="flex gap-3 px-5 py-3">
            <div className="grid size-8 shrink-0 place-items-center rounded-lg bg-surface-2 text-ink-2">
              <Icon aria-hidden className="size-4" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline justify-between gap-2">
                <p className="truncate text-[13px] text-ink">
                  <span className="font-medium">{EVENT_LABEL[e.type]}</span>{" "}
                  {item && linkItems ? (
                    <button
                      type="button"
                      onClick={() => openItem(item.id)}
                      className="hover:text-accent hover:underline focus-visible:outline-2 focus-visible:outline-accent"
                    >
                      {item.name}
                    </button>
                  ) : (
                    (item?.name ?? "Unknown item")
                  )}
                </p>
                <span className="tabular shrink-0 text-[13px] font-medium text-ink">
                  {sign}
                  {item ? fmtQty(e.quantity, item.unit) : e.quantity}
                </span>
              </div>
              <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-xs text-muted">
                <SourceIcon aria-hidden className="size-3" />
                {SOURCE_LABEL[e.source]}
                {e.confidence !== undefined && <span>· {Math.round(e.confidence * 100)}% confident</span>}
                <span>· {fmtEventTime(e.timestamp)}</span>
              </p>
              {e.note && <p className="mt-0.5 text-xs text-ink-2">{e.note}</p>}
            </div>
          </li>
        );
      })}
      {events.length === 0 && <li className="px-5 py-10 text-center text-[13px] text-muted">{empty}</li>}
    </ol>
  );
}

/** Current time, refreshed every `intervalMs` so "5 min ago" stays true. */
export function useNow(intervalMs: number): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = window.setInterval(() => setNow(new Date()), intervalMs);
    return () => window.clearInterval(t);
  }, [intervalMs]);
  return now;
}
