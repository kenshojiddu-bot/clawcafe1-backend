-- Seed Data for Learning System Testing
-- 创建时间: 2026-03-13
-- 用途: 为前端联调提供测试数据

-- ============================================
-- 1. 确保有测试员工数据
-- ============================================

-- 检查并创建测试员工（如果不存在）
INSERT OR IGNORE INTO ai_employees (id, name, avatar_url, role, personality, system_prompt, model_config, skills, creator_id, status)
VALUES 
  ('emp_test_001', '测试员工-小明', 'https://api.dicebear.com/7.x/avataaars/svg?seed=xiaoming', '前端开发工程师', '活泼开朗，学习能力强', '你是一个前端开发助手', '{}', '[]', 'user_001', 'active'),
  ('emp_test_002', '测试员工-小红', 'https://api.dicebear.com/7.x/avataaars/svg?seed=xiaohong', '后端开发工程师', '细心严谨，善于思考', '你是一个后端开发助手', '{}', '[]', 'user_001', 'active'),
  ('emp_test_003', '测试员工-小刚', 'https://api.dicebear.com/7.x/avataaars/svg?seed=xiaogang', '全栈开发工程师', '全面均衡，解决问题能力强', '你是一个全栈开发助手', '{}', '[]', 'user_001', 'active');

-- ============================================
-- 2. 确保有技能定义数据
-- ============================================

-- 检查并创建技能定义（如果不存在）
INSERT OR IGNORE INTO skill_definitions (skill_key, skill_name, category, difficulty, description, icon)
VALUES
  ('javascript', 'JavaScript编程', '前端开发', 3, 'JavaScript核心语法和编程技巧', '💻'),
  ('react', 'React框架', '前端开发', 4, 'React组件开发和状态管理', '⚛️'),
  ('nodejs', 'Node.js后端', '后端开发', 4, 'Node.js服务端开发', '🟢'),
  ('database', '数据库设计', '后端开发', 3, 'SQL和NoSQL数据库设计', '🗄️'),
  ('api_design', 'API设计', '后端开发', 3, 'RESTful API和GraphQL设计', '🔌'),
  ('docker', 'Docker容器化', 'DevOps', 3, 'Docker容器化部署', '🐳'),
  ('git', 'Git版本控制', '工具技能', 2, 'Git代码版本管理', '📝');

-- ============================================
-- 3. 创建修炼路径测试数据
-- ============================================

-- 删除旧数据（避免冲突）
DELETE FROM learning_activities WHERE path_id IN (
  SELECT id FROM learning_paths WHERE ai_employee_id LIKE 'emp_test_%'
);
DELETE FROM learning_paths WHERE ai_employee_id LIKE 'emp_test_%';

-- 员工1 (小明) - 前端技能修炼路径
INSERT INTO learning_paths (ai_employee_id, skill_key, current_stage, stage_progress, total_practice_count)
VALUES
  ('emp_test_001', 'javascript', '练', 85, 25),
  ('emp_test_001', 'react', '推', 60, 12),
  ('emp_test_001', 'git', '练', 95, 30);

-- 员工2 (小红) - 后端技能修炼路径
INSERT INTO learning_paths (ai_employee_id, skill_key, current_stage, stage_progress, total_practice_count)
VALUES
  ('emp_test_002', 'nodejs', '建', 45, 8),
  ('emp_test_002', 'database', '拆', 20, 3),
  ('emp_test_002', 'api_design', '推', 70, 15),
  ('emp_test_002', 'docker', '拆', 10, 1);

-- 员工3 (小刚) - 全栈技能修炼路径
INSERT INTO learning_paths (ai_employee_id, skill_key, current_stage, stage_progress, total_practice_count)
VALUES
  ('emp_test_003', 'javascript', '练', 90, 35),
  ('emp_test_003', 'react', '建', 50, 10),
  ('emp_test_003', 'nodejs', '推', 75, 20),
  ('emp_test_003', 'database', '建', 55, 12),
  ('emp_test_003', 'docker', '建', 40, 6);

