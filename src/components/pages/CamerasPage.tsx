"use client";

import { ArrowRight, Video } from "lucide-react";
import { fmtRelative, isToday } from "@/lib/inventory";
import { useInventory } from "@/lib/store";
import type { EventSource } from "@/lib/types";
import { EventList, useNow } from "../ActivityFeed";
import { Card } from "../ui";

const CAMERAS: { source: Exclude<EventSource, "manual">; name: string; watches: string; detects: string[] }[] = [
  {
    source: "counter-camera",
    name: "Counter camera",
    watches: "The pass and the front counter",
    detects: ["Items handed to customers (sold)", "Food thrown away at the counter (wasted)"],
  },
  {
    source: "kitchen-camera",
    name: "Kitchen camera",
    watches: "Prep stations and the grill",
    detects: ["Batches made, like coleslaw (produced)", "Waste during prep and cooking (wasted)"],
  },
];

const PIPELINE = [
  "Camera sees something happen",
  "Our model names the item, quantity and confidence",
  "It's sent to StockTrack as a stock event",
  "Stock levels and alerts update",
];

export function CamerasPage() {
  const { state, itemsById } = useInventory();
  const now = useNow(30_000);

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {CAMERAS.map((cam) => {
          const events = state.events.filter((e) => e.source === cam.source).reverse();
          const today = events.filter((e) => isToday(e.timestamp));
          const withConfidence = today.filter((e) => e.confidence !== undefined);
          const avgConfidence = withConfidence.length
            ? withConfidence.reduce((s, e) => s + (e.confidence ?? 0), 0) / withConfidence.length
            : null;
          const last = events[0];

          return (
            <Card
              key={cam.source}
              title={cam.name}
              subtitle={cam.watches}
              actions={
                <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface-2 px-2.5 py-1 text-xs font-medium text-ink">
                  <span aria-hidden className="size-1.5 rounded-full bg-warning" />
                  Simulated
                </span>
              }
            >
              <div className="px-5 pb-4">
                <p className="text-[13px] text-ink-2">
                  Not connected to a real camera yet. Detections come from the demo data or the camera simulator, through the same API a real camera will use.
                </p>
                <ul className="mt-2 flex flex-col gap-1 text-[13px] text-ink-2">
                  {cam.detects.map((d) => (
                    <li key={d} className="flex items-center gap-2">
                      <Video aria-hidden className="size-3.5 text-muted" />
                      {d}
                    </li>
                  ))}
                </ul>
                <dl className="mt-4 grid grid-cols-3 divide-x divide-line rounded-xl border border-line text-center">
                  <div className="px-2 py-2.5">
                    <dt className="text-xs text-muted">Detections today</dt>
                    <dd className="tabular mt-0.5 text-base font-semibold text-ink">{today.length}</dd>
                  </div>
                  <div className="px-2 py-2.5">
                    <dt className="text-xs text-muted">Avg confidence</dt>
                    <dd className="tabular mt-0.5 text-base font-semibold text-ink">
                      {avgConfidence === null ? "—" : `${Math.round(avgConfidence * 100)}%`}
                    </dd>
                  </div>
                  <div className="px-2 py-2.5">
                    <dt className="text-xs text-muted">Last seen</dt>
                    <dd className="mt-0.5 text-base font-semibold text-ink">{last ? fmtRelative(last.timestamp, now) : "—"}</dd>
                  </div>
                </dl>
              </div>
              <h3 className="px-5 pb-2 text-[13px] font-medium text-ink-2">Recent detections</h3>
              <EventList events={events.slice(0, 6)} itemsById={itemsById} empty="No detections yet." />
            </Card>
          );
        })}
      </div>

      <Card title="How the cameras will connect" subtitle="The plan for when the AI models are ready">
        <ol className="grid grid-cols-1 gap-3 px-5 pb-5 sm:grid-cols-2 xl:grid-cols-4">
          {PIPELINE.map((step, i) => (
            <li key={step} className="relative flex items-start gap-3 rounded-xl border border-line bg-surface-2/40 px-4 py-3">
              <span className="tabular grid size-6 shrink-0 place-items-center rounded-full bg-accent text-xs font-semibold text-accent-ink">
                {i + 1}
              </span>
              <span className="text-[13px] text-ink">{step}</span>
              {i < PIPELINE.length - 1 && (
                <ArrowRight aria-hidden className="absolute top-1/2 -right-3 z-10 hidden size-4 -translate-y-1/2 text-muted xl:block" />
              )}
            </li>
          ))}
        </ol>
      </Card>
    </div>
  );
}
