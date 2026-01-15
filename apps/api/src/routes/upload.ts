import { Hono } from "hono";
import { createSession, saveFile, getFileUrl } from "../services/storage";
import { validateImage, getImageInfo } from "../services/imageProcessor";
import { ok, errors } from "../lib/response";

const uploadRoute = new Hono();

/**
 * POST /api/upload
 * Upload an image and create a new session
 */
uploadRoute.post("/", async (c) => {
  try {
    const body = await c.req.parseBody();
    const file = body.file;

    if (!file || !(file instanceof File)) {
      return errors.badRequest(c, "No file uploaded");
    }

    // Read file buffer
    const buffer = Buffer.from(await file.arrayBuffer());

    // Validate image
    const validation = await validateImage(buffer);
    if (!validation.valid) {
      return errors.badRequest(c, validation.error || "Invalid image");
    }

    // Get image info
    const info = await getImageInfo(buffer);

    // Create session
    const session = await createSession();

    // Determine file extension from format
    const ext = info.format === "jpeg" ? "jpg" : info.format;
    const filename = `original.${ext}`;

    // Save the original image
    await saveFile(session.imageId, "", filename, buffer);

    // Save original filename for later use
    const originalFilename = file.name || "image";
    await saveFile(
      session.imageId,
      "",
      "info.json",
      JSON.stringify({
        originalFilename,
        format: info.format,
        width: info.width,
        height: info.height,
        size: info.size,
      })
    );

    return ok(c, {
      imageId: session.imageId,
      width: info.width,
      height: info.height,
      format: info.format,
      size: info.size,
      previewUrl: getFileUrl(session.imageId, "", filename),
    });
  } catch (err) {
    console.error("[Upload] Error:", err);
    return errors.internal(c, err instanceof Error ? err.message : "Upload failed");
  }
});

export default uploadRoute;
