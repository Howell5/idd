# Implementation Plan

## 1. 项目初始化

- [ ] 1.1 基于 morph-template 创建项目
  - 移除不需要的模块（better-auth、drizzle、stripe 相关代码和依赖）
  - 更新 package.json 项目名称为 image-to-vectors
  - 安装新依赖：sharp、@neplex/vectorizer、archiver、@types/archiver
  - 清理前端无用组件和路由
  - **Checkpoint**: `pnpm install` 成功，`pnpm dev` 前后端都能启动，访问 http://localhost:5173 显示空白页面
  - _Requirements: 1.1, 1.2_

## 2. 后端核心服务

- [ ] 2.1 实现临时文件存储服务
  - 创建 `apps/api/src/services/storage.ts`
  - 实现 createSession（生成 imageId 和目录）
  - 实现 saveFile、getFilePath、listFiles、deleteSession
  - 实现 cleanExpiredSessions（清理 1 小时前的文件）
  - **Test**: 单元测试验证目录创建、文件保存读取、过期清理
  - **Checkpoint**: 测试通过，`pnpm build` 成功
  - _Requirements: 1.1, 1.2_

- [ ] 2.2 实现图片处理服务
  - 创建 `apps/api/src/services/imageProcessor.ts`
  - 实现 validateImage（格式：png/jpg/webp，尺寸：≤4096x4096）
  - 实现 getImageInfo（获取宽高、格式、大小）
  - 实现 generateThumbnail（生成 200px 缩略图）
  - 实现 extractObjectFromMask（根据掩码提取对象，透明背景）
  - **Test**: 单元测试验证格式校验、尺寸校验、缩略图生成、掩码提取
  - **Checkpoint**: 测试通过，使用测试图片验证输出正确
  - _Requirements: 1.3, 1.4, 1.5, 2.3, 2.4_

- [ ] 2.3 实现图片上传路由
  - 创建 `apps/api/src/routes/upload.ts`
  - 实现 `POST /api/upload` 接口，处理 multipart/form-data
  - 调用 storage 创建会话，调用 imageProcessor 验证并保存
  - 返回 imageId、previewUrl 和图片信息
  - **Test**: 集成测试验证上传成功、格式错误、尺寸超限场景
  - **Checkpoint**: curl 上传测试图片返回正确响应，previewUrl 可访问
  - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5_

## 3. 对象分割功能

- [ ] 3.1 实现 SAM API 服务
  - 创建 `apps/api/src/services/segmentation.ts`
  - 封装 Replicate API 调用（meta/sam-2 模型）
  - 实现 segmentImage 方法，返回掩码 URL 列表
  - 实现重试逻辑（最多 3 次，指数退避：1s, 2s, 4s）
  - 实现 downloadMasks 下载并保存掩码图片到 session 目录
  - **Test**: 单元测试 mock Replicate API 验证调用参数和重试逻辑
  - **Checkpoint**: 使用真实图片调用 API，成功返回掩码
  - _Requirements: 2.1, 2.2, 2.7_

- [ ] 3.2 实现对象提取和预览生成
  - 在 segmentation 服务中添加 extractObjects 方法
  - 根据每个掩码调用 imageProcessor.extractObjectFromMask
  - 为每个对象生成缩略图
  - 生成带颜色标注的叠加预览图（不同对象用不同颜色半透明覆盖）
  - **Test**: 单元测试验证对象提取、缩略图生成、叠加图颜色正确
  - **Checkpoint**: 输出的对象图片背景透明，叠加图能区分不同对象
  - _Requirements: 2.3, 2.4, 2.5_

- [ ] 3.3 实现分割路由
  - 创建 `apps/api/src/routes/segment.ts`
  - 实现 `POST /api/segment` 接口
  - 接收 imageId，调用 segmentation 服务
  - 返回 objects 数组（id, maskUrl, thumbnailUrl, bounds）和 overlayUrl
  - **Test**: 集成测试验证分割成功、imageId 不存在、API 错误场景
  - **Checkpoint**: curl 测试返回正确的对象列表，所有 URL 可访问
  - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 2.7_

## 4. 矢量化功能

- [ ] 4.1 实现矢量化服务
  - 创建 `apps/api/src/services/vectorization.ts`
  - 集成 @neplex/vectorizer
  - 定义三档精细度参数：
    - simple: filterSpeckle=8, cornerThreshold=90, lengthThreshold=10
    - standard: filterSpeckle=4, cornerThreshold=60, lengthThreshold=5
    - detailed: filterSpeckle=2, cornerThreshold=30, lengthThreshold=2
  - 实现 vectorizeObject 方法，输入图片路径和质量，输出 SVG 字符串
  - 实现 countSvgPaths 统计 SVG 中的 path 数量
  - **Test**: 单元测试验证三档参数输出 SVG 有效，路径数量 simple < standard < detailed
  - **Checkpoint**: 同一图片三档输出文件大小递增，SVG 在浏览器正常显示
  - _Requirements: 3.1, 4.1, 4.2, 4.3, 4.4_

- [ ] 4.2 实现矢量化路由
  - 创建 `apps/api/src/routes/vectorize.ts`
  - 实现 `POST /api/vectorize` 接口
  - 接收 imageId、objectIds 数组、quality 参数
  - 批量转换，返回 results 数组（objectId, svgUrl, svgSize, pathCount, success, error）
  - 部分失败时继续处理其他对象，在响应中标记失败项
  - **Test**: 集成测试验证批量转换、部分失败、无效 objectId 场景
  - **Checkpoint**: curl 测试返回正确结果，SVG URL 可访问且内容正确
  - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5_

