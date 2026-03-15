const db = require('./db');

// 段位定义
const LEVEL_DEFINITIONS = {
  L1: { name: '入门', minScore: 0, maxScore: 20 },
  L2: { name: '初级', minScore: 21, maxScore: 40 },
  L3: { name: '中级', minScore: 41, maxScore: 60 },
  L4: { name: '高级', minScore: 61, maxScore: 80 },
  L5: { name: '专家', minScore: 81, maxScore: 95 },
  L6: { name: '大师', minScore: 96, maxScore: 100 }
};

// 段位升级阈值配置
const LEVEL_THRESHOLDS = {
  L1: { minPracticeCount: 0, minProficiencyScore: 0 },
  L2: { minPracticeCount: 5, minProficiencyScore: 20 },
  L3: { minPracticeCount: 15, minProficiencyScore: 40 },
  L4: { minPracticeCount: 30, minProficiencyScore: 60 },
  L5: { minPracticeCount: 50, minProficiencyScore: 80 },
  L6: { minPracticeCount: 80, minProficiencyScore: 95 }
};

class SkillLevel {
  /**
   * 创建或初始化技能段位记录
   */
  static create(data) {
    return new Promise((resolve, reject) => {
      const {
        ai_employee_id,
        skill_key,
        current_level = 'L1',
        total_score = 0,
        practice_count = 0,
        proficiency_score = 0,
        project_performance_score = 0
      } = data;

      const levelName = LEVEL_DEFINITIONS[current_level]?.name || '入门';

      db.run(
        `INSERT INTO skill_levels 
         (ai_employee_id, skill_key, current_level, level_name, total_score, 
          practice_count, proficiency_score, project_performance_score, last_calculated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
         ON CONFLICT(ai_employee_id, skill_key) DO UPDATE SET
         updated_at = CURRENT_TIMESTAMP`,
        [ai_employee_id, skill_key, current_level, levelName, total_score, 
         practice_count, proficiency_score, project_performance_score],
        function(err) {
          if (err) return reject(err);
          resolve({
            id: this.lastID,
            ai_employee_id,
            skill_key,
            current_level,
            level_name: levelName,
            total_score,
            practice_count,
            proficiency_score,
            project_performance_score
          });
        }
      );
    });
  }

  /**
   * 根据ID获取段位记录
   */
  static findById(id) {
    return new Promise((resolve, reject) => {
      const sql = `
        SELECT 
          sl.*,
          sd.skill_name,
          sd.category,
          sd.difficulty,
          sd.description,
          sd.icon
        FROM skill_levels sl
        JOIN skill_definitions sd ON sl.skill_key = sd.skill_key
        WHERE sl.id = ?
      `;

      db.get(sql, [id], (err, row) => {
        if (err) return reject(err);
        if (!row) return resolve(null);
        resolve(this.parseWithSkill(row));
      });
    });
  }

  /**
   * 获取员工的所有技能段位
   */
  static findByEmployeeId(employeeId) {
    return new Promise((resolve, reject) => {
      const sql = `
        SELECT 
          sl.*,
          sd.skill_name,
          sd.category,
          sd.difficulty,
          sd.description,
          sd.icon
        FROM skill_levels sl
        JOIN skill_definitions sd ON sl.skill_key = sd.skill_key
        WHERE sl.ai_employee_id = ?
        ORDER BY sl.total_score DESC
      `;

      db.all(sql, [employeeId], (err, rows) => {
        if (err) return reject(err);
        resolve(rows.map(this.parseWithSkill));
      });
    });
  }

  /**
   * 获取员工的单个技能段位
   */
  static findByEmployeeAndSkill(employeeId, skillKey) {
    return new Promise((resolve, reject) => {
      const sql = `
        SELECT 
          sl.*,
          sd.skill_name,
          sd.category,
          sd.difficulty,
          sd.description,
          sd.icon
        FROM skill_levels sl
        JOIN skill_definitions sd ON sl.skill_key = sd.skill_key
        WHERE sl.ai_employee_id = ? AND sl.skill_key = ?
      `;

      db.get(sql, [employeeId, skillKey], (err, row) => {
        if (err) return reject(err);
        if (!row) return resolve(null);
        resolve(this.parseWithSkill(row));
      });
    });
  }

