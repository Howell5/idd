import type { Quality } from "../types";

interface QualitySettingsProps {
  quality: Quality;
  onQualityChange: (quality: Quality) => void;
}

const QUALITY_OPTIONS: { value: Quality; label: string; description: string }[] = [
  {
    value: "simple",
    label: "简洁",
    description: "更少的路径点，文件更小，适合简单图形",
  },
  {
    value: "standard",
    label: "标准",
    description: "平衡的精细度和文件大小，推荐使用",
  },
  {
    value: "detailed",
    label: "精细",
    description: "更多路径点，保留更多细节，文件较大",
  },
];

export function QualitySettings({ quality, onQualityChange }: QualitySettingsProps) {
  return (
    <div className="space-y-3">
      <h3 className="font-medium text-gray-900">矢量化精细度</h3>
      <div className="flex gap-2">
        {QUALITY_OPTIONS.map((option) => (
          <button
            key={option.value}
            onClick={() => onQualityChange(option.value)}
            className={`
              relative flex-1 px-4 py-3 rounded-lg border-2 text-left transition-all
              ${
                quality === option.value
                  ? "border-blue-500 bg-blue-50"
                  : "border-gray-200 hover:border-gray-300"
              }
            `}
            title={option.description}
          >
            <div className="font-medium text-gray-900">{option.label}</div>
            <div className="text-xs text-gray-500 mt-1 line-clamp-2">
              {option.description}
            </div>
            {option.value === "standard" && (
              <span className="absolute top-2 right-2 text-xs bg-blue-100 text-blue-700 px-1.5 py-0.5 rounded">
                推荐
              </span>
            )}
          </button>
        ))}
      </div>
    </div>
  );
}
