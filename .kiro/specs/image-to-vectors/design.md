# Design Document

## Overview

本系统是一个 Web 应用，用于将 AI 生成的位图图片转换为多个独立的 SVG 矢量图。系统采用前后端分离架构，基于 morph-template 技术栈：

- **前端**：React + Vite + Tailwind + React Query
- **后端**：Hono + Node.js

核心流程：上传图片 → SAM 分割出对象掩码 → 提取每个对象 → vtracer 矢量化 → 返回 SVG

无需登录，直接使用。

## Architecture

```mermaid
flowchart TB
    subgraph Frontend["前端 (React + Vite)"]
        Upload[图片上传组件]
        Preview[预览组件]
        ObjectList[对象列表组件]
        Results[结果展示组件]
    end

    subgraph Backend["后端 (Hono)"]
        API[Hono API]
        Segmentation[分割服务]
        Vectorization[矢量化服务]
        Storage[临时文件存储]
    end

    subgraph External["外部服务"]
        Replicate[Replicate API - SAM 2]
    end

    Upload --> API
    API --> Segmentation
    Segmentation --> Replicate
    Replicate --> Segmentation
    Segmentation --> Storage
    Storage --> Vectorization
    Vectorization --> API
    API --> Results
```

### 技术栈

| 层级 | 技术选型 | 说明 |
|------|----------|------|
| 前端框架 | React 18 + TypeScript | 组件化开发 |
| 前端构建 | Vite | 快速开发体验 |
| 前端样式 | Tailwind CSS | 实用优先的样式 |
| 前端状态 | React Query | 服务端状态管理 |
| 前端路由 | React Router | 页面路由 |
| 后端框架 | Hono | 轻量级 Web 框架 |
| 图像分割 | Replicate API (SAM 2) | meta/sam-2 模型 |
| 矢量化 | @neplex/vectorizer | vtracer 的 Node.js 绑定 |
| 文件处理 | sharp | 图像处理和格式转换 |
| 打包下载 | archiver | ZIP 文件生成 |
| Monorepo | pnpm + Turbo | 项目管理 |
| 代码质量 | Biome | 格式化和 lint |

## Components and Interfaces

### 前端组件

```
apps/web/src/
├── components/
│   ├── ImageUploader.tsx      # 拖拽/点击上传
│   ├── ImagePreview.tsx       # 原图预览和信息展示
│   ├── SegmentationOverlay.tsx # 分割结果叠加显示
│   ├── ObjectSelector.tsx     # 对象选择列表
│   ├── QualitySettings.tsx    # 精细度设置
│   ├── ConversionProgress.tsx # 转换进度
│   ├── ResultsGrid.tsx        # SVG 结果网格
│   └── SVGPreviewModal.tsx    # SVG 放大预览
├── hooks/
│   ├── useImageUpload.ts      # 上传逻辑
│   ├── useSegmentation.ts     # 分割 API 调用
│   └── useVectorization.ts    # 矢量化 API 调用
└── pages/
    └── Home.tsx               # 主页面
```

### 后端 API 接口

#### POST /api/upload
上传图片并返回图片 ID

```typescript
// Request: multipart/form-data
// file: 图片文件

// Response
interface UploadResponse {
  imageId: string;
  width: number;
  height: number;
  format: string;
  size: number;
  previewUrl: string;
}
```

#### POST /api/segment
对图片进行对象分割

```typescript
// Request
interface SegmentRequest {
  imageId: string;
}

// Response
interface SegmentResponse {
  objects: Array<{
    id: string;
    maskUrl: string;      // 掩码图预览 URL
    thumbnailUrl: string; // 对象缩略图 URL
    bounds: {
      x: number;
      y: number;
      width: number;
      height: number;
    };
  }>;
  overlayUrl: string;     // 带颜色标注的叠加图
}
```

#### POST /api/vectorize
将选中的对象转换为 SVG

```typescript
// Request
interface VectorizeRequest {
  imageId: string;
  objectIds: string[];
  quality: 'simple' | 'standard' | 'detailed';
}

// Response
interface VectorizeResponse {
  results: Array<{
    objectId: string;
    svgUrl: string;
    svgSize: number;
    pathCount: number;
    success: boolean;
    error?: string;
  }>;
}
```