  /**
   * 更新技能段位数据
   */
  static update(id, data) {
    return new Promise((resolve, reject) => {
      const fields = ['updated_at = CURRENT_TIMESTAMP'];
      const values = [];

      if (data.current_level !== undefined) {
        fields.push('current_level = ?');
        values.push(data.current_level);
        // 同步更新段位名称
        if (LEVEL_DEFINITIONS[data.current_level]) {
          fields.push('level_name = ?');
          values.push(LEVEL_DEFINITIONS[data.current_level].name);
        }
      }
      if (data.total_score !== undefined) {
        fields.push('total_score = ?');
        values.push(data.total_score);
      }
      if (data.practice_count !== undefined) {
        fields.push('practice_count = ?');
        values.push(data.practice_count);
      }
      if (data.proficiency_score !== undefined) {
        fields.push('proficiency_score = ?');
        values.push(data.proficiency_score);
      }
      if (data.project_performance_score !== undefined) {
        fields.push('project_performance_score = ?');
        values.push(data.project_performance_score);
      }
      if (data.last_calculated_at !== undefined) {
        fields.push('last_calculated_at = ?');
        values.push(data.last_calculated_at);
      }
      if (data.level_up_history !== undefined) {
        fields.push('level_up_history = ?');
        values.push(JSON.stringify(data.level_up_history));
      }

      values.push(id);

      db.run(
        `UPDATE skill_levels SET ${fields.join(', ')} WHERE id = ?`,
        values,
        function(err) {
          if (err) return reject(err);
          resolve({ id, changed: this.changes > 0 });
        }
      );
    });
  }

  /**
   * 删除段位记录
   */
  static delete(id) {
    return new Promise((resolve, reject) => {
      db.run(
        'DELETE FROM skill_levels WHERE id = ?',
        [id],
        function(err) {
          if (err) return reject(err);
          resolve({ id, deleted: this.changes > 0 });
        }
      );
    });
  }

  /**
   * 计算总评分
   * 算法：练习次数(30%) + 熟练度分数(40%) + 项目表现(30%)
   */
  static calculateTotalScore(practiceCount, proficiencyScore, projectPerformanceScore) {
    // 练习次数得分（最多贡献30分）
    const practiceScore = Math.min(practiceCount * 0.5, 30);
    
    // 熟练度分数（直接映射，最多40分）
    const proficiencyWeighted = (proficiencyScore / 100) * 40;
    
    // 项目表现（直接映射，最多30分）
    const projectWeighted = (projectPerformanceScore / 100) * 30;
    
    return Math.round(practiceScore + proficiencyWeighted + projectWeighted);
  }

  /**
   * 根据总评分确定段位
   */
  static getLevelByScore(score) {
    for (const [level, def] of Object.entries(LEVEL_DEFINITIONS)) {
      if (score >= def.minScore && score <= def.maxScore) {
        return level;
      }
    }
    return 'L1';
  }

  /**
   * 检查是否满足升级条件
   */
  static checkLevelUpRequirements(currentLevel, practiceCount, proficiencyScore) {
    const levels = ['L1', 'L2', 'L3', 'L4', 'L5', 'L6'];
    const currentIndex = levels.indexOf(currentLevel);
    
    if (currentIndex >= levels.length - 1) {
      return { canLevelUp: false, nextLevel: null };
    }

    const nextLevel = levels[currentIndex + 1];
    const threshold = LEVEL_THRESHOLDS[nextLevel];

    const canLevelUp = practiceCount >= threshold.minPracticeCount && 
                       proficiencyScore >= threshold.minProficiencyScore;

    return {
      canLevelUp,
      nextLevel: canLevelUp ? nextLevel : null,
      requirements: threshold,
      current: { practiceCount, proficiencyScore }
    };
  }

