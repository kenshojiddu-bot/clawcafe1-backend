const db = require('./db');

class Project {
  static create(data) {
    return new Promise((resolve, reject) => {
      const { name, description, owner_id, settings } = data;
      
      db.run(
        `INSERT INTO projects (name, description, owner_id, settings)
         VALUES (?, ?, ?, ?)`,
        [name, description, owner_id, JSON.stringify(settings || {})],
        function(err) {
          if (err) return reject(err);
          resolve({ id: this.lastID, ...data });
        }
      );
    });
  }

  static findAll(filters = {}, page = 1, limit = 20) {
    return new Promise((resolve, reject) => {
      let sql = 'SELECT * FROM projects WHERE 1=1';
      const params = [];
      
      if (filters.status) {
        sql += ' AND status = ?';
        params.push(filters.status);
      }
      if (filters.owner_id) {
        sql += ' AND owner_id = ?';
        params.push(filters.owner_id);
      }
      
      sql += ' ORDER BY created_at DESC LIMIT ? OFFSET ?';
      params.push(limit, (page - 1) * limit);
      
      db.all(sql, params, (err, rows) => {
        if (err) return reject(err);
        resolve(rows.map(row => ({
          ...row,
          settings: JSON.parse(row.settings || '{}')
        })));
      });
    });
  }

  static findById(id) {
    return new Promise((resolve, reject) => {
      db.get('SELECT * FROM projects WHERE id = ?', [id], (err, row) => {
        if (err) return reject(err);
        if (!row) return resolve(null);
        resolve({
          ...row,
          settings: JSON.parse(row.settings || '{}')
        });
      });
    });
  }

  static findByMember(userId, page = 1, limit = 20) {
    return new Promise((resolve, reject) => {
      const sql = `
        SELECT p.* FROM projects p
        INNER JOIN project_members pm ON p.id = pm.project_id
        WHERE pm.user_id = ?
        ORDER BY p.created_at DESC LIMIT ? OFFSET ?
      `;
      db.all(sql, [userId, limit, (page - 1) * limit], (err, rows) => {
        if (err) return reject(err);
        resolve(rows.map(row => ({
          ...row,
          settings: JSON.parse(row.settings || '{}')
        })));
      });
    });
  }

  static update(id, data) {
    return new Promise((resolve, reject) => {
      const fields = [];
      const values = [];
      
      if (data.name !== undefined) { fields.push('name = ?'); values.push(data.name); }
      if (data.description !== undefined) { fields.push('description = ?'); values.push(data.description); }
      if (data.status !== undefined) { fields.push('status = ?'); values.push(data.status); }
      if (data.settings !== undefined) { fields.push('settings = ?'); values.push(JSON.stringify(data.settings)); }
      if (data.owner_id !== undefined) { fields.push('owner_id = ?'); values.push(data.owner_id); }
      if (data.reminder_enabled !== undefined) { fields.push('reminder_enabled = ?'); values.push(data.reminder_enabled); }
      if (data.reminder_interval !== undefined) { fields.push('reminder_interval = ?'); values.push(data.reminder_interval); }
      if (data.reminder_last_check !== undefined) { fields.push('reminder_last_check = ?'); values.push(data.reminder_last_check); }
      if (data.reminder_next_check !== undefined) { fields.push('reminder_next_check = ?'); values.push(data.reminder_next_check); }
      
      fields.push('updated_at = CURRENT_TIMESTAMP');
      values.push(id);
      
      db.run(
        `UPDATE projects SET ${fields.join(', ')} WHERE id = ?`,
        values,
        function(err) {
          if (err) return reject(err);
          resolve({ id, changes: this.changes });
        }
      );
    });
  }

  // Reminder configuration
  static setOwner(id, ownerId) {
    return new Promise((resolve, reject) => {
      db.run(
        'UPDATE projects SET owner_id = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
        [ownerId, id],
        function(err) {
          if (err) return reject(err);
          resolve({ id, owner_id: ownerId, changes: this.changes });
        }
      );
    });
  }

  static configureReminder(id, config) {
    return new Promise((resolve, reject) => {
      const { reminder_enabled, reminder_interval } = config;
      
      // Calculate next check time if enabling
      let reminder_next_check = null;
      if (reminder_enabled && reminder_interval) {
        const nextCheck = new Date();
        nextCheck.setMinutes(nextCheck.getMinutes() + parseInt(reminder_interval));
        reminder_next_check = nextCheck.toISOString();
      }
      
      db.run(
        `UPDATE projects SET 
          reminder_enabled = ?, 
          reminder_interval = ?, 
          reminder_next_check = ?,
          updated_at = CURRENT_TIMESTAMP 
         WHERE id = ?`,
        [reminder_enabled, reminder_interval, reminder_next_check, id],
        function(err) {
          if (err) return reject(err);
          resolve({ 
            id, 
            reminder_enabled, 
            reminder_interval, 
            reminder_next_check,
            changes: this.changes 
          });
        }
      );
    });
  }

