const db = require('./db');

class Message {
  static create(data) {
    return new Promise((resolve, reject) => {
      const {
        conversation_id, sender_type, sender_id,
        content_type = 'text', content, mentions, context_refs, reply_to
      } = data;
      
      db.run(
        `INSERT INTO messages (conversation_id, sender_type, sender_id, content_type, content, mentions, context_refs, reply_to)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [conversation_id, sender_type, sender_id, content_type, content,
         JSON.stringify(mentions || []), JSON.stringify(context_refs || []), reply_to],
        function(err) {
          if (err) return reject(err);
          resolve({ id: this.lastID, ...data });
        }
      );
    });
  }

  static findByConversation(conversationId, options = {}) {
    return new Promise((resolve, reject) => {
      const { beforeId, limit = 50 } = options;
      let sql = `
        SELECT m.*,
          CASE 
            WHEN m.sender_type = 'user' THEN u.username
            WHEN m.sender_type = 'ai' THEN ae.name
          END as sender_name
        FROM messages m
        LEFT JOIN users u ON m.sender_type = 'user' AND m.sender_id = u.id
        LEFT JOIN ai_employees ae ON m.sender_type = 'ai' AND m.sender_id = ae.id
        WHERE m.conversation_id = ? AND m.is_deleted = FALSE
      `;
      const params = [conversationId];
      
      if (beforeId) {
        sql += ' AND m.id < ?';
        params.push(beforeId);
      }
      
      sql += ' ORDER BY m.created_at DESC LIMIT ?';
      params.push(limit);
      
      db.all(sql, params, (err, rows) => {
        if (err) return reject(err);
        resolve(rows.map(row => ({
          ...row,
          mentions: JSON.parse(row.mentions || '[]'),
          context_refs: JSON.parse(row.context_refs || '[]')
        })).reverse());
      });
    });
  }

  static findById(id) {
    return new Promise((resolve, reject) => {
      const sql = `
        SELECT m.*,
          CASE 
            WHEN m.sender_type = 'user' THEN u.username
            WHEN m.sender_type = 'ai' THEN ae.name
          END as sender_name
        FROM messages m
        LEFT JOIN users u ON m.sender_type = 'user' AND m.sender_id = u.id
        LEFT JOIN ai_employees ae ON m.sender_type = 'ai' AND m.sender_id = ae.id
        WHERE m.id = ?
      `;
      db.get(sql, [id], (err, row) => {
        if (err) return reject(err);
        if (!row) return resolve(null);
        resolve({
          ...row,
          mentions: JSON.parse(row.mentions || '[]'),
          context_refs: JSON.parse(row.context_refs || '[]')
        });
      });
    });
  }

  static update(id, data) {
    return new Promise((resolve, reject) => {
      const fields = [];
      const values = [];
      
      if (data.content !== undefined) { fields.push('content = ?'); values.push(data.content); }
      if (data.mentions !== undefined) { fields.push('mentions = ?'); values.push(JSON.stringify(data.mentions)); }
      if (data.context_refs !== undefined) { fields.push('context_refs = ?'); values.push(JSON.stringify(data.context_refs)); }
      
      fields.push('edited_at = CURRENT_TIMESTAMP');
      values.push(id);
      
      db.run(
        `UPDATE messages SET ${fields.join(', ')} WHERE id = ?`,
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
      db.run('UPDATE messages SET is_deleted = TRUE WHERE id = ?', [id], function(err) {
        if (err) return reject(err);
        resolve({ id, deleted: this.changes > 0 });
      });
    });
  }

  static markAsRead(conversationId, userId) {
    return new Promise((resolve, reject) => {
      db.run(
        'UPDATE conversation_participants SET last_read_at = CURRENT_TIMESTAMP WHERE conversation_id = ? AND user_id = ?',
        [conversationId, userId],
        function(err) {
          if (err) return reject(err);
          resolve({ conversationId, userId, updated: this.changes > 0 });
        }
      );
    });
  }
}

module.exports = Message;
