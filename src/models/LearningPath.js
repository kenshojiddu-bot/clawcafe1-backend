const db = require('./db');

class LearningPath {
  /**
   * 创建修炼路径
   */
  static create(data) {
    return new Promise((resolve, reject) => {
      const {
        ai_employee_id,
        skill_key,
        current_stage = '拆',
        stage_progress = 0
      } = data;

      db.run(
        `INSERT INTO learning_paths 
         (ai_employee_id, skill_key, current_stage, stage_progress, total_practice_count)
         VALUES (?, ?, ?, ?, 0)
         ON CONFLICT(ai_employee_id, skill_key) DO UPDATE SET
         updated_at = CURRENT_TIMESTAMP`,
        [ai_employee_id, skill_key, current_stage, stage_progress],
        function(err) {
          if (err) return reject(err);
          resolve({
            id: this.lastID,
            ai_employee_id,
            skill_key,
            current_stage,
            stage_progress,
            total_practice_count: 0
          });
        }
      );
    });
  }

  /**
   * 根据ID获取修炼路径
   */
  static findById(id) {
    return new Promise((resolve, reject) => {
      const sql = `
        SELECT 
          lp.*,
          sd.skill_name,
          sd.category,
          sd.difficulty,
          sd.description,
          sd.icon
        FROM learning_paths lp
        JOIN skill_definitions sd ON lp.skill_key = sd.skill_key
        WHERE lp.id = ?
      `;

      db.get(sql, [id], (err, row) => {
        if (err) return reject(err);
        if (!row) return resolve(null);
        resolve(this.parseWithSkill(row));
      });
    });
  }

  /**
   * 获取员工的所有修炼路径
   */
  static findByEmployeeId(employeeId) {
    return new Promise((resolve, reject) => {
      const sql = `
        SELECT 
          lp.*,
          sd.skill_name,
          sd.category,
          sd.difficulty,
          sd.description,
          sd.icon
        FROM learning_paths lp
        JOIN skill_definitions sd ON lp.skill_key = sd.skill_key
        WHERE lp.ai_employee_id = ?
        ORDER BY lp.updated_at DESC
      `;

      db.all(sql, [employeeId], (err, rows) => {
        if (err) return reject(err);
        resolve(rows.map(this.parseWithSkill));
      });
    });
  }

  /**
   * 获取员工的单个修炼路径
   */
  static findByEmployeeAndSkill(employeeId, skillKey) {
    return new Promise((resolve, reject) => {
      const sql = `
        SELECT 
          lp.*,
          sd.skill_name,
          sd.category,
          sd.difficulty,
          sd.description,
          sd.icon
        FROM learning_paths lp
        JOIN skill_definitions sd ON lp.skill_key = sd.skill_key
        WHERE lp.ai_employee_id = ? AND lp.skill_key = ?
      `;

      db.get(sql, [employeeId, skillKey], (err, row) => {
        if (err) return reject(err);
        if (!row) return resolve(null);
        resolve(this.parseWithSkill(row));
      });
    });
  }

  /**
   * 更新修炼路径阶段
   */
  static updateStage(id, data) {
    return new Promise((resolve, reject) => {
      const { current_stage, stage_progress } = data;
      
      const fields = ['updated_at = CURRENT_TIMESTAMP'];
      const values = [];

      if (current_stage !== undefined) {
        fields.push('current_stage = ?');
        values.push(current_stage);
      }
      if (stage_progress !== undefined) {
        fields.push('stage_progress = ?');
        values.push(stage_progress);
      }

      values.push(id);

      db.run(
        `UPDATE learning_paths SET ${fields.join(', ')} WHERE id = ?`,
        values,
        function(err) {
          if (err) return reject(err);
          resolve({ id, changed: this.changes > 0 });
        }
      );
    });
  }

  /**
   * 增加练习次数
   */
  static incrementPracticeCount(id) {
    return new Promise((resolve, reject) => {
      db.run(
        `UPDATE learning_paths 
         SET total_practice_count = total_practice_count + 1,
             updated_at = CURRENT_TIMESTAMP
         WHERE id = ?`,
        [id],
        function(err) {
          if (err) return reject(err);
          resolve({ id, changed: this.changes > 0 });
        }
      );
    });
  }

  /**
   * 删除修炼路径
   */
  static delete(id) {
    return new Promise((resolve, reject) => {
      db.run(
        'DELETE FROM learning_paths WHERE id = ?',
        [id],
        function(err) {
          if (err) return reject(err);
          resolve({ id, deleted: this.changes > 0 });
        }
      );
    });
  }

  /**
   * 获取修炼路径统计
   */
  static getStats(employeeId) {
    return new Promise((resolve, reject) => {
      const sql = `
        SELECT 
          COUNT(*) as total_paths,
          COUNT(CASE WHEN current_stage = '拆' THEN 1 END) as stage_拆_count,
          COUNT(CASE WHEN current_stage = '建' THEN 1 END) as stage_建_count,
          COUNT(CASE WHEN current_stage = '推' THEN 1 END) as stage_推_count,
          COUNT(CASE WHEN current_stage = '练' THEN 1 END) as stage_练_count,
          SUM(total_practice_count) as total_practices,
          AVG(stage_progress) as avg_progress
        FROM learning_paths
        WHERE ai_employee_id = ?
      `;

      db.get(sql, [employeeId], (err, row) => {
        if (err) return reject(err);
        resolve(row);
      });
    });
  }

  /**
   * 解析数据库行（包含技能信息）
   */
  static parseWithSkill(row) {
    return {
      id: row.id,
      ai_employee_id: row.ai_employee_id,
      skill_key: row.skill_key,
      current_stage: row.current_stage,
      stage_progress: row.stage_progress,
      total_practice_count: row.total_practice_count,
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

module.exports = LearningPath;
