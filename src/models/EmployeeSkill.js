const db = require('./db');

class EmployeeSkill {
  /**
   * 为员工添加技能
   */
  static create(employeeId, data) {
    return new Promise((resolve, reject) => {
      const {
        skill_key,
        level = 1,
        status = 'active',
        proficiency_score = 0,
        notes = ''
      } = data;

      db.run(
        `INSERT INTO ai_employee_skills 
         (ai_employee_id, skill_key, level, status, proficiency_score, practice_count, notes)
         VALUES (?, ?, ?, ?, ?, 0, ?)
         ON CONFLICT(ai_employee_id, skill_key) DO UPDATE SET
         level = excluded.level,
         status = excluded.status,
         proficiency_score = excluded.proficiency_score,
         notes = excluded.notes,
         updated_at = CURRENT_TIMESTAMP`,
        [employeeId, skill_key, level, status, proficiency_score, notes],
        function(err) {
          if (err) return reject(err);
          resolve({
            ai_employee_id: employeeId,
            skill_key,
            level,
            status,
            proficiency_score,
            practice_count: 0,
            notes
          });
        }
      );
    });
  }

  /**
   * 获取员工的所有技能（包含技能定义详情）
   */
  static findByEmployeeId(employeeId) {
    return new Promise((resolve, reject) => {
      const sql = `
        SELECT 
          aes.*,
          sd.skill_name,
          sd.category,
          sd.difficulty,
          sd.description,
          sd.icon,
          sd.work_scenarios,
          sd.check_criteria,
          sd.methodology
        FROM ai_employee_skills aes
        JOIN skill_definitions sd ON aes.skill_key = sd.skill_key
        WHERE aes.ai_employee_id = ?
        ORDER BY sd.difficulty ASC, sd.skill_name ASC
      `;

      db.all(sql, [employeeId], (err, rows) => {
        if (err) return reject(err);
        resolve(rows.map(this.parseWithDefinition));
      });
    });
  }

  /**
   * 获取员工的单个技能
   */
  static findByEmployeeAndSkill(employeeId, skillKey) {
    return new Promise((resolve, reject) => {
      const sql = `
        SELECT 
          aes.*,
          sd.skill_name,
          sd.category,
          sd.difficulty,
          sd.description,
          sd.icon,
          sd.work_scenarios,
          sd.check_criteria,
          sd.methodology
        FROM ai_employee_skills aes
        JOIN skill_definitions sd ON aes.skill_key = sd.skill_key
        WHERE aes.ai_employee_id = ? AND aes.skill_key = ?
      `;

      db.get(sql, [employeeId, skillKey], (err, row) => {
        if (err) return reject(err);
        if (!row) return resolve(null);
        resolve(this.parseWithDefinition(row));
      });
    });
  }

  /**
   * 更新员工技能
   */
  static update(employeeId, skillKey, data) {
    return new Promise((resolve, reject) => {
      const fields = [];
      const values = [];

      if (data.level !== undefined) {
        fields.push('level = ?');
        values.push(data.level);
      }
      if (data.status !== undefined) {
        fields.push('status = ?');
        values.push(data.status);
      }
      if (data.proficiency_score !== undefined) {
        fields.push('proficiency_score = ?');
        values.push(data.proficiency_score);
      }
      if (data.notes !== undefined) {
        fields.push('notes = ?');
        values.push(data.notes);
      }
      if (data.practice_count !== undefined) {
        fields.push('practice_count = ?');
        values.push(data.practice_count);
      }
      if (data.last_practiced_at !== undefined) {
        fields.push('last_practiced_at = ?');
        values.push(data.last_practiced_at);
      }

      if (fields.length === 0) {
        return resolve({ ai_employee_id: employeeId, skill_key: skillKey, changed: false });
      }

      fields.push('updated_at = CURRENT_TIMESTAMP');
      values.push(employeeId, skillKey);

      db.run(
        `UPDATE ai_employee_skills SET ${fields.join(', ')} WHERE ai_employee_id = ? AND skill_key = ?`,
        values,
        function(err) {
          if (err) return reject(err);
          resolve({
            ai_employee_id: employeeId,
            skill_key: skillKey,
            changed: this.changes > 0
          });
        }
      );
    });
  }

