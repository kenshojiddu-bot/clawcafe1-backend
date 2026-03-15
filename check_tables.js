const db = require('./src/models/db');

db.all("SELECT name FROM sqlite_master WHERE type='table'", (err, rows) => {
  if (err) {
    console.error(err);
    process.exit(1);
  } else {
    console.log('Tables:');
    rows.forEach(row => console.log('  - ' + row.name));
    
    // Check role_templates count
    db.get("SELECT COUNT(*) as count FROM role_templates", (err, row) => {
      if (err) console.error('role_templates error:', err);
      else console.log('\nRole templates count:', row.count);
      
      // Check skill_definitions
      db.get("SELECT COUNT(*) as count FROM skill_definitions", (err, row) => {
        if (err) console.error('skill_definitions error:', err);
        else console.log('Skill definitions count:', row.count);
        
        // Check ai_employee_skills
        db.get("SELECT COUNT(*) as count FROM ai_employee_skills", (err, row) => {
          if (err) console.error('ai_employee_skills error:', err);
          else console.log('AI employee skills count:', row.count);
          
          db.close();
        });
      });
    });
  }
});
