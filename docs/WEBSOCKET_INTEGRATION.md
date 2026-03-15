# WebSocket 与 API 完善 - 联调文档

## 概述
本文档描述 ClawCafe 后端 WebSocket 位置同步系统与前端联调的详细规范。

---

## WebSocket 协议

### 连接

```javascript
import { io } from 'socket.io-client';

const socket = io('http://localhost:3001', {
  auth: { token: 'your-jwt-token' },
  transports: ['websocket'],
  reconnection: true,
  reconnectionDelay: 1000,
  reconnectionAttempts: 5
});
```

### 事件列表

#### 客户端 -> 服务端

| 事件名 | 描述 | 数据格式 |
|--------|------|----------|
| `agent:position:update` | 更新位置 | `{ agentId, x, y, zone?, status? }` |
| `agent:zone:change` | 切换区域 | `{ agentId, zone, x?, y? }` |
| `agent:status:update` | 更新状态 | `{ agentId, status }` |
| `zone:agents:list` | 获取区域Agent | `{ zone }` |
| `agents:positions:get` | 获取所有位置 | - |
| `ping` | 心跳请求 | - |

#### 服务端 -> 客户端

| 事件名 | 描述 | 数据格式 |
|--------|------|----------|
| `agent:position:update` | 位置更新广播 | `{ agentId, x, y, zone, status, updatedAt }` |
| `agent:position:batch` | 批量位置更新 | `{ updates, count, timestamp }` |
| `agent:zone:change` | 区域变更广播 | `{ agentId, from, to, x, y, updatedAt }` |
| `agent:status:update` | 状态变更广播 | `{ agentId, status, previousStatus, updatedAt }` |
| `zone:agents:list` | 区域Agent列表 | `{ zone, agents, count }` |
| `agents:positions:list` | 所有位置 | `{ positions, count }` |
| `agent:position:ack` | 更新确认 | `{ agentId, timestamp, receivedAt }` |
| `agent:position:throttled` | 节流提示 | `{ message, retryAfter }` |
| `agent:position:error` | 错误 | `{ code, message, timestamp }` |
| `pong` | 心跳响应 | `{ timestamp }` |

---

## HTTP API

### 基础信息
- Base URL: `http://localhost:3001/api/v1`
- 认证: `Authorization: Bearer {token}`

### 端点列表

#### 1. 获取所有Agent位置
```
GET /agents/positions?zone=office&status=idle

Response:
{
  "success": true,
  "data": {
    "positions": [...],
    "count": 10,
    "filters": { "zone": "office", "status": "idle" }
  }
}
```

#### 2. 批量更新位置
```
POST /agents/positions/batch
Content-Type: application/json

{
  "positions": [
    { "agentId": "agent_001", "x": 50, "y": 50, "zone": "office", "status": "idle" },
    { "agentId": "agent_002", "x": 30, "y": 70, "zone": "lounge", "status": "working" }
  ]
}

Response:
{
  "success": true,
  "data": {
    "updated": 2,
    "failed": 0,
    "positions": [...],
    "meta": { "responseTimeMs": 15 }
  }
}
```

#### 3. 获取单个Agent位置
```
GET /agents/:id/position

Response:
{
  "success": true,
  "data": {
    "position": {
      "agentId": "agent_001",
      "x": 50,
      "y": 50,
      "zone": "office",
      "status": "idle",
      "updatedAt": "2026-03-13T10:00:00.000Z"
    }
  }
}
```

#### 4. 获取位置历史
```
GET /agents/:id/position/history?limit=50&offset=0&startTime=2026-03-01&endTime=2026-03-13

Response:
{
  "success": true,
  "data": {
    "agentId": "agent_001",
    "history": [...],
    "count": 50,
    "pagination": {
      "limit": 50,
      "offset": 0,
      "hasMore": true
    }
  }
}
```

#### 5. 更新位置（完整）
```
PUT /agents/:id/position
Content-Type: application/json

{
  "x": 60,
  "y": 40,
  "zone": "lounge",
  "status": "working"
}
```

#### 6. 移动Agent（增量）
```
POST /agents/:id/move
Content-Type: application/json

{
  "x": 60,  // 可选
  "zone": "lounge"  // 可选
}
```

#### 7. 删除位置
```
DELETE /agents/:id/position

Response:
{
  "success": true,
  "data": { "message": "Agent position deleted successfully" }
}
```

#### 8. 获取区域Agent
```
GET /agents/zones/:zone/agents

Response:
{
  "success": true,
  "data": {
    "zone": "office",
    "agents": [...],
    "count": 5,
    "meta": { "responseTimeMs": 8 }
  }
}
```

#### 9. 获取区域统计
```
GET /agents/zones/stats

Response:
{
  "success": true,
  "data": {
    "totalAgents": 10,
    "zones": {
      "office": { "count": 5, "agents": ["agent_001", ...] },
      "lounge": { "count": 3, "agents": ["agent_002", ...] },
      "chat": { "count": 2, "agents": ["agent_003", ...] }
    },
    "statusBreakdown": {
      "idle": 4,
      "working": 4,
      "chatting": 2
    },
    "meta": { "responseTimeMs": 12 }
  }
}
```

---

## 前端集成示例

### 1. 初始化连接

