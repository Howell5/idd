import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";
import { z } from "zod";
import { sessionExists } from "../services/storage";
import { segmentImage, getImageAsDataUrl } from "../services/segmentation";
import { ok, errors } from "../lib/response";

const segmentRoute = new Hono();

const segmentRequestSchema = z.object({
  imageId: z.string().uuid(),
});

/**
 * POST /api/segment
 * Segment an uploaded image into objects
 */
segmentRoute.post(
  "/",
  zValidator("json", segmentRequestSchema),
  async (c) => {
    try {
      const { imageId } = c.req.valid("json");

      // Check session exists
      const exists = await sessionExists(imageId);
      if (!exists) {
        return errors.notFound(c, "Image not found");
      }

      // Get image as data URL for API call
      const imageDataUrl = await getImageAsDataUrl(imageId);

      // Segment the image
      const result = await segmentImage(imageId, imageDataUrl);

      return ok(c, result);
    } catch (err) {
      console.error("[Segment] Error:", err);

      if (err instanceof Error && err.message.includes("No objects detected")) {
        return errors.badRequest(c, err.message);
      }

      if (err instanceof Error && err.message.includes("REPLICATE")) {
        return errors.serviceUnavailable(c, "Image segmentation service unavailable. Please try again later.");
      }

      return errors.internal(c, err instanceof Error ? err.message : "Segmentation failed");
    }
  }
);

export default segmentRoute;
