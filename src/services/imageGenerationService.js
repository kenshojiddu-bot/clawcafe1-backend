const axios = require('axios');
const config = require('../config');

class ImageGenerationService {
  constructor() {
    this.apiKey = config.ai.openaiApiKey;
    this.baseURL = 'https://api.openai.com/v1';
  }

  /**
   * 优化提示词
   * @param {string} prompt - 原始提示词
   * @param {string} style - 风格
   * @returns {Promise<string>} - 优化后的提示词
   */
  async optimizePrompt(prompt, style = 'default') {
    if (!this.apiKey) {
      // 如果没有API Key，直接返回原始提示词
      return this.getDefaultOptimizedPrompt(prompt, style);
    }

    try {
      const stylePrompts = {
        default: 'Create a detailed, high-quality image',
        realistic: 'Create a photorealistic, highly detailed image',
        anime: 'Create an anime-style illustration with vibrant colors',
        watercolor: 'Create a beautiful watercolor painting style image',
        oil: 'Create an oil painting style artwork with rich textures',
        sketch: 'Create a detailed pencil sketch style drawing',
        digital: 'Create a modern digital art style illustration',
        cinematic: 'Create a cinematic, movie poster style image with dramatic lighting',
        minimal: 'Create a minimalist, clean design with simple shapes',
        fantasy: 'Create a fantasy art style with magical elements'
      };

      const stylePrefix = stylePrompts[style] || stylePrompts.default;
      
      const response = await axios.post(
        `${this.baseURL}/chat/completions`,
        {
          model: 'gpt-4',
          messages: [
            {
              role: 'system',
              content: `You are an expert at optimizing image generation prompts for DALL-E. 
Your task is to enhance user prompts to create better images.
Rules:
1. Keep the core subject and intent of the original prompt
2. Add relevant details about lighting, composition, and style
3. Ensure the prompt is clear and descriptive
4. Keep it under 1000 characters
5. Output ONLY the optimized prompt, no explanations`
            },
            {
              role: 'user',
              content: `Style: ${style}\nOriginal prompt: "${prompt}"\n\nOptimize this prompt for DALL-E image generation. Output only the optimized prompt.`
            }
          ],
          temperature: 0.7,
          max_tokens: 500
        },
        {
          headers: {
            'Authorization': `Bearer ${this.apiKey}`,
            'Content-Type': 'application/json'
          }
        }
      );

      return response.data.choices[0].message.content.trim();
    } catch (error) {
      console.error('Prompt optimization error:', error.message);
      return this.getDefaultOptimizedPrompt(prompt, style);
    }
  }

  /**
   * 获取默认优化提示词
   */
  getDefaultOptimizedPrompt(prompt, style) {
    const styleEnhancements = {
      default: 'high quality, detailed, professional',
      realistic: 'photorealistic, highly detailed, 8k resolution, professional photography',
      anime: 'anime style, vibrant colors, detailed, studio ghibli inspired',
      watercolor: 'watercolor painting style, soft colors, artistic, flowing',
      oil: 'oil painting style, rich textures, classical art, museum quality',
      sketch: 'detailed pencil sketch, artistic drawing, monochrome',
      digital: 'digital art style, modern, crisp, vibrant',
      cinematic: 'cinematic lighting, dramatic composition, movie poster style, 8k',
      minimal: 'minimalist design, clean lines, simple, elegant',
      fantasy: 'fantasy art style, magical, ethereal, detailed, imaginative'
    };

    const enhancement = styleEnhancements[style] || styleEnhancements.default;
    return `${prompt}, ${enhancement}`;
  }

  /**
   * 生成图片
   * @param {Object} options
   * @param {string} options.prompt - 提示词
   * @param {string} options.style - 风格
   * @param {string} options.size - 尺寸 (1024x1024, 1024x1792, 1792x1024)
   * @param {string} options.quality - 质量 (standard, hd)
   * @returns {Promise<Object>} - 生成的图片信息
   */
  async generateImage(options) {
    const { prompt, style = 'default', size = '1024x1024', quality = 'standard' } = options;

    if (!this.apiKey) {
      throw new Error('OpenAI API key is not configured');
    }

    // 优化提示词
    const optimizedPrompt = await this.optimizePrompt(prompt, style);

    try {
      const response = await axios.post(
        `${this.baseURL}/images/generations`,
        {
          model: 'dall-e-3',
          prompt: optimizedPrompt,
          n: 1,
          size: size,
          quality: quality,
          response_format: 'url'
        },
        {
          headers: {
            'Authorization': `Bearer ${this.apiKey}`,
            'Content-Type': 'application/json'
          }
        }
      );

      const imageData = response.data.data[0];
      
      return {
        url: imageData.url,
        revised_prompt: imageData.revised_prompt || optimizedPrompt,
        original_prompt: prompt,
        optimized_prompt: optimizedPrompt,
        style,
        size,
        quality,
        model: 'dall-e-3'
      };
    } catch (error) {
      console.error('Image generation error:', error.response?.data || error.message);
      throw new Error(error.response?.data?.error?.message || 'Failed to generate image');
    }
  }

  /**
   * 验证提示词
   * @param {string} prompt
   * @returns {Object}
   */
  validatePrompt(prompt) {
    if (!prompt || prompt.trim().length === 0) {
      return { valid: false, error: 'Prompt is required' };
    }
    
    if (prompt.length > 4000) {
      return { valid: false, error: 'Prompt is too long (max 4000 characters)' };
    }

    // 安全检查 - 基本的内容过滤
    const blockedKeywords = ['violence', 'gore', 'explicit', 'nsfw'];
    const lowerPrompt = prompt.toLowerCase();
    
    for (const keyword of blockedKeywords) {
      if (lowerPrompt.includes(keyword)) {
        return { valid: false, error: 'Prompt contains inappropriate content' };
      }
    }

    return { valid: true };
  }

  /**
   * 获取支持的图片尺寸
   */
  getSupportedSizes() {
    return [
      { value: '1024x1024', label: '正方形 (1024x1024)', description: '适合头像、图标' },
      { value: '1024x1792', label: '竖版 (1024x1792)', description: '适合手机壁纸、人像' },
      { value: '1792x1024', label: '横版 (1792x1024)', description: '适合电脑壁纸、风景' }
    ];
  }

  /**
   * 获取支持的风格
   */
  getSupportedStyles() {
    return [
      { value: 'default', label: '默认', description: '标准高质量图像' },
      { value: 'realistic', label: '写实', description: '照片级真实感' },
      { value: 'anime', label: '动漫', description: '日式动漫风格' },
      { value: 'watercolor', label: '水彩', description: '水彩画风格' },
      { value: 'oil', label: '油画', description: '油画艺术风格' },
      { value: 'sketch', label: '素描', description: '铅笔素描风格' },
      { value: 'digital', label: '数字艺术', description: '现代数字艺术' },
      { value: 'cinematic', label: '电影感', description: '电影海报风格' },
      { value: 'minimal', label: '极简', description: '极简主义设计' },
      { value: 'fantasy', label: '幻想', description: '奇幻艺术风格' }
    ];
  }
}

module.exports = new ImageGenerationService();
