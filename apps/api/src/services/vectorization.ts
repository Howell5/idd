import { vectorize, type Config } from "@neplex/vectorizer";
import fs from "node:fs/promises";
import { getFilePath, saveFile, getFileUrl, listFiles } from "./storage";

export type Quality = "simple" | "standard" | "detailed";

// Enum values from @neplex/vectorizer (const enums can't be accessed with isolatedModules)
const COLOR_MODE_COLOR = 0;
const HIERARCHICAL_STACKED = 0;
const PATH_SIMPLIFY_MODE_SPLINE = 2;

// Quality presets for vectorization
const QUALITY_PRESETS: Record<Quality, Config> = {
  simple: {
    colorMode: COLOR_MODE_COLOR,
    colorPrecision: 4,
    filterSpeckle: 8,
    spliceThreshold: 90,
    cornerThreshold: 90,
    hierarchical: HIERARCHICAL_STACKED,
    mode: PATH_SIMPLIFY_MODE_SPLINE,
    layerDifference: 10,
    lengthThreshold: 10,
    maxIterations: 2,
    pathPrecision: 3,
  },
  standard: {
    colorMode: COLOR_MODE_COLOR,
    colorPrecision: 6,
    filterSpeckle: 4,
    spliceThreshold: 60,
    cornerThreshold: 60,
    hierarchical: HIERARCHICAL_STACKED,
    mode: PATH_SIMPLIFY_MODE_SPLINE,
    layerDifference: 6,
    lengthThreshold: 5,
    maxIterations: 4,
    pathPrecision: 5,
  },
  detailed: {
    colorMode: COLOR_MODE_COLOR,
    colorPrecision: 8,
    filterSpeckle: 2,
    spliceThreshold: 30,
    cornerThreshold: 30,
    hierarchical: HIERARCHICAL_STACKED,
    mode: PATH_SIMPLIFY_MODE_SPLINE,
    layerDifference: 3,
    lengthThreshold: 2,
    maxIterations: 6,
    pathPrecision: 8,
  },
};

export interface VectorizeResult {
  objectId: string;
  svgUrl: string;
  svgSize: number;
  pathCount: number;
  success: boolean;
  error?: string;
}

/**
 * Counts the number of path elements in an SVG string
 */
export function countSvgPaths(svg: string): number {
  const matches = svg.match(/<path/g);
  return matches ? matches.length : 0;
}

/**
 * Vectorizes a single object image
 */
export async function vectorizeObject(
  imageId: string,
  objectId: string,
  quality: Quality = "standard"
): Promise<VectorizeResult> {
  try {
    const objectPath = getFilePath(imageId, "objects", `${objectId}.png`);

    // Check if file exists
    try {
      await fs.access(objectPath);
    } catch {
      return {
        objectId,
        svgUrl: "",
        svgSize: 0,
        pathCount: 0,
        success: false,
        error: "Object not found",
      };
    }

    // Read the image
    const imageBuffer = await fs.readFile(objectPath);

    // Vectorize with selected quality preset
    const svg = await vectorize(imageBuffer, QUALITY_PRESETS[quality]);

    // Save SVG
    await saveFile(imageId, "svgs", `${objectId}.svg`, svg);

    const svgSize = Buffer.byteLength(svg, "utf-8");
    const pathCount = countSvgPaths(svg);

    return {
      objectId,
      svgUrl: getFileUrl(imageId, "svgs", `${objectId}.svg`),
      svgSize,
      pathCount,
      success: true,
    };
  } catch (err) {
    console.error(`[Vectorize] Failed to vectorize object ${objectId}:`, err);
    return {
      objectId,
      svgUrl: "",
      svgSize: 0,
      pathCount: 0,
      success: false,
      error: err instanceof Error ? err.message : "Vectorization failed",
    };
  }
}

/**
 * Vectorizes multiple objects
 */
export async function vectorizeObjects(
  imageId: string,
  objectIds: string[],
  quality: Quality = "standard"
): Promise<VectorizeResult[]> {
  const results: VectorizeResult[] = [];

  for (const objectId of objectIds) {
    console.log(`[Vectorize] Processing ${objectId} with quality: ${quality}`);
    const result = await vectorizeObject(imageId, objectId, quality);
    results.push(result);
  }

  return results;
}

/**
 * Gets all generated SVGs for a session
 */
export async function listSvgs(imageId: string): Promise<string[]> {
  const files = await listFiles(imageId, "svgs");
  return files.filter((f) => f.endsWith(".svg"));
}
