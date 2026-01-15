export interface UploadedImage {
  imageId: string;
  previewUrl: string;
  width: number;
  height: number;
  format: string;
  size: number;
}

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

export interface VectorResult {
  objectId: string;
  svgUrl: string;
  svgSize: number;
  pathCount: number;
  success: boolean;
  error?: string;
}

export interface VectorizationResult {
  results: VectorResult[];
}

export type Quality = "simple" | "standard" | "detailed";

export type AppStep = "upload" | "segment" | "select" | "vectorize" | "result";
