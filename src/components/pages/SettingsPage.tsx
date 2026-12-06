"use client";

import { Download, RotateCcw } from "lucide-react";
import { useState, type FormEvent } from "react";
import { useInventory } from "@/lib/store";
import { buttonPrimary, buttonSecondary, Card, Field, inputClass } from "../ui";
import { useUI } from "../UIProvider";

export function SettingsPage() {
  const { state, setStoreName, resetDemo } = useInventory();
  const { toast } = useUI();
  const [name, setName] = useState(state.storeName);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<"name" | "reset" | null>(null);

  async function saveName(e: FormEvent) {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return setError("Enter a store name.");
    setError(null);
    setBusy("name");
    try {
      await setStoreName(trimmed);
      setName(trimmed);
      toast("Store name saved");
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(null);
    }
  }

  async function reset() {
    if (!window.confirm("Reset to the demo data? Anything you've logged or edited will be cleared.")) return;
    setBusy("reset");
    try {
      await resetDemo();
      toast("Demo data restored");
    } catch (err) {
      toast(`Reset failed: ${(err as Error).message}`);
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-4">
      <Card title="Store" subtitle="Shown in the sidebar, top bar and on printed order lists">
        <form onSubmit={saveName} noValidate className="flex flex-col gap-3 border-t border-line px-5 py-4 sm:flex-row sm:items-end">
          <div className="flex-1">
            <Field label="Store name">
              <input
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  setError(null);
                }}
                className={inputClass}
              />
            </Field>
          </div>
          <button type="submit" disabled={busy === "name" || name.trim() === state.storeName} className={buttonPrimary}>
            {busy === "name" ? "Saving…" : "Save"}
          </button>
        </form>
        {error && (
          <p role="alert" className="mx-5 mb-4 rounded-lg border border-critical/30 bg-critical/10 px-3 py-2 text-[13px] text-critical-ink">
            {error}
          </p>
        )}
      </Card>

      <Card title="Data" subtitle="Saved in the StockTrack database. There are no user accounts yet.">
        <div className="divide-y divide-line border-t border-line">
          <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
            <div>
              <p className="text-sm font-medium text-ink">Export data</p>
              <p className="text-[13px] text-muted">
                Download every item and every logged entry as a JSON file.
              </p>
            </div>
            <a href="/api/export" download className={buttonSecondary}>
              <Download aria-hidden className="size-4 text-muted" />
              Export
            </a>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
            <div>
              <p className="text-sm font-medium text-ink">Reset demo data</p>
              <p className="text-[13px] text-muted">Clears everything you&apos;ve logged or edited and loads fresh demo data.</p>
            </div>
            <button type="button" onClick={reset} disabled={busy === "reset"} className={`${buttonSecondary} text-critical-ink disabled:opacity-60`}>
              <RotateCcw aria-hidden className={`size-4 ${busy === "reset" ? "animate-spin" : ""}`} />
              {busy === "reset" ? "Resetting…" : "Reset"}
            </button>
          </div>
        </div>
      </Card>

      <p className="text-center text-xs text-muted">StockTrack v0.3 · demo mode</p>
    </div>
  );
}
