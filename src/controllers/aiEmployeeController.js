const AIEmployee = require('../models/AIEmployee');
const RoleTemplate = require('../models/RoleTemplate');

const aiEmployeeController = {
  async create(req, res) {
    try {
      const {
        template_id,
        name, avatar_url, role, personality,
        system_prompt, model_config, skills,
        custom_skills, custom_personality
      } = req.body;
      
      // If template_id is provided, use template as base
      let employeeData = {
        name, avatar_url, role, personality,
        system_prompt, model_config, skills,
        creator_id: req.user.userId
      };
      
      if (template_id) {
        const template = await RoleTemplate.findById(template_id);
        if (!template) {
          return res.status(404).json({ code: 404, message: 'Role template not found' });
        }
        
        // Merge template data with user input
        employeeData.role = role || template.role_name;
        employeeData.personality = custom_personality || template.default_personality;
        employeeData.system_prompt = system_prompt || template.system_prompt || `你是一个${template.role_name}。${template.default_personality}`;
        
        // Merge skills: template skills + custom skills
        const baseSkills = template.default_skills || [];
        const additionalSkills = custom_skills || skills || [];
        employeeData.skills = [...new Set([...baseSkills, ...additionalSkills])];
        
        // Use template icon if no avatar provided
        if (!avatar_url && template.icon) {
          employeeData.avatar_url = `https://emojiapi.dev/api/v1/${template.icon}/64.png`;
        }
      } else {
        // No template, use provided data directly
        if (!name || !role || !system_prompt) {
          return res.status(400).json({ code: 400, message: 'Missing required fields: name, role, system_prompt (or use template_id)' });
        }
        employeeData.skills = skills || [];
      }
      
      // Ensure name is provided
      if (!employeeData.name) {
        return res.status(400).json({ code: 400, message: 'Missing required field: name' });
      }
      
      const aiEmployee = await AIEmployee.create(employeeData);
      
      res.status(201).json({ code: 200, data: aiEmployee });
    } catch (err) {
      console.error('Create AI employee error:', err);
      res.status(500).json({ code: 500, message: 'Internal server error' });
    }
  },

  async list(req, res) {
    try {
      const { page = 1, limit = 20, status, role } = req.query;
      const filters = { status, role };
      
      const items = await AIEmployee.findAll(filters, parseInt(page), parseInt(limit));
      const total = await AIEmployee.count(filters);
      
      res.json({
        code: 200,
        data: { items, total, page: parseInt(page), limit: parseInt(limit) }
      });
    } catch (err) {
      console.error('List AI employees error:', err);
      res.status(500).json({ code: 500, message: 'Internal server error' });
    }
  },

  async getById(req, res) {
    try {
      const { id } = req.params;
      const aiEmployee = await AIEmployee.findById(id);
      
      if (!aiEmployee) {
        return res.status(404).json({ code: 404, message: 'AI employee not found' });
      }
      
      res.json({ code: 200, data: aiEmployee });
    } catch (err) {
      console.error('Get AI employee error:', err);
      res.status(500).json({ code: 500, message: 'Internal server error' });
    }
  },

  async update(req, res) {
    try {
      const { id } = req.params;
      const updateData = req.body;
      
      const existing = await AIEmployee.findById(id);
      if (!existing) {
        return res.status(404).json({ code: 404, message: 'AI employee not found' });
      }
      
      const result = await AIEmployee.update(id, updateData);
      res.json({ code: 200, data: { id, ...updateData } });
    } catch (err) {
      console.error('Update AI employee error:', err);
      res.status(500).json({ code: 500, message: 'Internal server error' });
    }
  },

  async delete(req, res) {
    try {
      const { id } = req.params;
      const result = await AIEmployee.delete(id);
      
      if (!result.deleted) {
        return res.status(404).json({ code: 404, message: 'AI employee not found' });
      }
      
      res.json({ code: 200, message: 'deleted' });
    } catch (err) {
      console.error('Delete AI employee error:', err);
      res.status(500).json({ code: 500, message: 'Internal server error' });
    }
  }
};

module.exports = aiEmployeeController;
