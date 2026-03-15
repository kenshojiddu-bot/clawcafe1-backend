const { AgentPosition } = require('../models');

/**
 * Agent Position WebSocket Handler
 * 处理Agent位置同步的WebSocket事件 - 优化版本
 * 
 * 优化点：
 * 1. 位置更新节流 (100ms)
 * 2. 批量广播
 * 3. 内存优化 (LRU缓存)
 * 4. 错误处理完善
 */
class AgentPositionHandler {
  constructor(io) {
    this.io = io;
    this.connectedAgents = new Map(); // agentId -> { socketId, position, lastUpdate }
    this.pendingBroadcasts = new Map(); // 待广播的位置更新
    this.broadcastTimer = null;
    this.BROADCAST_INTERVAL = 50; // 50ms批量广播
    this.THROTTLE_INTERVAL = 100; // 100ms节流
    this.MAX_CACHED_AGENTS = 1000; // 最大缓存Agent数
  }

  /**
   * 处理socket连接
   * @param {Socket} socket - Socket.io socket实例
   */
  handleConnection(socket) {
    // 存储每个socket的最后更新时间（用于节流）
    socket.lastPositionUpdate = 0;

    // Agent位置更新（带节流）
    socket.on('agent:position:update', async (data) => {
      await this.handlePositionUpdateThrottled(socket, data);
    });

    // Agent区域切换
    socket.on('agent:zone:change', async (data) => {
      await this.handleZoneChange(socket, data);
    });

    // Agent状态更新
    socket.on('agent:status:update', async (data) => {
      await this.handleStatusUpdate(socket, data);
    });

    // 获取区域内Agent列表
    socket.on('zone:agents:list', async (data) => {
      await this.handleZoneAgentsList(socket, data);
    });

    // 获取所有Agent位置
    socket.on('agents:positions:get', async () => {
      await this.handleGetAllPositions(socket);
    });

    // 处理断开连接
    socket.on('disconnect', (reason) => {
      this.handleDisconnect(socket, reason);
    });

    // 处理错误
    socket.on('error', (error) => {
      this.handleSocketError(socket, error);
    });
  }

  /**
   * 处理位置更新（带节流）
   */
  async handlePositionUpdateThrottled(socket, data) {
    const now = Date.now();
    
    // 节流检查
    if (now - socket.lastPositionUpdate < this.THROTTLE_INTERVAL) {
      // 太频繁，忽略或存储到队列
      socket.emit('agent:position:throttled', {
        message: 'Update throttled, please wait 100ms between updates',
        retryAfter: this.THROTTLE_INTERVAL - (now - socket.lastPositionUpdate)
      });
      return;
    }

    socket.lastPositionUpdate = now;
    await this.handlePositionUpdate(socket, data);
  }

  /**
   * 处理位置更新
   */
  async handlePositionUpdate(socket, data) {
    try {
      const { agentId, x, y, zone, status } = data;

      // 验证数据
      if (!agentId || x === undefined || y === undefined) {
        socket.emit('agent:position:error', {
          code: 'VALIDATION_ERROR',
          message: 'agentId, x, and y are required',
          timestamp: new Date().toISOString()
        });
        return;
      }

      // 验证数据类型
      if (typeof x !== 'number' || typeof y !== 'number') {
        socket.emit('agent:position:error', {
          code: 'VALIDATION_ERROR',
          message: 'x and y must be numbers',
          timestamp: new Date().toISOString()
        });
        return;
      }

      // 验证坐标范围
      if (x < 0 || x > 100 || y < 0 || y > 100) {
        socket.emit('agent:position:error', {
          code: 'VALIDATION_ERROR',
          message: 'Coordinates must be between 0 and 100',
          timestamp: new Date().toISOString()
        });
        return;
      }

      // 验证区域值
      if (zone && !['office', 'lounge', 'chat'].includes(zone)) {
        socket.emit('agent:position:error', {
          code: 'VALIDATION_ERROR',
          message: 'Invalid zone. Must be one of: office, lounge, chat',
          timestamp: new Date().toISOString()
        });
        return;
      }

      // 验证状态值
      if (status && !['idle', 'working', 'chatting'].includes(status)) {
        socket.emit('agent:position:error', {
          code: 'VALIDATION_ERROR',
          message: 'Invalid status. Must be one of: idle, working, chatting',
          timestamp: new Date().toISOString()
        });
        return;
      }

      // 内存优化：限制缓存大小
      if (this.connectedAgents.size >= this.MAX_CACHED_AGENTS) {
        // 删除最旧的条目
        const firstKey = this.connectedAgents.keys().next().value;
        this.connectedAgents.delete(firstKey);
        console.log(`[WebSocket] Cache full, removed oldest agent: ${firstKey}`);
      }

      // 保存到数据库
      const position = await AgentPosition.upsert({
        agentId,
        x,
        y,
        zone: zone || 'office',
        status: status || 'idle'
      });

      // 更新本地缓存
      this.connectedAgents.set(agentId, {
        socketId: socket.id,
        position,
        lastUpdate: Date.now()
      });

      // 添加到批量广播队列
      this.queueBroadcast('agent:position:update', position);

      // 确认收到
      socket.emit('agent:position:ack', {
        agentId,
        timestamp: position.updatedAt,
        receivedAt: new Date().toISOString()
      });

    } catch (error) {
      console.error('[WebSocket] Position update error:', error);
      socket.emit('agent:position:error', {
        code: 'INTERNAL_ERROR',
        message: process.env.NODE_ENV === 'production' 
          ? 'Internal server error' 
          : error.message,
        timestamp: new Date().toISOString()
      });
    }
  }

