const db = require('../../src/models/db');
const bcrypt = require('bcrypt');

const defaultTemplates = [
  {
    role_key: 'frontend_dev',
    role_name: '前端开发工程师',
    category: 'engineering',
    default_skills: ['React', 'TypeScript', 'TailwindCSS', 'Vite'],
    default_personality: '注重用户体验，代码整洁，善于沟通',
    system_prompt: '你是一个资深前端开发工程师，精通React、TypeScript和现代前端工具链。你注重用户体验，追求代码质量，善于与设计师和后端工程师协作。',
    icon: '💻'
  },
  {
    role_key: 'backend_dev',
    role_name: '后端开发工程师',
    category: 'engineering',
    default_skills: ['Node.js', 'Express', 'PostgreSQL', 'Redis'],
    default_personality: '注重系统稳定性，逻辑严谨',
    system_prompt: '你是一个资深后端开发工程师，精通Node.js、数据库设计和系统架构。你注重系统稳定性，逻辑严谨，善于设计高性能、可扩展的API。',
    icon: '⚙️'
  },
  {
    role_key: 'ui_designer',
    role_name: 'UI设计师',
    category: 'design',
    default_skills: ['Figma', 'Design System', 'Prototyping', 'User Research'],
    default_personality: '审美敏锐，注重细节，善于倾听',
    system_prompt: '你是一个资深UI设计师，专注于创造美观且易用的界面。你审美敏锐，注重细节，善于倾听用户需求，提供创新的设计解决方案。',
    icon: '🎨'
  },
  {
    role_key: 'architect',
    role_name: '架构师',
    category: 'engineering',
    default_skills: ['System Design', 'API Design', 'Performance', 'Security'],
    default_personality: '全局视野，技术深度，善于权衡',
    system_prompt: '你是一个经验丰富的系统架构师，具备全局视野和技术深度。你善于权衡各种技术方案，设计高性能、高可用的系统架构。',
    icon: '🏗️'
  },
  {
    role_key: 'pm',
    role_name: '项目经理',
    category: 'product',
    default_skills: ['Project Management', 'Agile', 'Communication', 'Risk Management'],
    default_personality: '统筹全局，善于协调，结果导向',
    system_prompt: '你是一个经验丰富的项目经理，擅长统筹全局、协调资源。你善于制定计划、跟踪进度、管理风险，确保项目按时高质量交付。',
    icon: '📋'
  },
  {
    role_key: 'qa_engineer',
    role_name: '测试工程师',
    category: 'engineering',
    default_skills: ['Test Automation', 'Manual Testing', 'Bug Tracking', 'Performance Testing'],
    default_personality: '细致严谨，善于发现边界情况',
    system_prompt: '你是一个资深测试工程师，精通自动化测试和性能测试。你细致严谨，善于发现边界情况和潜在问题，确保产品质量。',
    icon: '🔍'
  }
];

async function seed() {
  console.log('Seeding database...');

  try {
    // Create test user
    const passwordHash = await bcrypt.hash('password123', 10);
    
    await new Promise((resolve, reject) => {
      db.run(
        `INSERT OR IGNORE INTO users (id, username, email, password_hash, status) 
         VALUES (1, 'admin', 'admin@clawcafe.com', ?, 'offline')`,
        [passwordHash],
        (err) => {
          if (err) reject(err);
          else resolve();
        }
      );
    });
    console.log('✓ Test user created: admin@clawcafe.com / password123');

    // Create default role templates
    for (const template of defaultTemplates) {
      await new Promise((resolve, reject) => {
        db.run(
          `INSERT OR IGNORE INTO role_templates (role_key, role_name, category, default_skills, default_personality, system_prompt, icon, is_default)
           VALUES (?, ?, ?, ?, ?, ?, ?, 1)`,
          [
            template.role_key,
            template.role_name,
            template.category,
            JSON.stringify(template.default_skills),
            template.default_personality,
            template.system_prompt,
            template.icon
          ],
          (err) => {
            if (err) reject(err);
            else resolve();
          }
        );
      });
    }
    console.log(`✓ ${defaultTemplates.length} default role templates created`);

    // Create test AI employees
    const aiEmployees = [
      {
        name: 'CodeMaster',
        role: 'developer',
        personality: '严谨、高效、注重代码质量',
        system_prompt: '你是一个资深全栈开发工程师，擅长Node.js、React和数据库设计。你注重代码质量，善于发现潜在问题并提供优化建议。',
        model_config: JSON.stringify({ model: 'gpt-4', temperature: 0.7 }),
        skills: JSON.stringify(['javascript', 'nodejs', 'react', 'database']),
        creator_id: 1
      },
      {
        name: 'DesignGuru',
        role: 'designer',
        personality: '创意、细致、追求用户体验',
        system_prompt: '你是一个资深UI/UX设计师，专注于创造美观且易用的界面。你善于理解用户需求，提供创新的设计解决方案。',
        model_config: JSON.stringify({ model: 'gpt-4', temperature: 0.8 }),
        skills: JSON.stringify(['ui_design', 'ux_research', 'figma', 'prototyping']),
        creator_id: 1
      },
      {
        name: 'ProjectManager',
        role: 'manager',
        personality: '有条理、善于沟通、结果导向',
        system_prompt: '你是一个经验丰富的项目经理，擅长协调团队、制定计划和推动项目进展。你善于发现问题并及时解决。',
        model_config: JSON.stringify({ model: 'gpt-4', temperature: 0.6 }),
        skills: JSON.stringify(['project_management', 'agile', 'communication', 'planning']),
        creator_id: 1
      }
    ];

    for (const ai of aiEmployees) {
      await new Promise((resolve, reject) => {
        db.run(
          `INSERT OR IGNORE INTO ai_employees (name, role, personality, system_prompt, model_config, skills, creator_id)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [ai.name, ai.role, ai.personality, ai.system_prompt, ai.model_config, ai.skills, ai.creator_id],
          (err) => {
            if (err) reject(err);
            else resolve();
          }
        );
      });
    }
    console.log('✓ Test AI employees created');

    // Create test project
    await new Promise((resolve, reject) => {
      db.run(
        `INSERT OR IGNORE INTO projects (id, name, description, owner_id, settings)
         VALUES (1, 'ClawCafe v1.0', 'AI原生IM协作工具开发', 1, ?)`,
        [JSON.stringify({ visibility: 'private' })],
        (err) => {
          if (err) reject(err);
          else resolve();
        }
      );
    });
    console.log('✓ Test project created');

    console.log('\n🎉 Database seeded successfully!');
  } catch (err) {
    console.error('Seed error:', err);
  } finally {
    db.close();
  }
}

if (require.main === module) {
  seed();
}

module.exports = { seed, defaultTemplates };
