const db = require('../src/models/db');

// Week1 Migration - 修炼路径系统和段位系统
const learningSystemMigrations = [
  // 1. 修炼路径表 (learning_paths)
  `
  CREATE TABLE IF NOT EXISTS learning_paths (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    ai_employee_id INTEGER NOT NULL,
    skill_key VARCHAR(100) NOT NULL,
    current_stage VARCHAR(20) DEFAULT '拆' CHECK (current_stage IN ('拆', '建', '推', '练')),
    stage_progress INTEGER DEFAULT 0 CHECK (stage_progress >= 0 AND stage_progress <= 100),
    total_practice_count INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (ai_employee_id) REFERENCES ai_employees(id) ON DELETE CASCADE,
    FOREIGN KEY (skill_key) REFERENCES skill_definitions(skill_key) ON DELETE CASCADE,
    UNIQUE(ai_employee_id, skill_key)
  );
  `,
  `CREATE INDEX IF NOT EXISTS idx_learning_paths_employee ON learning_paths(ai_employee_id);`,
  `CREATE INDEX IF NOT EXISTS idx_learning_paths_skill ON learning_paths(skill_key);`,
  `CREATE INDEX IF NOT EXISTS idx_learning_paths_stage ON learning_paths(current_stage);`,

  // 2. 学习活动记录表 (learning_activities)
  `
  CREATE TABLE IF NOT EXISTS learning_activities (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    path_id INTEGER NOT NULL,
    stage VARCHAR(20) NOT NULL CHECK (stage IN ('拆', '建', '推', '练')),
    activity_type VARCHAR(50) NOT NULL,
    description TEXT,
    metadata JSON,
    completed_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (path_id) REFERENCES learning_paths(id) ON DELETE CASCADE
  );
  `,
  `CREATE INDEX IF NOT EXISTS idx_learning_activities_path ON learning_activities(path_id);`,
  `CREATE INDEX IF NOT EXISTS idx_learning_activities_stage ON learning_activities(stage);`,
  `CREATE INDEX IF NOT EXISTS idx_learning_activities_completed ON learning_activities(completed_at);`,

  // 3. 技能段位表 (skill_levels)
  `
  CREATE TABLE IF NOT EXISTS skill_levels (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    ai_employee_id INTEGER NOT NULL,
    skill_key VARCHAR(100) NOT NULL,
    current_level VARCHAR(10) DEFAULT 'L1' CHECK (current_level IN ('L1', 'L2', 'L3', 'L4', 'L5', 'L6')),
    level_name VARCHAR(20) DEFAULT '入门',
    total_score INTEGER DEFAULT 0 CHECK (total_score >= 0 AND total_score <= 100),
    practice_count INTEGER DEFAULT 0,
    proficiency_score INTEGER DEFAULT 0 CHECK (proficiency_score >= 0 AND proficiency_score <= 100),
    project_performance_score INTEGER DEFAULT 0 CHECK (project_performance_score >= 0 AND project_performance_score <= 100),
    last_calculated_at DATETIME,
    level_up_history JSON DEFAULT '[]',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (ai_employee_id) REFERENCES ai_employees(id) ON DELETE CASCADE,
    FOREIGN KEY (skill_key) REFERENCES skill_definitions(skill_key) ON DELETE CASCADE,
    UNIQUE(ai_employee_id, skill_key)
  );
  `,
  `CREATE INDEX IF NOT EXISTS idx_skill_levels_employee ON skill_levels(ai_employee_id);`,
  `CREATE INDEX IF NOT EXISTS idx_skill_levels_skill ON skill_levels(skill_key);`,
  `CREATE INDEX IF NOT EXISTS idx_skill_levels_level ON skill_levels(current_level);`,

  // 4. 段位升级记录表 (level_up_logs)
  `
  CREATE TABLE IF NOT EXISTS level_up_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    skill_level_id INTEGER NOT NULL,
    old_level VARCHAR(10) NOT NULL,
    new_level VARCHAR(10) NOT NULL,
    old_level_name VARCHAR(20) NOT NULL,
    new_level_name VARCHAR(20) NOT NULL,
    score_at_upgrade INTEGER NOT NULL,
    reason TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (skill_level_id) REFERENCES skill_levels(id) ON DELETE CASCADE
  );
  `,
  `CREATE INDEX IF NOT EXISTS idx_level_up_logs_skill_level ON level_up_logs(skill_level_id);`,
  `CREATE INDEX IF NOT EXISTS idx_level_up_logs_created ON level_up_logs(created_at);`,

  // 5. 段位规则配置表 (skill_level_rules)
  `
  CREATE TABLE IF NOT EXISTS skill_level_rules (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    level_key VARCHAR(10) NOT NULL UNIQUE,
    level_name VARCHAR(20) NOT NULL,
    min_score INTEGER NOT NULL,
    max_score INTEGER NOT NULL,
    min_practice_count INTEGER DEFAULT 0,
    min_proficiency_score INTEGER DEFAULT 0,
    description TEXT,
    benefits TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );
  `
];

// 插入默认段位规则
const insertLevelRules = `
  INSERT OR IGNORE INTO skill_level_rules (level_key, level_name, min_score, max_score, min_practice_count, min_proficiency_score, description, benefits) VALUES
  ('L1', '入门', 0, 20, 0, 0, '刚开始学习该技能', '可以参与基础任务'),
  ('L2', '初级', 21, 40, 5, 20, '掌握了基础概念和简单操作', '可以独立完成简单任务'),
  ('L3', '中级', 41, 60, 15, 40, '能够熟练运用技能解决常见问题', '可以指导新人'),
  ('L4', '高级', 61, 80, 30, 60, '精通技能，能处理复杂场景', '可以负责核心模块'),
  ('L5', '专家', 81, 95, 50, 80, '在领域内具有权威性', '可以制定技术规范'),
  ('L6', '大师', 96, 100, 80, 95, '技能达到炉火纯青的境界', '可以开创方法论');
`;

async function runLearningSystemMigrations() {
  console.log('Running learning system migrations...');
  
  for (let i = 0; i < learningSystemMigrations.length; i++) {
    const migration = learningSystemMigrations[i];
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
  
  // 插入段位规则
  await new Promise((resolve, reject) => {
    db.run(insertLevelRules, (err) => {
      if (err) {
        console.error('Insert level rules failed:', err.message);
        reject(err);
      } else {
        console.log('Level rules inserted successfully');
        resolve();
      }
    });
  });
  
  console.log('All learning system migrations completed successfully!');
}

if (require.main === module) {
  runLearningSystemMigrations().then(() => {
    db.close();
    process.exit(0);
  });
}

module.exports = { runLearningSystemMigrations };
