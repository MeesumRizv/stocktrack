"use client";

import { X } from "lucide-react";
import { useEffect, useId, useMemo, useRef, useState, type FormEvent } from "react";
import { EVENT_LABEL, fmtQty, signedQuantity } from "@/lib/inventory";
import { useInventory } from "@/lib/store";
import { CATEGORIES, UNITS, type Category, type EventType, type Unit } from "@/lib/types";
import { buttonPrimary, buttonSecondary, Field, inputClass, SegmentedControl } from "./ui";

export interface LogPreset {
  itemId?: string;
  type?: ManualType;
  quantity?: number;
}

type ManualType = Extract<EventType, "received" | "wasted" | "produced">;

const NEW_ITEM = "__new";

const TYPE_HELP: Record<ManualType, string> = {
  received: "Stock that arrived from a supplier",
  wasted: "Stock thrown away (spoiled, dropped, overcooked)",
  produced: "Something made in the kitchen, like a batch of coleslaw",
};

const SUBMIT_LABEL: Record<ManualType, string> = {
  received: "Log delivery",
  wasted: "Log waste",
  produced: "Log batch",
};

export function LogStockDialog({
  preset,
  onClose,
  onDone,
}: {
  preset: LogPreset;
  onClose: () => void;
  onDone: (message: string) => void;
}) {
  const { state, logEvent, addItem } = useInventory();
  const ref = useRef<HTMLDialogElement>(null);
  const itemSelectRef = useRef<HTMLSelectElement>(null);
  const qtyRef = useRef<HTMLInputElement>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const titleId = useId();

  const [type, setType] = useState<ManualType>(preset.type ?? "received");
  const [itemId, setItemId] = useState(preset.itemId ?? "");
  const [qty, setQty] = useState(preset.quantity ? String(preset.quantity) : "");
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // New item fields
  const [name, setName] = useState("");
  const [category, setCategory] = useState<Category>("Produce");
  const [unit, setUnit] = useState<Unit>("kg");
  const [unitCost, setUnitCost] = useState("");
  const [reorderPoint, setReorderPoint] = useState("");
  const [parLevel, setParLevel] = useState("");
  const [supplier, setSupplier] = useState("");

  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
    // showModal() focuses the first button (Close), so Enter would close the dialog.
    // Put focus where typing starts instead.
    if (preset.itemId === NEW_ITEM) nameRef.current?.focus();
    else if (preset.itemId) {
      qtyRef.current?.focus();
      qtyRef.current?.select();
    } else itemSelectRef.current?.focus();
    // Runs once on open; `preset` doesn't change while the dialog is open.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const isNew = itemId === NEW_ITEM;
  const item = state.items.find((i) => i.id === itemId);
  const quantity = Number(qty);
  const qtyValid = qty.trim() !== "" && Number.isFinite(quantity) && quantity > 0;

  // Prepared items are "produced", bought items are "received": keep the choice sensible.
  const itemsForType = useMemo(
    () =>
      state.items
        .filter((i) => (type === "produced" ? i.isPrepared : type === "received" ? !i.isPrepared : true))
        .sort((a, b) => a.name.localeCompare(b.name)),
    [state.items, type],
  );
  const grouped = CATEGORIES.map((c) => ({ category: c, items: itemsForType.filter((i) => i.category === c) })).filter(
    (g) => g.items.length > 0,
  );

  function changeType(next: ManualType) {
    setType(next);
    setError(null);
    const current = state.items.find((i) => i.id === itemId);
    if (current && ((next === "produced" && !current.isPrepared) || (next === "received" && current.isPrepared))) {
      setItemId("");
    }
    if (next === "wasted" && itemId === NEW_ITEM) setItemId("");
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (saving) return;
    setError(null);

    if (!qtyValid) return setError("Enter a quantity greater than 0.");

    if (isNew) {
      const trimmed = name.trim();
      if (!trimmed) return setError("Give the new item a name.");
      if (state.items.some((i) => i.name.toLowerCase() === trimmed.toLowerCase())) {
        return setError(`"${trimmed}" already exists. Pick it from the list instead.`);
      }
      const rp = Number(reorderPoint);
      const par = Number(parLevel);
      const cost = Number(unitCost);
      if (!(rp >= 0) || !(par > 0)) return setError("Set a reorder point and a par level (par must be above 0).");
      if (rp >= par) return setError("The reorder point should be lower than the par level.");
      setSaving(true);
      try {
        const created = await addItem(
          {
            name: trimmed,
            category,
            unit,
            parLevel: par,
            reorderPoint: rp,
            avgDailyUsage: 0,
            leadTimeDays: category === "Prepared" ? 0 : 2,
            packSize: 1,
            unitCost: cost >= 0 ? cost : 0,
            supplier: category === "Prepared" ? "Made in kitchen" : supplier.trim() || "Not set",
            isPrepared: category === "Prepared",
          },
          quantity,
        );
        onDone(`Added ${created.name} with ${fmtQty(quantity, unit)}. Next time, just pick it and enter a quantity.`);
      } catch (err) {
        setError((err as Error).message);
        setSaving(false);
      }
      return;
    }

    if (!item) return setError("Choose an item.");
    if (type === "wasted" && quantity > item.onHand) {
      return setError(`Only ${fmtQty(item.onHand, item.unit)} on hand, so you can't waste more than that.`);
    }
    setSaving(true);
    try {
      await logEvent({ itemId: item.id, type, quantity, note });
      onDone(`${EVENT_LABEL[type]} ${fmtQty(quantity, item.unit)} ${item.name}`);
    } catch (err) {
      // e.g. a camera logged waste meanwhile and there's less on hand now.
      setError((err as Error).message);
      setSaving(false);
    }
  }

  const after = item && qtyValid ? Math.max(0, item.onHand + signedQuantity(type, quantity)) : null;
  const shownUnit = isNew ? unit : item?.unit;

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === ref.current) ref.current?.close();
      }}
      className="m-auto w-[min(520px,calc(100vw-2rem))] rounded-2xl border border-line bg-surface p-0 text-ink shadow-2xl backdrop:bg-black/40 backdrop:backdrop-blur-[2px]"
    >
      <form onSubmit={submit} noValidate>
        <div className="flex items-start justify-between gap-4 border-b border-line px-6 pt-5 pb-4">
          <div>
            <h2 id={titleId} className="text-base font-semibold">
              Log stock
            </h2>
            <p className="mt-0.5 text-[13px] text-muted">{TYPE_HELP[type]}</p>
          </div>
          <button
            type="button"
            onClick={() => ref.current?.close()}
            className="-mr-2 grid size-8 place-items-center rounded-md text-muted hover:bg-surface-2 hover:text-ink"
            aria-label="Close"
          >
            <X aria-hidden className="size-4" />
          </button>
        </div>

        <div className="flex flex-col gap-4 px-6 py-5">
          <SegmentedControl<ManualType>
            label="What happened"
            value={type}
            onChange={changeType}
            options={[
              { value: "received", label: "Received" },
              { value: "wasted", label: "Wasted" },
              { value: "produced", label: "Made in kitchen" },
            ]}
          />

          <Field label="Item">
            <select
              value={itemId}
              onChange={(e) => {
                setItemId(e.target.value);
                setError(null);
                if (e.target.value === NEW_ITEM && type === "produced") setCategory("Prepared");
              }}
              className={inputClass}
              ref={itemSelectRef}
            >
              <option value="" disabled>
                Choose an item…
              </option>
              {grouped.map((g) => (
                <optgroup key={g.category} label={g.category}>
                  {g.items.map((i) => (
                    <option key={i.id} value={i.id}>
                      {i.name} ({fmtQty(i.onHand, i.unit)} on hand)
                    </option>
                  ))}
                </optgroup>
              ))}
              {type !== "wasted" && <option value={NEW_ITEM}>+ Add a new item…</option>}
            </select>
          </Field>

          {isNew && (
            <fieldset className="flex flex-col gap-3 rounded-xl border border-line bg-surface-2/40 p-4">
              <legend className="px-1 text-[13px] font-medium text-ink-2">New item (you only do this once)</legend>
              <Field label="Name">
                <input value={name} onChange={(e) => setName(e.target.value)} className={inputClass} placeholder="e.g. Pickles" ref={nameRef} autoFocus={preset.itemId !== NEW_ITEM} />
              </Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Category">
                  <select value={category} onChange={(e) => setCategory(e.target.value as Category)} className={inputClass}>
                    {CATEGORIES.map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </select>
                </Field>
                <Field label="Unit">
                  <select value={unit} onChange={(e) => setUnit(e.target.value as Unit)} className={inputClass}>
                    {UNITS.map((u) => (
                      <option key={u}>{u}</option>
                    ))}
                  </select>
                </Field>
                <Field label={`Reorder at (${unit})`}>
                  <input inputMode="decimal" value={reorderPoint} onChange={(e) => setReorderPoint(e.target.value)} className={inputClass} placeholder="5" />
                </Field>
                <Field label={`Par level (${unit})`}>
                  <input inputMode="decimal" value={parLevel} onChange={(e) => setParLevel(e.target.value)} className={inputClass} placeholder="15" />
                </Field>
                <Field label={`Cost per ${unit} ($)`}>
                  <input inputMode="decimal" value={unitCost} onChange={(e) => setUnitCost(e.target.value)} className={inputClass} placeholder="2.50" />
                </Field>
                {category !== "Prepared" && (
                  <Field label="Supplier">
                    <input value={supplier} onChange={(e) => setSupplier(e.target.value)} className={inputClass} placeholder="Optional" />
                  </Field>
                )}
              </div>
            </fieldset>
          )}

          <Field label="Quantity" hint={after !== null && item ? `${fmtQty(item.onHand, item.unit)} on hand → ${fmtQty(after, item.unit)} after` : undefined}>
            <div className="relative">
              <input
                inputMode="decimal"
                value={qty}
                onChange={(e) => {
                  setQty(e.target.value);
                  setError(null);
                }}
                className={`${inputClass} pr-14`}
                placeholder="0"
                ref={qtyRef}
              />
              {shownUnit && (
                <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-sm text-muted">{shownUnit}</span>
              )}
            </div>
          </Field>

          {!isNew && (
            <Field label="Note" optional>
              <input
                value={note}
                onChange={(e) => setNote(e.target.value)}
                className={inputClass}
                placeholder={type === "wasted" ? "e.g. Dropped on floor" : "e.g. Invoice #1042"}
              />
            </Field>
          )}

          {error && (
            <p role="alert" className="rounded-lg border border-critical/30 bg-critical/10 px-3 py-2 text-[13px] text-critical-ink">
              {error}
            </p>
          )}
        </div>

        <div className="flex justify-end gap-2 border-t border-line px-6 py-4">
          <button type="button" onClick={() => ref.current?.close()} className={buttonSecondary}>
            Cancel
          </button>
          <button type="submit" disabled={saving} className={buttonPrimary}>
            {saving ? "Saving…" : isNew ? "Add item" : SUBMIT_LABEL[type]}
          </button>
        </div>
      </form>
    </dialog>
  );
}