```typescript
// services/websocket.ts
import { io, Socket } from 'socket.io-client';

class AgentPositionService {
  private socket: Socket | null = null;
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 5;

  connect(token: string) {
    this.socket = io('http://localhost:3001', {
      auth: { token },
      transports: ['websocket'],
      reconnection: true,
      reconnectionDelay: 1000,
      reconnectionAttempts: this.maxReconnectAttempts
    });

    this.socket.on('connect', () => {
      console.log('WebSocket connected');
      this.reconnectAttempts = 0;
    });

    this.socket.on('disconnect', (reason) => {
      console.log('WebSocket disconnected:', reason);
      if (reason === 'io server disconnect') {
        // 服务器主动断开，需要手动重连
        setTimeout(() => this.connect(token), 1000);
      }
    });

    this.socket.on('connect_error', (error) => {
      console.error('Connection error:', error);
      this.reconnectAttempts++;
      if (this.reconnectAttempts >= this.maxReconnectAttempts) {
        console.error('Max reconnection attempts reached');
      }
    });

    return this.socket;
  }

  disconnect() {
    this.socket?.disconnect();
  }
}

export const agentPositionService = new AgentPositionService();
```

### 2. 位置更新（带节流）

```typescript
// hooks/useAgentPosition.ts
import { useCallback, useRef } from 'react';
import { agentPositionService } from '../services/websocket';

export function useAgentPosition() {
  const lastUpdate = useRef(0);
  const pendingUpdate = useRef<any>(null);
  const throttleTimer = useRef<NodeJS.Timeout | null>(null);

  const updatePosition = useCallback((agentId: string, x: number, y: number, zone?: string) => {
    const now = Date.now();
    const THROTTLE_MS = 100;

    pendingUpdate.current = { agentId, x, y, zone };

    if (now - lastUpdate.current < THROTTLE_MS) {
      // 节流中，延迟发送
      if (!throttleTimer.current) {
        throttleTimer.current = setTimeout(() => {
          if (pendingUpdate.current) {
            agentPositionService.socket?.emit('agent:position:update', pendingUpdate.current);
            lastUpdate.current = Date.now();
            pendingUpdate.current = null;
          }
          throttleTimer.current = null;
        }, THROTTLE_MS - (now - lastUpdate.current));
      }
      return;
    }

    // 直接发送
    agentPositionService.socket?.emit('agent:position:update', { agentId, x, y, zone });
    lastUpdate.current = now;
  }, []);

  return { updatePosition };
}
```

### 3. 监听位置更新

```typescript
// hooks/useAgentPositions.ts
import { useEffect, useState } from 'react';
import { agentPositionService } from '../services/websocket';

interface AgentPosition {
  agentId: string;
  x: number;
  y: number;
  zone: string;
  status: string;
  updatedAt: string;
}

export function useAgentPositions() {
  const [positions, setPositions] = useState<Map<string, AgentPosition>>(new Map());

  useEffect(() => {
    const socket = agentPositionService.socket;
    if (!socket) return;

    // 监听单个更新
    socket.on('agent:position:update', (data: AgentPosition) => {
      setPositions(prev => new Map(prev).set(data.agentId, data));
    });

    // 监听批量更新
    socket.on('agent:position:batch', ({ updates }: { updates: AgentPosition[] }) => {
      setPositions(prev => {
        const next = new Map(prev);
        updates.forEach(pos => next.set(pos.agentId, pos));
        return next;
      });
    });

    // 获取初始数据
    socket.emit('agents:positions:get');
    socket.on('agents:positions:list', ({ positions }: { positions: AgentPosition[] }) => {
      setPositions(new Map(positions.map(p => [p.agentId, p])));
    });

    return () => {
      socket.off('agent:position:update');
      socket.off('agent:position:batch');
      socket.off('agents:positions:list');
    };
  }, []);

  return positions;
}
```

### 4. 心跳检测

```typescript
// hooks/useHeartbeat.ts
import { useEffect, useRef } from 'react';
import { agentPositionService } from '../services/websocket';

export function useHeartbeat() {
  const pingInterval = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    const socket = agentPositionService.socket;
    if (!socket) return;

    // 响应服务端ping
    socket.on('ping', (data) => {
      socket.emit('pong', { timestamp: new Date().toISOString() });
    });

    // 客户端主动心跳
    pingInterval.current = setInterval(() => {
      socket.emit('ping');
    }, 30000);

    return () => {
      if (pingInterval.current) {
        clearInterval(pingInterval.current);
      }
      socket.off('ping');
    };
  }, []);
}
```

---

## 性能优化建议

### 前端
1. **节流**: 位置更新节流 100ms
2. **防抖**: 拖拽结束时才发送最终位置
3. **批量渲染**: 批量更新时使用 requestAnimationFrame
4. **虚拟列表**: 大量Agent时使用虚拟滚动

### 后端
1. **批量广播**: 50ms 内收集更新批量发送
2. **内存缓存**: LRU 缓存限制 1000 Agent
3. **数据库**: 使用索引优化查询

---

## 错误处理

### 常见错误码

| 错误码 | 描述 | 处理建议 |
|--------|------|----------|
| `VALIDATION_ERROR` | 数据验证失败 | 检查输入数据格式 |
| `INTERNAL_ERROR` | 服务器内部错误 | 重试或联系管理员 |
| `NOT_FOUND` | 资源不存在 | 检查 agentId 是否正确 |
| `UNAUTHORIZED` | 未授权 | 检查 token 是否有效 |
| `THROTTLED` | 请求过于频繁 | 降低更新频率 |

### 重连策略
1. 首次断开：1秒后重连
2. 第二次：2秒后重连
3. 第三次：4秒后重连
4. 第四次：8秒后重连
5. 第五次：放弃重连，提示用户

---

## 测试清单

- [ ] WebSocket 连接成功
- [ ] 位置更新正常
- [ ] 广播正常
- [ ] 延迟 < 100ms
- [ ] 节流生效
- [ ] 批量广播正常
- [ ] 断开重连正常
- [ ] 100并发连接稳定
- [ ] API 响应时间 < 50ms
