// 创建 tasks 表
const db = require('../../src/models/db');

db.run(`CREATE TABLE IF NOT EXISTS tasks (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  description TEXT,
  assignee_id INTEGER,
  creator_id INTEGER NOT NULL,
  priority TEXT DEFAULT 'medium',
  status TEXT DEFAULT 'pending',
  openclaw_session_id TEXT,
  result TEXT,
  completed_at TEXT,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT DEFAULT CURRENT_TIMESTAMP
)`, (err) => {
  if (err) {
    console.error('Create tasks table error:', err);
  } else {
    console.log('Tasks table created or already exists');
  }
});
