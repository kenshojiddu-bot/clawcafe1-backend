const db = require('./db');

class LearningActivity {
  /**
   * 创建学习活动记录
   */
  static create(data) {
    return new Promise((resolve, reject) => {
      const {
        path_id,
        stage,
        activity_type,
        description,
        metadata
      } = data;

      db.run(
        `INSERT INTO learning_activities 
         (path_id, stage, activity_type, description, metadata)
         VALUES (?, ?, ?, ?, ?)`,
        [path_id, stage, activity_type, description, metadata ? JSON.stringify(metadata) : null],
        function(err) {
          if (err) return reject(err);
          resolve({
            id: this.lastID,
            path_id,
            stage,
            activity_type,
            description,
            metadata,
            completed_at: new Date().toISOString()
          });
        }
      );
    });
  }

  /**
   * 根据ID获取活动记录
   */
  static findById(id) {
    return new Promise((resolve, reject) => {
      const sql = `
        SELECT 
          la.*,
          lp.ai_employee_id,
          lp.skill_key,
          sd.skill_name
        FROM learning_activities la
        JOIN learning_paths lp ON la.path_id = lp.id
        JOIN skill_definitions sd ON lp.skill_key = sd.skill_key
        WHERE la.id = ?
      `;

      db.get(sql, [id], (err, row) => {
        if (err) return reject(err);
        if (!row) return resolve(null);
        resolve(this.parse(row));
      });
    });
  }

  /**
   * 获取路径的所有活动记录
   */
  static findByPathId(pathId, options = {}) {
    return new Promise((resolve, reject) => {
      const { stage, limit = 50, offset = 0 } = options;
      
      let sql = `
        SELECT 
          la.*,
          lp.ai_employee_id,
          lp.skill_key,
          sd.skill_name
        FROM learning_activities la
        JOIN learning_paths lp ON la.path_id = lp.id
        JOIN skill_definitions sd ON lp.skill_key = sd.skill_key
        WHERE la.path_id = ?
      `;
      const params = [pathId];

      if (stage) {
        sql += ' AND la.stage = ?';
        params.push(stage);
      }

      sql += ' ORDER BY la.completed_at DESC LIMIT ? OFFSET ?';
      params.push(limit, offset);

      db.all(sql, params, (err, rows) => {
        if (err) return reject(err);
        resolve(rows.map(this.parse));
      });
    });
  }

  /**
   * 获取员工的所有活动记录
   */
  static findByEmployeeId(employeeId, options = {}) {
    return new Promise((resolve, reject) => {
      const { limit = 50, offset = 0 } = options;
      
      const sql = `
        SELECT 
          la.*,
          lp.ai_employee_id,
          lp.skill_key,
          sd.skill_name
        FROM learning_activities la
        JOIN learning_paths lp ON la.path_id = lp.id
        JOIN skill_definitions sd ON lp.skill_key = sd.skill_key
        WHERE lp.ai_employee_id = ?
        ORDER BY la.completed_at DESC
        LIMIT ? OFFSET ?
      `;

      db.all(sql, [employeeId, limit, offset], (err, rows) => {
        if (err) return reject(err);
        resolve(rows.map(this.parse));
      });
    });
  }

  /**
   * 获取路径的活动统计
   */
  static getStatsByPathId(pathId) {
    return new Promise((resolve, reject) => {
      const sql = `
        SELECT 
          COUNT(*) as total_activities,
          COUNT(CASE WHEN stage = '拆' THEN 1 END) as stage_拆_count,
          COUNT(CASE WHEN stage = '建' THEN 1 END) as stage_建_count,
          COUNT(CASE WHEN stage = '推' THEN 1 END) as stage_推_count,
          COUNT(CASE WHEN stage = '练' THEN 1 END) as stage_练_count,
          activity_type,
          COUNT(*) as type_count
        FROM learning_activities
        WHERE path_id = ?
        GROUP BY activity_type
      `;

      db.all(sql, [pathId], (err, rows) => {
        if (err) return reject(err);
        
        // 重新组织数据
        const stats = {
          total: 0,
          by_stage: { '拆': 0, '建': 0, '推': 0, '练': 0 },
          by_type: {}
        };

        rows.forEach(row => {
          stats.total = row.total_activities;
          stats.by_stage['拆'] = row.stage_拆_count;
          stats.by_stage['建'] = row.stage_建_count;
          stats.by_stage['推'] = row.stage_推_count;
          stats.by_stage['练'] = row.stage_练_count;
          stats.by_type[row.activity_type] = row.type_count;
        });

        resolve(stats);
      });
    });
  }

  /**
   * 删除活动记录
   */
  static delete(id) {
    return new Promise((resolve, reject) => {
      db.run(
        'DELETE FROM learning_activities WHERE id = ?',
        [id],
        function(err) {
          if (err) return reject(err);
          resolve({ id, deleted: this.changes > 0 });
        }
      );
    });
  }

  /**
   * 解析数据库行
   */
  static parse(row) {
    return {
      id: row.id,
      path_id: row.path_id,
      stage: row.stage,
      activity_type: row.activity_type,
      description: row.description,
      metadata: row.metadata ? JSON.parse(row.metadata) : null,
      completed_at: row.completed_at,
      ai_employee_id: row.ai_employee_id,
      skill_key: row.skill_key,
      skill_name: row.skill_name
    };
  }
}

module.exports = LearningActivity;
