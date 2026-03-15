const RoleTemplate = require('../models/RoleTemplate');

const roleTemplateController = {
  async list(req, res) {
    try {
      const { category, is_default } = req.query;
      const filters = {};
      
      if (category) filters.category = category;
      if (is_default !== undefined) filters.is_default = is_default === 'true';
      
      const templates = await RoleTemplate.findAll(filters);
      
      res.json({
        code: 200,
        data: templates
      });
    } catch (err) {
      console.error('List role templates error:', err);
      res.status(500).json({ code: 500, message: 'Internal server error' });
    }
  },

  async getById(req, res) {
    try {
      const { id } = req.params;
      const template = await RoleTemplate.findById(id);
      
      if (!template) {
        return res.status(404).json({ code: 404, message: 'Role template not found' });
      }
      
      res.json({ code: 200, data: template });
    } catch (err) {
      console.error('Get role template error:', err);
      res.status(500).json({ code: 500, message: 'Internal server error' });
    }
  }
};

module.exports = roleTemplateController;
