const db = require('../src/models/db');

const migrations = [
  // 1. Users table
  `
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username VARCHAR(50) UNIQUE NOT NULL,
    email VARCHAR(100) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    avatar_url TEXT,
    status VARCHAR(20) DEFAULT 'offline',
    last_seen DATETIME,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );
  `,

  // 2. AI Employees table
  `
  CREATE TABLE IF NOT EXISTS ai_employees (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name VARCHAR(100) NOT NULL,
    avatar_url TEXT,
    role VARCHAR(50) NOT NULL,
    personality TEXT,
    system_prompt TEXT NOT NULL,
    model_config JSON,
    skills JSON,  -- 存储员工技能实例 [{"skill_key": "react_component_design", "level": 3, "status": "active"}]
    status VARCHAR(20) DEFAULT 'active',
    creator_id INTEGER NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (creator_id) REFERENCES users(id) ON DELETE CASCADE
  );
  `,

  // 3. Projects table
  `
  CREATE TABLE IF NOT EXISTS projects (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name VARCHAR(200) NOT NULL,
    description TEXT,
    status VARCHAR(20) DEFAULT 'active',
    owner_id INTEGER NOT NULL,
    settings JSON,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (owner_id) REFERENCES users(id)
  );
  `,

  // 4. Project members table
  `
  CREATE TABLE IF NOT EXISTS project_members (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    project_id INTEGER NOT NULL,
    user_id INTEGER,
    ai_employee_id INTEGER,
    role VARCHAR(20) DEFAULT 'member',
    permissions JSON,
    joined_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (ai_employee_id) REFERENCES ai_employees(id) ON DELETE CASCADE,
    CHECK (user_id IS NOT NULL OR ai_employee_id IS NOT NULL),
    UNIQUE(project_id, user_id, ai_employee_id)
  );
  `,

  // 5. Conversations table
  `
  CREATE TABLE IF NOT EXISTS conversations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    type VARCHAR(20) NOT NULL,
    title VARCHAR(200),
    project_id INTEGER,
    context_window JSON,
    metadata JSON,
    created_by INTEGER NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE SET NULL,
    FOREIGN KEY (created_by) REFERENCES users(id)
  );
  `,

  // 6. Conversation participants table
  `
  CREATE TABLE IF NOT EXISTS conversation_participants (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    conversation_id INTEGER NOT NULL,
    user_id INTEGER,
    ai_employee_id INTEGER,
    role VARCHAR(20) DEFAULT 'member',
    joined_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    last_read_at DATETIME,
    FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (ai_employee_id) REFERENCES ai_employees(id) ON DELETE CASCADE,
    CHECK (user_id IS NOT NULL OR ai_employee_id IS NOT NULL)
  );
  `,

  // 7. Messages table
  `
  CREATE TABLE IF NOT EXISTS messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    conversation_id INTEGER NOT NULL,
    sender_type VARCHAR(20) NOT NULL,
    sender_id INTEGER NOT NULL,
    content_type VARCHAR(20) DEFAULT 'text',
    content TEXT NOT NULL,
    mentions JSON,
    context_refs JSON,
    reply_to INTEGER,
    edited_at DATETIME,
    is_deleted BOOLEAN DEFAULT FALSE,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE,
    FOREIGN KEY (reply_to) REFERENCES messages(id)
  );
  `,

  // 8. Context snippets table
  `
  CREATE TABLE IF NOT EXISTS context_snippets (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    conversation_id INTEGER NOT NULL,
    type VARCHAR(30) NOT NULL,
    title VARCHAR(200),
    content TEXT NOT NULL,
    source_message_ids JSON,
    embedding BLOB,
    created_by INTEGER NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE
  );
  `,

  // 9. Tasks table
  `
  CREATE TABLE IF NOT EXISTS tasks (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    project_id INTEGER NOT NULL,
    title VARCHAR(300) NOT NULL,
    description TEXT,
    status VARCHAR(20) DEFAULT 'todo',
    priority VARCHAR(10) DEFAULT 'medium',
    assignee_type VARCHAR(10),
    assignee_id INTEGER,
    creator_id INTEGER NOT NULL,
    due_date DATETIME,
    completed_at DATETIME,
    conversation_id INTEGER,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE,
    FOREIGN KEY (conversation_id) REFERENCES conversations(id)
  );
  `,

  // 10. Files table
  `
  CREATE TABLE IF NOT EXISTS files (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    project_id INTEGER,
    conversation_id INTEGER,
    uploader_id INTEGER NOT NULL,
    filename VARCHAR(255) NOT NULL,
    original_name VARCHAR(255),
    mime_type VARCHAR(100),
    size INTEGER,
    path TEXT NOT NULL,
    metadata JSON,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE SET NULL,
    FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE SET NULL
  );
  `,

  // 11. Indexes
  `CREATE INDEX IF NOT EXISTS idx_messages_conversation ON messages(conversation_id, created_at);`,
  `CREATE INDEX IF NOT EXISTS idx_messages_sender ON messages(sender_type, sender_id);`,
  `CREATE INDEX IF NOT EXISTS idx_conversation_participants_user ON conversation_participants(user_id);`,
  `CREATE INDEX IF NOT EXISTS idx_conversation_participants_ai ON conversation_participants(ai_employee_id);`,
  `CREATE INDEX IF NOT EXISTS idx_project_members_project ON project_members(project_id);`,
  `CREATE INDEX IF NOT EXISTS idx_tasks_project ON tasks(project_id, status);`,
  `CREATE INDEX IF NOT EXISTS idx_tasks_assignee ON tasks(assignee_type, assignee_id);`,
  `CREATE INDEX IF NOT EXISTS idx_context_snippets_conversation ON context_snippets(conversation_id);`,

  // 12. Role Templates table
  `
  CREATE TABLE IF NOT EXISTS role_templates (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    role_key VARCHAR(50) UNIQUE NOT NULL,
    role_name VARCHAR(100) NOT NULL,
    category VARCHAR(50) NOT NULL,
    default_skills JSON,
    default_personality TEXT,
    system_prompt TEXT,
    icon VARCHAR(10),
    is_default BOOLEAN DEFAULT FALSE,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );
  `,

  `CREATE INDEX IF NOT EXISTS idx_role_templates_category ON role_templates(category);`,

  // 13. Skill Definitions table - 技能定义表（基于一堂课程理念）
  `
  CREATE TABLE IF NOT EXISTS skill_definitions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    skill_key VARCHAR(50) UNIQUE NOT NULL,      -- 唯一标识，如 react_component_design
    skill_name VARCHAR(100) NOT NULL,           -- 显示名称，如 "React组件设计"
    category VARCHAR(50) NOT NULL,              -- 分类：technical/soft/management
    
    -- 三环模型：场景性、独立性（可检验）、复利性（重复）
    work_scenarios TEXT,                        -- 适用场景（JSON数组）
    check_criteria TEXT,                        -- 检验标准（JSON数组）
    is_reusable BOOLEAN DEFAULT TRUE,           -- 是否具有复利性（可重复使用）
    
    difficulty INTEGER DEFAULT 3,               -- 难度 1-5
    
    -- 拆建推练：识别→建模→推广→练习
    steps TEXT,                                 -- 操作步骤（JSON数组）
    methodology TEXT,                           -- 方法论/SOP
    estimated_hours INTEGER DEFAULT 10,         -- 预计学习时长（小时）
    
    -- 关联
    prerequisites TEXT,                         -- 前置技能（JSON数组）
    related_skills TEXT,                        -- 关联技能（JSON数组）
    
    -- 元数据
    description TEXT,                           -- 技能描述
    tags TEXT,                                  -- 标签（JSON数组）
    icon VARCHAR(10),                           -- 图标emoji
    
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );
  `,

  `CREATE INDEX IF NOT EXISTS idx_skill_definitions_category ON skill_definitions(category);`,
  `CREATE INDEX IF NOT EXISTS idx_skill_definitions_key ON skill_definitions(skill_key);`,

  // 14. AI Employee Skills table - 员工技能实例表
  `
  CREATE TABLE IF NOT EXISTS ai_employee_skills (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    ai_employee_id INTEGER NOT NULL,
    skill_key VARCHAR(50) NOT NULL,             -- 关联 skill_definitions
    level INTEGER DEFAULT 1,                    -- 熟练度 1-5
    status VARCHAR(20) DEFAULT 'active',        -- active/learning/paused
    proficiency_score DECIMAL(5,2) DEFAULT 0,   -- 熟练度分数 0-100
    practice_count INTEGER DEFAULT 0,           -- 练习次数（复利性追踪）
    last_practiced_at DATETIME,                 -- 最后练习时间
    notes TEXT,                                 -- 备注
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (ai_employee_id) REFERENCES ai_employees(id) ON DELETE CASCADE,
    FOREIGN KEY (skill_key) REFERENCES skill_definitions(skill_key) ON DELETE CASCADE,
    UNIQUE(ai_employee_id, skill_key)
  );
  `,

  `CREATE INDEX IF NOT EXISTS idx_ai_employee_skills_employee ON ai_employee_skills(ai_employee_id);`,
  `CREATE INDEX IF NOT EXISTS idx_ai_employee_skills_key ON ai_employee_skills(skill_key);`
];

async function runMigrations() {
  console.log('Running database migrations...');
  
  for (let i = 0; i < migrations.length; i++) {
    const migration = migrations[i];
    try {
      await new Promise((resolve, reject) => {
        db.run(migration, (err) => {
          if (err) {
            console.error(`Migration ${i + 1} failed:`, err.message);
            reject(err);
          } else {
            console.log(`Migration ${i + 1} completed`);
            resolve();
          }
        });
      });
    } catch (err) {
      console.error('Migration error:', err);
      process.exit(1);
    }
  }
  
  console.log('All migrations completed successfully!');
}

if (require.main === module) {
  runMigrations().then(() => {
    db.close();
    process.exit(0);
  });
}

module.exports = { runMigrations };
