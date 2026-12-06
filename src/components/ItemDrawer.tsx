"use client";

import { PackageCheck, Trash2, X } from "lucide-react";
import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from "react";
import { fmtDuration, fmtMoney, fmtNumber, fmtQty, getItemStatus, isToday } from "@/lib/inventory";
import { useInventory, type ItemSettings } from "@/lib/store";
import { CATEGORIES, type Category, type Item, type StockEvent } from "@/lib/types";
import { EventList } from "./ActivityFeed";
import { buttonPrimary, buttonSecondary, Field, inputClass, PriorityBadge, priorityBarClass, SegmentedControl } from "./ui";
import { useUI } from "./UIProvider";

type Tab = "overview" | "settings";

/** Side panel with everything about one item: status, history and editable settings. */
export function ItemDrawer({ itemId, onClose }: { itemId: string; onClose: () => void }) {
  const { itemsById, state } = useInventory();
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [tab, setTab] = useState<Tab>("overview");

  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  const item = itemsById.get(itemId);
  if (!item) return null;

  const events = state.events.filter((e) => e.itemId === itemId).reverse();

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === ref.current) ref.current?.close();
      }}
      className="m-0 ml-auto h-dvh max-h-none w-[min(480px,100vw)] max-w-none border-0 border-l border-line bg-surface p-0 text-ink shadow-2xl backdrop:bg-black/30"
    >
      <div className="flex h-full flex-col">
        <div className="flex items-start justify-between gap-4 border-b border-line px-6 pt-5 pb-4">
          <div className="min-w-0">
            <p className="text-xs text-muted">
              {item.category} · {item.supplier}
            </p>
            <h2 id={titleId} className="mt-0.5 truncate text-lg font-semibold">
              {item.name}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => ref.current?.close()}
            className="-mr-2 grid size-8 shrink-0 place-items-center rounded-md text-muted hover:bg-surface-2 hover:text-ink"
            aria-label="Close"
          >
            <X aria-hidden className="size-4" />
          </button>
        </div>

        <div className="px-6 pt-4">
          <SegmentedControl<Tab>
            label="Item panel section"
            value={tab}
            onChange={setTab}
            options={[
              { value: "overview", label: "Overview" },
              { value: "settings", label: "Settings" },
            ]}
          />
        </div>

        <div className="flex-1 overflow-y-auto">
          {tab === "overview" ? (
            <Overview item={item} events={events} />
          ) : (
            <SettingsForm item={item} onSaved={() => setTab("overview")} />
          )}
        </div>
      </div>
    </dialog>
  );
}