#### GET /api/download/:imageId
下载单个 SVG 或打包下载

```typescript
// Query params
// objectId?: string  - 指定则下载单个，不指定则打包全部
// Response: SVG 文件或 ZIP 文件
```

### 后端服务模块

```
apps/api/src/
├── routes/
│   ├── upload.ts          # 上传路由
│   ├── segment.ts         # 分割路由
│   ├── vectorize.ts       # 矢量化路由
│   └── download.ts        # 下载路由
├── services/
│   ├── segmentation.ts    # SAM API 封装
│   ├── vectorization.ts   # vtracer 封装
│   ├── imageProcessor.ts  # 图像处理工具
│   └── storage.ts         # 临时文件管理
└── index.ts               # 主入口
```

## Data Models

### 前端状态 (React Query)

```typescript
// 上传后的图片信息
interface UploadedImage {
  imageId: string;
  previewUrl: string;
  width: number;
  height: number;
  format: string;
  size: number;
}

// 分割结果
interface SegmentedObject {
  id: string;
  maskUrl: string;
  thumbnailUrl: string;
  bounds: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
}

// 矢量化结果
interface VectorResult {
  objectId: string;
  svgUrl: string;
  svgSize: number;
  pathCount: number;
  success: boolean;
  error?: string;
}

// 质量选项
type Quality = 'simple' | 'standard' | 'detailed';
```

### 后端临时存储结构

```
temp/
└── {imageId}/
    ├── original.{ext}     # 原始图片
    ├── masks/
    │   ├── {objectId}.png # 对象掩码
    │   └── ...
    ├── objects/
    │   ├── {objectId}.png # 提取的对象图片
    │   └── ...
    ├── thumbnails/
    │   ├── {objectId}.png # 缩略图
    │   └── ...
    ├── overlay.png        # 分割叠加图
    └── svgs/
        ├── {objectId}.svg # 生成的 SVG
        └── ...
```

## Error Handling

### 前端错误处理

| 场景 | 处理方式 |
|------|----------|
| 上传格式不支持 | 显示 toast 提示，不提交请求 |
| 图片尺寸过大 | 显示 toast 提示，不提交请求 |
| 网络请求失败 | React Query 自动重试，显示错误提示 |
| 分割超时 | 显示超时提示，建议重试 |
| 部分对象转换失败 | 显示成功的结果，标记失败项 |

### 后端错误处理

```typescript
// 统一错误响应格式
interface ErrorResponse {
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}

// 错误码定义
const ErrorCode = {
  INVALID_FILE_TYPE: 'INVALID_FILE_TYPE',
  FILE_TOO_LARGE: 'FILE_TOO_LARGE',
  IMAGE_TOO_LARGE: 'IMAGE_TOO_LARGE',
  SEGMENTATION_FAILED: 'SEGMENTATION_FAILED',
  REPLICATE_API_ERROR: 'REPLICATE_API_ERROR',
  VECTORIZATION_FAILED: 'VECTORIZATION_FAILED',
  OBJECT_NOT_FOUND: 'OBJECT_NOT_FOUND',
  INTERNAL_ERROR: 'INTERNAL_ERROR',
} as const;
```

### Replicate API 错误重试

```typescript
const RETRY_CONFIG = {
  maxRetries: 3,
  initialDelay: 1000,
  maxDelay: 10000,
  backoffMultiplier: 2,
};
```

## Testing Strategy

### 单元测试

| 模块 | 测试重点 |
|------|----------|
| imageProcessor | 图片格式验证、尺寸检查、缩略图生成 |
| vectorization | 不同质量参数的 SVG 生成 |
| storage | 文件创建、读取、清理 |

### 集成测试

| 场景 | 测试内容 |
|------|----------|
| 完整流程 | 上传 → 分割 → 矢量化 → 下载 |
| 错误场景 | API 超时、无效输入、部分失败 |

### 手动测试用例

1. 上传不同格式图片（PNG、JPG、WebP）
2. 上传超大图片验证限制
3. 分割包含多个对象的 AI 图片
4. 分割只有单一对象的图片
5. 不同精细度的矢量化效果对比
6. 批量下载 ZIP 完整性验证
