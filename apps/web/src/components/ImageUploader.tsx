import { useCallback, useState } from "react";
import { useDropzone } from "react-dropzone";
import { Upload, ImageIcon, X, AlertCircle } from "lucide-react";

const ACCEPTED_TYPES = {
  "image/png": [".png"],
  "image/jpeg": [".jpg", ".jpeg"],
  "image/webp": [".webp"],
};

const MAX_SIZE = 10 * 1024 * 1024; // 10MB

interface ImageUploaderProps {
  onUpload: (file: File) => void;
  isUploading: boolean;
  uploadProgress?: number;
}

export function ImageUploader({ onUpload, isUploading, uploadProgress }: ImageUploaderProps) {
  const [error, setError] = useState<string | null>(null);

  const onDrop = useCallback(
    (acceptedFiles: File[], rejectedFiles: any[]) => {
      setError(null);

      if (rejectedFiles.length > 0) {
        const rejection = rejectedFiles[0];
        if (rejection.errors[0]?.code === "file-too-large") {
          setError("文件太大，最大支持 10MB");
        } else if (rejection.errors[0]?.code === "file-invalid-type") {
          setError("不支持的文件格式，仅支持 PNG、JPG、WebP");
        } else {
          setError("无效的文件");
        }
        return;
      }

      if (acceptedFiles.length > 0) {
        onUpload(acceptedFiles[0]);
      }
    },
    [onUpload]
  );

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: ACCEPTED_TYPES,
    maxSize: MAX_SIZE,
    multiple: false,
    disabled: isUploading,
  });

  return (
    <div className="w-full max-w-xl mx-auto">
      <div
        {...getRootProps()}
        className={`
          relative border-2 border-dashed rounded-lg p-8
          transition-colors cursor-pointer
          ${isDragActive ? "border-blue-500 bg-blue-50" : "border-gray-300 hover:border-gray-400"}
          ${isUploading ? "opacity-50 cursor-not-allowed" : ""}
        `}
      >
        <input {...getInputProps()} />

        <div className="flex flex-col items-center text-center">
          {isUploading ? (
            <>
              <div className="w-12 h-12 mb-4 rounded-full bg-blue-100 flex items-center justify-center">
                <Upload className="w-6 h-6 text-blue-600 animate-pulse" />
              </div>
              <p className="text-gray-600 mb-2">正在上传...</p>
              {uploadProgress !== undefined && (
                <div className="w-full max-w-xs bg-gray-200 rounded-full h-2">
                  <div
                    className="bg-blue-600 h-2 rounded-full transition-all"
                    style={{ width: `${uploadProgress}%` }}
                  />
                </div>
              )}
            </>
          ) : isDragActive ? (
            <>
              <div className="w-12 h-12 mb-4 rounded-full bg-blue-100 flex items-center justify-center">
                <ImageIcon className="w-6 h-6 text-blue-600" />
              </div>
              <p className="text-blue-600 font-medium">松开以上传图片</p>
            </>
          ) : (
            <>
              <div className="w-12 h-12 mb-4 rounded-full bg-gray-100 flex items-center justify-center">
                <Upload className="w-6 h-6 text-gray-500" />
              </div>
              <p className="text-gray-600 mb-2">
                <span className="font-medium text-gray-900">点击上传</span>
                {" 或拖拽图片到这里"}
              </p>
              <p className="text-sm text-gray-400">支持 PNG、JPG、WebP，最大 10MB</p>
            </>
          )}
        </div>
      </div>

      {error && (
        <div className="mt-4 p-3 bg-red-50 border border-red-200 rounded-lg flex items-center gap-2 text-red-700">
          <AlertCircle className="w-5 h-5 flex-shrink-0" />
          <span className="text-sm">{error}</span>
          <button
            onClick={() => setError(null)}
            className="ml-auto p-1 hover:bg-red-100 rounded"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}
