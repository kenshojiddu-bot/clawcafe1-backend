const express = require('express');
const LearningPath = require('../models/LearningPath');
const LearningActivity = require('../models/LearningActivity');
const AIEmployee = require('../models/AIEmployee');
const Skill = require('../models/Skill');
const authMiddleware = require('../middleware/auth');

const router = express.Router();

router.use(authMiddleware);

/**
 * GET /api/v1/employees/:id/learning-paths
 * 获取员工所有修炼路径
 */
router.get('/:id/learning-paths', async (req, res, next) => {
  try {
    const { id } = req.params;
    const { stage } = req.query;

    // 检查员工是否存在
    const employee = await AIEmployee.findById(id);
    if (!employee) {
      return res.status(404).json({
        success: false,
        error: {
          code: 'EMPLOYEE_NOT_FOUND',
          message: `员工 ID ${id} 不存在`
        }
      });
    }

    let paths = await LearningPath.findByEmployeeId(id);

    // 按阶段筛选
    if (stage) {
      paths = paths.filter(p => p.current_stage === stage);
    }

    // 获取统计信息
    const stats = await LearningPath.getStats(id);

    res.json({
      success: true,
      data: paths,
      stats,
      meta: {
        total: paths.length,
        employee: {
          id: employee.id,
          name: employee.name,
          role: employee.role
        }
      }
    });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/v1/employees/:id/learning-paths/:skillKey
 * 获取员工单个修炼路径
 */
router.get('/:id/learning-paths/:skillKey', async (req, res, next) => {
  try {
    const { id, skillKey } = req.params;

    // 检查员工是否存在
    const employee = await AIEmployee.findById(id);
    if (!employee) {
      return res.status(404).json({
        success: false,
        error: {
          code: 'EMPLOYEE_NOT_FOUND',
          message: `员工 ID ${id} 不存在`
        }
      });
    }

    const path = await LearningPath.findByEmployeeAndSkill(id, skillKey);

    if (!path) {
      return res.status(404).json({
        success: false,
        error: {
          code: 'LEARNING_PATH_NOT_FOUND',
          message: `员工没有技能 '${skillKey}' 的修炼路径`
        }
      });
    }

    // 获取活动记录统计
    const activityStats = await LearningActivity.getStatsByPathId(path.id);

    res.json({
      success: true,
      data: {
        ...path,
        activity_stats: activityStats
      }
    });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/v1/employees/:id/learning-paths
 * 创建修炼路径
 */
router.post('/:id/learning-paths', async (req, res, next) => {
  try {
    const { id } = req.params;
    const { skill_key, current_stage = '拆', stage_progress = 0 } = req.body;

    // 检查员工是否存在
    const employee = await AIEmployee.findById(id);
    if (!employee) {
      return res.status(404).json({
        success: false,
        error: {
          code: 'EMPLOYEE_NOT_FOUND',
          message: `员工 ID ${id} 不存在`
        }
      });
    }

    // 验证必填字段
    if (!skill_key) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'MISSING_REQUIRED_FIELDS',
          message: 'skill_key 为必填字段'
        }
      });
    }

    // 检查技能定义是否存在
    const skillDef = await Skill.findByKey(skill_key);
    if (!skillDef) {
      return res.status(404).json({
        success: false,
        error: {
          code: 'SKILL_DEFINITION_NOT_FOUND',
          message: `技能定义 '${skill_key}' 不存在`
        }
      });
    }

    // 检查是否已存在
    const existing = await LearningPath.findByEmployeeAndSkill(id, skill_key);
    if (existing) {
      return res.status(409).json({
        success: false,
        error: {
          code: 'LEARNING_PATH_EXISTS',
          message: `该技能的修炼路径已存在`
        }
      });
    }

    const path = await LearningPath.create({
      ai_employee_id: id,
      skill_key,
      current_stage,
      stage_progress
    });

    // 获取完整信息
    const fullPath = await LearningPath.findById(path.id);

    res.status(201).json({
      success: true,
      data: fullPath,
      meta: {
        employee: {
          id: employee.id,
          name: employee.name
        }
      }
    });
  } catch (err) {
    next(err);
  }
});

/**
 * PUT /api/v1/employees/:id/learning-paths/:skillKey/stage
 * 更新修炼阶段
 */
router.put('/:id/learning-paths/:skillKey/stage', async (req, res, next) => {
  try {
    const { id, skillKey } = req.params;
    const { current_stage, stage_progress } = req.body;

    // 检查员工是否存在
    const employee = await AIEmployee.findById(id);
    if (!employee) {
      return res.status(404).json({
        success: false,
        error: {
          code: 'EMPLOYEE_NOT_FOUND',
          message: `员工 ID ${id} 不存在`
        }
      });
    }

    // 检查修炼路径是否存在
    const path = await LearningPath.findByEmployeeAndSkill(id, skillKey);
    if (!path) {
      return res.status(404).json({
        success: false,
        error: {
          code: 'LEARNING_PATH_NOT_FOUND',
          message: `员工没有技能 '${skillKey}' 的修炼路径`
        }
      });
    }

    // 验证阶段值
    const validStages = ['拆', '建', '推', '练'];
    if (current_stage && !validStages.includes(current_stage)) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'INVALID_STAGE',
          message: `阶段必须是以下之一: ${validStages.join(', ')}`
        }
      });
    }

    // 验证进度值
    if (stage_progress !== undefined && (stage_progress < 0 || stage_progress > 100)) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'INVALID_PROGRESS',
          message: '进度必须在 0-100 之间'
        }
      });
    }

    await LearningPath.updateStage(path.id, {
      current_stage,
      stage_progress
    });

    // 获取更新后的路径
    const updatedPath = await LearningPath.findById(path.id);

    res.json({
      success: true,
      data: updatedPath
    });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/v1/employees/:id/learning-paths/:skillKey/activity
 * 记录学习活动
 */
