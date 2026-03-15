const express = require('express');
const Skill = require('../models/Skill');
const authMiddleware = require('../middleware/auth');

const router = express.Router();

router.use(authMiddleware);

/**
 * GET /api/v1/skills
 * 获取所有技能定义
 * 支持查询参数: category, difficulty, search, page, limit
 */
router.get('/', async (req, res, next) => {
  try {
    const {
      category,
      difficulty,
      search,
      page = 1,
      limit = 50
    } = req.query;

    const filters = {};
    if (category) filters.category = category;
    if (difficulty) filters.difficulty = parseInt(difficulty);
    if (search) filters.search = search;

    const [skills, total] = await Promise.all([
      Skill.findAll(filters, parseInt(page), parseInt(limit)),
      Skill.count(filters)
    ]);

    res.json({
      success: true,
      data: skills,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        totalPages: Math.ceil(total / parseInt(limit))
      }
    });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/v1/skills/categories
 * 获取所有技能分类
 */
router.get('/categories', async (req, res, next) => {
  try {
    const categories = await Skill.getCategories();
    res.json({
      success: true,
      data: categories
    });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/v1/skills
 * 创建技能定义
 */
router.post('/', async (req, res, next) => {
  try {
    const {
      skill_key,
      skill_name,
      category,
      work_scenarios,
      check_criteria,
      is_reusable,
      difficulty,
      steps,
      methodology,
      estimated_hours,
      prerequisites,
      related_skills,
      description,
      tags,
      icon
    } = req.body;

    // 验证必填字段
    if (!skill_key || !skill_name || !category) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'MISSING_REQUIRED_FIELDS',
          message: 'skill_key, skill_name, category 为必填字段'
        }
      });
    }

    // 检查 skill_key 是否已存在
    const existing = await Skill.findByKey(skill_key);
    if (existing) {
      return res.status(409).json({
        success: false,
        error: {
          code: 'SKILL_KEY_EXISTS',
          message: `技能 key '${skill_key}' 已存在`
        }
      });
    }

    const skill = await Skill.create({
      skill_key,
      skill_name,
      category,
      work_scenarios,
      check_criteria,
      is_reusable,
      difficulty,
      steps,
      methodology,
      estimated_hours,
      prerequisites,
      related_skills,
      description,
      tags,
      icon
    });

    res.status(201).json({
      success: true,
      data: skill
    });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/v1/skills/:skillKey
 * 获取单个技能定义
 */
router.get('/:skillKey', async (req, res, next) => {
  try {
    const { skillKey } = req.params;
    const skill = await Skill.findByKey(skillKey);

    if (!skill) {
      return res.status(404).json({
        success: false,
        error: {
          code: 'SKILL_NOT_FOUND',
          message: `技能 '${skillKey}' 不存在`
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
 * PUT /api/v1/skills/:skillKey
 * 更新技能定义
 */
router.put('/:skillKey', async (req, res, next) => {
  try {
    const { skillKey } = req.params;
    const {
      skill_name,
      category,
      work_scenarios,
      check_criteria,
      is_reusable,
      difficulty,
      steps,
      methodology,
      estimated_hours,
      prerequisites,
      related_skills,
      description,
      tags,
      icon
    } = req.body;

    // 检查技能是否存在
    const existing = await Skill.findByKey(skillKey);
    if (!existing) {
      return res.status(404).json({
        success: false,
        error: {
          code: 'SKILL_NOT_FOUND',
          message: `技能 '${skillKey}' 不存在`
        }
      });
    }

    const result = await Skill.update(skillKey, {
      skill_name,
      category,
      work_scenarios,
      check_criteria,
      is_reusable,
      difficulty,
      steps,
      methodology,
      estimated_hours,
      prerequisites,
      related_skills,
      description,
      tags,
      icon
    });

    // 获取更新后的技能
    const updatedSkill = await Skill.findByKey(skillKey);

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
 * DELETE /api/v1/skills/:skillKey
 * 删除技能定义
 */
router.delete('/:skillKey', async (req, res, next) => {
  try {
    const { skillKey } = req.params;

    // 检查技能是否存在
    const existing = await Skill.findByKey(skillKey);
    if (!existing) {
      return res.status(404).json({
        success: false,
        error: {
          code: 'SKILL_NOT_FOUND',
          message: `技能 '${skillKey}' 不存在`
        }
      });
    }

    const result = await Skill.delete(skillKey);

    res.json({
      success: true,
      data: { deleted: result.deleted }
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
