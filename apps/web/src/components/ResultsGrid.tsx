import { Download, AlertCircle, Check } from "lucide-react";
import type { VectorResult } from "../types";

interface ResultsGridProps {
  results: VectorResult[];
  imageId: string;
  onPreview: (result: VectorResult) => void;
}

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function ResultsGrid({ results, imageId, onPreview }: ResultsGridProps) {
  const apiUrl = import.meta.env.VITE_API_URL || "http://localhost:3000";
  const successResults = results.filter((r) => r.success);
  const failedResults = results.filter((r) => !r.success);

  const downloadSingle = (result: VectorResult) => {
    const url = `${apiUrl}/api/download/${imageId}?objectId=${result.objectId}`;
    window.open(url, "_blank");
  };

  const downloadAll = () => {
    const url = `${apiUrl}/api/download/${imageId}`;
    window.open(url, "_blank");
  };

  return (
    <div className="space-y-6">
      {/* Summary */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-1 text-green-600">
            <Check className="w-5 h-5" />
            <span>{successResults.length} 个成功</span>
          </div>
          {failedResults.length > 0 && (
            <div className="flex items-center gap-1 text-red-600">
              <AlertCircle className="w-5 h-5" />
              <span>{failedResults.length} 个失败</span>
            </div>
          )}
        </div>
        {successResults.length > 1 && (
          <button
            onClick={downloadAll}
            className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
          >
            <Download className="w-4 h-4" />
            全部下载 (ZIP)
          </button>
        )}
      </div>

      {/* Results grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
        {results.map((result, index) => (
          <div
            key={result.objectId}
            className={`
              relative rounded-lg border overflow-hidden
              ${result.success ? "border-gray-200" : "border-red-200 bg-red-50"}
            `}
          >
            {result.success ? (
              <>
                <button
                  onClick={() => onPreview(result)}
                  className="w-full aspect-square bg-gray-50 hover:bg-gray-100 transition-colors"
                >
                  <img
                    src={`${apiUrl}${result.svgUrl}`}
                    alt={`SVG ${index + 1}`}
                    className="w-full h-full object-contain p-2"
                  />
                </button>
                <div className="p-2 border-t bg-white">
                  <div className="flex items-center justify-between text-xs text-gray-500">
                    <span>{formatSize(result.svgSize)}</span>
                    <span>{result.pathCount} paths</span>
                  </div>
                  <button
                    onClick={() => downloadSingle(result)}
                    className="w-full mt-2 flex items-center justify-center gap-1 px-2 py-1.5 text-sm bg-gray-100 hover:bg-gray-200 rounded transition-colors"
                  >
                    <Download className="w-3 h-3" />
                    下载
                  </button>
                </div>
              </>
            ) : (
              <div className="p-4 text-center">
                <AlertCircle className="w-8 h-8 text-red-400 mx-auto mb-2" />
                <p className="text-sm text-red-600 font-medium">转换失败</p>
                <p className="text-xs text-red-500 mt-1">{result.error}</p>
              </div>
            )}
            <div className="absolute top-2 left-2 bg-black/60 text-white text-xs px-2 py-0.5 rounded">
              {index + 1}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
