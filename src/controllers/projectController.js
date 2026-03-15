const Project = require('../models/Project');
const ReminderLog = require('../models/ReminderLog');

const projectController = {
  async create(req, res) {
    try {
      const { name, description, settings } = req.body;
      
      if (!name) {
        return res.status(400).json({ code: 400, message: 'Project name is required' });
      }
      
      const project = await Project.create({
        name, description, settings,
        owner_id: req.user.userId
      });
      
      // Add creator as owner
      await Project.addMember(project.id, {
        user_id: req.user.userId,
        role: 'owner'
      });
      
      res.status(201).json({ code: 200, data: project });
    } catch (err) {
      console.error('Create project error:', err);
      res.status(500).json({ code: 500, message: 'Internal server error' });
    }
  },

  async list(req, res) {
    try {
      const { page = 1, limit = 20, status } = req.query;
      const filters = { status };
      
      const items = await Project.findAll(filters, parseInt(page), parseInt(limit));
      
      res.json({
        code: 200,
        data: { items, page: parseInt(page), limit: parseInt(limit) }
      });
    } catch (err) {
      console.error('List projects error:', err);
      res.status(500).json({ code: 500, message: 'Internal server error' });
    }
  },

  async getById(req, res) {
    try {
      const { id } = req.params;
      const project = await Project.findById(id);
      
      if (!project) {
        return res.status(404).json({ code: 404, message: 'Project not found' });
      }
      
      const members = await Project.getMembers(id);
      
      res.json({
        code: 200,
        data: { ...project, members }
      });
    } catch (err) {
      console.error('Get project error:', err);
      res.status(500).json({ code: 500, message: 'Internal server error' });
    }
  },

  async update(req, res) {
    try {
      const { id } = req.params;
      const updateData = req.body;
      
      const existing = await Project.findById(id);
      if (!existing) {
        return res.status(404).json({ code: 404, message: 'Project not found' });
      }
      
      await Project.update(id, updateData);
      res.json({ code: 200, data: { id, ...updateData } });
    } catch (err) {
      console.error('Update project error:', err);
      res.status(500).json({ code: 500, message: 'Internal server error' });
    }
  },

  async delete(req, res) {
    try {
      const { id } = req.params;
      const result = await Project.delete(id);
      
      if (!result.deleted) {
        return res.status(404).json({ code: 404, message: 'Project not found' });
      }
      
      res.json({ code: 200, message: 'deleted' });
    } catch (err) {
      console.error('Delete project error:', err);
      res.status(500).json({ code: 500, message: 'Internal server error' });
    }
  },

  // Members
  async addMember(req, res) {
    try {
      const { id } = req.params;
      const { type, id: memberId, role = 'member', permissions } = req.body;
      
      const member = await Project.addMember(id, {
        user_id: type === 'user' ? memberId : null,
        ai_employee_id: type === 'ai' ? memberId : null,
        role,
        permissions
      });
      
      res.status(201).json({ code: 200, data: { memberId: member.id } });
    } catch (err) {
      console.error('Add member error:', err);
      res.status(500).json({ code: 500, message: 'Internal server error' });
    }
  },

  async updateMember(req, res) {
    try {
      const { id, memberId } = req.params;
      const { role, permissions } = req.body;
      
      await Project.updateMember(memberId, { role, permissions });
      res.json({ code: 200, data: { memberId, role, permissions } });
    } catch (err) {
      console.error('Update member error:', err);
      res.status(500).json({ code: 500, message: 'Internal server error' });
    }
  },

  async removeMember(req, res) {
    try {
      const { id, memberId } = req.params;
      const result = await Project.removeMember(memberId);
      
      if (!result.removed) {
        return res.status(404).json({ code: 404, message: 'Member not found' });
      }
      
      res.json({ code: 200, message: 'removed' });
    } catch (err) {
      console.error('Remove member error:', err);
      res.status(500).json({ code: 500, message: 'Internal server error' });
    }
  },

  // Set owner (AI employee)
  async setOwner(req, res) {
    try {
      const { id } = req.params;
      const { owner_id } = req.body;
      
      if (!owner_id) {
        return res.status(400).json({ code: 400, message: 'owner_id is required' });
      }
      
      const existing = await Project.findById(id);
      if (!existing) {
        return res.status(404).json({ code: 404, message: 'Project not found' });
      }
      
      const result = await Project.setOwner(id, owner_id);
      res.json({ code: 200, data: { id, owner_id, changes: result.changes } });
    } catch (err) {
      console.error('Set owner error:', err);
      res.status(500).json({ code: 500, message: 'Internal server error' });
    }
  },

  // Configure reminder
  async configureReminder(req, res) {
    try {
      const { id } = req.params;
      const { reminder_enabled, reminder_interval } = req.body;
      
      const existing = await Project.findById(id);
      if (!existing) {
        return res.status(404).json({ code: 404, message: 'Project not found' });
      }
      
      // Validate reminder_interval
      if (reminder_interval !== undefined) {
        const validIntervals = [3, 5, 10, 30];
        if (!validIntervals.includes(reminder_interval)) {
          return res.status(400).json({ 
            code: 400, 
            message: `Invalid reminder_interval. Must be one of: ${validIntervals.join(', ')}` 
          });
        }
      }
      
      const result = await Project.configureReminder(id, { reminder_enabled, reminder_interval });
      res.json({ code: 200, data: result });
    } catch (err) {
      console.error('Configure reminder error:', err);
      res.status(500).json({ code: 500, message: 'Internal server error' });
    }
  },

  // Toggle reminder
  async toggleReminder(req, res) {
    try {
      const { id } = req.params;
      const { enabled } = req.body;
      
      const existing = await Project.findById(id);
      if (!existing) {
        return res.status(404).json({ code: 404, message: 'Project not found' });
      }
      
      // Check if reminder_interval is set
      if (!existing.reminder_interval) {
        return res.status(400).json({ 
          code: 400, 
          message: 'Please configure reminder_interval first' 
        });
      }
      
      const result = await Project.toggleReminder(id, enabled);
      res.json({ 
        code: 200, 
        data: { 
          id, 
          reminder_enabled: result.reminder_enabled,
          reminder_next_check: result.reminder_next_check
        } 
      });
    } catch (err) {
      console.error('Toggle reminder error:', err);
      res.status(500).json({ code: 500, message: 'Internal server error' });
    }
  },

  // Get reminder logs
  async getReminderLogs(req, res) {
    try {
      const { id } = req.params;
      const { limit = 50, offset = 0 } = req.query;
      
      const existing = await Project.findById(id);
      if (!existing) {
        return res.status(404).json({ code: 404, message: 'Project not found' });
      }
      
      const logs = await ReminderLog.findByProject(id, { 
        limit: parseInt(limit), 
        offset: parseInt(offset) 
      });
      
      res.json({ code: 200, data: { items: logs } });
    } catch (err) {
      console.error('Get reminder logs error:', err);
      res.status(500).json({ code: 500, message: 'Internal server error' });
    }
  }
};

module.exports = projectController;