router.post('/:id/learning-paths/:skillKey/activity', async (req, res, next) => {
  try {
    const { id, skillKey } = req.params;
    const { activity_type, description, metadata } = req.body;

    // 检查员工是否存在
    const employee = await AIEmployee.findById(id);
    if (!employee) {
      return res.status(404).json({
        success: false,
        error: {
          code: 'EMPLOYEE_NOT_FOUND',
          message: `员工 ID ${id} 不存在`
        }
      });
    }

    // 检查修炼路径是否存在
    const path = await LearningPath.findByEmployeeAndSkill(id, skillKey);
    if (!path) {
      return res.status(404).json({
        success: false,
        error: {
          code: 'LEARNING_PATH_NOT_FOUND',
          message: `员工没有技能 '${skillKey}' 的修炼路径`
        }
      });
    }

    // 验证必填字段
    if (!activity_type) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'MISSING_REQUIRED_FIELDS',
          message: 'activity_type 为必填字段'
        }
      });
    }

    // 创建活动记录
    const activity = await LearningActivity.create({
      path_id: path.id,
      stage: path.current_stage,
      activity_type,
      description,
      metadata
    });

    // 如果是练习活动，增加练习次数
    if (activity_type === 'practice' || activity_type === '练习') {
      await LearningPath.incrementPracticeCount(path.id);
    }

    res.status(201).json({
      success: true,
      data: activity,
      meta: {
        path_id: path.id,
        current_stage: path.current_stage
      }
    });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/v1/employees/:id/learning-paths/:skillKey/activities
 * 获取修炼路径的活动记录
 */
router.get('/:id/learning-paths/:skillKey/activities', async (req, res, next) => {
  try {
    const { id, skillKey } = req.params;
    const { stage, limit = 50, offset = 0 } = req.query;

    // 检查员工是否存在
    const employee = await AIEmployee.findById(id);
    if (!employee) {
      return res.status(404).json({
        success: false,
        error: {
          code: 'EMPLOYEE_NOT_FOUND',
          message: `员工 ID ${id} 不存在`
        }
      });
    }

    // 检查修炼路径是否存在
    const path = await LearningPath.findByEmployeeAndSkill(id, skillKey);
    if (!path) {
      return res.status(404).json({
        success: false,
        error: {
          code: 'LEARNING_PATH_NOT_FOUND',
          message: `员工没有技能 '${skillKey}' 的修炼路径`
        }
      });
    }

    const activities = await LearningActivity.findByPathId(path.id, {
      stage,
      limit: parseInt(limit),
      offset: parseInt(offset)
    });

    res.json({
      success: true,
      data: activities,
      meta: {
        total: activities.length,
        path_id: path.id
      }
    });
  } catch (err) {
    next(err);
  }
});

/**
 * DELETE /api/v1/employees/:id/learning-paths/:skillKey
 * 删除修炼路径
 */
router.delete('/:id/learning-paths/:skillKey', async (req, res, next) => {
  try {
    const { id, skillKey } = req.params;

    // 检查员工是否存在
    const employee = await AIEmployee.findById(id);
    if (!employee) {
      return res.status(404).json({
        success: false,
        error: {
          code: 'EMPLOYEE_NOT_FOUND',
          message: `员工 ID ${id} 不存在`
        }
      });
    }

    // 检查修炼路径是否存在
    const path = await LearningPath.findByEmployeeAndSkill(id, skillKey);
    if (!path) {
      return res.status(404).json({
        success: false,
        error: {
          code: 'LEARNING_PATH_NOT_FOUND',
          message: `员工没有技能 '${skillKey}' 的修炼路径`
        }
      });
    }

    await LearningPath.delete(path.id);

    res.json({
      success: true,
      data: { deleted: true }
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
