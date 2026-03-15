const db = require('../../src/models/db');

// Seed Data for Learning System Testing
async function seedLearningSystem() {
  console.log('Seeding learning system data...');

  try {
    // 1. 确保有技能定义数据
    await new Promise((resolve, reject) => {
      const sql = `
        INSERT OR IGNORE INTO skill_definitions (skill_key, skill_name, category, difficulty, description, icon)
        VALUES
          ('javascript', 'JavaScript编程', 'technical', 3, 'JavaScript核心语法和编程技巧', '💻'),
          ('react', 'React框架', 'technical', 4, 'React组件开发和状态管理', '⚛️'),
          ('nodejs', 'Node.js后端', 'technical', 4, 'Node.js服务端开发', '🟢'),
          ('database', '数据库设计', 'technical', 3, 'SQL和NoSQL数据库设计', '🗄️'),
          ('api_design', 'API设计', 'technical', 3, 'RESTful API和GraphQL设计', '🔌'),
          ('docker', 'Docker容器化', 'technical', 3, 'Docker容器化部署', '🐳'),
          ('git', 'Git版本控制', 'technical', 2, 'Git代码版本管理', '📝'),
          ('react_component_design', 'React组件设计', 'technical', 4, 'React组件设计与开发', '⚛️')
      `;
      db.run(sql, (err) => {
        if (err) reject(err);
        else resolve();
      });
    });
    console.log('✓ Skill definitions created');

    // 2. 获取第一个AI员工作为测试员工
    const employee = await new Promise((resolve, reject) => {
      db.get('SELECT id FROM ai_employees LIMIT 1', (err, row) => {
        if (err) reject(err);
        else resolve(row);
      });
    });

    if (!employee) {
      console.log('No AI employee found, creating one...');
      // 先创建一个测试用户
      await new Promise((resolve, reject) => {
        db.run(`
          INSERT OR IGNORE INTO users (id, username, email, password_hash)
          VALUES (1, 'testuser', 'test@test.com', 'testhash')
        `, (err) => {
          if (err) reject(err);
          else resolve();
        });
      });

      // 创建测试员工
      await new Promise((resolve, reject) => {
        db.run(`
          INSERT OR IGNORE INTO ai_employees (id, name, role, system_prompt, creator_id)
          VALUES (1, '测试员工-小明', '前端开发工程师', '你是一个前端开发助手', 1)
        `, (err) => {
          if (err) reject(err);
          else resolve();
        });
      });
    }

    const testEmployeeId = employee ? employee.id : 1;
    console.log(`✓ Using employee ID: ${testEmployeeId}`);

    // 3. 创建修炼路径测试数据
    await new Promise((resolve, reject) => {
      const sql = `
        INSERT OR IGNORE INTO learning_paths (ai_employee_id, skill_key, current_stage, stage_progress, total_practice_count)
        VALUES
          (?, 'javascript', '练', 85, 25),
          (?, 'react', '推', 60, 12),
          (?, 'git', '练', 95, 30),
          (?, 'react_component_design', '建', 50, 8)
      `;
      db.run(sql, [testEmployeeId, testEmployeeId, testEmployeeId, testEmployeeId], (err) => {
        if (err) reject(err);
        else resolve();
      });
    });
    console.log('✓ Learning paths created');

    // 4. 创建技能段位测试数据
    await new Promise((resolve, reject) => {
      const sql = `
        INSERT OR IGNORE INTO skill_levels 
        (ai_employee_id, skill_key, current_level, level_name, total_score, practice_count, proficiency_score, project_performance_score, last_calculated_at)
        VALUES
          (?, 'javascript', 'L4', '高级', 75, 25, 80, 70, datetime('now')),
          (?, 'react', 'L3', '中级', 55, 12, 60, 50, datetime('now')),
          (?, 'git', 'L5', '专家', 88, 30, 90, 85, datetime('now')),
          (?, 'react_component_design', 'L2', '初级', 35, 8, 40, 30, datetime('now'))
      `;
      db.run(sql, [testEmployeeId, testEmployeeId, testEmployeeId, testEmployeeId], (err) => {
        if (err) reject(err);
        else resolve();
      });
    });
    console.log('✓ Skill levels created');

    // 5. 创建段位升级历史记录
    await new Promise((resolve, reject) => {
      const sql = `
        INSERT INTO level_up_logs (skill_level_id, old_level, new_level, old_level_name, new_level_name, score_at_upgrade, reason)
        SELECT 
          sl.id,
          'L1',
          'L2',
          '入门',
          '初级',
          25,
          '完成基础语法学习'
        FROM skill_levels sl 
        WHERE sl.ai_employee_id = ? AND sl.skill_key = 'react_component_design'
      `;
      db.run(sql, [testEmployeeId], (err) => {
        if (err) reject(err);
        else resolve();
      });
    });
    console.log('✓ Level up logs created');

    // 验证数据
    const counts = await new Promise((resolve, reject) => {
      db.all(`
        SELECT 'learning_paths' as table_name, COUNT(*) as count FROM learning_paths WHERE ai_employee_id = ?
        UNION ALL
        SELECT 'skill_levels', COUNT(*) FROM skill_levels WHERE ai_employee_id = ?
        UNION ALL
        SELECT 'skill_level_rules', COUNT(*) FROM skill_level_rules
      `, [testEmployeeId, testEmployeeId], (err, rows) => {
        if (err) reject(err);
        else resolve(rows);
      });
    });

    console.log('\n📊 Data verification:');
    counts.forEach(row => {
      console.log(`  ${row.table_name}: ${row.count} records`);
    });

    console.log('\n🎉 Learning system seeded successfully!');
    console.log(`Test employee ID: ${testEmployeeId}`);

  } catch (err) {
    console.error('Seed error:', err);
    process.exit(1);
  }
}

if (require.main === module) {
  seedLearningSystem().then(() => {
    db.close();
    process.exit(0);
  });
}

module.exports = { seedLearningSystem };
