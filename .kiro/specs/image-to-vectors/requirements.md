# Requirements Document

## Introduction

本工具是一个 Web 应用，旨在将 AI 生成的位图图片（如 PNG、JPG、WebP 等）转换为多个矢量图（SVG）。工具的核心价值在于能够智能识别图片中的不同对象边界，并将它们分离成独立的矢量图层，便于后续编辑和无限缩放使用。

技术方案采用效果优先的策略：
- **对象分割**：使用 Meta 的 Segment Anything Model (SAM) 进行对象边界识别，通过 Replicate API 调用
- **矢量化转换**：使用 Potrace 或 vtracer 等成熟的位图转矢量算法

## Requirements

### Requirement 1: 图片上传与预览

**User Story:** 作为用户，我希望能够上传 AI 生成的图片并预览，以便确认要处理的图片正确。

#### Acceptance Criteria

1. WHEN 用户拖拽图片到上传区域 THEN 系统 SHALL 接收并显示图片预览
2. WHEN 用户点击上传按钮选择图片 THEN 系统 SHALL 接收并显示图片预览
3. IF 上传的文件不是支持的图片格式（PNG、JPG、WebP）THEN 系统 SHALL 显示格式不支持的错误提示
4. IF 图片尺寸超过限制（4096x4096）THEN 系统 SHALL 提示用户图片过大
5. WHEN 图片上传成功 THEN 系统 SHALL 显示图片基本信息（尺寸、格式、文件大小）

### Requirement 2: 对象边界识别与分离

**User Story:** 作为用户，我希望系统能基于对象边界自动识别图片中的不同元素并分离，以便我能获得多个独立的矢量图。

#### Acceptance Criteria

1. WHEN 用户点击"开始分析"按钮 THEN 系统 SHALL 使用 SAM (Segment Anything Model) 通过 Replicate API 识别图片中的不同对象
2. WHEN 分析进行中 THEN 系统 SHALL 显示处理进度指示器
3. WHEN 分析完成 THEN 系统 SHALL 在原图上用不同颜色标注识别出的各个对象区域
4. WHEN 分析完成 THEN 系统 SHALL 显示识别出的对象列表及其缩略图预览
5. IF 图片中只识别出单一对象 THEN 系统 SHALL 提示用户并提供整体转换选项
6. WHEN 对象识别完成 THEN 系统 SHALL 允许用户勾选/取消勾选要转换的对象
7. IF Replicate API 不可用或返回错误 THEN 系统 SHALL 显示错误提示并建议稍后重试

### Requirement 3: 矢量化转换

**User Story:** 作为用户，我希望能将分离出的对象转换为高质量的矢量图，以便我能无限缩放使用。

#### Acceptance Criteria

1. WHEN 用户确认选择的对象后点击"开始转换" THEN 系统 SHALL 将每个选中的对象转换为独立的 SVG 矢量图
2. WHEN 转换进行中 THEN 系统 SHALL 显示每个对象的转换进度（如 3/5 完成）
3. IF 某个对象转换失败 THEN 系统 SHALL 显示该对象的错误信息并继续处理其他对象
4. WHEN 转换完成 THEN 系统 SHALL 并排显示原始对象和生成的矢量图预览
5. WHEN 转换完成 THEN 系统 SHALL 显示每个 SVG 的文件大小和路径数量信息

### Requirement 4: 矢量图质量控制

**User Story:** 作为用户，我希望能控制矢量化的质量参数，以便在文件大小和精细度之间取得平衡。

#### Acceptance Criteria

1. WHEN 用户开始转换前 THEN 系统 SHALL 提供精细度选项（简洁、标准、精细）
2. WHEN 用户选择"精细" THEN 系统 SHALL 生成更多路径点以保留细节，适合复杂图形
3. WHEN 用户选择"简洁" THEN 系统 SHALL 生成简化的路径，适合图标类简单图形
4. IF 用户未选择精细度 THEN 系统 SHALL 使用"标准"作为默认值
5. WHEN 用户悬停在精细度选项上 THEN 系统 SHALL 显示该选项的说明提示

### Requirement 5: 结果预览与下载

**User Story:** 作为用户，我希望能预览和下载所有生成的矢量图，以便在其他设计工具中使用。

#### Acceptance Criteria

1. WHEN 转换完成后 THEN 系统 SHALL 以网格形式展示所有生成的 SVG 预览
2. WHEN 用户点击单个 SVG 预览 THEN 系统 SHALL 在模态框中放大显示该矢量图
3. WHEN 用户点击单个 SVG 的下载按钮 THEN 系统 SHALL 下载该 SVG 文件（文件名格式：{原图名}-{序号}.svg）
4. WHEN 用户点击"全部下载" THEN 系统 SHALL 将所有 SVG 打包成 ZIP 文件下载
5. WHEN 打包下载完成 THEN 系统 SHALL 在 ZIP 中包含一个说明文件列出所有 SVG 及其对应的原始对象

### Requirement 6: 历史记录（可选增强）

**User Story:** 作为用户，我希望能查看最近的转换历史，以便快速找回之前处理过的结果。

#### Acceptance Criteria

1. WHEN 转换完成 THEN 系统 SHALL 将结果保存到浏览器本地存储（保留最近 10 条记录）
2. WHEN 用户点击"历史记录" THEN 系统 SHALL 显示最近的转换记录列表
3. WHEN 用户点击某条历史记录 THEN 系统 SHALL 恢复该次转换的结果预览
4. WHEN 用户点击清除历史 THEN 系统 SHALL 清空所有本地存储的记录
