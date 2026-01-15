import sharp from "sharp";

const SUPPORTED_FORMATS = ["png", "jpeg", "jpg", "webp"];
const MAX_DIMENSION = 4096;
const THUMBNAIL_SIZE = 200;

export interface ImageInfo {
  width: number;
  height: number;
  format: string;
  size: number;
}

export interface ValidationResult {
  valid: boolean;
  error?: string;
}

/**
 * Validates an image buffer for format and dimensions
 */
export async function validateImage(buffer: Buffer): Promise<ValidationResult> {
  try {
    const metadata = await sharp(buffer).metadata();

    if (!metadata.format || !SUPPORTED_FORMATS.includes(metadata.format)) {
      return {
        valid: false,
        error: `Unsupported format: ${metadata.format || "unknown"}. Supported: ${SUPPORTED_FORMATS.join(", ")}`,
      };
    }

    if (!metadata.width || !metadata.height) {
      return {
        valid: false,
        error: "Could not determine image dimensions",
      };
    }

    if (metadata.width > MAX_DIMENSION || metadata.height > MAX_DIMENSION) {
      return {
        valid: false,
        error: `Image too large: ${metadata.width}x${metadata.height}. Maximum: ${MAX_DIMENSION}x${MAX_DIMENSION}`,
      };
    }

    return { valid: true };
  } catch (err) {
    return {
      valid: false,
      error: `Invalid image: ${err instanceof Error ? err.message : "unknown error"}`,
    };
  }
}

/**
 * Gets image information from a buffer
 */
export async function getImageInfo(buffer: Buffer): Promise<ImageInfo> {
  const metadata = await sharp(buffer).metadata();

  return {
    width: metadata.width || 0,
    height: metadata.height || 0,
    format: metadata.format || "unknown",
    size: buffer.length,
  };
}

/**
 * Generates a thumbnail from an image buffer
 */
export async function generateThumbnail(buffer: Buffer, size: number = THUMBNAIL_SIZE): Promise<Buffer> {
  return sharp(buffer)
    .resize(size, size, {
      fit: "contain",
      background: { r: 255, g: 255, b: 255, alpha: 0 },
    })
    .png()
    .toBuffer();
}

/**
 * Extracts an object from an image using a mask
 * The mask should be white (255) where the object is and black (0) elsewhere
 */
export async function extractObjectFromMask(
  originalBuffer: Buffer,
  maskBuffer: Buffer
): Promise<Buffer> {
  // Get original image dimensions
  const originalMeta = await sharp(originalBuffer).metadata();

  // Process the mask to ensure it's grayscale and same size as original
  const processedMask = await sharp(maskBuffer)
    .resize(originalMeta.width, originalMeta.height, { fit: "fill" })
    .grayscale()
    .toBuffer();

  // Extract the object with transparency
  const extracted = await sharp(originalBuffer)
    .ensureAlpha()
    .joinChannel(processedMask, { raw: { width: originalMeta.width!, height: originalMeta.height!, channels: 1 } })
    .png()
    .toBuffer();

  return extracted;
}

/**
 * Extracts object from original image using mask and trims to bounding box
 */
export async function extractObjectTrimmed(
  originalBuffer: Buffer,
  maskBuffer: Buffer
): Promise<{ buffer: Buffer; bounds: { x: number; y: number; width: number; height: number } }> {
  // Get original image dimensions
  const originalMeta = await sharp(originalBuffer).metadata();
  const width = originalMeta.width!;
  const height = originalMeta.height!;

  // Process the mask to grayscale and same size
  const processedMask = await sharp(maskBuffer)
    .resize(width, height, { fit: "fill" })
    .grayscale()
    .raw()
    .toBuffer();

  // Find bounding box of non-zero pixels in mask
  let minX = width;
  let minY = height;
  let maxX = 0;
  let maxY = 0;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = y * width + x;
      if (processedMask[idx] > 127) {
        minX = Math.min(minX, x);
        minY = Math.min(minY, y);
        maxX = Math.max(maxX, x);
        maxY = Math.max(maxY, y);
      }
    }
  }

  // Add small padding
  const padding = 2;
  minX = Math.max(0, minX - padding);
  minY = Math.max(0, minY - padding);
  maxX = Math.min(width - 1, maxX + padding);
  maxY = Math.min(height - 1, maxY + padding);

  const bounds = {
    x: minX,
    y: minY,
    width: maxX - minX + 1,
    height: maxY - minY + 1,
  };

  // Extract the region with mask applied
  const croppedMask = await sharp(maskBuffer)
    .resize(width, height, { fit: "fill" })
    .grayscale()
    .extract({ left: minX, top: minY, width: bounds.width, height: bounds.height })
    .toBuffer();

  const croppedOriginal = await sharp(originalBuffer)
    .extract({ left: minX, top: minY, width: bounds.width, height: bounds.height })
    .ensureAlpha()
    .toBuffer();

  // Apply mask as alpha channel
  const result = await sharp(croppedOriginal)
    .composite([
      {
        input: croppedMask,
        blend: "dest-in",
      },
    ])
    .png()
    .toBuffer();

  return { buffer: result, bounds };
}

/**
 * Creates an overlay image showing segmented objects with different colors
 */
export async function createOverlayImage(
  originalBuffer: Buffer,
  masks: Buffer[],
  colors: Array<{ r: number; g: number; b: number }>
): Promise<Buffer> {
  const meta = await sharp(originalBuffer).metadata();
  const width = meta.width!;
  const height = meta.height!;

  // Start with the original image
  let composite = sharp(originalBuffer).ensureAlpha();

  // Create colored overlays for each mask
  const overlays: sharp.OverlayOptions[] = [];

  for (let i = 0; i < masks.length; i++) {
    const color = colors[i % colors.length];

    // Create a colored version of the mask
    const coloredMask = await sharp(masks[i])
      .resize(width, height, { fit: "fill" })
      .grayscale()
      .toBuffer();

    // Create RGBA buffer with color and mask as alpha
    const rgbaBuffer = Buffer.alloc(width * height * 4);
    for (let j = 0; j < width * height; j++) {
      const alpha = Math.floor(coloredMask[j] * 0.5); // 50% opacity
      rgbaBuffer[j * 4] = color.r;
      rgbaBuffer[j * 4 + 1] = color.g;
      rgbaBuffer[j * 4 + 2] = color.b;
      rgbaBuffer[j * 4 + 3] = alpha;
    }

    const overlay = await sharp(rgbaBuffer, {
      raw: { width, height, channels: 4 },
    })
      .png()
      .toBuffer();

    overlays.push({ input: overlay, blend: "over" as const });
  }

  return composite.composite(overlays).png().toBuffer();
}

// Default colors for overlay
export const OVERLAY_COLORS = [
  { r: 255, g: 0, b: 0 },     // Red
  { r: 0, g: 255, b: 0 },     // Green
  { r: 0, g: 0, b: 255 },     // Blue
  { r: 255, g: 255, b: 0 },   // Yellow
  { r: 255, g: 0, b: 255 },   // Magenta
  { r: 0, g: 255, b: 255 },   // Cyan
  { r: 255, g: 128, b: 0 },   // Orange
  { r: 128, g: 0, b: 255 },   // Purple
];
