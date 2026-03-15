const imageGenerationService = require('../services/imageGenerationService');
const GeneratedImage = require('../models/GeneratedImage');
const Message = require('../models/Message');

// Helper: Convert snake_case to camelCase
function toCamelCase(obj) {
  if (obj === null || obj === undefined) return obj;
  if (Array.isArray(obj)) {
    return obj.map(item => toCamelCase(item));
  }
  if (typeof obj === 'object') {
    const result = {};
    for (const key of Object.keys(obj)) {
      const camelKey = key.replace(/_([a-z])/g, (_, letter) => letter.toUpperCase());
      result[camelKey] = toCamelCase(obj[key]);
    }
    return result;
  }
  return obj;
}

const imageController = {
  // 生成图片
  async generate(req, res) {
    try {
      const { prompt, style = 'default', size = '1024x1024', quality = 'standard', conversation_id } = req.body;
      
      // 验证提示词
      const validation = imageGenerationService.validatePrompt(prompt);
      if (!validation.valid) {
        return res.status(400).json({ 
          success: false, 
          error: { code: 'INVALID_PROMPT', message: validation.error } 
        });
      }

      // 检查API Key配置
      if (!process.env.OPENAI_API_KEY) {
        return res.status(503).json({
          success: false,
          error: { code: 'SERVICE_UNAVAILABLE', message: 'Image generation service is not configured' }
        });
      }

      // 生成图片
      const result = await imageGenerationService.generateImage({
        prompt,
        style,
        size,
        quality
      });

      // 保存到数据库
      const imageRecord = await GeneratedImage.create({
        prompt: result.original_prompt,
        optimized_prompt: result.revised_prompt || result.optimized_prompt,
        image_url: result.url,
        style,
        size,
        model: result.model,
        conversation_id,
        generated_by_type: 'user',
        generated_by_id: req.user.userId,
        metadata: {
          quality,
          revised_prompt: result.revised_prompt
        }
      });

      // 如果在会话中生成，可选：发送图片消息
      let message = null;
      if (conversation_id) {
        message = await Message.create({
          conversation_id,
          sender_type: 'user',
          sender_id: req.user.userId,
          content_type: 'image',
          content: result.url,
          context_refs: { image_id: imageRecord.id }
        });

        // 更新图片记录关联的消息ID
        await GeneratedImage.updateMessageId(imageRecord.id, message.id);
      }

      res.status(201).json({
        success: true,
        data: toCamelCase({
          ...imageRecord,
          image_url: result.url,
          message_id: message?.id
        })
      });
    } catch (err) {
      console.error('Generate image error:', err);
      res.status(500).json({ 
        success: false, 
        error: { 
          code: 'GENERATION_FAILED', 
          message: err.message || 'Failed to generate image' 
        } 
      });
    }
  },

  // 获取图片列表
  async getAll(req, res) {
    try {
      const { conversation_id, page = 1, limit = 20 } = req.query;
      
      const offset = (parseInt(page) - 1) * parseInt(limit);
      const images = await GeneratedImage.findAll({
        conversation_id: conversation_id ? parseInt(conversation_id) : undefined,
        limit: parseInt(limit),
        offset
      });

      const total = await GeneratedImage.count({
        conversation_id: conversation_id ? parseInt(conversation_id) : undefined
      });

      res.json({
        success: true,
        data: {
          items: toCamelCase(images),
          pagination: {
            page: parseInt(page),
            limit: parseInt(limit),
            total,
            hasMore: offset + images.length < total
          }
        }
      });
    } catch (err) {
      console.error('Get images error:', err);
      res.status(500).json({ 
        success: false, 
        error: { code: 'INTERNAL_ERROR', message: 'Failed to fetch images' } 
      });
    }
  },

  // 获取单张图片详情
  async getById(req, res) {
    try {
      const { id } = req.params;
      const image = await GeneratedImage.findById(id);
      
      if (!image) {
        return res.status(404).json({ 
          success: false, 
          error: { code: 'NOT_FOUND', message: 'Image not found' } 
        });
      }

      res.json({
        success: true,
        data: toCamelCase(image)
      });
    } catch (err) {
      console.error('Get image error:', err);
      res.status(500).json({ 
        success: false, 
        error: { code: 'INTERNAL_ERROR', message: 'Failed to fetch image' } 
      });
    }
  },

  // 删除图片
  async delete(req, res) {
    try {
      const { id } = req.params;
      
      const image = await GeneratedImage.findById(id);
      if (!image) {
        return res.status(404).json({ 
          success: false, 
          error: { code: 'NOT_FOUND', message: 'Image not found' } 
        });
      }

      // 检查权限（只能删除自己生成的图片）
      if (image.generated_by_type !== 'user' || image.generated_by_id !== req.user.userId) {
        return res.status(403).json({ 
          success: false, 
          error: { code: 'FORBIDDEN', message: 'Can only delete your own images' } 
        });
      }

      await GeneratedImage.delete(id);
      
      res.json({
        success: true,
        data: { id, deleted: true }
      });
    } catch (err) {
      console.error('Delete image error:', err);
      res.status(500).json({ 
        success: false, 
        error: { code: 'INTERNAL_ERROR', message: 'Failed to delete image' } 
      });
    }
  },

  // 获取支持的配置选项
  async getOptions(req, res) {
    try {
      res.json({
        success: true,
        data: {
          styles: imageGenerationService.getSupportedStyles(),
          sizes: imageGenerationService.getSupportedSizes(),
          qualities: [
            { value: 'standard', label: '标准', description: '标准质量，生成速度更快' },
            { value: 'hd', label: '高清', description: '更高质量，细节更丰富' }
          ]
        }
      });
    } catch (err) {
      console.error('Get options error:', err);
      res.status(500).json({ 
        success: false, 
        error: { code: 'INTERNAL_ERROR', message: 'Failed to fetch options' } 
      });
    }
  },

  // 优化提示词
  async optimizePrompt(req, res) {
    try {
      const { prompt, style = 'default' } = req.body;
      
      if (!prompt || prompt.trim().length === 0) {
        return res.status(400).json({ 
          success: false, 
          error: { code: 'INVALID_PROMPT', message: 'Prompt is required' } 
        });
      }

      const optimizedPrompt = await imageGenerationService.optimizePrompt(prompt, style);

      res.json({
        success: true,
        data: {
          original: prompt,
          optimized: optimizedPrompt,
          style
        }
      });
    } catch (err) {
      console.error('Optimize prompt error:', err);
      res.status(500).json({ 
        success: false, 
        error: { code: 'INTERNAL_ERROR', message: 'Failed to optimize prompt' } 
      });
    }
  }
};

module.exports = imageController;
