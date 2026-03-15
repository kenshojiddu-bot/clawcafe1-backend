-- v0.2.0 Database Migration - Reminder System and Mentions
-- Run this after the initial migration

-- ============================================
-- 1. Add reminder fields to projects table
-- ============================================

-- Add owner_id column for AI employee (project group owner)
ALTER TABLE projects ADD COLUMN owner_id VARCHAR(36);

-- Add reminder enabled flag
ALTER TABLE projects ADD COLUMN reminder_enabled BOOLEAN DEFAULT FALSE;

-- Add reminder interval (in minutes: 3, 5, 10, 30)
ALTER TABLE projects ADD COLUMN reminder_interval INT;

-- Add last check timestamp
ALTER TABLE projects ADD COLUMN reminder_last_check DATETIME;

-- Add next check timestamp
ALTER TABLE projects ADD COLUMN reminder_next_check DATETIME;

-- ============================================
-- 2. Create reminder_logs table
-- ============================================

CREATE TABLE IF NOT EXISTS reminder_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  project_id INTEGER NOT NULL,
  owner_id VARCHAR(36) NOT NULL,
  check_time DATETIME DEFAULT CURRENT_TIMESTAMP,
  project_status VARCHAR(50),
  findings TEXT,
  actions_taken TEXT,
  resolved BOOLEAN DEFAULT FALSE,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
);

-- Create index for reminder_logs
CREATE INDEX IF NOT EXISTS idx_reminder_logs_project ON reminder_logs(project_id, check_time);
CREATE INDEX IF NOT EXISTS idx_reminder_logs_owner ON reminder_logs(owner_id);

-- ============================================
-- 3. Add mentions field to messages table
-- ============================================

-- Add mentions column (JSON array of AI employee IDs)
ALTER TABLE messages ADD COLUMN mentions JSON;

-- Create index for mentions
CREATE INDEX IF NOT EXISTS idx_messages_mentions ON messages(mentions);

-- ============================================
-- 4. Migration completed
-- ============================================

-- Note: SQLite doesn't support multiple ALTER TABLE operations in a transaction
-- If any step fails, you may need to run them individually