## 5. 下载功能

- [ ] 5.1 实现下载路由
  - 创建 `apps/api/src/routes/download.ts`
  - 实现 `GET /api/download/:imageId` 接口
  - 带 objectId 参数时下载单个 SVG，文件名格式：{原图名}-{序号}.svg
  - 不带 objectId 时打包所有 SVG 为 ZIP
  - ZIP 中包含 README.txt 列出所有文件说明
  - **Test**: 集成测试验证单个下载、批量下载、文件不存在场景
  - **Checkpoint**: 浏览器下载 SVG 正常打开，ZIP 解压后文件完整
  - _Requirements: 5.1, 5.2, 5.3, 5.4, 5.5_

## 6. 后端整合

- [ ] 6.1 整合路由和静态文件服务
  - 更新 `apps/api/src/index.ts`
  - 注册所有 API 路由（/api/upload, /api/segment, /api/vectorize, /api/download）
  - 配置 /temp 静态文件服务访问临时文件
  - 启动时执行一次 cleanExpiredSessions
  - 添加 REPLICATE_API_TOKEN 环境变量配置
  - **Test**: 集成测试完整流程：上传 → 分割 → 矢量化 → 下载
  - **Checkpoint**: 后端 `pnpm dev` 启动无错误，所有 API 端点可访问
  - _Requirements: 1.1-5.5_

## 7. 前端上传组件

- [ ] 7.1 实现图片上传组件
  - 创建 `apps/web/src/components/ImageUploader.tsx`
  - 实现拖拽上传区域（虚线框，拖入高亮）
  - 实现点击选择文件（accept=image/png,image/jpeg,image/webp）
  - 前端校验：文件类型、文件大小（≤10MB）
  - 显示上传进度条
  - **Checkpoint**: 拖拽和点击都能选择文件，非法文件显示错误提示
  - _Requirements: 1.1, 1.2, 1.3, 1.4_

- [ ] 7.2 实现上传 hook 和预览组件
  - 创建 `apps/web/src/hooks/useImageUpload.ts`
  - 使用 React Query 的 useMutation 封装上传请求
  - 创建 `apps/web/src/components/ImagePreview.tsx`
  - 显示原图预览、尺寸、格式、文件大小
  - **Checkpoint**: 上传成功后显示预览和信息，上传失败显示错误
  - _Requirements: 1.5_

## 8. 前端分割交互

- [ ] 8.1 实现分割结果展示
  - 创建 `apps/web/src/hooks/useSegmentation.ts`
  - 使用 useMutation 封装分割请求
  - 创建 `apps/web/src/components/SegmentationOverlay.tsx`
  - 显示带颜色标注的分割叠加图
  - 创建 `apps/web/src/components/ObjectSelector.tsx`
  - 显示对象缩略图列表，支持勾选/取消（默认全选）
  - **Checkpoint**: 分割完成后显示叠加图和对象列表，可以选择/取消对象
  - _Requirements: 2.3, 2.4, 2.5, 2.6_

- [ ] 8.2 实现精细度设置
  - 创建 `apps/web/src/components/QualitySettings.tsx`
  - 三个单选按钮：简洁、标准（默认）、精细
  - 悬停显示说明 tooltip
  - **Checkpoint**: 可以切换选项，悬停显示说明
  - _Requirements: 4.1, 4.2, 4.3, 4.4, 4.5_

## 9. 前端结果展示

- [ ] 9.1 实现转换进度和结果网格
  - 创建 `apps/web/src/hooks/useVectorization.ts`
  - 创建 `apps/web/src/components/ConversionProgress.tsx`
  - 显示转换进度（如 "正在转换 3/5..."）
  - 创建 `apps/web/src/components/ResultsGrid.tsx`
  - 网格展示 SVG 预览、文件大小、路径数量
  - 每个 SVG 卡片提供下载按钮
  - 底部提供"全部下载"按钮
  - **Checkpoint**: 转换时显示进度，完成后网格正确显示，下载功能正常
  - _Requirements: 3.2, 3.4, 3.5, 5.1, 5.2, 5.3, 5.4_

- [ ] 9.2 实现 SVG 预览模态框
  - 创建 `apps/web/src/components/SVGPreviewModal.tsx`
  - 使用 Radix Dialog 组件
  - 点击 SVG 卡片放大显示
  - 模态框内可滚动查看大 SVG
  - **Checkpoint**: 点击 SVG 弹出模态框，内容正确显示
  - _Requirements: 5.2_

## 10. 前端页面整合

- [ ] 10.1 整合主页面流程
  - 更新 `apps/web/src/App.tsx`
  - 实现步骤流程 UI：上传 → 分割 → 选择&设置 → 转换 → 下载
  - 每个步骤显示当前状态（待处理/处理中/完成/错误）
  - 处理各阶段的加载状态和错误提示
  - 添加"重新开始"按钮清空状态
  - **Test**: 手动端到端测试完整流程
  - **Checkpoint**: 完整流程可走通，各状态显示正确，错误有提示，可重新开始
  - _Requirements: 1.1-5.5_