  static toggleReminder(id, enabled) {
    return new Promise((resolve, reject) => {
      db.get('SELECT reminder_interval FROM projects WHERE id = ?', [id], (err, row) => {
        if (err) return reject(err);
        if (!row) return resolve(null);
        
        let reminder_next_check = null;
        if (enabled && row.reminder_interval) {
          const nextCheck = new Date();
          nextCheck.setMinutes(nextCheck.getMinutes() + parseInt(row.reminder_interval));
          reminder_next_check = nextCheck.toISOString();
        }
        
        db.run(
          `UPDATE projects SET 
            reminder_enabled = ?, 
            reminder_next_check = ?,
            updated_at = CURRENT_TIMESTAMP 
           WHERE id = ?`,
          [enabled, reminder_next_check, id],
          function(err) {
            if (err) return reject(err);
            resolve({ 
              id, 
              reminder_enabled: enabled, 
              reminder_next_check,
              changes: this.changes 
            });
          }
        );
      });
    });
  }

  // Get projects that need reminder check
  static getProjectsNeedingReminder() {
    return new Promise((resolve, reject) => {
      const now = new Date().toISOString();
      const sql = `
        SELECT * FROM projects 
        WHERE reminder_enabled = TRUE 
          AND (reminder_next_check IS NULL OR reminder_next_check <= ?)
        ORDER BY reminder_next_check ASC
      `;
      db.all(sql, [now], (err, rows) => {
        if (err) return reject(err);
        resolve(rows.map(row => ({
          ...row,
          settings: JSON.parse(row.settings || '{}')
        })));
      });
    });
  }

  // Update reminder check timestamps
  static updateReminderCheck(id) {
    return new Promise((resolve, reject) => {
      db.get('SELECT reminder_interval FROM projects WHERE id = ?', [id], (err, row) => {
        if (err) return reject(err);
        if (!row) return resolve(null);
        
        const now = new Date();
        const nextCheck = new Date();
        if (row.reminder_interval) {
          nextCheck.setMinutes(nextCheck.getMinutes() + parseInt(row.reminder_interval));
        }
        
        db.run(
          `UPDATE projects SET 
            reminder_last_check = ?, 
            reminder_next_check = ?,
            updated_at = CURRENT_TIMESTAMP 
           WHERE id = ?`,
          [now.toISOString(), nextCheck.toISOString(), id],
          function(err) {
            if (err) return reject(err);
            resolve({ 
              id, 
              reminder_last_check: now.toISOString(), 
              reminder_next_check: nextCheck.toISOString(),
              changes: this.changes 
            });
          }
        );
      });
    });
  }

  static delete(id) {
    return new Promise((resolve, reject) => {
      db.run('DELETE FROM projects WHERE id = ?', [id], function(err) {
        if (err) return reject(err);
        resolve({ id, deleted: this.changes > 0 });
      });
    });
  }

  // Members
  static addMember(projectId, data) {
    return new Promise((resolve, reject) => {
      const { user_id, ai_employee_id, role = 'member', permissions } = data;
      db.run(
        'INSERT INTO project_members (project_id, user_id, ai_employee_id, role, permissions) VALUES (?, ?, ?, ?, ?)',
        [projectId, user_id, ai_employee_id, role, JSON.stringify(permissions || {})],
        function(err) {
          if (err) return reject(err);
          resolve({ id: this.lastID, project_id: projectId, ...data });
        }
      );
    });
  }

  static getMembers(projectId) {
    return new Promise((resolve, reject) => {
      const sql = `
        SELECT pm.*, 
          CASE 
            WHEN pm.user_id IS NOT NULL THEN u.username
            WHEN pm.ai_employee_id IS NOT NULL THEN ae.name
          END as member_name,
          CASE 
            WHEN pm.user_id IS NOT NULL THEN u.avatar_url
            WHEN pm.ai_employee_id IS NOT NULL THEN ae.avatar_url
          END as member_avatar,
          CASE 
            WHEN pm.user_id IS NOT NULL THEN 'user'
            WHEN pm.ai_employee_id IS NOT NULL THEN 'ai'
          END as member_type
        FROM project_members pm
        LEFT JOIN users u ON pm.user_id = u.id
        LEFT JOIN ai_employees ae ON pm.ai_employee_id = ae.id
        WHERE pm.project_id = ?
      `;
      db.all(sql, [projectId], (err, rows) => {
        if (err) return reject(err);
        resolve(rows.map(row => ({
          ...row,
          permissions: JSON.parse(row.permissions || '{}')
        })));
      });
    });
  }

  static updateMember(memberId, data) {
    return new Promise((resolve, reject) => {
      const fields = [];
      const values = [];
      
      if (data.role !== undefined) { fields.push('role = ?'); values.push(data.role); }
      if (data.permissions !== undefined) { fields.push('permissions = ?'); values.push(JSON.stringify(data.permissions)); }
      
      values.push(memberId);
      
      db.run(
        `UPDATE project_members SET ${fields.join(', ')} WHERE id = ?`,
        values,
        function(err) {
          if (err) return reject(err);
          resolve({ id: memberId, changes: this.changes });
        }
      );
    });
  }

  static removeMember(memberId) {
    return new Promise((resolve, reject) => {
      db.run('DELETE FROM project_members WHERE id = ?', [memberId], function(err) {
        if (err) return reject(err);
        resolve({ id: memberId, removed: this.changes > 0 });
      });
    });
  }
}

module.exports = Project;
