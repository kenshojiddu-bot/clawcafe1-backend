# ClawCafe Backend

AI原生IM协作工具后端服务

## 技术栈

- Node.js + Express
- SQLite (数据库)
- Socket.io (实时通信)
- node-cron (定时任务)

## 快速开始

### 安装依赖

```bash
npm install
```

### 数据库迁移

```bash
npm run migrate
```

### 种子数据

```bash
npm run seed
```

### 启动开发服务器

```bash
npm run dev
```

### 生产环境启动

```bash
npm start
```

## API 文档

### 基础信息

- Base URL: `http://localhost:3000/api/v1`
- 认证方式: JWT Bearer Token

### 认证接口

| 方法 | 路径 | 描述 |
|------|------|------|
| POST | `/api/v1/auth/register` | 用户注册 |
| POST | `/api/v1/auth/login` | 用户登录 |
| GET | `/api/v1/auth/me` | 获取当前用户 |

### AI员工管理

| 方法 | 路径 | 描述 |
|------|------|------|
| POST | `/api/v1/ai-employees` | 创建AI员工 |
| GET | `/api/v1/ai-employees` | 获取AI员工列表 |
| GET | `/api/v1/ai-employees/:id` | 获取AI员工详情 |
| PUT | `/api/v1/ai-employees/:id` | 更新AI员工 |
| DELETE | `/api/v1/ai-employees/:id` | 删除AI员工 |

### 会话管理

| 方法 | 路径 | 描述 |
|------|------|------|
| POST | `/api/v1/conversations` | 创建会话 |
| GET | `/api/v1/conversations` | 获取会话列表 |
| GET | `/api/v1/conversations/:id` | 获取会话详情 |
| PUT | `/api/v1/conversations/:id` | 更新会话 |
| DELETE | `/api/v1/conversations/:id` | 删除会话 |
| POST | `/api/v1/conversations/:id/participants` | 添加参与者 |
| DELETE | `/api/v1/conversations/:id/participants/:participantId` | 移除参与者 |

### 消息管理

| 方法 | 路径 | 描述 |
|------|------|------|
| GET | `/api/v1/conversations/:id/messages` | 获取消息历史 |
| POST | `/api/v1/conversations/:id/messages` | 发送消息 |

### 项目管理

| 方法 | 路径 | 描述 |
|------|------|------|
| POST | `/api/v1/projects` | 创建项目 |
| GET | `/api/v1/projects` | 获取项目列表 |
| GET | `/api/v1/projects/:id` | 获取项目详情 |
| PUT | `/api/v1/projects/:id` | 更新项目 |
| DELETE | `/api/v1/projects/:id` | 删除项目 |
| POST | `/api/v1/projects/:id/members` | 添加成员 |
| PUT | `/api/v1/projects/:id/members/:memberId` | 更新成员角色 |
| DELETE | `/api/v1/projects/:id/members/:memberId` | 移除成员 |

## WebSocket 事件

### 连接认证

```javascript
socket.emit('auth', { token: 'your_jwt_token' });
socket.on('auth:result', (data) => {
  // { success: true, userId: 1 }
});
```

### 会话事件

```javascript
// 加入会话
socket.emit('conversation:join', { conversationId: 1 });
socket.on('conversation:joined', (data) => {
  // { conversationId: 1 }
});

// 离开会话
socket.emit('conversation:leave', { conversationId: 1 });
```

### 消息事件

```javascript
// 发送消息
socket.emit('message:send', {
  conversationId: 1,
  content: 'Hello!',
  contentType: 'text',
  clientId: 'uuid-for-dedup'
});

// 接收消息
socket.on('message:new', (data) => {
  // { conversationId, senderType, senderId, content, ... }
});

// 正在输入
socket.emit('typing:start', { conversationId: 1 });
socket.emit('typing:stop', { conversationId: 1 });
socket.on('typing', (data) => {
  // { conversationId, userId, isTyping }
});
```

### 用户状态

```javascript
socket.on('user:status', (data) => {
  // { userId, status, lastSeen }
});

socket.emit('user:set_status', { status: 'away' });
```

## 项目结构

```
clawcafe-backend/
├── src/
│   ├── config/          # 配置文件
│   ├── controllers/     # 控制器
│   ├── middleware/      # 中间件
│   ├── models/          # 数据模型
│   ├── routes/          # 路由定义
│   ├── services/        # 业务逻辑
│   ├── utils/           # 工具函数
│   ├── websocket/       # WebSocket处理
│   └── index.js         # 入口文件
├── database/
│   ├── migrations/      # 数据库迁移
│   └── seeds/           # 种子数据
├── .env                 # 环境变量
└── package.json
```

## 默认测试账号

- 邮箱: `admin@clawcafe.com`
- 密码: `password123`
