interface SegmentationOverlayProps {
  overlayUrl: string;
}

export function SegmentationOverlay({ overlayUrl }: SegmentationOverlayProps) {
  const apiUrl = import.meta.env.VITE_API_URL || "http://localhost:3000";
  const fullUrl = `${apiUrl}${overlayUrl}`;

  return (
    <div className="relative bg-gray-100 rounded-lg overflow-hidden">
      <img
        src={fullUrl}
        alt="Segmentation overlay"
        className="max-w-full max-h-96 object-contain mx-auto"
      />
    </div>
  );
}
