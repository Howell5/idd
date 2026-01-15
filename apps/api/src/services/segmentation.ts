import Replicate from "replicate";
import fs from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { saveFile, getFilePath, getFileUrl, readFile } from "./storage";
import {
  extractObjectTrimmed,
  generateThumbnail,
  createOverlayImage,
  OVERLAY_COLORS,
} from "./imageProcessor";

const RETRY_CONFIG = {
  maxRetries: 3,
  initialDelay: 1000,
  maxDelay: 10000,
  backoffMultiplier: 2,
};

export interface SegmentedObject {
  id: string;
  maskUrl: string;
  thumbnailUrl: string;
  bounds: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
}

export interface SegmentationResult {
  objects: SegmentedObject[];
  overlayUrl: string;
}

/**
 * Sleeps for specified milliseconds
 */
function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Calls SAM API with retry logic
 */
async function callSAMWithRetry(
  replicate: Replicate,
  imageUrl: string
): Promise<string[]> {
  let lastError: Error | null = null;
  let delay = RETRY_CONFIG.initialDelay;

  for (let attempt = 1; attempt <= RETRY_CONFIG.maxRetries; attempt++) {
    try {
      console.log(`[SAM] Attempt ${attempt}/${RETRY_CONFIG.maxRetries}...`);

      const output = await replicate.run("meta/sam-2-base", {
        input: {
          image: imageUrl,
          // Use automatic mask generation mode
          use_m2m: true,
          points_per_side: 32,
          pred_iou_thresh: 0.8,
          stability_score_thresh: 0.9,
        },
      });

      // The output should be an array of mask URLs
      if (Array.isArray(output)) {
        return output as string[];
      }

      // Handle object with masks property
      if (output && typeof output === "object" && "masks" in output) {
        return (output as { masks: string[] }).masks;
      }

      throw new Error("Unexpected API response format");
    } catch (err) {
      lastError = err instanceof Error ? err : new Error(String(err));
      console.error(`[SAM] Attempt ${attempt} failed:`, lastError.message);

      if (attempt < RETRY_CONFIG.maxRetries) {
        console.log(`[SAM] Retrying in ${delay}ms...`);
        await sleep(delay);
        delay = Math.min(delay * RETRY_CONFIG.backoffMultiplier, RETRY_CONFIG.maxDelay);
      }
    }
  }

  throw lastError || new Error("SAM API call failed after all retries");
}

/**
 * Downloads a mask image from URL and returns buffer
 */
async function downloadMask(url: string): Promise<Buffer> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Failed to download mask: ${response.status}`);
  }
  const arrayBuffer = await response.arrayBuffer();
  return Buffer.from(arrayBuffer);
}

/**
 * Segments an image using SAM and extracts objects
 */
export async function segmentImage(
  imageId: string,
  imageUrl: string
): Promise<SegmentationResult> {
  const replicate = new Replicate({
    auth: process.env.REPLICATE_API_TOKEN,
  });

  // Call SAM API
  console.log(`[SAM] Segmenting image ${imageId}...`);
  const maskUrls = await callSAMWithRetry(replicate, imageUrl);
  console.log(`[SAM] Got ${maskUrls.length} masks`);

  if (maskUrls.length === 0) {
    throw new Error("No objects detected in the image");
  }

  // Read original image
  const infoPath = getFilePath(imageId, "", "info.json");
  const infoContent = await fs.readFile(infoPath, "utf-8");
  const info = JSON.parse(infoContent);
  const originalPath = getFilePath(imageId, "", `original.${info.format === "jpeg" ? "jpg" : info.format}`);
  const originalBuffer = await fs.readFile(originalPath);

  const objects: SegmentedObject[] = [];
  const maskBuffers: Buffer[] = [];

  // Process each mask
  for (let i = 0; i < maskUrls.length; i++) {
    const objectId = randomUUID();
    console.log(`[SAM] Processing object ${i + 1}/${maskUrls.length}...`);

    try {
      // Download mask
      const maskBuffer = await downloadMask(maskUrls[i]);
      maskBuffers.push(maskBuffer);

      // Save mask
      await saveFile(imageId, "masks", `${objectId}.png`, maskBuffer);

      // Extract object with bounds
      const { buffer: objectBuffer, bounds } = await extractObjectTrimmed(
        originalBuffer,
        maskBuffer
      );

      // Save extracted object
      await saveFile(imageId, "objects", `${objectId}.png`, objectBuffer);

      // Generate and save thumbnail
      const thumbnailBuffer = await generateThumbnail(objectBuffer);
      await saveFile(imageId, "thumbnails", `${objectId}.png`, thumbnailBuffer);

      objects.push({
        id: objectId,
        maskUrl: getFileUrl(imageId, "masks", `${objectId}.png`),
        thumbnailUrl: getFileUrl(imageId, "thumbnails", `${objectId}.png`),
        bounds,
      });
    } catch (err) {
      console.error(`[SAM] Failed to process object ${i + 1}:`, err);
      // Continue with other objects
    }
  }

  if (objects.length === 0) {
    throw new Error("Failed to extract any objects");
  }

  // Create overlay image
  console.log("[SAM] Creating overlay image...");
  const overlayBuffer = await createOverlayImage(
    originalBuffer,
    maskBuffers,
    OVERLAY_COLORS
  );
  await saveFile(imageId, "", "overlay.png", overlayBuffer);

  return {
    objects,
    overlayUrl: getFileUrl(imageId, "", "overlay.png"),
  };
}

/**
 * Gets the original image as a base64 data URL for API calls
 */
export async function getImageAsDataUrl(imageId: string): Promise<string> {
  const infoPath = getFilePath(imageId, "", "info.json");
  const infoContent = await fs.readFile(infoPath, "utf-8");
  const info = JSON.parse(infoContent);

  const ext = info.format === "jpeg" ? "jpg" : info.format;
  const originalBuffer = await readFile(imageId, "", `original.${ext}`);

  const mimeType = info.format === "jpeg" ? "image/jpeg" : `image/${info.format}`;
  const base64 = originalBuffer.toString("base64");

  return `data:${mimeType};base64,${base64}`;
}
