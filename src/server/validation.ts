import "server-only";
import { z } from "zod";
import { CATEGORIES, UNITS, type Category, type Unit } from "@/lib/types";

/** Request bodies for the API. Anything not listed here is rejected. */

const name = z.string().trim().min(1, "Name is required").max(80, "Name is too long (80 characters max)");
const nonNegative = z.number().finite().min(0);
const positive = z.number().finite().positive();
const tz = z.number().int().min(-14 * 60).max(14 * 60);

export const manualEventBody = z.object({
  itemId: z.string().min(1),
  type: z.enum(["received", "wasted", "produced"]),
  quantity: positive,
  note: z.string().trim().max(200).optional(),
});

const itemFields = z.object({
  name,
  category: z.enum(CATEGORIES as [Category, ...Category[]]),
  parLevel: positive,
  reorderPoint: nonNegative,
  avgDailyUsage: nonNegative,
  leadTimeDays: z.number().int().min(0).max(60),
  packSize: positive,
  unitCost: nonNegative,
  supplier: z.string().trim().max(80),
});

export const newItemBody = z.object({
  item: itemFields.extend({ unit: z.enum(UNITS as [Unit, ...Unit[]]), isPrepared: z.boolean().optional() }),
  initialQty: nonNegative.default(0),
});

export const updateItemBody = itemFields.partial();

export const seenAlertsBody = z.object({ keys: z.array(z.string().min(1).max(120)).max(200) });

export const settingsBody = z.object({ storeName: name });

export const resetBody = z.object({ tz: tz.optional() });

export const CAMERAS = ["counter-camera", "kitchen-camera"] as const;

/** What each camera is allowed to report. */
export const CAMERA_EVENT_TYPES = {
  "counter-camera": ["sold", "wasted"],
  "kitchen-camera": ["produced", "wasted"],
} as const;

export const cameraBody = z.object({
  camera: z.enum(CAMERAS),
  detections: z
    .array(
      z
        .object({
          /** Item id, e.g. "beef-patty". Either this or `itemName`. */
          itemId: z.string().min(1).optional(),
          /** Item name, matched case-insensitively, e.g. "Beef patties". */
          itemName: z.string().min(1).optional(),
          type: z.enum(["sold", "wasted", "produced"]),
          quantity: positive,
          confidence: z.number().min(0).max(1),
          /** When it happened (ISO 8601). Defaults to now. */
          timestamp: z
            .string()
            .refine((s) => !Number.isNaN(Date.parse(s)), "timestamp must be an ISO 8601 date")
            .optional(),
          note: z.string().trim().max(200).optional(),
        })
        .refine((d) => d.itemId || d.itemName, "Each detection needs itemId or itemName"),
    )
    .min(1, "Send at least one detection")
    .max(100, "Send at most 100 detections per request"),
});

export type CameraBody = z.infer<typeof cameraBody>;
