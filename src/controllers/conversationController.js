const Conversation = require('../models/Conversation');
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

const conversationController = {
  async create(req, res) {
    try {
      const { type, title, project_id, context_window, metadata, participants } = req.body;
      
      if (!type) {
        return res.status(400).json({ code: 400, message: 'Missing required fields' });
      }
      
      const conversation = await Conversation.create({
        type, title, project_id, context_window, metadata,
        created_by: req.user.userId
      });
      
      // Add creator as participant
      await Conversation.addParticipant(conversation.id, {
        user_id: req.user.userId,
        role: 'owner'
      });
      
      // Add other participants
      if (participants && participants.length > 0) {
        for (const p of participants) {
          await Conversation.addParticipant(conversation.id, {
            user_id: p.type === 'user' ? p.id : null,
            ai_employee_id: p.type === 'ai' ? p.id : null,
            role: 'member'
          });
        }
      }
      
      // Return camelCase format
      res.status(201).json({ code: 200, data: toCamelCase(conversation) });
    } catch (err) {
      console.error('Create conversation error:', err);
      res.status(500).json({ code: 500, message: 'Internal server error' });
    }
  },

  async list(req, res) {
    try {
      const { page = 1, limit = 20, type, project_id } = req.query;
      const filters = { type, project_id };
      
      const items = await Conversation.findAll(filters, parseInt(page), parseInt(limit));
      
      // Return camelCase format
      res.json({
        code: 200,
        data: { items: toCamelCase(items), page: parseInt(page), limit: parseInt(limit) }
      });
    } catch (err) {
      console.error('List conversations error:', err);
      res.status(500).json({ code: 500, message: 'Internal server error' });
    }
  },

  async getById(req, res) {
    try {
      const { id } = req.params;
      const conversation = await Conversation.findById(id);
      
      if (!conversation) {
        return res.status(404).json({ code: 404, message: 'Conversation not found' });
      }
      
      const participants = await Conversation.getParticipants(id);
      
      // Return camelCase format
      res.json({
        code: 200,
        data: { ...toCamelCase(conversation), participants: toCamelCase(participants) }
      });
    } catch (err) {
      console.error('Get conversation error:', err);
      res.status(500).json({ code: 500, message: 'Internal server error' });
    }
  },

  async update(req, res) {
    try {
      const { id } = req.params;
      const updateData = req.body;
      
      const existing = await Conversation.findById(id);
      if (!existing) {
        return res.status(404).json({ code: 404, message: 'Conversation not found' });
      }
      
      await Conversation.update(id, updateData);
      
      // Return camelCase format
      res.json({ code: 200, data: toCamelCase({ id, ...updateData }) });
    } catch (err) {
      console.error('Update conversation error:', err);
      res.status(500).json({ code: 500, message: 'Internal server error' });
    }
  },

  async delete(req, res) {
    try {
      const { id } = req.params;
      const result = await Conversation.delete(id);
      
      if (!result.deleted) {
        return res.status(404).json({ code: 404, message: 'Conversation not found' });
      }
      
      res.json({ code: 200, message: 'deleted' });
    } catch (err) {
      console.error('Delete conversation error:', err);
      res.status(500).json({ code: 500, message: 'Internal server error' });
    }
  },

  // Participants
  async addParticipant(req, res) {
    try {
      const { id } = req.params;
      const { type, id: participantId, role = 'member' } = req.body;
      
      const participant = await Conversation.addParticipant(id, {
        user_id: type === 'user' ? participantId : null,
        ai_employee_id: type === 'ai' ? participantId : null,
        role
      });
      
      // Return camelCase format
      res.status(201).json({ code: 200, data: toCamelCase({ participantId: participant.id }) });
    } catch (err) {
      console.error('Add participant error:', err);
      res.status(500).json({ code: 500, message: 'Internal server error' });
    }
  },

  async removeParticipant(req, res) {
    try {
      const { id, participantId } = req.params;
      const result = await Conversation.removeParticipant(participantId);
      
      if (!result.removed) {
        return res.status(404).json({ code: 404, message: 'Participant not found' });
      }
      
      res.json({ code: 200, message: 'removed' });
    } catch (err) {
      console.error('Remove participant error:', err);
      res.status(500).json({ code: 500, message: 'Internal server error' });
    }
  },

  // Messages - DEPRECATED: Use /api/v1/messages instead
  async getMessages(req, res) {
    try {
      const { id } = req.params;
      const { beforeId, limit = 50 } = req.query;
      
      const messages = await Message.findByConversation(id, { beforeId, limit: parseInt(limit) });
      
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

  async sendMessage(req, res) {
    try {
      const { id } = req.params;
      const { content, content_type = 'text', mentions, context_refs, reply_to } = req.body;
      
      if (!content) {
        return res.status(400).json({ code: 400, message: 'Content is required' });
      }
      
      const message = await Message.create({
        conversation_id: id,
        sender_type: 'user',
        sender_id: req.user.userId,
        content_type,
        content,
        mentions,
        context_refs,
        reply_to
      });
      
      // Return camelCase format
      res.status(201).json({ code: 200, data: toCamelCase(message) });
    } catch (err) {
      console.error('Send message error:', err);
      res.status(500).json({ code: 500, message: 'Internal server error' });
    }
  }
};

module.exports = conversationController;