  /**
   * 将更新加入广播队列
   */
  queueBroadcast(event, data) {
    this.pendingBroadcasts.set(data.agentId || Date.now(), { event, data });
    
    // 启动批量广播定时器
    if (!this.broadcastTimer) {
      this.broadcastTimer = setTimeout(() => {
        this.flushBroadcasts();
      }, this.BROADCAST_INTERVAL);
    }
  }

  /**
   * 批量广播所有待发送的更新
   */
  flushBroadcasts() {
    if (this.pendingBroadcasts.size === 0) {
      this.broadcastTimer = null;
      return;
    }

    try {
      // 按事件类型分组
      const updatesByEvent = new Map();
      
      for (const [key, { event, data }] of this.pendingBroadcasts) {
        if (!updatesByEvent.has(event)) {
          updatesByEvent.set(event, []);
        }
        updatesByEvent.get(event).push(data);
      }

      // 批量发送
      for (const [event, updates] of updatesByEvent) {
        if (updates.length === 1) {
          // 单个更新直接发送
          this.io.emit(event, updates[0]);
        } else {
          // 多个更新批量发送
          this.io.emit(`${event}:batch`, {
            updates,
            count: updates.length,
            timestamp: new Date().toISOString()
          });
        }
      }

      console.log(`[WebSocket] Broadcasted ${this.pendingBroadcasts.size} updates`);
    } catch (error) {
      console.error('[WebSocket] Broadcast error:', error);
      // 广播失败处理：记录但不中断
    }

    // 清空队列
    this.pendingBroadcasts.clear();
    this.broadcastTimer = null;
  }

  /**
   * 处理区域切换
   */
  async handleZoneChange(socket, data) {
    try {
      const { agentId, zone, x, y } = data;

      // 验证数据
      if (!agentId || !zone) {
        socket.emit('agent:zone:error', {
          code: 'VALIDATION_ERROR',
          message: 'agentId and zone are required',
          timestamp: new Date().toISOString()
        });
        return;
      }

      // 验证区域值
      if (!['office', 'lounge', 'chat'].includes(zone)) {
        socket.emit('agent:zone:error', {
          code: 'VALIDATION_ERROR',
          message: 'Invalid zone. Must be one of: office, lounge, chat',
          timestamp: new Date().toISOString()
        });
        return;
      }

      // 获取当前位置
      const currentPosition = await AgentPosition.findByAgentId(agentId);
      const previousZone = currentPosition?.zone || 'office';

      // 更新区域
      const updateData = {
        agentId,
        zone,
        x: x !== undefined ? x : (currentPosition?.x || 50),
        y: y !== undefined ? y : (currentPosition?.y || 50),
        status: currentPosition?.status || 'idle'
      };

      const position = await AgentPosition.upsert(updateData);

      // 更新本地缓存
      this.connectedAgents.set(agentId, {
        socketId: socket.id,
        position,
        lastUpdate: Date.now()
      });

      // 广播区域变更事件
      this.queueBroadcast('agent:zone:change', {
        agentId,
        from: previousZone,
        to: zone,
        x: position.x,
        y: position.y,
        updatedAt: position.updatedAt
      });

      // 同时广播位置更新
      this.queueBroadcast('agent:position:update', position);

      socket.emit('agent:zone:ack', {
        agentId,
        from: previousZone,
        to: zone,
        timestamp: position.updatedAt
      });

    } catch (error) {
      console.error('[WebSocket] Zone change error:', error);
      socket.emit('agent:zone:error', {
        code: 'INTERNAL_ERROR',
        message: process.env.NODE_ENV === 'production' 
          ? 'Internal server error' 
          : error.message,
        timestamp: new Date().toISOString()
      });
    }
  }