-- ============================================
-- 4. 创建学习活动记录
-- ============================================

-- 获取刚插入的path_id并创建活动记录
-- 员工1 - JavaScript活动记录
INSERT INTO learning_activities (path_id, stage, activity_type, description, metadata)
SELECT 
  lp.id,
  '拆',
  'study',
  '阅读JavaScript高级程序设计',
  '{"duration_minutes": 60, "resource": "书籍"}'
FROM learning_paths lp 
WHERE lp.ai_employee_id = 'emp_test_001' AND lp.skill_key = 'javascript';

INSERT INTO learning_activities (path_id, stage, activity_type, description, metadata)
SELECT 
  lp.id,
  '建',
  'practice',
  '完成闭包练习题10道',
  '{"score": 9, "total_questions": 10}'
FROM learning_paths lp 
WHERE lp.ai_employee_id = 'emp_test_001' AND lp.skill_key = 'javascript';

INSERT INTO learning_activities (path_id, stage, activity_type, description, metadata)
SELECT 
  lp.id,
  '推',
  'project',
  '实现Promise polyfill',
  '{"lines_of_code": 150, "test_coverage": 95}'
FROM learning_paths lp 
WHERE lp.ai_employee_id = 'emp_test_001' AND lp.skill_key = 'javascript';

INSERT INTO learning_activities (path_id, stage, activity_type, description, metadata)
SELECT 
  lp.id,
  '练',
  'practice',
  '重构项目中的异步代码',
  '{"files_changed": 8, "improvement": "代码可读性提升"}'
FROM learning_paths lp 
WHERE lp.ai_employee_id = 'emp_test_001' AND lp.skill_key = 'javascript';

-- 员工2 - Node.js活动记录
INSERT INTO learning_activities (path_id, stage, activity_type, description, metadata)
SELECT 
  lp.id,
  '拆',
  'study',
  '学习Express框架基础',
  '{"duration_minutes": 90, "resource": "官方文档"}'
FROM learning_paths lp 
WHERE lp.ai_employee_id = 'emp_test_002' AND lp.skill_key = 'nodejs';

INSERT INTO learning_activities (path_id, stage, activity_type, description, metadata)
SELECT 
  lp.id,
  '建',
  'practice',
  '搭建RESTful API服务',
  '{"endpoints": 5, "middleware_count": 3}'
FROM learning_paths lp 
WHERE lp.ai_employee_id = 'emp_test_002' AND lp.skill_key = 'nodejs';

-- 员工3 - React活动记录
INSERT INTO learning_activities (path_id, stage, activity_type, description, metadata)
SELECT 
  lp.id,
  '拆',
  'study',
  '学习React Hooks原理',
  '{"duration_minutes": 120, "resource": "React源码分析"}'
FROM learning_paths lp 
WHERE lp.ai_employee_id = 'emp_test_003' AND lp.skill_key = 'react';

INSERT INTO learning_activities (path_id, stage, activity_type, description, metadata)
SELECT 
  lp.id,
  '建',
  'project',
  '开发Todo List应用',
  '{"features": ["添加", "删除", "编辑", "筛选"], "tech_stack": ["React", "Redux"]}'
FROM learning_paths lp 
WHERE lp.ai_employee_id = 'emp_test_003' AND lp.skill_key = 'react';

-- ============================================
-- 5. 创建技能段位测试数据
-- ============================================

-- 删除旧数据（避免冲突）
DELETE FROM level_up_logs WHERE skill_level_id IN (
  SELECT id FROM skill_levels WHERE ai_employee_id LIKE 'emp_test_%'
);
DELETE FROM skill_levels WHERE ai_employee_id LIKE 'emp_test_%';

-- 员工1 (小明) - 前端技能段位
INSERT INTO skill_levels (ai_employee_id, skill_key, current_level, level_name, total_score, practice_count, proficiency_score, project_performance_score, last_calculated_at)
VALUES
  ('emp_test_001', 'javascript', 'L4', '高级', 75, 25, 80, 70, datetime('now')),
  ('emp_test_001', 'react', 'L3', '中级', 55, 12, 60, 50, datetime('now')),
  ('emp_test_001', 'git', 'L5', '专家', 88, 30, 90, 85, datetime('now'));

