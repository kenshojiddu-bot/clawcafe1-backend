const db = require('./db');
const bcrypt = require('bcrypt');

class User {
  static create(data) {
    return new Promise(async (resolve, reject) => {
      try {
        const { username, email, password, avatar_url } = data;
        const password_hash = await bcrypt.hash(password, 10);
        
        db.run(
          `INSERT INTO users (username, email, password_hash, avatar_url)
           VALUES (?, ?, ?, ?)`,
          [username, email, password_hash, avatar_url],
          function(err) {
            if (err) return reject(err);
            resolve({ id: this.lastID, username, email, avatar_url });
          }
        );
      } catch (err) {
        reject(err);
      }
    });
  }

  static findByEmail(email) {
    return new Promise((resolve, reject) => {
      db.get('SELECT * FROM users WHERE email = ?', [email], (err, row) => {
        if (err) return reject(err);
        resolve(row || null);
      });
    });
  }

  static findById(id) {
    return new Promise((resolve, reject) => {
      db.get('SELECT id, username, email, avatar_url, status, last_seen, created_at FROM users WHERE id = ?', [id], (err, row) => {
        if (err) return reject(err);
        resolve(row || null);
      });
    });
  }

  static updateStatus(id, status) {
    return new Promise((resolve, reject) => {
      const updates = { status };
      if (status === 'offline') {
        updates.last_seen = new Date().toISOString();
      }
      
      const fields = Object.keys(updates).map(key => `${key} = ?`).join(', ');
      const values = [...Object.values(updates), id];
      
      db.run(
        `UPDATE users SET ${fields} WHERE id = ?`,
        values,
        function(err) {
          if (err) return reject(err);
          resolve({ id, status });
        }
      );
    });
  }

  static async verifyPassword(user, password) {
    return bcrypt.compare(password, user.password_hash);
  }
}

module.exports = User;
