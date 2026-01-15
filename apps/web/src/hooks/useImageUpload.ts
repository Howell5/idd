import { useMutation } from "@tanstack/react-query";
import type { UploadedImage } from "../types";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:3000";

interface UploadResponse {
  success: boolean;
  data?: UploadedImage;
  error?: { message: string };
}

async function uploadImage(file: File): Promise<UploadedImage> {
  const formData = new FormData();
  formData.append("file", file);

  const response = await fetch(`${API_URL}/api/upload`, {
    method: "POST",
    body: formData,
  });

  const data: UploadResponse = await response.json();

  if (!response.ok || !data.success) {
    throw new Error(data.error?.message || "Upload failed");
  }

  return data.data!;
}

export function useImageUpload() {
  return useMutation({
    mutationFn: uploadImage,
  });
}