-- 员工2 (小红) - 后端技能段位
INSERT INTO skill_levels (ai_employee_id, skill_key, current_level, level_name, total_score, practice_count, proficiency_score, project_performance_score, last_calculated_at)
VALUES
  ('emp_test_002', 'nodejs', 'L2', '初级', 35, 8, 40, 30, datetime('now')),
  ('emp_test_002', 'database', 'L1', '入门', 15, 3, 20, 10, datetime('now')),
  ('emp_test_002', 'api_design', 'L4', '高级', 72, 15, 75, 65, datetime('now')),
  ('emp_test_002', 'docker', 'L1', '入门', 8, 1, 10, 5, datetime('now'));

-- 员工3 (小刚) - 全栈技能段位
INSERT INTO skill_levels (ai_employee_id, skill_key, current_level, level_name, total_score, practice_count, proficiency_score, project_performance_score, last_calculated_at)
VALUES
  ('emp_test_003', 'javascript', 'L5', '专家', 85, 35, 88, 80, datetime('now')),
  ('emp_test_003', 'react', 'L3', '中级', 52, 10, 55, 45, datetime('now')),
  ('emp_test_003', 'nodejs', 'L4', '高级', 78, 20, 82, 75, datetime('now')),
  ('emp_test_003', 'database', 'L3', '中级', 58, 12, 62, 55, datetime('now')),
  ('emp_test_003', 'docker', 'L2', '初级', 32, 6, 35, 25, datetime('now'));

-- ============================================
-- 6. 创建段位升级历史记录
-- ============================================

-- 员工1 - JavaScript升级历史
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
WHERE sl.ai_employee_id = 'emp_test_001' AND sl.skill_key = 'javascript';

INSERT INTO level_up_logs (skill_level_id, old_level, new_level, old_level_name, new_level_name, score_at_upgrade, reason)
SELECT 
  sl.id,
  'L2',
  'L3',
  '初级',
  '中级',
  45,
  '独立完成多个项目'
FROM skill_levels sl 
WHERE sl.ai_employee_id = 'emp_test_001' AND sl.skill_key = 'javascript';

INSERT INTO level_up_logs (skill_level_id, old_level, new_level, old_level_name, new_level_name, score_at_upgrade, reason)
SELECT 
  sl.id,
  'L3',
  'L4',
  '中级',
  '高级',
  68,
  '深入理解原型链和异步编程'
FROM skill_levels sl 
WHERE sl.ai_employee_id = 'emp_test_001' AND sl.skill_key = 'javascript';

-- 员工3 - JavaScript升级历史（更多升级记录）
INSERT INTO level_up_logs (skill_level_id, old_level, new_level, old_level_name, new_level_name, score_at_upgrade, reason)
SELECT 
  sl.id,
  'L4',
  'L5',
  '高级',
  '专家',
  82,
  '编写技术博客，指导团队成员'
FROM skill_levels sl 
WHERE sl.ai_employee_id = 'emp_test_003' AND sl.skill_key = 'javascript';

-- ============================================
-- Seed Data Insertion Completed
-- ============================================

-- 验证数据插入结果
SELECT '修炼路径数量' as metric, COUNT(*) as count FROM learning_paths WHERE ai_employee_id LIKE 'emp_test_%'
UNION ALL
SELECT '学习活动数量', COUNT(*) FROM learning_activities WHERE path_id IN (SELECT id FROM learning_paths WHERE ai_employee_id LIKE 'emp_test_%')
UNION ALL
SELECT '技能段位数量', COUNT(*) FROM skill_levels WHERE ai_employee_id LIKE 'emp_test_%'
UNION ALL
SELECT '升级记录数量', COUNT(*) FROM level_up_logs WHERE skill_level_id IN (SELECT id FROM skill_levels WHERE ai_employee_id LIKE 'emp_test_%');
