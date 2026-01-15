import type { UploadedImage } from "../types";

interface ImagePreviewProps {
  image: UploadedImage;
}

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function ImagePreview({ image }: ImagePreviewProps) {
  const apiUrl = import.meta.env.VITE_API_URL || "http://localhost:3000";
  const fullUrl = `${apiUrl}${image.previewUrl}`;

  return (
    <div className="flex flex-col items-center gap-4">
      <div className="relative bg-gray-100 rounded-lg overflow-hidden">
        <img
          src={fullUrl}
          alt="Uploaded preview"
          className="max-w-full max-h-96 object-contain"
        />
      </div>
      <div className="flex gap-4 text-sm text-gray-500">
        <span>{image.width} × {image.height}</span>
        <span className="text-gray-300">|</span>
        <span className="uppercase">{image.format}</span>
        <span className="text-gray-300">|</span>
        <span>{formatSize(image.size)}</span>
      </div>
    </div>
  );
}
