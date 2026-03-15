# Agent Position Sync - WebSocket Extension

## 概述
本文档描述了ClawCafe后端WebSocket扩展，用于支持Agent位置同步功能。

## 数据模型

### AgentPosition
```javascript
{
  agentId: string,      // Agent唯一标识
  x: number,            // X坐标 (0-100)
  y: number,            // Y坐标 (0-100)
  zone: string,         // 区域: 'office' | 'lounge' | 'chat'
  status: string,       // 状态: 'idle' | 'working' | 'chatting'
  updatedAt: timestamp  // 最后更新时间
}
```

## WebSocket事件

### 客户端 -> 服务器

| 事件 | 描述 | 数据 |
|------|------|------|
| `agent:position:update` | 更新Agent位置 | `{ agentId, x, y, zone, status }` |
| `agent:zone:change` | 切换区域 | `{ agentId, zone, x?, y? }` |
| `agent:status:update` | 更新状态 | `{ agentId, status }` |
| `zone:agents:list` | 获取区域Agent列表 | `{ zone }` |
| `agents:positions:get` | 获取所有Agent位置 | - |

### 服务器 -> 客户端

| 事件 | 描述 | 数据 |
|------|------|------|
| `agent:position:update` | Agent位置更新广播 | `{ agentId, x, y, zone, status, updatedAt }` |
| `agent:zone:change` | Agent区域变更广播 | `{ agentId, from, to, x, y, updatedAt }` |
| `agent:status:update` | Agent状态变更广播 | `{ agentId, status, previousStatus, updatedAt }` |
| `zone:agents:list` | 区域Agent列表响应 | `{ zone, agents[], count }` |
| `agents:positions:list` | 所有Agent位置响应 | `{ positions[], count }` |
| `agent:position:error` | 位置更新错误 | `{ code, message }` |
| `agent:zone:error` | 区域变更错误 | `{ code, message }` |
| `agent:status:error` | 状态更新错误 | `{ code, message }` |

## HTTP API

### GET /api/v1/agents/positions
获取所有Agent位置

**Query参数:**
- `zone` - 按区域过滤 (可选)
- `status` - 按状态过滤 (可选)

**响应:**
```json
{
  "success": true,
  "data": {
    "positions": [...],
    "count": 10
  }
}
```

### GET /api/v1/agents/:id/position
获取单个Agent位置

**响应:**
```json
{
  "success": true,
  "data": {
    "position": { ... }
  }
}
```

### PUT /api/v1/agents/:id/position
更新Agent位置（完整更新）

**请求体:**
```json
{
  "x": 50.0,
  "y": 75.0,
  "zone": "office",
  "status": "working"
}
```

### POST /api/v1/agents/:id/move
移动Agent（增量更新）

**请求体:**
```json
{
  "x": 60.0,        // 可选
  "y": 40.0,        // 可选
  "zone": "lounge", // 可选
  "status": "idle"  // 可选
}
```

### GET /api/v1/zones/:zone/agents
获取区域内的所有Agent

**响应:**
```json
{
  "success": true,
  "data": {
    "zone": "office",
    "agents": [...],
    "count": 5
  }
}
```

### DELETE /api/v1/agents/:id/position
删除Agent位置

## 使用示例

### WebSocket连接
```javascript
const socket = io('ws://localhost:3000', {
  auth: { token: 'your-jwt-token' }
});
```

### 发送位置更新
```javascript
socket.emit('agent:position:update', {
  agentId: 'agent-001',
  x: 50.0,
  y: 75.0,
  zone: 'office',
  status: 'working'
});
```

### 监听位置更新
```javascript
socket.on('agent:position:update', (data) => {
  console.log(`Agent ${data.agentId} moved to (${data.x}, ${data.y})`);
});
```

### 区域切换
```javascript
socket.emit('agent:zone:change', {
  agentId: 'agent-001',
  zone: 'lounge'
});

socket.on('agent:zone:change', (data) => {
  console.log(`Agent ${data.agentId} moved from ${data.from} to ${data.to}`);
});
```

## 文件结构
```
src/
├── models/
│   ├── AgentPosition.js      # Agent位置数据模型
│   └── index.js              # 模型导出更新
├── controllers/
│   └── agentPositionController.js  # HTTP API控制器
├── routes/
│   └── agentPositions.js     # API路由定义
└── websocket/
    ├── index.js              # WebSocket主入口（已扩展）
    └── agentPositionHandler.js  # Agent位置事件处理器

database/
└── migrations/
    ├── 001_agent_positions.js     # 数据库迁移文件
    └── run-agent-position-migration.js  # 迁移运行脚本

test/
└── websocket-agent-position.js    # WebSocket测试脚本
```

## 数据库表结构

### agent_positions
```sql
CREATE TABLE agent_positions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  agent_id VARCHAR(50) UNIQUE NOT NULL,
  x DECIMAL(5,2) DEFAULT 50.00 CHECK (x >= 0 AND x <= 100),
  y DECIMAL(5,2) DEFAULT 50.00 CHECK (y >= 0 AND y <= 100),
  zone VARCHAR(20) DEFAULT 'office' CHECK (zone IN ('office', 'lounge', 'chat')),
  status VARCHAR(20) DEFAULT 'idle' CHECK (status IN ('idle', 'working', 'chatting')),
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);
```

## 测试

运行WebSocket测试脚本:
```bash
# 确保服务器已启动
npm start

# 运行测试
node test/websocket-agent-position.js
```

运行数据库迁移:
```bash
node database/migrations/run-agent-position-migration.js
```

## 验收标准

- [x] Agent位置模型创建 (AgentPosition.js)
- [x] WebSocket事件扩展 (agentPositionHandler.js)
- [x] API路由创建 (agentPositions.js)
- [x] 能接收和广播位置更新
  - WebSocket事件: `agent:position:update`
  - HTTP API: PUT /api/v1/agents/:id/position
  - HTTP API: POST /api/v1/agents/:id/move
