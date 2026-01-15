import { Check } from "lucide-react";
import type { SegmentedObject } from "../types";

interface ObjectSelectorProps {
  objects: SegmentedObject[];
  selectedIds: string[];
  onSelectionChange: (ids: string[]) => void;
}

export function ObjectSelector({ objects, selectedIds, onSelectionChange }: ObjectSelectorProps) {
  const apiUrl = import.meta.env.VITE_API_URL || "http://localhost:3000";

  const toggleSelection = (id: string) => {
    if (selectedIds.includes(id)) {
      onSelectionChange(selectedIds.filter((i) => i !== id));
    } else {
      onSelectionChange([...selectedIds, id]);
    }
  };

  const selectAll = () => {
    onSelectionChange(objects.map((o) => o.id));
  };

  const selectNone = () => {
    onSelectionChange([]);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="font-medium text-gray-900">
          检测到 {objects.length} 个对象
        </h3>
        <div className="flex gap-2 text-sm">
          <button
            onClick={selectAll}
            className="text-blue-600 hover:text-blue-700"
          >
            全选
          </button>
          <span className="text-gray-300">|</span>
          <button
            onClick={selectNone}
            className="text-blue-600 hover:text-blue-700"
          >
            取消全选
          </button>
        </div>
      </div>

      <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 gap-2">
        {objects.map((obj, index) => {
          const isSelected = selectedIds.includes(obj.id);
          return (
            <button
              key={obj.id}
              onClick={() => toggleSelection(obj.id)}
              className={`
                relative aspect-square rounded-lg overflow-hidden border-2 transition-all
                ${isSelected ? "border-blue-500 ring-2 ring-blue-200" : "border-gray-200 hover:border-gray-300"}
              `}
            >
              <img
                src={`${apiUrl}${obj.thumbnailUrl}`}
                alt={`Object ${index + 1}`}
                className="w-full h-full object-contain bg-gray-50"
              />
              {isSelected && (
                <div className="absolute top-1 right-1 w-5 h-5 bg-blue-500 rounded-full flex items-center justify-center">
                  <Check className="w-3 h-3 text-white" />
                </div>
              )}
              <div className="absolute bottom-0 left-0 right-0 bg-black/50 text-white text-xs py-0.5 text-center">
                {index + 1}
              </div>
            </button>
          );
        })}
      </div>

      <p className="text-sm text-gray-500">
        已选择 {selectedIds.length} / {objects.length} 个对象
      </p>
    </div>
  );
}
