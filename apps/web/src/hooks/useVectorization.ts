import { useMutation } from "@tanstack/react-query";
import type { VectorizationResult, Quality } from "../types";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:3000";

interface VectorizeParams {
  imageId: string;
  objectIds: string[];
  quality: Quality;
}

interface VectorizeResponse {
  success: boolean;
  data?: VectorizationResult;
  error?: { message: string };
}

async function vectorizeObjects(params: VectorizeParams): Promise<VectorizationResult> {
  const response = await fetch(`${API_URL}/api/vectorize`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(params),
  });

  const data: VectorizeResponse = await response.json();

  if (!response.ok || !data.success) {
    throw new Error(data.error?.message || "Vectorization failed");
  }

  return data.data!;
}

export function useVectorization() {
  return useMutation({
    mutationFn: vectorizeObjects,
  });
}
