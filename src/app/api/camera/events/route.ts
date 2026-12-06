import { bearerToken, handle, HttpError, readBody, secretMatches } from "@/server/http";
import { ingestCameraDetections } from "@/server/repo";
import { cameraBody } from "@/server/validation";

/**
 * POST /api/camera/events: where the AI cameras report what they see.
 *
 * Auth: `Authorization: Bearer $CAMERA_API_KEY`.
 * Body:
 *   {
 *     "camera": "counter-camera" | "kitchen-camera",
 *     "detections": [
 *       { "itemId": "beef-patty", "type": "sold", "quantity": 2, "confidence": 0.94, "timestamp": "2026-12-06T19:04:00Z" }
 *     ]
 *   }
 * The counter camera may report "sold" and "wasted"; the kitchen camera "produced" and "wasted".
 * A batch is all-or-nothing. Returns 201 with { accepted, events }.
 */
export async function POST(req: Request) {
  return handle(async () => {
    const key = process.env.CAMERA_API_KEY;
    if (!key) throw new HttpError(503, "The camera API isn't set up (CAMERA_API_KEY is missing).");
    if (!secretMatches(bearerToken(req), key)) throw new HttpError(401, "Missing or wrong camera API key.");
    const result = await ingestCameraDetections(await readBody(req, cameraBody));
    return Response.json(result, { status: 201 });
  });
}
