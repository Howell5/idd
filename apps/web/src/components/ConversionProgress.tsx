import { Loader2 } from "lucide-react";

interface ConversionProgressProps {
  total: number;
  message?: string;
}

export function ConversionProgress({ total, message }: ConversionProgressProps) {
  return (
    <div className="flex flex-col items-center gap-4 py-8">
      <Loader2 className="w-10 h-10 text-blue-600 animate-spin" />
      <div className="text-center">
        <p className="text-gray-900 font-medium">
          {message || `正在转换 ${total} 个对象...`}
        </p>
        <p className="text-sm text-gray-500 mt-1">这可能需要一些时间</p>
      </div>
    </div>
  );
}