  /**
   * 删除员工技能
   */
  static delete(employeeId, skillKey) {
    return new Promise((resolve, reject) => {
      db.run(
        'DELETE FROM ai_employee_skills WHERE ai_employee_id = ? AND skill_key = ?',
        [employeeId, skillKey],
        function(err) {
          if (err) return reject(err);
          resolve({
            ai_employee_id: employeeId,
            skill_key: skillKey,
            deleted: this.changes > 0
          });
        }
      );
    });
  }

  /**
   * 批量更新员工技能（替换所有技能）
   */
  static replaceAll(employeeId, skills) {
    return new Promise(async (resolve, reject) => {
      try {
        // 先删除所有现有技能
        await new Promise((res, rej) => {
          db.run(
            'DELETE FROM ai_employee_skills WHERE ai_employee_id = ?',
            [employeeId],
            function(err) {
              if (err) return rej(err);
              res();
            }
          );
        });

        // 添加新技能
        const results = [];
        for (const skill of skills) {
          const result = await this.create(employeeId, skill);
          results.push(result);
        }

        resolve(results);
      } catch (err) {
        reject(err);
      }
    });
  }

  /**
   * 记录练习次数
   */
  static incrementPractice(employeeId, skillKey) {
    return new Promise((resolve, reject) => {
      db.run(
        `UPDATE ai_employee_skills 
         SET practice_count = practice_count + 1, 
             last_practiced_at = CURRENT_TIMESTAMP,
             updated_at = CURRENT_TIMESTAMP
         WHERE ai_employee_id = ? AND skill_key = ?`,
        [employeeId, skillKey],
        function(err) {
          if (err) return reject(err);
          resolve({
            ai_employee_id: employeeId,
            skill_key: skillKey,
            changed: this.changes > 0
          });
        }
      );
    });
  }

  /**
   * 获取员工技能统计
   */
  static getStats(employeeId) {
    return new Promise((resolve, reject) => {
      const sql = `
        SELECT 
          COUNT(*) as total_skills,
          AVG(level) as avg_level,
          SUM(practice_count) as total_practice,
          COUNT(CASE WHEN status = 'active' THEN 1 END) as active_count,
          COUNT(CASE WHEN status = 'learning' THEN 1 END) as learning_count,
          COUNT(CASE WHEN status = 'paused' THEN 1 END) as paused_count,
          sd.category
        FROM ai_employee_skills aes
        JOIN skill_definitions sd ON aes.skill_key = sd.skill_key
        WHERE aes.ai_employee_id = ?
        GROUP BY sd.category
      `;

      db.all(sql, [employeeId], (err, rows) => {
        if (err) return reject(err);
        resolve(rows);
      });
    });
  }

  /**
   * 解析数据库行（包含技能定义）
   */
  static parseWithDefinition(row) {
    return {
      ai_employee_id: row.ai_employee_id,
      skill_key: row.skill_key,
      level: row.level,
      status: row.status,
      proficiency_score: row.proficiency_score,
      practice_count: row.practice_count,
      last_practiced_at: row.last_practiced_at,
      notes: row.notes,
      created_at: row.created_at,
      updated_at: row.updated_at,
      skill: {
        skill_name: row.skill_name,
        category: row.category,
        difficulty: row.difficulty,
        description: row.description,
        icon: row.icon,
        work_scenarios: JSON.parse(row.work_scenarios || '[]'),
        check_criteria: JSON.parse(row.check_criteria || '[]'),
        methodology: row.methodology
      }
    };
  }
}

module.exports = EmployeeSkill;
