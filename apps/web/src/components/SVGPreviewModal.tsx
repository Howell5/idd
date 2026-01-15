import * as Dialog from "@radix-ui/react-dialog";
import { X, Download } from "lucide-react";
import type { VectorResult } from "../types";

interface SVGPreviewModalProps {
  result: VectorResult | null;
  imageId: string;
  onClose: () => void;
}

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function SVGPreviewModal({ result, imageId, onClose }: SVGPreviewModalProps) {
  const apiUrl = import.meta.env.VITE_API_URL || "http://localhost:3000";

  const download = () => {
    if (!result) return;
    const url = `${apiUrl}/api/download/${imageId}?objectId=${result.objectId}`;
    window.open(url, "_blank");
  };

  return (
    <Dialog.Root open={result !== null} onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 bg-black/50 z-50" />
        <Dialog.Content className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-white rounded-xl shadow-xl max-w-4xl w-[90vw] max-h-[90vh] overflow-hidden z-50">
          <div className="flex items-center justify-between p-4 border-b">
            <Dialog.Title className="text-lg font-semibold text-gray-900">
              SVG 预览
            </Dialog.Title>
            <div className="flex items-center gap-2">
              {result && (
                <>
                  <span className="text-sm text-gray-500">
                    {formatSize(result.svgSize)} · {result.pathCount} paths
                  </span>
                  <button
                    onClick={download}
                    className="flex items-center gap-1 px-3 py-1.5 bg-blue-600 text-white text-sm rounded-lg hover:bg-blue-700 transition-colors"
                  >
                    <Download className="w-4 h-4" />
                    下载
                  </button>
                </>
              )}
              <Dialog.Close asChild>
                <button className="p-1.5 hover:bg-gray-100 rounded-lg transition-colors">
                  <X className="w-5 h-5 text-gray-500" />
                </button>
              </Dialog.Close>
            </div>
          </div>
          <div className="p-4 overflow-auto max-h-[calc(90vh-80px)]">
            {result && (
              <div className="flex items-center justify-center min-h-[300px] bg-gray-50 rounded-lg p-4">
                <img
                  src={`${apiUrl}${result.svgUrl}`}
                  alt="SVG Preview"
                  className="max-w-full max-h-[70vh] object-contain"
                />
              </div>
            )}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
