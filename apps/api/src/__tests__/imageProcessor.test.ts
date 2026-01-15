import { describe, it, expect } from "vitest";
import sharp from "sharp";
import {
  validateImage,
  getImageInfo,
  generateThumbnail,
  extractObjectTrimmed,
} from "../services/imageProcessor";

// Helper to create a test image
async function createTestImage(
  width: number,
  height: number,
  format: "png" | "jpeg" | "webp" = "png"
): Promise<Buffer> {
  return sharp({
    create: {
      width,
      height,
      channels: 3,
      background: { r: 100, g: 150, b: 200 },
    },
  })
    .toFormat(format)
    .toBuffer();
}

// Helper to create a test mask
async function createTestMask(
  width: number,
  height: number,
  maskRegion: { x: number; y: number; w: number; h: number }
): Promise<Buffer> {
  // Create black background (grayscale needs 3 channels for create, then convert)
  const mask = sharp({
    create: {
      width,
      height,
      channels: 3,
      background: { r: 0, g: 0, b: 0 },
    },
  });

  // Create white rectangle for mask region
  const whiteRect = await sharp({
    create: {
      width: maskRegion.w,
      height: maskRegion.h,
      channels: 3,
      background: { r: 255, g: 255, b: 255 },
    },
  })
    .png()
    .toBuffer();

  return mask
    .composite([
      {
        input: whiteRect,
        left: maskRegion.x,
        top: maskRegion.y,
      },
    ])
    .grayscale()
    .png()
    .toBuffer();
}

describe("imageProcessor service", () => {
  describe("validateImage", () => {
    it("should accept valid PNG image", async () => {
      const buffer = await createTestImage(100, 100, "png");
      const result = await validateImage(buffer);
      expect(result.valid).toBe(true);
    });

    it("should accept valid JPEG image", async () => {
      const buffer = await createTestImage(100, 100, "jpeg");
      const result = await validateImage(buffer);
      expect(result.valid).toBe(true);
    });

    it("should accept valid WebP image", async () => {
      const buffer = await createTestImage(100, 100, "webp");
      const result = await validateImage(buffer);
      expect(result.valid).toBe(true);
    });

    it("should reject image exceeding max dimensions", async () => {
      const buffer = await createTestImage(5000, 100, "png");
      const result = await validateImage(buffer);
      expect(result.valid).toBe(false);
      expect(result.error).toContain("too large");
    });

    it("should reject invalid buffer", async () => {
      const buffer = Buffer.from("not an image");
      const result = await validateImage(buffer);
      expect(result.valid).toBe(false);
    });
  });

  describe("getImageInfo", () => {
    it("should return correct image info for PNG", async () => {
      const buffer = await createTestImage(200, 150, "png");
      const info = await getImageInfo(buffer);
      expect(info.width).toBe(200);
      expect(info.height).toBe(150);
      expect(info.format).toBe("png");
      expect(info.size).toBeGreaterThan(0);
    });

    it("should return correct image info for JPEG", async () => {
      const buffer = await createTestImage(300, 200, "jpeg");
      const info = await getImageInfo(buffer);
      expect(info.width).toBe(300);
      expect(info.height).toBe(200);
      expect(info.format).toBe("jpeg");
    });
  });

  describe("generateThumbnail", () => {
    it("should generate thumbnail with default size", async () => {
      const buffer = await createTestImage(500, 400, "png");
      const thumbnail = await generateThumbnail(buffer);

      const info = await sharp(thumbnail).metadata();
      expect(info.width).toBeLessThanOrEqual(200);
      expect(info.height).toBeLessThanOrEqual(200);
      expect(info.format).toBe("png");
    });

    it("should generate thumbnail with custom size", async () => {
      const buffer = await createTestImage(500, 400, "png");
      const thumbnail = await generateThumbnail(buffer, 100);

      const info = await sharp(thumbnail).metadata();
      expect(info.width).toBeLessThanOrEqual(100);
      expect(info.height).toBeLessThanOrEqual(100);
    });
  });

  describe("extractObjectTrimmed", () => {
    it("should extract object with correct bounds", async () => {
      const original = await createTestImage(200, 200, "png");
      const mask = await createTestMask(200, 200, { x: 50, y: 50, w: 100, h: 100 });

      const result = await extractObjectTrimmed(original, mask);

      // Check bounds are approximately correct (with padding)
      expect(result.bounds.x).toBeGreaterThanOrEqual(48);
      expect(result.bounds.x).toBeLessThanOrEqual(52);
      expect(result.bounds.y).toBeGreaterThanOrEqual(48);
      expect(result.bounds.y).toBeLessThanOrEqual(52);
      expect(result.bounds.width).toBeGreaterThanOrEqual(100);
      expect(result.bounds.height).toBeGreaterThanOrEqual(100);

      // Check output is a valid PNG
      const info = await sharp(result.buffer).metadata();
      expect(info.format).toBe("png");
      expect(info.channels).toBe(4); // Has alpha channel
    });
  });
});
