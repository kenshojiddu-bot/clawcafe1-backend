const { AgentPosition } = require('../models');
const { getIO } = require('../websocket');

/**
 * Agent Position Controller
 * 处理Agent位置同步的HTTP API请求
 */
class AgentPositionController {
  /**
   * 获取所有Agent位置
   * GET /api/v1/agents/positions
   */
  static async getAllPositions(req, res, next) {
    try {
      const { zone, status } = req.query;
      const filters = {};
      
      if (zone) filters.zone = zone;
      if (status) filters.status = status;

      const positions = await AgentPosition.findAll(filters);

      res.json({
        success: true,
        data: {
          positions,
          count: positions.length,
          filters: Object.keys(filters).length > 0 ? filters : undefined
        }
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * 获取单个Agent位置
   * GET /api/v1/agents/:id/position
   */
  static async getPosition(req, res, next) {
    try {
      const { id } = req.params;
      const position = await AgentPosition.findByAgentId(id);

      if (!position) {
        return res.status(404).json({
          success: false,
          error: {
            code: 'NOT_FOUND',
            message: `Agent position not found for agent: ${id}`
          }
        });
      }

      res.json({
        success: true,
        data: { position }
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * 更新Agent位置（完整更新）
   * PUT /api/v1/agents/:id/position
   */
  static async updatePosition(req, res, next) {
    try {
      const { id } = req.params;
      const { x, y, zone, status } = req.body;

      // 验证必填字段
      if (x === undefined || y === undefined) {
        return res.status(400).json({
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'x and y coordinates are required'
          }
        });
      }

      // 验证坐标范围
      if (x < 0 || x > 100 || y < 0 || y > 100) {
        return res.status(400).json({
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Coordinates must be between 0 and 100'
          }
        });
      }

      // 验证区域值
      if (zone && !['office', 'lounge', 'chat'].includes(zone)) {
        return res.status(400).json({
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Invalid zone. Must be one of: office, lounge, chat'
          }
        });
      }

      // 验证状态值
      if (status && !['idle', 'working', 'chatting'].includes(status)) {
        return res.status(400).json({
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Invalid status. Must be one of: idle, working, chatting'
          }
        });
      }

      const startTime = Date.now();
      const position = await AgentPosition.upsert({
        agentId: id,
        x,
        y,
        zone: zone || 'office',
        status: status || 'idle'
      });
      const responseTime = Date.now() - startTime;

      // 广播位置更新到所有连接的客户端
      const io = getIO();
      io.emit('agent:position:update', position);

      res.json({
        success: true,
        data: { 
          position,
          meta: { responseTimeMs: responseTime }
        }
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * 移动Agent（增量更新）
   * POST /api/v1/agents/:id/move
   */
  static async moveAgent(req, res, next) {
    try {
      const { id } = req.params;
      const { x, y, zone, status } = req.body;

      // 至少需要一个更新字段
      if (x === undefined && y === undefined && !zone && !status) {
        return res.status(400).json({
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'At least one field (x, y, zone, or status) is required'
          }
        });
      }

      // 获取当前位置
      let currentPosition = await AgentPosition.findByAgentId(id);
      
      // 如果不存在，创建默认位置
      if (!currentPosition) {
        currentPosition = {
          agentId: id,
          x: 50,
          y: 50,
          zone: 'office',
          status: 'idle'
        };
      }

      // 验证坐标范围
      if (x !== undefined && (x < 0 || x > 100)) {
        return res.status(400).json({
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'x coordinate must be between 0 and 100'
          }
        });
      }

      if (y !== undefined && (y < 0 || y > 100)) {
        return res.status(400).json({
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'y coordinate must be between 0 and 100'
          }
        });
      }

      // 验证区域值
      if (zone && !['office', 'lounge', 'chat'].includes(zone)) {
        return res.status(400).json({
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Invalid zone. Must be one of: office, lounge, chat'
          }
        });
      }

      // 验证状态值
      if (status && !['idle', 'working', 'chatting'].includes(status)) {
        return res.status(400).json({
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Invalid status. Must be one of: idle, working, chatting'
          }
        });
      }

      // 构建更新数据
      const updateData = {
        agentId: id,
        x: x !== undefined ? x : currentPosition.x,
        y: y !== undefined ? y : currentPosition.y,
        zone: zone || currentPosition.zone,
        status: status || currentPosition.status
      };

      const startTime = Date.now();
      const position = await AgentPosition.upsert(updateData);
      const responseTime = Date.now() - startTime;

      // 检测区域变化
      if (zone && zone !== currentPosition.zone) {
        const io = getIO();
        io.emit('agent:zone:change', {
          agentId: id,
          from: currentPosition.zone,
          to: zone,
          x: position.x,
          y: position.y,
          updatedAt: position.updatedAt
        });
      }

      // 检测状态变化
      if (status && status !== currentPosition.status) {
        const io = getIO();
        io.emit('agent:status:update', {
          agentId: id,
          status,
          previousStatus: currentPosition.status,
          updatedAt: position.updatedAt
        });
      }

      // 广播位置更新
      const io = getIO();
      io.emit('agent:position:update', position);

      res.json({
        success: true,
        data: { 
          position,
          changes: {
            positionChanged: x !== undefined || y !== undefined,
            zoneChanged: zone && zone !== currentPosition.zone,
            statusChanged: status && status !== currentPosition.status
          },
          meta: { responseTimeMs: responseTime }
        }
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * 批量更新Agent位置
   * POST /api/v1/agents/positions/batch
   */
  static async batchUpdatePositions(req, res, next) {
    try {
      const { positions } = req.body;

      // 验证数据
      if (!Array.isArray(positions) || positions.length === 0) {
        return res.status(400).json({
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'positions must be a non-empty array'
          }
        });
      }

      if (positions.length > 100) {
        return res.status(400).json({
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Maximum 100 positions per batch'
          }
        });
      }

      const startTime = Date.now();
      const results = [];
      const errors = [];

      // 验证每个位置数据
      for (let i = 0; i < positions.length; i++) {
        const pos = positions[i];
        
        if (!pos.agentId || pos.x === undefined || pos.y === undefined) {
          errors.push({ index: i, error: 'agentId, x, and y are required' });
          continue;
        }

        if (pos.x < 0 || pos.x > 100 || pos.y < 0 || pos.y > 100) {
          errors.push({ index: i, agentId: pos.agentId, error: 'Coordinates must be between 0 and 100' });
          continue;
        }

        if (pos.zone && !['office', 'lounge', 'chat'].includes(pos.zone)) {
          errors.push({ index: i, agentId: pos.agentId, error: 'Invalid zone' });
          continue;
        }

        if (pos.status && !['idle', 'working', 'chatting'].includes(pos.status)) {
          errors.push({ index: i, agentId: pos.agentId, error: 'Invalid status' });
          continue;
        }
      }

      // 如果有验证错误，返回错误
      if (errors.length > 0 && errors.length === positions.length) {
        return res.status(400).json({
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'All positions failed validation',
            details: errors
          }
        });
      }

      // 批量更新
      const validPositions = positions.filter((_, i) => !errors.find(e => e.index === i));
      const updatedPositions = await AgentPosition.bulkUpdate(validPositions);

      // 批量广播
      const io = getIO();
      io.emit('agents:positions:batch', {
        positions: updatedPositions,
        updatedAt: new Date().toISOString()
      });

      const responseTime = Date.now() - startTime;

      res.json({
        success: true,
        data: {
          updated: updatedPositions.length,
          failed: errors.length,
          errors: errors.length > 0 ? errors : undefined,
          positions: updatedPositions,
          meta: { responseTimeMs: responseTime }
        }
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * 获取Agent位置历史
   * GET /api/v1/agents/:id/position/history
   */
  static async getPositionHistory(req, res, next) {
    try {
      const { id } = req.params;
      const { limit = 50, offset = 0, startTime, endTime } = req.query;

      // 验证limit和offset
      const parsedLimit = Math.min(parseInt(limit) || 50, 100);
      const parsedOffset = Math.max(parseInt(offset) || 0, 0);

      const history = await AgentPosition.getHistory(id, {
        limit: parsedLimit,
        offset: parsedOffset,
        startTime,
        endTime
      });

      res.json({
        success: true,
        data: {
          agentId: id,
          history,
          count: history.length,
          pagination: {
            limit: parsedLimit,
            offset: parsedOffset,
            hasMore: history.length === parsedLimit
          }
        }
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * 获取区域内的所有Agent
   * GET /api/v1/zones/:zone/agents
   */
  static async getAgentsByZone(req, res, next) {
    try {
      const { zone } = req.params;

      // 验证区域值
      if (!['office', 'lounge', 'chat'].includes(zone)) {
        return res.status(400).json({
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Invalid zone. Must be one of: office, lounge, chat'
          }
        });
      }

      const startTime = Date.now();
      const positions = await AgentPosition.findByZone(zone);
      const responseTime = Date.now() - startTime;

      res.json({
        success: true,
        data: {
          zone,
          agents: positions,
          count: positions.length,
          meta: { responseTimeMs: responseTime }
        }
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * 获取区域统计
   * GET /api/v1/zones/stats
   */
  static async getZoneStats(req, res, next) {
    try {
      const startTime = Date.now();
      const stats = await AgentPosition.getZoneStats();
      const responseTime = Date.now() - startTime;

      res.json({
        success: true,
        data: {
          ...stats,
          meta: { responseTimeMs: responseTime }
        }
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * 删除Agent位置
   * DELETE /api/v1/agents/:id/position
   */
  static async deletePosition(req, res, next) {
    try {
      const { id } = req.params;
      const result = await AgentPosition.delete(id);

      if (!result.deleted) {
        return res.status(404).json({
          success: false,
          error: {
            code: 'NOT_FOUND',
            message: `Agent position not found for agent: ${id}`
          }
        });
      }

      // 广播Agent离线
      const io = getIO();
      io.emit('agent:status:update', {
        agentId: id,
        status: 'offline',
        updatedAt: new Date().toISOString()
      });

      res.json({
        success: true,
        data: { message: 'Agent position deleted successfully' }
      });
    } catch (error) {
      next(error);
    }
  }
}

module.exports = AgentPositionController;
