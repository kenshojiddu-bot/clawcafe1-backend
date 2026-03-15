const db = require('./db');

class RoleTemplate {
  static create(data) {
    return new Promise((resolve, reject) => {
      const {
        role_key, role_name, category,
        default_skills, default_personality, system_prompt, icon, is_default
      } = data;
      
      db.run(
        `INSERT INTO role_templates (role_key, role_name, category, default_skills, default_personality, system_prompt, icon, is_default)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          role_key, role_name, category,
          JSON.stringify(default_skills || []),
          default_personality,
          system_prompt,
          icon,
          is_default ? 1 : 0
        ],
        function(err) {
          if (err) return reject(err);
          resolve({ id: this.lastID, ...data });
        }
      );
    });
  }

  static findAll(filters = {}) {
    return new Promise((resolve, reject) => {
      let sql = 'SELECT * FROM role_templates WHERE 1=1';
      const params = [];
      
      if (filters.category) {
        sql += ' AND category = ?';
        params.push(filters.category);
      }
      if (filters.is_default !== undefined) {
        sql += ' AND is_default = ?';
        params.push(filters.is_default ? 1 : 0);
      }
      
      sql += ' ORDER BY category, role_name';
      
      db.all(sql, params, (err, rows) => {
        if (err) return reject(err);
        resolve(rows.map(row => ({
          ...row,
          default_skills: JSON.parse(row.default_skills || '[]'),
          is_default: !!row.is_default
        })));
      });
    });
  }

  static findById(id) {
    return new Promise((resolve, reject) => {
      db.get('SELECT * FROM role_templates WHERE id = ?', [id], (err, row) => {
        if (err) return reject(err);
        if (!row) return resolve(null);
        resolve({
          ...row,
          default_skills: JSON.parse(row.default_skills || '[]'),
          is_default: !!row.is_default
        });
      });
    });
  }

  static findByRoleKey(role_key) {
    return new Promise((resolve, reject) => {
      db.get('SELECT * FROM role_templates WHERE role_key = ?', [role_key], (err, row) => {
        if (err) return reject(err);
        if (!row) return resolve(null);
        resolve({
          ...row,
          default_skills: JSON.parse(row.default_skills || '[]'),
          is_default: !!row.is_default
        });
      });
    });
  }

  static update(id, data) {
    return new Promise((resolve, reject) => {
      const fields = [];
      const values = [];
      
      if (data.role_key !== undefined) { fields.push('role_key = ?'); values.push(data.role_key); }
      if (data.role_name !== undefined) { fields.push('role_name = ?'); values.push(data.role_name); }
      if (data.category !== undefined) { fields.push('category = ?'); values.push(data.category); }
      if (data.default_skills !== undefined) { fields.push('default_skills = ?'); values.push(JSON.stringify(data.default_skills)); }
      if (data.default_personality !== undefined) { fields.push('default_personality = ?'); values.push(data.default_personality); }
      if (data.system_prompt !== undefined) { fields.push('system_prompt = ?'); values.push(data.system_prompt); }
      if (data.icon !== undefined) { fields.push('icon = ?'); values.push(data.icon); }
      if (data.is_default !== undefined) { fields.push('is_default = ?'); values.push(data.is_default ? 1 : 0); }
      
      fields.push('updated_at = CURRENT_TIMESTAMP');
      values.push(id);
      
      db.run(
        `UPDATE role_templates SET ${fields.join(', ')} WHERE id = ?`,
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
      db.run('DELETE FROM role_templates WHERE id = ? AND is_default = 0', [id], function(err) {
        if (err) return reject(err);
        resolve({ id, deleted: this.changes > 0 });
      });
    });
  }
}

module.exports = RoleTemplate;
