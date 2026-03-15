const db = require('./db');

class GeneratedImage {
  static create(data) {
    return new Promise((resolve, reject) => {
      const {
        prompt,
        optimized_prompt,
        image_url,
        local_path,
        style = 'default',
        size = '1024x1024',
        model = 'dall-e-3',
        conversation_id,
        message_id,
        generated_by_type = 'user',
        generated_by_id,
        metadata
      } = data;
      
      db.run(
        `INSERT INTO generated_images 
         (prompt, optimized_prompt, image_url, local_path, style, size, model, 
          conversation_id, message_id, generated_by_type, generated_by_id, metadata)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          prompt, optimized_prompt, image_url, local_path, style, size, model,
          conversation_id, message_id, generated_by_type, generated_by_id,
          JSON.stringify(metadata || {})
        ],
        function(err) {
          if (err) return reject(err);
          resolve({ id: this.lastID, ...data });
        }
      );
    });
  }

  static findAll(options = {}) {
    return new Promise((resolve, reject) => {
      const { conversation_id, limit = 50, offset = 0 } = options;
      let sql = `
        SELECT gi.*,
          CASE 
            WHEN gi.generated_by_type = 'user' THEN u.username
            WHEN gi.generated_by_type = 'ai' THEN ae.name
          END as generated_by_name
        FROM generated_images gi
        LEFT JOIN users u ON gi.generated_by_type = 'user' AND gi.generated_by_id = u.id
        LEFT JOIN ai_employees ae ON gi.generated_by_type = 'ai' AND gi.generated_by_id = ae.id
        WHERE 1=1
      `;
      const params = [];
      
      if (conversation_id) {
        sql += ' AND gi.conversation_id = ?';
        params.push(conversation_id);
      }
      
      sql += ' ORDER BY gi.created_at DESC LIMIT ? OFFSET ?';
      params.push(limit, offset);
      
      db.all(sql, params, (err, rows) => {
        if (err) return reject(err);
        resolve(rows.map(row => ({
          ...row,
          metadata: JSON.parse(row.metadata || '{}')
        })));
      });
    });
  }

  static findById(id) {
    return new Promise((resolve, reject) => {
      const sql = `
        SELECT gi.*,
          CASE 
            WHEN gi.generated_by_type = 'user' THEN u.username
            WHEN gi.generated_by_type = 'ai' THEN ae.name
          END as generated_by_name
        FROM generated_images gi
        LEFT JOIN users u ON gi.generated_by_type = 'user' AND gi.generated_by_id = u.id
        LEFT JOIN ai_employees ae ON gi.generated_by_type = 'ai' AND gi.generated_by_id = ae.id
        WHERE gi.id = ?
      `;
      db.get(sql, [id], (err, row) => {
        if (err) return reject(err);
        if (!row) return resolve(null);
        resolve({
          ...row,
          metadata: JSON.parse(row.metadata || '{}')
        });
      });
    });
  }

  static delete(id) {
    return new Promise((resolve, reject) => {
      db.run('DELETE FROM generated_images WHERE id = ?', [id], function(err) {
        if (err) return reject(err);
        resolve({ id, deleted: this.changes > 0 });
      });
    });
  }

  static updateMessageId(imageId, messageId) {
    return new Promise((resolve, reject) => {
      db.run(
        'UPDATE generated_images SET message_id = ? WHERE id = ?',
        [messageId, imageId],
        function(err) {
          if (err) return reject(err);
          resolve({ id: imageId, message_id: messageId, updated: this.changes > 0 });
        }
      );
    });
  }

  static count(options = {}) {
    return new Promise((resolve, reject) => {
      const { conversation_id } = options;
      let sql = 'SELECT COUNT(*) as count FROM generated_images WHERE 1=1';
      const params = [];
      
      if (conversation_id) {
        sql += ' AND conversation_id = ?';
        params.push(conversation_id);
      }
      
      db.get(sql, params, (err, row) => {
        if (err) return reject(err);
        resolve(row.count);
      });
    });
  }
}

module.exports = GeneratedImage;
