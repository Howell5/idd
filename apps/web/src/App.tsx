import { useState } from "react";
import { QueryClientProvider } from "@tanstack/react-query";
import { ReactQueryDevtools } from "@tanstack/react-query-devtools";
import { queryClient } from "./lib/query-client";
import { ImageUploader } from "./components/ImageUploader";
import { ImagePreview } from "./components/ImagePreview";
import { SegmentationOverlay } from "./components/SegmentationOverlay";
import { ObjectSelector } from "./components/ObjectSelector";
import { QualitySettings } from "./components/QualitySettings";
import { ConversionProgress } from "./components/ConversionProgress";
import { ResultsGrid } from "./components/ResultsGrid";
import { SVGPreviewModal } from "./components/SVGPreviewModal";
import { useImageUpload } from "./hooks/useImageUpload";
import { useSegmentation } from "./hooks/useSegmentation";
import { useVectorization } from "./hooks/useVectorization";
import type { UploadedImage, SegmentationResult, VectorResult, Quality, AppStep } from "./types";
import { RotateCcw, ArrowRight, Loader2, AlertCircle } from "lucide-react";

function AppContent() {
  const [step, setStep] = useState<AppStep>("upload");
  const [uploadedImage, setUploadedImage] = useState<UploadedImage | null>(null);
  const [segmentationResult, setSegmentationResult] = useState<SegmentationResult | null>(null);
  const [selectedObjectIds, setSelectedObjectIds] = useState<string[]>([]);
  const [quality, setQuality] = useState<Quality>("standard");
  const [vectorResults, setVectorResults] = useState<VectorResult[]>([]);
  const [previewResult, setPreviewResult] = useState<VectorResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const uploadMutation = useImageUpload();
  const segmentMutation = useSegmentation();
  const vectorizeMutation = useVectorization();

  const reset = () => {
    setStep("upload");
    setUploadedImage(null);
    setSegmentationResult(null);
    setSelectedObjectIds([]);
    setQuality("standard");
    setVectorResults([]);
    setError(null);
    uploadMutation.reset();
    segmentMutation.reset();
    vectorizeMutation.reset();
  };

  const handleUpload = async (file: File) => {
    setError(null);
    try {
      const result = await uploadMutation.mutateAsync(file);
      setUploadedImage(result);
      setStep("segment");
    } catch (err) {
      setError(err instanceof Error ? err.message : "上传失败");
    }
  };

  const handleSegment = async () => {
    if (!uploadedImage) return;
    setError(null);
    try {
      const result = await segmentMutation.mutateAsync(uploadedImage.imageId);
      setSegmentationResult(result);
      setSelectedObjectIds(result.objects.map((o) => o.id));
      setStep("select");
    } catch (err) {
      setError(err instanceof Error ? err.message : "分割失败");
    }
  };

  const handleVectorize = async () => {
    if (!uploadedImage || selectedObjectIds.length === 0) return;
    setError(null);
    setStep("vectorize");
    try {
      const result = await vectorizeMutation.mutateAsync({
        imageId: uploadedImage.imageId,
        objectIds: selectedObjectIds,
        quality,
      });
      setVectorResults(result.results);
      setStep("result");
    } catch (err) {
      setError(err instanceof Error ? err.message : "转换失败");
      setStep("select");
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white border-b">
        <div className="container mx-auto px-4 py-4 flex items-center justify-between">
          <h1 className="text-xl font-bold text-gray-900">Image to Vectors</h1>
          {step !== "upload" && (
            <button
              onClick={reset}
              className="flex items-center gap-2 text-sm text-gray-600 hover:text-gray-900"
            >
              <RotateCcw className="w-4 h-4" />
              重新开始
            </button>
          )}
        </div>
      </header>

      <main className="container mx-auto px-4 py-8 max-w-4xl">
        {/* Step indicator */}
        <div className="flex items-center justify-center gap-2 mb-8">
          {(["upload", "segment", "select", "vectorize", "result"] as AppStep[]).map((s, i) => (
            <div key={s} className="flex items-center gap-2">
              <div
                className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium
                  ${step === s ? "bg-blue-600 text-white" :
                    (["upload", "segment", "select", "vectorize", "result"].indexOf(step) > i ? "bg-green-500 text-white" : "bg-gray-200 text-gray-500")
                  }
                `}
              >
                {i + 1}
              </div>
              {i < 4 && <div className="w-8 h-0.5 bg-gray-200" />}
            </div>
          ))}
        </div>

        {/* Error display */}
        {error && (
          <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-red-500 flex-shrink-0 mt-0.5" />
            <div>
              <p className="text-red-700 font-medium">出错了</p>
              <p className="text-red-600 text-sm mt-1">{error}</p>
            </div>
          </div>
        )}

        {/* Step content */}
        <div className="bg-white rounded-xl shadow-sm border p-6">
          {step === "upload" && (
            <div className="space-y-6">
              <div className="text-center">
                <h2 className="text-xl font-semibold text-gray-900">上传图片</h2>
                <p className="text-gray-500 mt-1">上传一张 AI 生成的图片，我们将自动分割并转换为矢量图</p>
              </div>
              <ImageUploader
                onUpload={handleUpload}
                isUploading={uploadMutation.isPending}
              />
            </div>
          )}

          {step === "segment" && uploadedImage && (
            <div className="space-y-6">
              <div className="text-center">
                <h2 className="text-xl font-semibold text-gray-900">图片预览</h2>
                <p className="text-gray-500 mt-1">确认图片无误后，点击开始分析</p>
              </div>
              <ImagePreview image={uploadedImage} />
              <div className="flex justify-center">
                <button
                  onClick={handleSegment}
                  disabled={segmentMutation.isPending}
                  className="flex items-center gap-2 px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  {segmentMutation.isPending ? (
                    <>
                      <Loader2 className="w-5 h-5 animate-spin" />
                      正在分析...
                    </>
                  ) : (
                    <>
                      开始分析
                      <ArrowRight className="w-5 h-5" />
                    </>
                  )}
                </button>
              </div>
            </div>
          )}

          {step === "select" && segmentationResult && (
            <div className="space-y-6">
              <div className="text-center">
                <h2 className="text-xl font-semibold text-gray-900">选择对象</h2>
                <p className="text-gray-500 mt-1">选择要转换为矢量图的对象，并设置精细度</p>
              </div>
              <SegmentationOverlay overlayUrl={segmentationResult.overlayUrl} />
              <ObjectSelector
                objects={segmentationResult.objects}
                selectedIds={selectedObjectIds}
                onSelectionChange={setSelectedObjectIds}
              />
              <QualitySettings quality={quality} onQualityChange={setQuality} />
              <div className="flex justify-center">
                <button
                  onClick={handleVectorize}
                  disabled={selectedObjectIds.length === 0}
                  className="flex items-center gap-2 px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  开始转换 ({selectedObjectIds.length} 个对象)
                  <ArrowRight className="w-5 h-5" />
                </button>
              </div>
            </div>
          )}

          {step === "vectorize" && (
            <ConversionProgress total={selectedObjectIds.length} />
          )}

          {step === "result" && uploadedImage && (
            <div className="space-y-6">
              <div className="text-center">
                <h2 className="text-xl font-semibold text-gray-900">转换完成</h2>
                <p className="text-gray-500 mt-1">点击预览或下载矢量图</p>
              </div>
              <ResultsGrid
                results={vectorResults}
                imageId={uploadedImage.imageId}
                onPreview={setPreviewResult}
              />
            </div>
          )}
        </div>
      </main>

      {uploadedImage && (
        <SVGPreviewModal
          result={previewResult}
          imageId={uploadedImage.imageId}
          onClose={() => setPreviewResult(null)}
        />
      )}
    </div>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AppContent />
      <ReactQueryDevtools initialIsOpen={false} />
    </QueryClientProvider>
  );
}

export default App;
