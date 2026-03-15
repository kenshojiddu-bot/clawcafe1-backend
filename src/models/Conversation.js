const db = require('./db');

class Conversation {
  static create(data) {
    return new Promise((resolve, reject) => {
      const { type, title, project_id, context_window, metadata, created_by } = data;
      
      db.run(
        `INSERT INTO conversations (type, title, project_id, context_window, metadata, created_by)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [type, title, project_id, JSON.stringify(context_window || {}), JSON.stringify(metadata || {}), created_by],
        function(err) {
          if (err) return reject(err);
          resolve({ id: this.lastID, ...data });
        }
      );
    });
  }

  static findAll(filters = {}, page = 1, limit = 20) {
    return new Promise((resolve, reject) => {
      let sql = 'SELECT * FROM conversations WHERE 1=1';
      const params = [];
      
      if (filters.type) {
        sql += ' AND type = ?';
        params.push(filters.type);
      }
      if (filters.project_id) {
        sql += ' AND project_id = ?';
        params.push(filters.project_id);
      }
      if (filters.created_by) {
        sql += ' AND created_by = ?';
        params.push(filters.created_by);
      }
      
      sql += ' ORDER BY updated_at DESC LIMIT ? OFFSET ?';
      params.push(limit, (page - 1) * limit);
      
      db.all(sql, params, (err, rows) => {
        if (err) return reject(err);
        resolve(rows.map(row => ({
          ...row,
          context_window: JSON.parse(row.context_window || '{}'),
          metadata: JSON.parse(row.metadata || '{}')
        })));
      });
    });
  }

  static findById(id) {
    return new Promise((resolve, reject) => {
      db.get('SELECT * FROM conversations WHERE id = ?', [id], (err, row) => {
        if (err) return reject(err);
        if (!row) return resolve(null);
        resolve({
          ...row,
          context_window: JSON.parse(row.context_window || '{}'),
          metadata: JSON.parse(row.metadata || '{}')
        });
      });
    });
  }

  static findByUser(userId, page = 1, limit = 20) {
    return new Promise((resolve, reject) => {
      const sql = `
        SELECT c.* FROM conversations c
        INNER JOIN conversation_participants cp ON c.id = cp.conversation_id
        WHERE cp.user_id = ?
        ORDER BY c.updated_at DESC LIMIT ? OFFSET ?
      `;
      db.all(sql, [userId, limit, (page - 1) * limit], (err, rows) => {
        if (err) return reject(err);
        resolve(rows.map(row => ({
          ...row,
          context_window: JSON.parse(row.context_window || '{}'),
          metadata: JSON.parse(row.metadata || '{}')
        })));
      });
    });
  }

  static update(id, data) {
    return new Promise((resolve, reject) => {
      const fields = [];
      const values = [];
      
      if (data.title !== undefined) { fields.push('title = ?'); values.push(data.title); }
      if (data.project_id !== undefined) { fields.push('project_id = ?'); values.push(data.project_id); }
      if (data.context_window !== undefined) { fields.push('context_window = ?'); values.push(JSON.stringify(data.context_window)); }
      if (data.metadata !== undefined) { fields.push('metadata = ?'); values.push(JSON.stringify(data.metadata)); }
      
      fields.push('updated_at = CURRENT_TIMESTAMP');
      values.push(id);
      
      db.run(
        `UPDATE conversations SET ${fields.join(', ')} WHERE id = ?`,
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
      db.run('DELETE FROM conversations WHERE id = ?', [id], function(err) {
        if (err) return reject(err);
        resolve({ id, deleted: this.changes > 0 });
      });
    });
  }

  // Participants
  static addParticipant(conversationId, data) {
    return new Promise((resolve, reject) => {
      const { user_id, ai_employee_id, role = 'member' } = data;
      db.run(
        'INSERT INTO conversation_participants (conversation_id, user_id, ai_employee_id, role) VALUES (?, ?, ?, ?)',
        [conversationId, user_id, ai_employee_id, role],
        function(err) {
          if (err) return reject(err);
          resolve({ id: this.lastID, conversation_id: conversationId, ...data });
        }
      );
    });
  }

  static getParticipants(conversationId) {
    return new Promise((resolve, reject) => {
      const sql = `
        SELECT cp.*, 
          CASE 
            WHEN cp.user_id IS NOT NULL THEN u.username
            WHEN cp.ai_employee_id IS NOT NULL THEN ae.name
          END as participant_name,
          CASE 
            WHEN cp.user_id IS NOT NULL THEN 'user'
            WHEN cp.ai_employee_id IS NOT NULL THEN 'ai'
          END as participant_type
        FROM conversation_participants cp
        LEFT JOIN users u ON cp.user_id = u.id
        LEFT JOIN ai_employees ae ON cp.ai_employee_id = ae.id
        WHERE cp.conversation_id = ?
      `;
      db.all(sql, [conversationId], (err, rows) => {
        if (err) return reject(err);
        resolve(rows);
      });
    });
  }

  static removeParticipant(participantId) {
    return new Promise((resolve, reject) => {
      db.run('DELETE FROM conversation_participants WHERE id = ?', [participantId], function(err) {
        if (err) return reject(err);
        resolve({ id: participantId, removed: this.changes > 0 });
      });
    });
  }
}

module.exports = Conversation;
