const db = require('./db');

class ReminderLog {
  static create(data) {
    return new Promise((resolve, reject) => {
      const {
        project_id, owner_id, project_status,
        findings, actions_taken, resolved = false
      } = data;
      
      db.run(
        `INSERT INTO reminder_logs (project_id, owner_id, project_status, findings, actions_taken, resolved)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [project_id, owner_id, project_status, findings, actions_taken, resolved],
        function(err) {
          if (err) return reject(err);
          resolve({ id: this.lastID, ...data });
        }
      );
    });
  }

  static findByProject(projectId, options = {}) {
    return new Promise((resolve, reject) => {
      const { limit = 50, offset = 0 } = options;
      const sql = `
        SELECT rl.*, p.name as project_name
        FROM reminder_logs rl
        LEFT JOIN projects p ON rl.project_id = p.id
        WHERE rl.project_id = ?
        ORDER BY rl.check_time DESC
        LIMIT ? OFFSET ?
      `;
      db.all(sql, [projectId, limit, offset], (err, rows) => {
        if (err) return reject(err);
        resolve(rows);
      });
    });
  }

  static findByOwner(ownerId, options = {}) {
    return new Promise((resolve, reject) => {
      const { limit = 50, offset = 0 } = options;
      const sql = `
        SELECT rl.*, p.name as project_name
        FROM reminder_logs rl
        LEFT JOIN projects p ON rl.project_id = p.id
        WHERE rl.owner_id = ?
        ORDER BY rl.check_time DESC
        LIMIT ? OFFSET ?
      `;
      db.all(sql, [ownerId, limit, offset], (err, rows) => {
        if (err) return reject(err);
        resolve(rows);
      });
    });
  }

  static findById(id) {
    return new Promise((resolve, reject) => {
      const sql = `
        SELECT rl.*, p.name as project_name
        FROM reminder_logs rl
        LEFT JOIN projects p ON rl.project_id = p.id
        WHERE rl.id = ?
      `;
      db.get(sql, [id], (err, row) => {
        if (err) return reject(err);
        resolve(row);
      });
    });
  }

  static update(id, data) {
    return new Promise((resolve, reject) => {
      const fields = [];
      const values = [];
      
      if (data.findings !== undefined) { fields.push('findings = ?'); values.push(data.findings); }
      if (data.actions_taken !== undefined) { fields.push('actions_taken = ?'); values.push(data.actions_taken); }
      if (data.resolved !== undefined) { fields.push('resolved = ?'); values.push(data.resolved); }
      
      values.push(id);
      
      db.run(
        `UPDATE reminder_logs SET ${fields.join(', ')} WHERE id = ?`,
        values,
        function(err) {
          if (err) return reject(err);
          resolve({ id, changes: this.changes });
        }
      );
    });
  }

  static markResolved(id) {
    return new Promise((resolve, reject) => {
      db.run(
        'UPDATE reminder_logs SET resolved = TRUE WHERE id = ?',
        [id],
        function(err) {
          if (err) return reject(err);
          resolve({ id, resolved: true, changes: this.changes });
        }
      );
    });
  }

  static deleteByProject(projectId) {
    return new Promise((resolve, reject) => {
      db.run('DELETE FROM reminder_logs WHERE project_id = ?', [projectId], function(err) {
        if (err) return reject(err);
        resolve({ project_id: projectId, deleted: this.changes });
      });
    });
  }
}

module.exports = ReminderLog;
