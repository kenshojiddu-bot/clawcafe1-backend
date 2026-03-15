const db = require('./db');

class Skill {
  /**
   * 创建技能定义
   */
  static create(data) {
    return new Promise((resolve, reject) => {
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
      } = data;

      db.run(
        `INSERT INTO skill_definitions 
         (skill_key, skill_name, category, work_scenarios, check_criteria, is_reusable, 
          difficulty, steps, methodology, estimated_hours, prerequisites, related_skills, 
          description, tags, icon)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          skill_key,
          skill_name,
          category,
          JSON.stringify(work_scenarios || []),
          JSON.stringify(check_criteria || []),
          is_reusable !== false ? 1 : 0,
          difficulty || 3,
          JSON.stringify(steps || []),
          methodology || '',
          estimated_hours || 10,
          JSON.stringify(prerequisites || []),
          JSON.stringify(related_skills || []),
          description || '',
          JSON.stringify(tags || []),
          icon || ''
        ],
        function(err) {
          if (err) return reject(err);
          resolve({ id: this.lastID, ...data });
        }
      );
    });
  }

  /**
   * 获取所有技能定义（支持分类筛选）
   */
  static findAll(filters = {}, page = 1, limit = 50) {
    return new Promise((resolve, reject) => {
      let sql = 'SELECT * FROM skill_definitions WHERE 1=1';
      const params = [];

      if (filters.category) {
        sql += ' AND category = ?';
        params.push(filters.category);
      }
      if (filters.difficulty) {
        sql += ' AND difficulty <= ?';
        params.push(filters.difficulty);
      }
      if (filters.search) {
        sql += ' AND (skill_name LIKE ? OR description LIKE ? OR skill_key LIKE ?)';
        const searchTerm = `%${filters.search}%`;
        params.push(searchTerm, searchTerm, searchTerm);
      }

      sql += ' ORDER BY difficulty ASC, skill_name ASC LIMIT ? OFFSET ?';
      params.push(limit, (page - 1) * limit);

      db.all(sql, params, (err, rows) => {
        if (err) return reject(err);
        resolve(rows.map(this.parse));
      });
    });
  }

  /**
   * 根据 skill_key 获取单个技能
   */
  static findByKey(skillKey) {
    return new Promise((resolve, reject) => {
      db.get(
        'SELECT * FROM skill_definitions WHERE skill_key = ?',
        [skillKey],
        (err, row) => {
          if (err) return reject(err);
          if (!row) return resolve(null);
          resolve(this.parse(row));
        }
      );
    });
  }

  /**
   * 根据 ID 获取技能
   */
  static findById(id) {
    return new Promise((resolve, reject) => {
      db.get(
        'SELECT * FROM skill_definitions WHERE id = ?',
        [id],
        (err, row) => {
          if (err) return reject(err);
          if (!row) return resolve(null);
          resolve(this.parse(row));
        }
      );
    });
  }

  /**
   * 更新技能定义
   */
  static update(skillKey, data) {
    return new Promise((resolve, reject) => {
      const fields = [];
      const values = [];

      if (data.skill_name !== undefined) {
        fields.push('skill_name = ?');
        values.push(data.skill_name);
      }
      if (data.category !== undefined) {
        fields.push('category = ?');
        values.push(data.category);
      }
      if (data.work_scenarios !== undefined) {
        fields.push('work_scenarios = ?');
        values.push(JSON.stringify(data.work_scenarios));
      }
      if (data.check_criteria !== undefined) {
        fields.push('check_criteria = ?');
        values.push(JSON.stringify(data.check_criteria));
      }
      if (data.is_reusable !== undefined) {
        fields.push('is_reusable = ?');
        values.push(data.is_reusable ? 1 : 0);
      }
      if (data.difficulty !== undefined) {
        fields.push('difficulty = ?');
        values.push(data.difficulty);
      }
      if (data.steps !== undefined) {
        fields.push('steps = ?');
        values.push(JSON.stringify(data.steps));
      }
      if (data.methodology !== undefined) {
        fields.push('methodology = ?');
        values.push(data.methodology);
      }
      if (data.estimated_hours !== undefined) {
        fields.push('estimated_hours = ?');
        values.push(data.estimated_hours);
      }
      if (data.prerequisites !== undefined) {
        fields.push('prerequisites = ?');
        values.push(JSON.stringify(data.prerequisites));
      }
      if (data.related_skills !== undefined) {
        fields.push('related_skills = ?');
        values.push(JSON.stringify(data.related_skills));
      }
      if (data.description !== undefined) {
        fields.push('description = ?');
        values.push(data.description);
      }
      if (data.tags !== undefined) {
        fields.push('tags = ?');
        values.push(JSON.stringify(data.tags));
      }
      if (data.icon !== undefined) {
        fields.push('icon = ?');
        values.push(data.icon);
      }

      if (fields.length === 0) {
        return resolve({ skillKey, changed: false });
      }

      fields.push('updated_at = CURRENT_TIMESTAMP');
      values.push(skillKey);

      db.run(
        `UPDATE skill_definitions SET ${fields.join(', ')} WHERE skill_key = ?`,
        values,
        function(err) {
          if (err) return reject(err);
          resolve({ skillKey, changed: this.changes > 0 });
        }
      );
    });
  }

  /**
   * 删除技能定义
   */
  static delete(skillKey) {
    return new Promise((resolve, reject) => {
      db.run(
        'DELETE FROM skill_definitions WHERE skill_key = ?',
        [skillKey],
        function(err) {
          if (err) return reject(err);
          resolve({ skillKey, deleted: this.changes > 0 });
        }
      );
    });
  }

  /**
   * 统计技能数量
   */
  static count(filters = {}) {
    return new Promise((resolve, reject) => {
      let sql = 'SELECT COUNT(*) as count FROM skill_definitions WHERE 1=1';
      const params = [];

      if (filters.category) {
        sql += ' AND category = ?';
        params.push(filters.category);
      }

      db.get(sql, params, (err, row) => {
        if (err) return reject(err);
        resolve(row.count);
      });
    });
  }

  /**
   * 获取所有分类
   */
  static getCategories() {
    return new Promise((resolve, reject) => {
      db.all(
        'SELECT DISTINCT category FROM skill_definitions ORDER BY category',
        [],
        (err, rows) => {
          if (err) return reject(err);
          resolve(rows.map(r => r.category));
        }
      );
    });
  }

  /**
   * 解析数据库行
   */
  static parse(row) {
    return {
      ...row,
      work_scenarios: JSON.parse(row.work_scenarios || '[]'),
      check_criteria: JSON.parse(row.check_criteria || '[]'),
      is_reusable: Boolean(row.is_reusable),
      steps: JSON.parse(row.steps || '[]'),
      prerequisites: JSON.parse(row.prerequisites || '[]'),
      related_skills: JSON.parse(row.related_skills || '[]'),
      tags: JSON.parse(row.tags || '[]')
    };
  }
}

module.exports = Skill;
