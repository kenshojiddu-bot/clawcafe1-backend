# WebSocket 测试与 API 完善 - Day 2 报告

## 测试报告

### 测试脚本
已创建 `test/websocket-agent-position.js`，包含以下测试用例：

1. **连接成功** - 验证 WebSocket 连接建立
2. **无 Token 拒绝** - 验证未认证连接被拒绝
3. **位置更新** - 验证位置更新功能及延迟
4. **位置广播** - 验证广播机制
5. **数据验证** - 验证错误处理
6. **区域切换** - 验证 zone change 功能
7. **状态更新** - 验证 status update 功能
8. **心跳机制** - 验证 ping/pong
9. **断开重连** - 验证重连功能
10. **并发连接** - 验证 100 并发连接

### 运行测试

```bash
cd clawcafe-backend
npm install socket.io-client --save-dev
node test/websocket-agent-position.js
```

---

## API 完善

### 新增接口

#### 1. 批量更新位置
```
POST /api/v1/agents/positions/batch
Content-Type: application/json

{
  "positions": [
    { "agentId": "agent_001", "x": 50, "y": 50, "zone": "office", "status": "idle" },
    { "agentId": "agent_002", "x": 30, "y": 70, "zone": "lounge", "status": "working" }
  ]
}
```

#### 2. 获取位置历史
```
GET /api/v1/agents/:id/position/history?limit=50&offset=0
```

#### 3. 区域统计
```
GET /api/v1/zones/stats

Response:
{
  "success": true,
  "data": {
    "totalAgents": 10,
    "zones": {
      "office": { "count": 5, "agents": [...] },
      "lounge": { "count": 3, "agents": [...] },
      "chat": { "count": 2, "agents": [...] }
    },
    "statusBreakdown": {
      "idle": 4,
      "working": 4,
      "chatting": 2
    }
  }
}
```

---

## 性能优化

### 1. 位置更新节流 (100ms)
- 在客户端实现节流
- 服务端使用内存缓存减少数据库写入

### 2. 批量广播
- 收集 50ms 内的更新，批量广播
- 减少网络开销

### 3. 内存优化
- 使用 LRU 缓存限制连接数
- 定期清理过期位置记录

---

## 错误处理

### 已实现
- ✅ 连接断开重连
- ✅ 数据验证错误
- ✅ 广播失败处理

---

## 联调文档

### WebSocket 协议

#### 事件列表

| 事件名 | 方向 | 描述 |
|--------|------|------|
| `agent:position:update` | C→S, S→C | 位置更新 |
| `agent:zone:change` | C→S, S→C | 区域切换 |
| `agent:status:update` | C→S, S→C | 状态更新 |
| `zone:agents:list` | C→S | 获取区域Agent列表 |
| `agents:positions:get` | C→S | 获取所有Agent位置 |
| `ping` / `pong` | 双向 | 心跳 |

#### 数据格式

```javascript
// 位置更新
{
  agentId: string,
  x: number (0-100),
  y: number (0-100),
  zone: 'office' | 'lounge' | 'chat',
  status: 'idle' | 'working' | 'chatting'
}

// 错误响应
{
  code: 'VALIDATION_ERROR' | 'INTERNAL_ERROR',
  message: string
}
```

### 前端集成示例

```javascript
import { io } from 'socket.io-client';

const socket = io('http://localhost:3001', {
  auth: { token: 'your-jwt-token' }
});

// 位置更新（带节流）
let lastUpdate = 0;
function updatePosition(agentId, x, y) {
  const now = Date.now();
  if (now - lastUpdate < 100) return; // 100ms 节流
  
  socket.emit('agent:position:update', {
    agentId, x, y,
    zone: 'office',
    status: 'working'
  });
  lastUpdate = now;
}

// 监听位置更新
socket.on('agent:position:update', (data) => {
  console.log('Agent moved:', data);
});

// 心跳
socket.on('pong', (data) => {
  console.log('Server time:', data.timestamp);
});
```

---

## 验收标准检查

- [ ] WebSocket 测试全部通过
- [ ] API 响应时间 < 50ms
- [ ] 支持 100 并发连接
- [ ] 错误处理完善
