const db = require('./db');

class AIEmployee {
  static create(data) {
    return new Promise((resolve, reject) => {
      const {
        name, avatar_url, role, personality,
        system_prompt, model_config, skills, creator_id
      } = data;
      
      db.run(
        `INSERT INTO ai_employees (name, avatar_url, role, personality, system_prompt, model_config, skills, creator_id)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [name, avatar_url, role, personality, system_prompt, 
         JSON.stringify(model_config || {}), JSON.stringify(skills || []), creator_id],
        function(err) {
          if (err) return reject(err);
          resolve({ id: this.lastID, ...data });
        }
      );
    });
  }

  static findAll(filters = {}, page = 1, limit = 20) {
    return new Promise((resolve, reject) => {
      let sql = 'SELECT * FROM ai_employees WHERE 1=1';
      const params = [];
      
      if (filters.status) {
        sql += ' AND status = ?';
        params.push(filters.status);
      }
      if (filters.creator_id) {
        sql += ' AND creator_id = ?';
        params.push(filters.creator_id);
      }
      if (filters.role) {
        sql += ' AND role = ?';
        params.push(filters.role);
      }
      
      sql += ' ORDER BY created_at DESC LIMIT ? OFFSET ?';
      params.push(limit, (page - 1) * limit);
      
      db.all(sql, params, (err, rows) => {
        if (err) return reject(err);
        resolve(rows.map(row => ({
          ...row,
          model_config: JSON.parse(row.model_config || '{}'),
          skills: JSON.parse(row.skills || '[]')
        })));
      });
    });
  }

  static findById(id) {
    return new Promise((resolve, reject) => {
      db.get('SELECT * FROM ai_employees WHERE id = ?', [id], (err, row) => {
        if (err) return reject(err);
        if (!row) return resolve(null);
        resolve({
          ...row,
          model_config: JSON.parse(row.model_config || '{}'),
          skills: JSON.parse(row.skills || '[]')
        });
      });
    });
  }

  static update(id, data) {
    return new Promise((resolve, reject) => {
      const fields = [];
      const values = [];
      
      if (data.name !== undefined) { fields.push('name = ?'); values.push(data.name); }
      if (data.avatar_url !== undefined) { fields.push('avatar_url = ?'); values.push(data.avatar_url); }
      if (data.role !== undefined) { fields.push('role = ?'); values.push(data.role); }
      if (data.personality !== undefined) { fields.push('personality = ?'); values.push(data.personality); }
      if (data.system_prompt !== undefined) { fields.push('system_prompt = ?'); values.push(data.system_prompt); }
      if (data.model_config !== undefined) { fields.push('model_config = ?'); values.push(JSON.stringify(data.model_config)); }
      if (data.skills !== undefined) { fields.push('skills = ?'); values.push(JSON.stringify(data.skills)); }
      if (data.status !== undefined) { fields.push('status = ?'); values.push(data.status); }
      
      fields.push('updated_at = CURRENT_TIMESTAMP');
      values.push(id);
      
      db.run(
        `UPDATE ai_employees SET ${fields.join(', ')} WHERE id = ?`,
        values,
        function(err) {
          if (err) return reject(err);
          resolve({ id, changes: this.changes });
        }
      );
    });
  }

  static delete(id) {
    return new Promise((resolve, reject) => {
      db.run('DELETE FROM ai_employees WHERE id = ?', [id], function(err) {
        if (err) return reject(err);
        resolve({ id, deleted: this.changes > 0 });
      });
    });
  }

  static count(filters = {}) {
    return new Promise((resolve, reject) => {
      let sql = 'SELECT COUNT(*) as count FROM ai_employees WHERE 1=1';
      const params = [];
      
      if (filters.status) {
        sql += ' AND status = ?';
        params.push(filters.status);
      }
      if (filters.creator_id) {
        sql += ' AND creator_id = ?';
        params.push(filters.creator_id);
      }
      
      db.get(sql, params, (err, row) => {
        if (err) return reject(err);
        resolve(row.count);
      });
    });
  }
}

module.exports = AIEmployee;