function Overview({ item, events }: { item: Item; events: StockEvent[] }) {
  const { itemsById } = useInventory();
  const { openLog } = useUI();
  const status = getItemStatus(item);
  const pct = item.parLevel > 0 ? Math.min(1, item.onHand / item.parLevel) : 0;
  const tick = item.parLevel > 0 ? Math.min(1, item.reorderPoint / item.parLevel) : 0;

  const today = events.filter((e) => isToday(e.timestamp));
  const sum = (type: string) => today.filter((e) => e.type === type).reduce((s, e) => s + e.quantity, 0);
  const usedToday = sum("sold");
  const wastedToday = sum("wasted");
  const inToday = sum("received") + sum("produced");

  return (
    <div className="flex flex-col gap-5 px-6 py-5">
      {/* Status */}
      <div className="rounded-xl border border-line bg-surface-2/40 p-4">
        <div className="flex items-start justify-between gap-3">
          <p className="text-sm text-ink">{status.reason}</p>
          <PriorityBadge priority={status.priority} size="sm" />
        </div>
        {status.suggestedQty > 0 && (
          <p className="mt-1.5 text-[13px] text-ink-2">
            Suggested: <span className="font-medium text-ink">{item.isPrepared ? "make" : "order"} {fmtQty(status.suggestedQty, item.unit)}</span>
            {!item.isPrepared && ` (${fmtMoney(status.suggestedQty * item.unitCost)})`}
          </p>
        )}
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() =>
              openLog({
                itemId: item.id,
                type: item.isPrepared ? "produced" : "received",
                quantity: status.suggestedQty || undefined,
              })
            }
            className={`${buttonPrimary} px-3 py-1.5 text-[13px]`}
          >
            <PackageCheck aria-hidden className="size-4" />
            {item.isPrepared ? "Log batch" : "Log delivery"}
          </button>
          <button
            type="button"
            onClick={() => openLog({ itemId: item.id, type: "wasted" })}
            className={`${buttonSecondary} px-3 py-1.5 text-[13px]`}
          >
            <Trash2 aria-hidden className="size-4 text-muted" />
            Log waste
          </button>
        </div>
      </div>

      {/* Key numbers */}
      <dl className="grid grid-cols-2 gap-3">
        <Stat label="On hand" value={fmtQty(item.onHand, item.unit)} sub={`Worth ${fmtMoney(item.onHand * item.unitCost)}`} />
        <Stat
          label="Lasts about"
          value={Number.isFinite(status.daysLeft) ? fmtDuration(status.daysLeft) : "Unknown"}
          sub={item.avgDailyUsage > 0 ? `Using ${fmtQty(item.avgDailyUsage, item.unit)}/day` : "Set daily usage in Settings"}
        />
        <Stat
          label={item.isPrepared ? "Made" : "Delivery time"}
          value={item.isPrepared ? "In kitchen" : item.leadTimeDays === 1 ? "1 day" : `${item.leadTimeDays} days`}
          sub={item.isPrepared ? `Batches of ${fmtQty(item.packSize, item.unit)}` : `Packs of ${fmtQty(item.packSize, item.unit)}`}
        />
        <Stat label="Cost" value={`${fmtMoney(item.unitCost)}/${item.unit}`} sub={item.supplier} />
      </dl>

      {/* Level vs par */}
      <div>
        <div className="mb-2 flex items-baseline justify-between text-[13px]">
          <span className="font-medium text-ink-2">Level vs par</span>
          <span className="tabular text-muted">{Math.round(pct * 100)}% of par</span>
        </div>
        <div className="relative h-2.5 rounded-full bg-surface-2">
          <div
            className={`h-full rounded-full ${priorityBarClass(status.priority)}`}
            style={{ width: `${Math.max(pct * 100, item.onHand > 0 ? 2 : 0)}%` }}
          />
          <div aria-hidden className="absolute -top-1 -bottom-1 w-px bg-ink-2" style={{ left: `${tick * 100}%` }} />
        </div>
        <div className="mt-1.5 flex justify-between text-xs text-muted">
          <span>Reorder at {fmtQty(item.reorderPoint, item.unit)}</span>
          <span>Par {fmtQty(item.parLevel, item.unit)}</span>
        </div>
      </div>

      {/* Today */}
      <div>
        <h3 className="mb-2 text-[13px] font-medium text-ink-2">Today</h3>
        <div className="grid grid-cols-3 divide-x divide-line rounded-xl border border-line text-center">
          <TodayCell label="Sold" value={fmtNumber(usedToday, item.unit)} unit={item.unit} />
          <TodayCell label="Wasted" value={fmtNumber(wastedToday, item.unit)} unit={item.unit} />
          <TodayCell label={item.isPrepared ? "Made" : "Received"} value={fmtNumber(inToday, item.unit)} unit={item.unit} />
        </div>
      </div>

      {/* History */}
      <div className="-mx-6">
        <h3 className="mb-2 px-6 text-[13px] font-medium text-ink-2">Recent activity</h3>
        <EventList events={events.slice(0, 10)} itemsById={itemsById} empty="Nothing logged for this item yet." linkItems={false} />
      </div>
    </div>
  );
}

function Stat({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <div className="rounded-xl border border-line px-3.5 py-3">
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="mt-1 text-base font-semibold text-ink">{value}</dd>
      <dd className="mt-0.5 truncate text-xs text-muted">{sub}</dd>
    </div>
  );
}

function TodayCell({ label, value, unit }: { label: string; value: string; unit: string }) {
  return (
    <div className="px-2 py-2.5">
      <p className="text-xs text-muted">{label}</p>
      <p className="tabular mt-0.5 text-sm font-semibold text-ink">
        {value} <span className="font-normal text-muted">{unit}</span>
      </p>
    </div>
  );
}

