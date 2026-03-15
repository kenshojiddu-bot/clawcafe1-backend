const express = require('express');
const SkillLevel = require('../models/SkillLevel');
const AIEmployee = require('../models/AIEmployee');
const authMiddleware = require('../middleware/auth');

const router = express.Router();

// 段位规则定义
const levelRules = {
  L1: { name: '入门', min: 0, max: 20 },
  L2: { name: '初级', min: 21, max: 40 },
  L3: { name: '中级', min: 41, max: 60 },
  L4: { name: '高级', min: 61, max: 80 },
  L5: { name: '专家', min: 81, max: 95 },
  L6: { name: '大师', min: 96, max: 100 }
};

// 计算分数：练习次数*5 + 熟练度*10 + 项目表现*20
function calculateScore(practiceCount, proficiency, projectPerformance) {
  return practiceCount * 5 + proficiency * 10 + projectPerformance * 20;
}

// 根据分数获取段位
function getLevelByScore(score) {
  for (const [level, rule] of Object.entries(levelRules)) {
    if (score >= rule.min && score <= rule.max) {
      return { level, ...rule };
    }
  }
  return { level: 'L1', ...levelRules.L1 };
}

router.use(authMiddleware);

/**
 * GET /api/v1/employees/:id/skill-levels
 * 获取员工所有技能段位
 */
router.get('/:id/skill-levels', async (req, res, next) => {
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

    const skillLevels = await SkillLevel.findByEmployeeId(id);
    const stats = await SkillLevel.getStats(id);

    res.json({
      success: true,
      data: skillLevels,
      stats,
      meta: {
        total: skillLevels.length,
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
 * GET /api/v1/employees/:id/skill-levels/:skillKey
 * 获取员工单个技能段位
 */
router.get('/:id/skill-levels/:skillKey', async (req, res, next) => {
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

    const skillLevel = await SkillLevel.findByEmployeeAndSkill(id, skillKey);

    if (!skillLevel) {
      return res.status(404).json({
        success: false,
        error: {
          code: 'SKILL_LEVEL_NOT_FOUND',
          message: `员工没有技能 '${skillKey}' 的段位记录`
        }
      });
    }

    // 获取升级历史
    const levelUpHistory = await SkillLevel.getLevelUpHistory(skillLevel.id);

    res.json({
      success: true,
      data: {
        ...skillLevel,
        level_up_history: levelUpHistory
      }
    });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/v1/employees/:id/skill-levels/:skillKey/calculate
 * 计算并更新段位
 */
router.post('/:id/skill-levels/:skillKey/calculate', async (req, res, next) => {
  try {
    const { id, skillKey } = req.params;
    const { practice_count, proficiency, project_performance } = req.body;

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

    // 获取或创建段位记录
    let skillLevel = await SkillLevel.findByEmployeeAndSkill(id, skillKey);
    
    if (!skillLevel) {
      // 创建新记录
      skillLevel = await SkillLevel.create({
        ai_employee_id: id,
        skill_key: skillKey,
        practice_count: practice_count || 0,
        proficiency_score: proficiency || 0,
        project_performance_score: project_performance || 0
      });
    } else {
      // 更新输入数据
      await SkillLevel.update(skillLevel.id, {
        practice_count: practice_count !== undefined ? practice_count : skillLevel.practice_count,
        proficiency_score: proficiency !== undefined ? proficiency : skillLevel.proficiency_score,
        project_performance_score: project_performance !== undefined ? project_performance : skillLevel.project_performance_score
      });
    }

    // 使用模型方法计算段位
    const result = await SkillLevel.calculateLevel(skillLevel.id);

    res.json({
      success: true,
      data: {
        level_changed: result.levelChanged,
        old_level: {
          code: result.oldLevel,
          name: result.oldLevelName
        },
        new_level: {
          code: result.newLevel,
          name: result.newLevelName
        },
        total_score: result.totalScore,
        practice_count: result.practiceCount,
        proficiency_score: result.proficiencyScore,
        project_performance_score: result.projectPerformanceScore
      },
      meta: {
        employee: {
          id: employee.id,
          name: employee.name
        },
        skill_key: skillKey
      }
    });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/v1/skill-levels/rules
 * 获取段位规则
 */
router.get('/rules', async (req, res, next) => {
  try {
    res.json({
      success: true,
      data: {
        rules: levelRules,
        calculation: {
          formula: '练习次数*5 + 熟练度*10 + 项目表现*20',
          description: '基于练习次数、熟练度评分和项目表现计算总分数',
          example: {
            practice_count: 5,
            proficiency: 3,
            project_performance: 2,
            score: '5*5 + 3*10 + 2*20 = 25 + 30 + 40 = 95',
            level: 'L5 (专家)'
          }
        }
      }
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
