const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const http = require('http');

const config = require('./config');
const { initWebSocket } = require('./websocket');
const { initCronJobs } = require('./services/cronService');

// Routes
const authRoutes = require('./routes/auth');
const aiEmployeeRoutes = require('./routes/aiEmployees');
const conversationRoutes = require('./routes/conversations');
const projectRoutes = require('./routes/projects');
const messageRoutes = require('./routes/messages');
const roleTemplateRoutes = require('./routes/roleTemplates');
const skillRoutes = require('./routes/skills');
const employeeSkillRoutes = require('./routes/employeeSkills');
const learningPathRoutes = require('./routes/learningPaths');
const skillLevelRoutes = require('./routes/skillLevels');
const agentPositionRoutes = require('./routes/agentPositions');
const taskRoutes = require('./routes/tasks');
const imageRoutes = require('./routes/images');

const app = express();
const server = http.createServer(app);

// Middleware
app.use(helmet());
app.use(cors({
  origin: ['http://localhost:5173', 'http://127.0.0.1:5173'],
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));
app.use(morgan('dev'));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// API Routes
app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/ai-employees', aiEmployeeRoutes);
app.use('/api/v1/conversations', conversationRoutes);
app.use('/api/v1/projects', projectRoutes);
app.use('/api/v1/messages', messageRoutes);
app.use('/api/v1/role-templates', roleTemplateRoutes);
app.use('/api/v1/skills', skillRoutes);
app.use('/api/v1/employees', employeeSkillRoutes);
app.use('/api/v1/employees', learningPathRoutes);
app.use('/api/v1/employees', skillLevelRoutes);
app.use('/api/v1/agents', agentPositionRoutes);
app.use('/api/v1/tasks', taskRoutes);
app.use('/api/v1/images', imageRoutes);

// Skill level rules endpoint (mounted separately for /api/v1/skill-levels/rules)
app.get('/api/v1/skill-levels/rules', async (req, res) => {
  const levelRules = {
    L1: { name: '入门', min: 0, max: 20 },
    L2: { name: '初级', min: 21, max: 40 },
    L3: { name: '中级', min: 41, max: 60 },
    L4: { name: '高级', min: 61, max: 80 },
    L5: { name: '专家', min: 81, max: 95 },
    L6: { name: '大师', min: 96, max: 100 }
  };
  
  res.json({
    success: true,
    data: {
      rules: levelRules,
      calculation: {
        formula: '练习次数*5 + 熟练度*10 + 项目表现*20',
        description: '基于练习次数、熟练度评分和项目表现计算总分数',
        example: {
          practice_count: 5,
          proficiency: 3,
          project_performance: 2,
          score: '5*5 + 3*10 + 2*20 = 25 + 30 + 40 = 95',
          level: 'L5 (专家)'
        }
      }
    }
  });
});

// Error handler
app.use((err, req, res, next) => {
  const timestamp = new Date().toISOString();
  const errorId = Math.random().toString(36).substring(2, 10);
  
  // Log error details
  console.error(`[${timestamp}] [ERROR:${errorId}]`, {
    message: err.message,
    stack: err.stack,
    path: req.path,
    method: req.method,
    body: req.body,
    query: req.query,
    userId: req.user?.userId || 'anonymous'
  });
  
  // Determine status code
  const statusCode = err.statusCode || err.status || 500;
  
  // Send unified error response
  res.status(statusCode).json({
    success: false,
    error: {
      code: err.code || 'INTERNAL_ERROR',
      message: process.env.NODE_ENV === 'production' 
        ? 'Internal server error' 
        : err.message,
      errorId: errorId,
      timestamp: timestamp,
      ...(process.env.NODE_ENV !== 'production' && { stack: err.stack })
    }
  });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({ 
    success: false,
    error: {
      code: 'NOT_FOUND',
      message: `Route ${req.method} ${req.path} not found`,
      timestamp: new Date().toISOString()
    }
  });
});

// Initialize WebSocket
initWebSocket(server);

// Initialize Cron Jobs
initCronJobs();

// Start server
const PORT = config.port;
server.listen(PORT, () => {
  console.log(`🚀 ClawCafe Server running on port ${PORT}`);
  console.log(`📡 WebSocket server ready`);
  console.log(`⏰ Cron jobs initialized`);
});

module.exports = { app, server };
