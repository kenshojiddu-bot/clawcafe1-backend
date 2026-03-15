// Agent市场数据库迁移
const db = require('../src/models/db');

// 创建市场表
db.run(`CREATE TABLE IF NOT EXISTS agent_marketplace (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  agent_id INTEGER NOT NULL,
  owner_id INTEGER NOT NULL,
  name TEXT NOT NULL,
  description TEXT,
  price_type TEXT DEFAULT 'free',
  price_amount DECIMAL(10,2),
  tags TEXT,
  skills TEXT,
  rating DECIMAL(2,1) DEFAULT 5.0,
  hire_count INTEGER DEFAULT 0,
  status TEXT DEFAULT 'active',
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT DEFAULT CURRENT_TIMESTAMP
)`);

// 创建交易表
db.run(`CREATE TABLE IF NOT EXISTS agent_transactions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  marketplace_id INTEGER NOT NULL,
  agent_id INTEGER NOT NULL,
  buyer_id INTEGER NOT NULL,
  seller_id INTEGER NOT NULL,
  transaction_type TEXT,
  amount DECIMAL(10,2),
  status TEXT DEFAULT 'completed',
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
)`);

// 创建评价表
db.run(`CREATE TABLE IF NOT EXISTS agent_reviews (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  marketplace_id INTEGER NOT NULL,
  reviewer_id INTEGER NOT NULL,
  rating INTEGER,
  comment TEXT,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
)`);

console.log('Marketplace migration completed');