function SettingsForm({ item, onSaved }: { item: Item; onSaved: () => void }) {
  const { state, updateItem } = useInventory();
  const { toast } = useUI();
  const [form, setForm] = useState(() => ({
    name: item.name,
    category: item.category,
    supplier: item.supplier,
    unitCost: String(item.unitCost),
    reorderPoint: String(item.reorderPoint),
    parLevel: String(item.parLevel),
    avgDailyUsage: String(item.avgDailyUsage),
    leadTimeDays: String(item.leadTimeDays),
    packSize: String(item.packSize),
  }));
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const set = (key: keyof typeof form) => (value: string) => {
    setForm((f) => ({ ...f, [key]: value }));
    setError(null);
  };

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (saving) return;
    const name = form.name.trim();
    const nums = {
      unitCost: Number(form.unitCost),
      reorderPoint: Number(form.reorderPoint),
      parLevel: Number(form.parLevel),
      avgDailyUsage: Number(form.avgDailyUsage),
      leadTimeDays: Number(form.leadTimeDays),
      packSize: Number(form.packSize),
    };
    if (!name) return setError("The item needs a name.");
    if (state.items.some((i) => i.id !== item.id && i.name.toLowerCase() === name.toLowerCase())) {
      return setError(`Another item is already called "${name}".`);
    }
    const numberFields = [form.unitCost, form.reorderPoint, form.parLevel, form.avgDailyUsage, form.leadTimeDays, form.packSize];
    if (numberFields.some((v) => v.trim() === "") || Object.values(nums).some((n) => !Number.isFinite(n) || n < 0)) {
      return setError("Fill in every number. None can be negative.");
    }
    if (nums.parLevel <= 0) return setError("Par level must be above 0.");
    if (nums.reorderPoint >= nums.parLevel) return setError("The reorder point should be lower than the par level.");
    if (nums.packSize <= 0) return setError("Pack size must be above 0.");

    const changes: Partial<ItemSettings> = {
      name,
      category: form.category as Category,
      supplier: item.isPrepared ? item.supplier : form.supplier.trim() || "Not set",
      ...nums,
      leadTimeDays: item.isPrepared ? 0 : Math.round(nums.leadTimeDays),
    };
    setSaving(true);
    try {
      await updateItem(item.id, changes);
      toast(`Saved changes to ${name}`);
      onSaved();
    } catch (err) {
      setError((err as Error).message);
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4 px-6 py-5">
      <Field label="Name">
        <input value={form.name} onChange={(e) => set("name")(e.target.value)} className={inputClass} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Category">
          <select value={form.category} onChange={(e) => set("category")(e.target.value)} className={inputClass}>
            {CATEGORIES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </Field>
        <Field label="Unit" hint="Can't be changed after creation">
          <input value={item.unit} disabled className={`${inputClass} opacity-60`} />
        </Field>
        <NumberField label={`Reorder at (${item.unit})`} value={form.reorderPoint} onChange={set("reorderPoint")} />
        <NumberField label={`Par level (${item.unit})`} value={form.parLevel} onChange={set("parLevel")} />
        <NumberField
          label={`Daily usage (${item.unit})`}
          value={form.avgDailyUsage}
          onChange={set("avgDailyUsage")}
          hint="Average sold + wasted per day"
        />
        <NumberField
          label={item.isPrepared ? `Batch size (${item.unit})` : `Pack size (${item.unit})`}
          value={form.packSize}
          onChange={set("packSize")}
        />
        <NumberField label={`Cost per ${item.unit} ($)`} value={form.unitCost} onChange={set("unitCost")} />
        {!item.isPrepared && <NumberField label="Delivery time (days)" value={form.leadTimeDays} onChange={set("leadTimeDays")} />}
      </div>
      {!item.isPrepared && (
        <Field label="Supplier">
          <input value={form.supplier} onChange={(e) => set("supplier")(e.target.value)} className={inputClass} />
        </Field>
      )}

      {error && (
        <p role="alert" className="rounded-lg border border-critical/30 bg-critical/10 px-3 py-2 text-[13px] text-critical-ink">
          {error}
        </p>
      )}

      <div className="flex justify-end gap-2 pt-1">
        <button type="button" onClick={onSaved} className={buttonSecondary}>
          Cancel
        </button>
        <button type="submit" disabled={saving} className={buttonPrimary}>
          {saving ? "Saving…" : "Save changes"}
        </button>
      </div>
    </form>
  );
}

function NumberField({
  label,
  value,
  onChange,
  hint,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  hint?: ReactNode;
}) {
  return (
    <Field label={label} hint={hint}>
      <input inputMode="decimal" value={value} onChange={(e) => onChange(e.target.value)} className={inputClass} />
    </Field>
  );
}