  /**
   * 处理状态更新
   */
  async handleStatusUpdate(socket, data) {
    try {
      const { agentId, status } = data;

      // 验证数据
      if (!agentId || !status) {
        socket.emit('agent:status:error', {
          code: 'VALIDATION_ERROR',
          message: 'agentId and status are required',
          timestamp: new Date().toISOString()
        });
        return;
      }

      // 验证状态值
      if (!['idle', 'working', 'chatting', 'offline'].includes(status)) {
        socket.emit('agent:status:error', {
          code: 'VALIDATION_ERROR',
          message: 'Invalid status. Must be one of: idle, working, chatting, offline',
          timestamp: new Date().toISOString()
        });
        return;
      }

      // 获取当前位置
      const currentPosition = await AgentPosition.findByAgentId(agentId);
      
      if (!currentPosition) {
        // 如果没有位置记录，创建一个默认的
        await AgentPosition.upsert({
          agentId,
          x: 50,
          y: 50,
          zone: 'office',
          status
        });
      } else {
        await AgentPosition.updateStatus(agentId, status);
      }

      const updatedPosition = await AgentPosition.findByAgentId(agentId);

      // 更新本地缓存
      this.connectedAgents.set(agentId, {
        socketId: socket.id,
        position: updatedPosition,
        lastUpdate: Date.now()
      });

      // 广播状态变更事件
      this.queueBroadcast('agent:status:update', {
        agentId,
        status,
        previousStatus: currentPosition?.status || 'idle',
        updatedAt: updatedPosition.updatedAt
      });

      socket.emit('agent:status:ack', {
        agentId,
        status,
        previousStatus: currentPosition?.status || 'idle',
        timestamp: updatedPosition.updatedAt
      });

    } catch (error) {
      console.error('[WebSocket] Status update error:', error);
      socket.emit('agent:status:error', {
        code: 'INTERNAL_ERROR',
        message: process.env.NODE_ENV === 'production' 
          ? 'Internal server error' 
          : error.message,
        timestamp: new Date().toISOString()
      });
    }
  }

  /**
   * 处理获取区域内Agent列表
   */
  async handleZoneAgentsList(socket, data) {
    try {
      const { zone } = data || {};

      if (!zone) {
        socket.emit('zone:agents:error', {
          code: 'VALIDATION_ERROR',
          message: 'zone is required',
          timestamp: new Date().toISOString()
        });
        return;
      }

      const agents = await AgentPosition.findByZone(zone);

      socket.emit('zone:agents:list', {
        zone,
        agents,
        count: agents.length,
        timestamp: new Date().toISOString()
      });
    } catch (error) {
      console.error('[WebSocket] Zone agents list error:', error);
      socket.emit('zone:agents:error', {
        code: 'INTERNAL_ERROR',
        message: process.env.NODE_ENV === 'production' 
          ? 'Internal server error' 
          : error.message,
        timestamp: new Date().toISOString()
      });
    }
  }

  /**
   * 处理获取所有Agent位置
   */
  async handleGetAllPositions(socket) {
    try {
      const positions = await AgentPosition.findAll();

      socket.emit('agents:positions:list', {
        positions,
        count: positions.length,
        timestamp: new Date().toISOString()
      });
    } catch (error) {
      console.error('[WebSocket] Get all positions error:', error);
      socket.emit('agents:positions:error', {
        code: 'INTERNAL_ERROR',
        message: process.env.NODE_ENV === 'production' 
          ? 'Internal server error' 
          : error.message,
        timestamp: new Date().toISOString()
      });
    }
  }

  /**
   * 处理断开连接
   */
  handleDisconnect(socket, reason) {
    console.log(`[WebSocket] Client disconnected: ${socket.id}, reason: ${reason}`);

    // 查找与此socket关联的agent
    for (const [agentId, data] of this.connectedAgents.entries()) {
      if (data.socketId === socket.id) {
        // 将Agent标记为离线
        AgentPosition.updateStatus(agentId, 'offline').catch(err => {
          console.error(`[WebSocket] Failed to mark agent ${agentId} as offline:`, err);
        });

        // 广播离线状态
        this.queueBroadcast('agent:status:update', {
          agentId,
          status: 'offline',
          previousStatus: data.position?.status || 'idle',
          updatedAt: new Date().toISOString(),
          reason: reason || 'disconnect'
        });

        this.connectedAgents.delete(agentId);
        console.log(`[WebSocket] Agent ${agentId} marked as offline`);
        break;
      }
    }
  }

  /**
   * 处理socket错误
   */
  handleSocketError(socket, error) {
    console.error(`[WebSocket] Socket error for ${socket.id}:`, error);
    
    // 尝试优雅地关闭连接
    try {
      socket.emit('error', {
        code: 'SOCKET_ERROR',
        message: 'An error occurred, connection may be unstable',
        timestamp: new Date().toISOString()
      });
    } catch (e) {
      // 忽略发送错误
    }
  }

  /**
   * 获取连接的Agent列表
   */
  getConnectedAgents() {
    return Array.from(this.connectedAgents.keys());
  }

  /**
   * 获取特定区域的Agent数量
   */
  getAgentCountByZone(zone) {
    let count = 0;
    for (const data of this.connectedAgents.values()) {
      if (data.position?.zone === zone) {
        count++;
      }
    }
    return count;
  }

  /**
   * 获取统计信息
   */
  getStats() {
    return {
      connectedAgents: this.connectedAgents.size,
      pendingBroadcasts: this.pendingBroadcasts.size,
      maxCachedAgents: this.MAX_CACHED_AGENTS,
      broadcastInterval: this.BROADCAST_INTERVAL,
      throttleInterval: this.THROTTLE_INTERVAL
    };
  }
}

module.exports = AgentPositionHandler;
