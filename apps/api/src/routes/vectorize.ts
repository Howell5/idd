import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";
import { z } from "zod";
import { sessionExists } from "../services/storage";
import { vectorizeObjects, type Quality } from "../services/vectorization";
import { ok, errors } from "../lib/response";

const vectorizeRoute = new Hono();

const vectorizeRequestSchema = z.object({
  imageId: z.string().uuid(),
  objectIds: z.array(z.string().uuid()).min(1, "At least one object required"),
  quality: z.enum(["simple", "standard", "detailed"]).default("standard"),
});

/**
 * POST /api/vectorize
 * Convert selected objects to SVG
 */
vectorizeRoute.post(
  "/",
  zValidator("json", vectorizeRequestSchema),
  async (c) => {
    try {
      const { imageId, objectIds, quality } = c.req.valid("json");

      // Check session exists
      const exists = await sessionExists(imageId);
      if (!exists) {
        return errors.notFound(c, "Image not found");
      }

      // Vectorize objects
      console.log(`[Vectorize] Processing ${objectIds.length} objects with quality: ${quality}`);
      const results = await vectorizeObjects(imageId, objectIds, quality as Quality);

      // Count successes and failures
      const successCount = results.filter((r) => r.success).length;
      const failureCount = results.filter((r) => !r.success).length;

      console.log(`[Vectorize] Complete: ${successCount} success, ${failureCount} failed`);

      return ok(c, { results });
    } catch (err) {
      console.error("[Vectorize] Error:", err);
      return errors.internal(c, err instanceof Error ? err.message : "Vectorization failed");
    }
  }
);

export default vectorizeRoute;
