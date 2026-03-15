const Task = require('../models/Task');
const AIEmployee = require('../models/AIEmployee');
const openclawService = require('../services/openclawService');

const taskController = {
  // 创建任务
  async create(req, res) {
    try {
      const { title, description, assignee_id, priority = 'medium' } = req.body;
      
      if (!title || !description) {
        return res.status(400).json({
          code: 400,
          message: '标题和描述不能为空'
        });
      }

      const task = await Task.create({
        title,
        description,
        assignee_id,
        priority,
        status: assignee_id ? 'assigned' : 'pending',
        creator_id: req.user.userId,
      });

      // 如果指定了执行人，自动派发任务
      if (assignee_id) {
        const agent = await AIEmployee.findById(assignee_id);
        if (agent) {
          // 异步派发任务（不等待结果）
          openclawService.dispatchTask(agent, task).then(result => {
            if (result.success) {
              Task.update(task.id, {
                openclaw_session_id: result.sessionId,
                status: 'running'
              });
            }
          });
        }
      }

      res.json({
        code: 200,
        data: task
      });
    } catch (err) {
      console.error('Create task error:', err);
      res.status(500).json({
        code: 500,
        message: '创建任务失败'
      });
    }
  },

  // 获取任务列表
  async list(req, res) {
    try {
      const { status, assignee_id, page = 1, limit = 20 } = req.query;
      
      const filters = {};
      if (status) filters.status = status;
      if (assignee_id) filters.assignee_id = assignee_id;

      const tasks = await Task.findAll(filters, page, limit);
      
      res.json({
        code: 200,
        data: tasks
      });
    } catch (err) {
      console.error('List tasks error:', err);
      res.status(500).json({
        code: 500,
        message: '获取任务列表失败'
      });
    }
  },

  // 获取单个任务
  async getById(req, res) {
    try {
      const task = await Task.findById(req.params.id);
      
      if (!task) {
        return res.status(404).json({
          code: 404,
          message: '任务不存在'
        });
      }

      res.json({
        code: 200,
        data: task
      });
    } catch (err) {
      console.error('Get task error:', err);
      res.status(500).json({
        code: 500,
        message: '获取任务失败'
      });
    }
  },

  // 更新任务
  async update(req, res) {
    try {
      const { title, description, status, priority } = req.body;
      
      const task = await Task.update(req.params.id, {
        title,
        description,
        status,
        priority
      });

      res.json({
        code: 200,
        data: task
      });
    } catch (err) {
      console.error('Update task error:', err);
      res.status(500).json({
        code: 500,
        message: '更新任务失败'
      });
    }
  },

  // 删除任务
  async delete(req, res) {
    try {
      await Task.delete(req.params.id);
      
      res.json({
        code: 200,
        message: '删除成功'
      });
    } catch (err) {
      console.error('Delete task error:', err);
      res.status(500).json({
        code: 500,
        message: '删除任务失败'
      });
    }
  },

  // 指派任务
  async assign(req, res) {
    try {
      const { assignee_id } = req.body;
      
      const task = await Task.update(req.params.id, {
        assignee_id,
        status: 'assigned'
      });

      // 自动派发任务
      const agent = await AIEmployee.findById(assignee_id);
      if (agent) {
        openclawService.dispatchTask(agent, task).then(result => {
          if (result.success) {
            Task.update(task.id, {
              openclaw_session_id: result.sessionId,
              status: 'running'
            });
          }
        });
      }

      res.json({
        code: 200,
        data: task
      });
    } catch (err) {
      console.error('Assign task error:', err);
      res.status(500).json({
        code: 500,
        message: '指派任务失败'
      });
    }
  },

  // 完成任务
  async complete(req, res) {
    try {
      const task = await Task.update(req.params.id, {
        status: 'completed',
        completed_at: new Date().toISOString()
      });

      res.json({
        code: 200,
        data: task
      });
    } catch (err) {
      console.error('Complete task error:', err);
      res.status(500).json({
        code: 500,
        message: '完成任务失败'
      });
    }
  },

  // 取消任务
  async cancel(req, res) {
    try {
      const task = await Task.findById(req.params.id);
      
      // 如果有 OpenClaw session，取消它
      if (task.openclaw_session_id) {
        await openclawService.cancelTask(task.openclaw_session_id);
      }

      await Task.update(req.params.id, {
        status: 'cancelled'
      });

      res.json({
        code: 200,
        message: '取消成功'
      });
    } catch (err) {
      console.error('Cancel task error:', err);
      res.status(500).json({
        code: 500,
        message: '取消任务失败'
      });
    }
  }
};

module.exports = taskController;
