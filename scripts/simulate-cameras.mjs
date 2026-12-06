#!/usr/bin/env node
/**
 * Camera simulator: pretends to be the counter and kitchen cameras and posts
 * detections to POST /api/camera/events, exactly like the real AI cameras will.
 * Open the dashboard while it runs and watch stock, alerts and activity update.
 *
 *   npm run simulate                       # every 8 s against http://localhost:3000
 *   npm run simulate -- --interval=3       # faster
 *   npm run simulate -- --once             # one round, then exit
 *   npm run simulate -- --url=https://your-app.vercel.app
 *
 * The API key comes from CAMERA_API_KEY in the environment, or from .env.local.
 */

import { readFileSync } from "node:fs";

const args = Object.fromEntries(
  process.argv.slice(2).map((a) => {
    const [k, v] = a.replace(/^--/, "").split("=");
    return [k, v ?? true];
  }),
);

function envFromFile(name) {
  try {
    const line = readFileSync(new URL("../.env.local", import.meta.url), "utf8")
      .split("\n")
      .find((l) => l.startsWith(`${name}=`));
    return line?.slice(name.length + 1).trim() || undefined;
  } catch {
    return undefined;
  }
}

const BASE = String(args.url ?? process.env.BASE_URL ?? "http://localhost:3000").replace(/\/$/, "");
const KEY = process.env.CAMERA_API_KEY ?? envFromFile("CAMERA_API_KEY");
const INTERVAL = Math.max(1, Number(args.interval ?? 8)) * 1000;

if (!KEY) {
  console.error("No CAMERA_API_KEY found. Set it in the environment or in .env.local.");
  process.exit(1);
}

/** What the counter camera sees being sold, with typical portion sizes (min, max). */
const SOLD = {
  "beef-patty": [1, 4],
  "burger-buns": [1, 4],
  fries: [0.2, 1.2],
  "chicken-breast": [0.15, 0.6],
  "chicken-wings": [0.2, 0.8],
  coleslaw: [0.1, 0.4],
  cheddar: [1, 3],
};
const WASTE = {
  fries: [[0.2, 0.8], "Held past 7 minutes"],
  "beef-patty": [[1, 2], "Overcooked on grill"],
  lettuce: [[0.1, 0.3], "Wilted leaves trimmed"],
  "burger-buns": [[1, 3], "Squashed"],
};

const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const between = ([min, max], whole) => {
  const n = min + Math.random() * (max - min);
  return whole ? Math.max(1, Math.round(n)) : Math.round(n * 10) / 10 || 0.1;
};
const confidence = () => Math.round((0.82 + Math.random() * 0.16) * 100) / 100;

async function request(path, init = {}) {
  const res = await fetch(`${BASE}${path}`, init);
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(body.error ?? `HTTP ${res.status}`), { status: res.status });
  return body;
}

async function post(camera, detections) {
  const result = await request("/api/camera/events", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${KEY}` },
    body: JSON.stringify({ camera, detections }),
  });
  const time = new Date().toLocaleTimeString();
  for (const d of detections) {
    const item = items.get(d.itemId);
    console.log(`${time}  ${camera.padEnd(15)} ${d.type.padEnd(8)} ${item.name} ${d.quantity} ${item.unit} (${Math.round(d.confidence * 100)}%)`);
  }
  return result;
}

function round() {
  const counter = [];
  const kitchen = [];
  const soldIds = Object.keys(SOLD).filter((id) => items.has(id));
  for (let i = 0, n = 1 + Math.floor(Math.random() * 3); i < n; i++) {
    const id = pick(soldIds);
    counter.push({ itemId: id, type: "sold", quantity: between(SOLD[id], items.get(id).unit === "pcs"), confidence: confidence() });
  }
  if (Math.random() < 0.15) {
    const id = pick(Object.keys(WASTE).filter((k) => items.has(k)));
    const [range, note] = WASTE[id];
    const target = id === "fries" || id === "burger-buns" ? counter : kitchen;
    target.push({ itemId: id, type: "wasted", quantity: between(range, items.get(id).unit === "pcs"), confidence: confidence(), note });
  }
  if (items.has("coleslaw") && Math.random() < 0.12) {
    kitchen.push({ itemId: "coleslaw", type: "produced", quantity: 2, confidence: confidence() });
  }
  return { counter, kitchen };
}

let items;

async function tick() {
  const { counter, kitchen } = round();
  try {
    if (counter.length) await post("counter-camera", counter);
    if (kitchen.length) await post("kitchen-camera", kitchen);
  } catch (err) {
    console.error(`  ✗ ${err.message}`);
    if (err.status === 401 || err.status === 503) process.exit(1);
  }
}

try {
  const state = await request("/api/state");
  items = new Map(state.items.map((i) => [i.id, i]));
} catch (err) {
  console.error(`Can't reach ${BASE}: ${err.message}. Is the app running (npm run dev)?`);
  process.exit(1);
}

console.log(`Simulating cameras against ${BASE}${args.once ? " (one round)" : `, every ${INTERVAL / 1000}s. Ctrl+C to stop`}.`);
await tick();
if (!args.once) setInterval(tick, INTERVAL);
