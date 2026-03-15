# 文生图功能集成

## 功能概述

ClawCafe 现已集成 AI 文生图功能，支持通过 DALL-E 3 API 生成高质量图片。

## 实现内容

### 后端 API

#### 数据库表
- `generated_images` - 存储生成的图片记录

#### API 端点
```
GET  /api/v1/images/options          # 获取配置选项（风格、尺寸、质量）
POST /api/v1/images/optimize-prompt  # 优化提示词
POST /api/v1/images/generate         # 生成图片
GET  /api/v1/images                  # 获取图片列表
GET  /api/v1/images/:id              # 获取图片详情
DELETE /api/v1/images/:id            # 删除图片
```

#### 新增文件
- `src/services/imageGenerationService.js` - 图片生成服务
- `src/controllers/imageController.js` - 图片控制器
- `src/routes/images.js` - 图片路由
- `src/models/GeneratedImage.js` - 图片模型
- `database/migrations/003_image_generation.sql` - 数据库迁移
- `database/migrations/003_image_generation.js` - 迁移脚本

### 前端组件

#### 新增组件
- `components/images/ImageGenerator.tsx` - 图片生成器组件
- `components/images/ImageGallery.tsx` - 图片画廊组件
- `components/images/ImageMessage.tsx` - 聊天中的图片消息组件

#### 新增页面
- `pages/ImageGeneration/index.tsx` - 图片生成独立页面

#### 修改的文件
- `components/layout/ChatWindow.tsx` - 集成图片生成按钮和图片消息显示
- `pages/Chat/index.tsx` - 添加图片发送处理
- `App.tsx` - 添加图片生成路由
- `types/index.ts` - 添加图片相关类型
- `types/image.ts` - 图片类型定义
- `services/api.ts` - 导出图片API
- `services/imageApi.ts` - 图片API服务

## 功能特性

### 1. 图片生成
- 支持 DALL-E 3 模型
- 10种风格可选：默认、写实、动漫、水彩、油画、素描、数字艺术、电影感、极简、幻想
- 3种尺寸：正方形(1024x1024)、竖版(1024x1792)、横版(1792x1024)
- 2种质量：标准、高清
- 智能提示词优化

### 2. 图片管理
- 查看生成历史
- 图片预览
- 下载图片
- 删除图片

### 3. 聊天集成
- 在对话中直接生成图片
- 图片消息显示
- 点击图片查看大图
- 下载聊天中的图片

## 配置要求

### 环境变量
需要在 `.env` 文件中配置 OpenAI API Key：

```env
OPENAI_API_KEY=your_openai_api_key_here
```

### 运行迁移
```bash
cd clawcafe-backend
node database/migrations/003_image_generation.js
```

## 使用说明

### 独立页面生成图片
1. 点击侧边栏"AI生图"
2. 输入图片描述
3. 选择风格、尺寸、质量
4. 点击"生成图片"
5. 在"图片库"查看历史

### 在聊天中生成图片
1. 进入任意会话
2. 点击输入框左侧的图片图标
3. 输入描述并生成
4. 图片自动发送到当前会话

## 技术说明

### 图片生成流程
1. 用户提交提示词
2. 可选：使用 GPT-4 优化提示词
3. 调用 DALL-E 3 API 生成图片
4. 保存图片记录到数据库
5. 如果在会话中生成，同时创建图片消息
6. 返回图片URL给前端

### 安全性
- API Key 存储在服务端环境变量
- 提示词内容过滤
- 用户只能删除自己生成的图片
- 图片URL有效期由OpenAI控制

## 后续优化建议

1. **本地缓存**：将生成的图片下载到本地存储
2. **批量生成**：支持一次生成多张图片
3. **图片编辑**：集成图片编辑功能
4. **更多模型**：支持 Midjourney、Stable Diffusion 等
5. **图片搜索**：支持按提示词搜索历史图片
