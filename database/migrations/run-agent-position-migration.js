/**
 * Agent Position Migration Runner
 * 运行数据库迁移以创建agent_positions表
 */

const db = require('../../src/models/db');
const { migration } = require('./001_agent_positions');

async function runMigration() {
  console.log('Running agent_positions migration...\n');

  const statements = migration.split(';').filter(s => s.trim());

  for (let i = 0; i < statements.length; i++) {
    const statement = statements[i].trim();
    if (!statement) continue;

    try {
      await new Promise((resolve, reject) => {
        db.run(statement + ';', (err) => {
          if (err) {
            console.error(`❌ Statement ${i + 1} failed:`, err.message);
            reject(err);
          } else {
            console.log(`✅ Statement ${i + 1} executed successfully`);
            resolve();
          }
        });
      });
    } catch (err) {
      console.error('Migration failed:', err);
      process.exit(1);
    }
  }

  console.log('\n✅ Migration completed successfully!');
  console.log('Table agent_positions is ready.');
  
  db.close();
  process.exit(0);
}

runMigration();
