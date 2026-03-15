const Message = require('../models/Message');
const Conversation = require('../models/Conversation');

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

// Helper to notify mentioned AI employees
async function notifyMentionedAIs(mentions, message, conversationId) {
  if (!mentions || mentions.length === 0) return;
  
  console.log(`[Notify] Mentioned AIs: ${mentions.join(', ')} in conversation ${conversationId}`);
}

const messageController = {
  // Send message (with mentions support)
  async create(req, res) {
    try {
      const { 
        conversation_id, 
        content, 
        content_type = 'text', 
        mentions, 
        context_refs, 
        reply_to 
      } = req.body;
      
      // Validate required fields
      if (!conversation_id) {
        return res.status(400).json({ code: 400, message: 'conversation_id is required' });
      }
      if (!content) {
        return res.status(400).json({ code: 400, message: 'content is required' });
      }
      
      // Check if conversation exists
      const conversation = await Conversation.findById(conversation_id);
      if (!conversation) {
        return res.status(404).json({ code: 404, message: 'Conversation not found' });
      }
      
      // Validate mentions format
      let parsedMentions = mentions;
      if (mentions && typeof mentions === 'string') {
        try {
          parsedMentions = JSON.parse(mentions);
        } catch (e) {
          return res.status(400).json({ code: 400, message: 'Invalid mentions format' });
        }
      }
      
      // Create message
      const message = await Message.create({
        conversation_id,
        sender_type: 'user',
        sender_id: req.user.userId,
        content_type,
        content,
        mentions: parsedMentions,
        context_refs,
        reply_to
      });
      
      // Notify mentioned AI employees
      if (parsedMentions && parsedMentions.length > 0) {
        await notifyMentionedAIs(parsedMentions, message, conversation_id);
      }
      
      // Return camelCase format
      res.status(201).json({ code: 200, data: toCamelCase(message) });
    } catch (err) {
      console.error('Create message error:', err);
      res.status(500).json({ code: 500, message: 'Internal server error' });
    }
  },

  // Get message by ID
  async getById(req, res) {
    try {
      const { id } = req.params;
      const message = await Message.findById(id);
      
      if (!message) {
        return res.status(404).json({ code: 404, message: 'Message not found' });
      }
      
      // Return camelCase format
      res.json({ code: 200, data: toCamelCase(message) });
    } catch (err) {
      console.error('Get message error:', err);
      res.status(500).json({ code: 500, message: 'Internal server error' });
    }
  },

  // Update message
  async update(req, res) {
    try {
      const { id } = req.params;
      const { content, mentions, context_refs } = req.body;
      
      const existing = await Message.findById(id);
      if (!existing) {
        return res.status(404).json({ code: 404, message: 'Message not found' });
      }
      
      // Check if user is the sender
      if (existing.sender_type !== 'user' || existing.sender_id !== req.user.userId) {
        return res.status(403).json({ code: 403, message: 'Can only edit your own messages' });
      }
      
      const updateData = {};
      if (content !== undefined) updateData.content = content;
      if (mentions !== undefined) updateData.mentions = mentions;
      if (context_refs !== undefined) updateData.context_refs = context_refs;
      
      await Message.update(id, updateData);
      
      // Notify newly mentioned AIs
      if (mentions && mentions.length > 0) {
        await notifyMentionedAIs(mentions, { id, ...updateData }, existing.conversation_id);
      }
      
      // Return camelCase format
      res.json({ code: 200, data: toCamelCase({ id, ...updateData }) });
    } catch (err) {
      console.error('Update message error:', err);
      res.status(500).json({ code: 500, message: 'Internal server error' });
    }
  },

  // Delete message (soft delete)
  async delete(req, res) {
    try {
      const { id } = req.params;
      
      const existing = await Message.findById(id);
      if (!existing) {
        return res.status(404).json({ code: 404, message: 'Message not found' });
      }
      
      // Check if user is the sender
      if (existing.sender_type !== 'user' || existing.sender_id !== req.user.userId) {
        return res.status(403).json({ code: 403, message: 'Can only delete your own messages' });
      }
      
      const result = await Message.delete(id);
      res.json({ code: 200, data: { id, deleted: result.deleted } });
    } catch (err) {
      console.error('Delete message error:', err);
      res.status(500).json({ code: 500, message: 'Internal server error' });
    }
  },

  // Get messages by conversation
  async getByConversation(req, res) {
    try {
      const { conversation_id } = req.params;
      const { beforeId, limit = 50 } = req.query;
      
      const messages = await Message.findByConversation(conversation_id, { 
        beforeId, 
        limit: parseInt(limit) 
      });
      
      // Return camelCase format
      res.json({
        code: 200,
        data: { items: toCamelCase(messages), hasMore: messages.length === parseInt(limit) }
      });
    } catch (err) {
      console.error('Get messages error:', err);
      res.status(500).json({ code: 500, message: 'Internal server error' });
    }
  },

  // Mark messages as read
  async markAsRead(req, res) {
    try {
      const { conversation_id } = req.params;
      
      const result = await Message.markAsRead(conversation_id, req.user.userId);
      res.json({ code: 200, data: result });
    } catch (err) {
      console.error('Mark as read error:', err);
      res.status(500).json({ code: 500, message: 'Internal server error' });
    }
  }
};

module.exports = messageController;
