import { useMutation } from "@tanstack/react-query";
import type { SegmentationResult } from "../types";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:3000";

interface SegmentResponse {
  success: boolean;
  data?: SegmentationResult;
  error?: { message: string };
}

async function segmentImage(imageId: string): Promise<SegmentationResult> {
  const response = await fetch(`${API_URL}/api/segment`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ imageId }),
  });

  const data: SegmentResponse = await response.json();

  if (!response.ok || !data.success) {
    throw new Error(data.error?.message || "Segmentation failed");
  }

  return data.data!;
}

export function useSegmentation() {
  return useMutation({
    mutationFn: segmentImage,
  });
}
