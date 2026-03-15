const express = require('express');
const EmployeeSkill = require('../models/EmployeeSkill');
const AIEmployee = require('../models/AIEmployee');
const authMiddleware = require('../middleware/auth');

const router = express.Router();

router.use(authMiddleware);

/**
 * GET /api/v1/employees/:id/skills
 * 获取员工的所有技能
 */
router.get('/:id/skills', async (req, res, next) => {
  try {
    const { id } = req.params;
    const { status, category } = req.query;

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

    let skills = await EmployeeSkill.findByEmployeeId(id);

    // 客户端筛选
    if (status) {
      skills = skills.filter(s => s.status === status);
    }
    if (category) {
      skills = skills.filter(s => s.skill.category === category);
    }

    // 获取统计信息
    const stats = await EmployeeSkill.getStats(id);

    res.json({
      success: true,
      data: skills,
      stats: stats,
      meta: {
        total: skills.length,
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
 * GET /api/v1/employees/:id/skills/:skillKey
 * 获取员工的单个技能
 */
router.get('/:id/skills/:skillKey', async (req, res, next) => {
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

    const skill = await EmployeeSkill.findByEmployeeAndSkill(id, skillKey);

    if (!skill) {
      return res.status(404).json({
        success: false,
        error: {
          code: 'SKILL_NOT_FOUND',
          message: `员工没有技能 '${skillKey}'`
        }
      });
    }

    res.json({
      success: true,
      data: skill
    });
  } catch (err) {
    next(err);
  }
});

/**
 * PUT /api/v1/employees/:id/skills
 * 批量更新员工技能（替换所有技能）
 */
router.put('/:id/skills', async (req, res, next) => {
  try {
    const { id } = req.params;
    const { skills } = req.body;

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

    // 验证 skills 格式
    if (!Array.isArray(skills)) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'INVALID_FORMAT',
          message: 'skills 必须是数组'
        }
      });
    }

    const result = await EmployeeSkill.replaceAll(id, skills);

    // 获取更新后的技能列表
    const updatedSkills = await EmployeeSkill.findByEmployeeId(id);

    res.json({
      success: true,
      data: updatedSkills,
      meta: {
        updated: result.length,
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
 * POST /api/v1/employees/:id/skills
 * 为员工添加技能
 */
router.post('/:id/skills', async (req, res, next) => {
  try {
    const { id } = req.params;
    const {
      skill_key,
      level = 1,
      status = 'active',
      proficiency_score = 0,
      notes = ''
    } = req.body;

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
    const Skill = require('../models/Skill');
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

    const result = await EmployeeSkill.create(id, {
      skill_key,
      level,
      status,
      proficiency_score,
      notes
    });

    // 获取完整的技能信息
    const fullSkill = await EmployeeSkill.findByEmployeeAndSkill(id, skill_key);

    res.status(201).json({
      success: true,
      data: fullSkill,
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
 * PUT /api/v1/employees/:id/skills/:skillKey
 * 更新员工单个技能
 */
router.put('/:id/skills/:skillKey', async (req, res, next) => {
  try {
    const { id, skillKey } = req.params;
    const { level, status, proficiency_score, notes } = req.body;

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

    // 检查员工是否有此技能
    const existingSkill = await EmployeeSkill.findByEmployeeAndSkill(id, skillKey);
    if (!existingSkill) {
      return res.status(404).json({
        success: false,
        error: {
          code: 'SKILL_NOT_FOUND',
          message: `员工没有技能 '${skillKey}'`
        }
      });
    }

    const result = await EmployeeSkill.update(id, skillKey, {
      level,
      status,
      proficiency_score,
      notes
    });

    // 获取更新后的技能
    const updatedSkill = await EmployeeSkill.findByEmployeeAndSkill(id, skillKey);

    res.json({
      success: true,
      data: updatedSkill,
      meta: { changed: result.changed }
    });
  } catch (err) {
    next(err);
  }
});

/**
 * DELETE /api/v1/employees/:id/skills/:skillKey
 * 删除员工技能
 */
router.delete('/:id/skills/:skillKey', async (req, res, next) => {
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

    // 检查员工是否有此技能
    const existingSkill = await EmployeeSkill.findByEmployeeAndSkill(id, skillKey);
    if (!existingSkill) {
      return res.status(404).json({
        success: false,
        error: {
          code: 'SKILL_NOT_FOUND',
          message: `员工没有技能 '${skillKey}'`
        }
      });
    }

    const result = await EmployeeSkill.delete(id, skillKey);

    res.json({
      success: true,
      data: { deleted: result.deleted }
    });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/v1/employees/:id/skills/:skillKey/practice
 * 记录练习次数
 */
router.post('/:id/skills/:skillKey/practice', async (req, res, next) => {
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

    // 检查员工是否有此技能
    const existingSkill = await EmployeeSkill.findByEmployeeAndSkill(id, skillKey);
    if (!existingSkill) {
      return res.status(404).json({
        success: false,
        error: {
          code: 'SKILL_NOT_FOUND',
          message: `员工没有技能 '${skillKey}'`
        }
      });
    }

    const result = await EmployeeSkill.incrementPractice(id, skillKey);

    // 获取更新后的技能
    const updatedSkill = await EmployeeSkill.findByEmployeeAndSkill(id, skillKey);

    res.json({
      success: true,
      data: updatedSkill,
      meta: { message: '练习次数已更新' }
    });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/v1/employees/:id/skills-stats
 * 获取员工技能统计
 */
router.get('/:id/skills-stats', async (req, res, next) => {
  try {
    const { id } = req.params;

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

    const stats = await EmployeeSkill.getStats(id);
    const skills = await EmployeeSkill.findByEmployeeId(id);

    // 计算总体统计
    const overall = {
      total_skills: skills.length,
      avg_level: skills.length > 0 
        ? (skills.reduce((sum, s) => sum + s.level, 0) / skills.length).toFixed(2)
        : 0,
      total_practice: skills.reduce((sum, s) => sum + s.practice_count, 0),
      active_count: skills.filter(s => s.status === 'active').length,
      learning_count: skills.filter(s => s.status === 'learning').length,
      paused_count: skills.filter(s => s.status === 'paused').length
    };

    res.json({
      success: true,
      data: {
        overall,
        by_category: stats
      },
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

module.exports = router;