  /**
   * 执行段位计算和升级检查
   * 返回：{ levelChanged, oldLevel, newLevel, totalScore }
   */
  static async calculateLevel(id) {
    return new Promise(async (resolve, reject) => {
      try {
        // 获取当前段位记录
        const skillLevel = await this.findById(id);
        if (!skillLevel) {
          return reject(new Error('Skill level record not found'));
        }

        const {
          current_level,
          practice_count,
          proficiency_score,
          project_performance_score,
          level_up_history
        } = skillLevel;

        // 计算总评分
        const totalScore = this.calculateTotalScore(
          practice_count,
          proficiency_score,
          project_performance_score
        );

        // 根据分数确定应有的段位
        const expectedLevel = this.getLevelByScore(totalScore);

        // 检查是否满足升级条件
        const levelCheck = this.checkLevelUpRequirements(
          current_level,
          practice_count,
          proficiency_score
        );

        let levelChanged = false;
        let oldLevel = current_level;
        let newLevel = current_level;
        let oldLevelName = LEVEL_DEFINITIONS[current_level]?.name;

        // 如果分数达到更高段位且满足升级条件
        const levelOrder = ['L1', 'L2', 'L3', 'L4', 'L5', 'L6'];
        if (levelOrder.indexOf(expectedLevel) > levelOrder.indexOf(current_level) && levelCheck.canLevelUp) {
          newLevel = expectedLevel;
          levelChanged = true;
        }

        // 更新段位记录
        const history = level_up_history || [];
        if (levelChanged) {
          history.push({
            from: oldLevel,
            to: newLevel,
            from_name: oldLevelName,
            to_name: LEVEL_DEFINITIONS[newLevel].name,
            score: totalScore,
            timestamp: new Date().toISOString()
          });
        }

        await this.update(id, {
          current_level: newLevel,
          total_score: totalScore,
          last_calculated_at: new Date().toISOString(),
          level_up_history: history
        });

        // 如果升级了，记录升级日志
        if (levelChanged) {
          await this.createLevelUpLog(id, oldLevel, newLevel, oldLevelName, LEVEL_DEFINITIONS[newLevel].name, totalScore);
        }

        resolve({
          levelChanged,
          oldLevel,
          newLevel,
          oldLevelName,
          newLevelName: LEVEL_DEFINITIONS[newLevel].name,
          totalScore,
          practiceCount: practice_count,
          proficiencyScore: proficiency_score,
          projectPerformanceScore: project_performance_score
        });
      } catch (err) {
        reject(err);
      }
    });
  }

  /**
   * 创建升级日志
   */
  static createLevelUpLog(skillLevelId, oldLevel, newLevel, oldLevelName, newLevelName, score) {
    return new Promise((resolve, reject) => {
      db.run(
        `INSERT INTO level_up_logs 
         (skill_level_id, old_level, new_level, old_level_name, new_level_name, score_at_upgrade, reason)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [skillLevelId, oldLevel, newLevel, oldLevelName, newLevelName, score, '系统自动计算升级'],
        function(err) {
          if (err) return reject(err);
          resolve({ id: this.lastID });
        }
      );
    });
  }

  /**
   * 获取升级历史
   */
  static getLevelUpHistory(skillLevelId) {
    return new Promise((resolve, reject) => {
      const sql = `
        SELECT * FROM level_up_logs 
        WHERE skill_level_id = ? 
        ORDER BY created_at DESC
      `;

      db.all(sql, [skillLevelId], (err, rows) => {
        if (err) return reject(err);
        resolve(rows);
      });
    });
  }

  /**
   * 获取段位规则
   */
  static getLevelRules() {
    return new Promise((resolve, reject) => {
      db.all(
        'SELECT * FROM skill_level_rules ORDER BY min_score ASC',
        [],
        (err, rows) => {
          if (err) return reject(err);
          resolve(rows);
        }
      );
    });
  }

  /**
   * 获取段位统计
   */
  static getStats(employeeId) {
    return new Promise((resolve, reject) => {
      const sql = `
        SELECT 
          COUNT(*) as total_skills,
          COUNT(CASE WHEN current_level = 'L1' THEN 1 END) as l1_count,
          COUNT(CASE WHEN current_level = 'L2' THEN 1 END) as l2_count,
          COUNT(CASE WHEN current_level = 'L3' THEN 1 END) as l3_count,
          COUNT(CASE WHEN current_level = 'L4' THEN 1 END) as l4_count,
          COUNT(CASE WHEN current_level = 'L5' THEN 1 END) as l5_count,
          COUNT(CASE WHEN current_level = 'L6' THEN 1 END) as l6_count,
          AVG(total_score) as avg_score,
          SUM(practice_count) as total_practices
        FROM skill_levels
        WHERE ai_employee_id = ?
      `;

      db.get(sql, [employeeId], (err, row) => {
        if (err) return reject(err);
        resolve(row);
      });
    });
  }

  /**
   * 获取段位定义（静态方法）
   */
  static getLevelDefinitions() {
    return LEVEL_DEFINITIONS;
  }

  /**
   * 解析数据库行（包含技能信息）
   */
  static parseWithSkill(row) {
    return {
      id: row.id,
      ai_employee_id: row.ai_employee_id,
      skill_key: row.skill_key,
      current_level: row.current_level,
      level_name: row.level_name,
      total_score: row.total_score,
      practice_count: row.practice_count,
      proficiency_score: row.proficiency_score,
      project_performance_score: row.project_performance_score,
      last_calculated_at: row.last_calculated_at,
      level_up_history: row.level_up_history ? JSON.parse(row.level_up_history) : [],
      created_at: row.created_at,
      updated_at: row.updated_at,
      skill: {
        skill_name: row.skill_name,
        category: row.category,
        difficulty: row.difficulty,
        description: row.description,
        icon: row.icon
      }
    };
  }
}

module.exports = SkillLevel;
