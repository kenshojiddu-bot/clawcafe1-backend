const db = require('./db');

class Task {
  static create(data) {
    return new Promise((resolve, reject) => {
      const {
        title, description, assignee_id, creator_id,
        priority = 'medium', status = 'pending'
      } = data;
      
      db.run(
        `INSERT INTO tasks (title, description, assignee_id, creator_id, priority, status, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, datetime('now'), datetime('now'))`,
        [title, description, assignee_id, creator_id, priority, status],
        function(err) {
          if (err) return reject(err);
          resolve({ 
            id: this.lastID, 
            title, 
            description, 
            assignee_id, 
            creator_id, 
            priority, 
            status,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString()
          });
        }
      );
    });
  }

  static findAll(filters = {}, page = 1, limit = 20) {
    return new Promise((resolve, reject) => {
      let sql = 'SELECT * FROM tasks WHERE 1=1';
      const params = [];
      
      if (filters.status) {
        sql += ' AND status = ?';
        params.push(filters.status);
      }
      if (filters.assignee_id) {
        sql += ' AND assignee_id = ?';
        params.push(filters.assignee_id);
      }
      if (filters.creator_id) {
        sql += ' AND creator_id = ?';
        params.push(filters.creator_id);
      }
      
      sql += ' ORDER BY created_at DESC LIMIT ? OFFSET ?';
      params.push(limit, (page - 1) * limit);
      
      db.all(sql, params, (err, rows) => {
        if (err) return reject(err);
        resolve(rows);
      });
    });
  }

  static findById(id) {
    return new Promise((resolve, reject) => {
      db.get('SELECT * FROM tasks WHERE id = ?', [id], (err, row) => {
        if (err) return reject(err);
        resolve(row);
      });
    });
  }

  static update(id, data) {
    return new Promise((resolve, reject) => {
      const fields = [];
      const values = [];
      
      Object.keys(data).forEach(key => {
        if (data[key] !== undefined) {
          fields.push(`${key} = ?`);
          values.push(data[key]);
        }
      });
      
      fields.push('updated_at = datetime("now")');
      values.push(id);
      
      db.run(
        `UPDATE tasks SET ${fields.join(', ')} WHERE id = ?`,
        values,
        function(err) {
          if (err) return reject(err);
          resolve({ id, ...data });
        }
      );
    });
  }

  static delete(id) {
    return new Promise((resolve, reject) => {
      db.run('DELETE FROM tasks WHERE id = ?', [id], function(err) {
        if (err) return reject(err);
        resolve({ id });
      });
    });
  }
}

module.exports = Task;
