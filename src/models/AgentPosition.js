const db = require('./db');

/**
 * AgentPosition Model
 * 管理Agent在虚拟空间中的位置、状态和区域信息
 */
class AgentPosition {
  /**
   * 创建或更新Agent位置
   * @param {Object} data - 位置数据
   * @param {string} data.agentId - Agent ID
   * @param {number} data.x - X坐标 (0-100)
   * @param {number} data.y - Y坐标 (0-100)
   * @param {string} data.zone - 区域 (office|lounge|chat)
   * @param {string} data.status - 状态 (idle|working|chatting)
   * @returns {Promise<Object>} 创建/更新的位置记录
   */
  static upsert(data) {
    return new Promise((resolve, reject) => {
      const { agentId, x, y, zone, status } = data;
      const updatedAt = new Date().toISOString();

      db.run(
        `INSERT INTO agent_positions (agent_id, x, y, zone, status, updated_at)
         VALUES (?, ?, ?, ?, ?, ?)
         ON CONFLICT(agent_id) DO UPDATE SET
           x = excluded.x,
           y = excluded.y,
           zone = excluded.zone,
           status = excluded.status,
           updated_at = excluded.updated_at`,
        [agentId, x, y, zone, status, updatedAt],
        function(err) {
          if (err) return reject(err);
          resolve({
            agentId,
            x,
            y,
            zone,
            status,
            updatedAt
          });
        }
      );
    });
  }

  /**
   * 更新Agent位置坐标
   * @param {string} agentId - Agent ID
   * @param {number} x - X坐标 (0-100)
   * @param {number} y - Y坐标 (0-100)
   * @returns {Promise<Object>} 更新结果
   */
  static updatePosition(agentId, x, y) {
    return new Promise((resolve, reject) => {
      const updatedAt = new Date().toISOString();

      db.run(
        `UPDATE agent_positions 
         SET x = ?, y = ?, updated_at = ?
         WHERE agent_id = ?`,
        [x, y, updatedAt, agentId],
        function(err) {
          if (err) return reject(err);
          if (this.changes === 0) {
            return reject(new Error('Agent position not found'));
          }
          resolve({ agentId, x, y, updatedAt });
        }
      );
    });
  }

  /**
   * 更新Agent区域
   * @param {string} agentId - Agent ID
   * @param {string} zone - 区域 (office|lounge|chat)
   * @returns {Promise<Object>} 更新结果
   */
  static updateZone(agentId, zone) {
    return new Promise((resolve, reject) => {
      const updatedAt = new Date().toISOString();

      db.run(
        `UPDATE agent_positions 
         SET zone = ?, updated_at = ?
         WHERE agent_id = ?`,
        [zone, updatedAt, agentId],
        function(err) {
          if (err) return reject(err);
          if (this.changes === 0) {
            return reject(new Error('Agent position not found'));
          }
          resolve({ agentId, zone, updatedAt });
        }
      );
    });
  }

  /**
   * 更新Agent状态
   * @param {string} agentId - Agent ID
   * @param {string} status - 状态 (idle|working|chatting)
   * @returns {Promise<Object>} 更新结果
   */
  static updateStatus(agentId, status) {
    return new Promise((resolve, reject) => {
      const updatedAt = new Date().toISOString();

      db.run(
        `UPDATE agent_positions 
         SET status = ?, updated_at = ?
         WHERE agent_id = ?`,
        [status, updatedAt, agentId],
        function(err) {
          if (err) return reject(err);
          if (this.changes === 0) {
            return reject(new Error('Agent position not found'));
          }
          resolve({ agentId, status, updatedAt });
        }
      );
    });
  }

  /**
   * 获取单个Agent位置
   * @param {string} agentId - Agent ID
   * @returns {Promise<Object|null>} 位置记录
   */
  static findByAgentId(agentId) {
    return new Promise((resolve, reject) => {
      db.get(
        `SELECT agent_id as agentId, x, y, zone, status, updated_at as updatedAt
         FROM agent_positions 
         WHERE agent_id = ?`,
        [agentId],
        (err, row) => {
          if (err) return reject(err);
          resolve(row || null);
        }
      );
    });
  }

  /**
   * 获取所有Agent位置
   * @param {Object} filters - 过滤条件
   * @param {string} filters.zone - 按区域过滤
   * @param {string} filters.status - 按状态过滤
   * @returns {Promise<Array>} 位置记录列表
   */
  static findAll(filters = {}) {
    return new Promise((resolve, reject) => {
      let sql = `SELECT agent_id as agentId, x, y, zone, status, updated_at as updatedAt
                 FROM agent_positions 
                 WHERE 1=1`;
      const params = [];

      if (filters.zone) {
        sql += ' AND zone = ?';
        params.push(filters.zone);
      }

      if (filters.status) {
        sql += ' AND status = ?';
        params.push(filters.status);
      }

      sql += ' ORDER BY updated_at DESC';

      db.all(sql, params, (err, rows) => {
        if (err) return reject(err);
        resolve(rows);
      });
    });
  }

  /**
   * 获取特定区域内的所有Agent
   * @param {string} zone - 区域名称
   * @returns {Promise<Array>} Agent列表
   */
  static findByZone(zone) {
    return new Promise((resolve, reject) => {
      db.all(
        `SELECT agent_id as agentId, x, y, zone, status, updated_at as updatedAt
         FROM agent_positions 
         WHERE zone = ?
         ORDER BY updated_at DESC`,
        [zone],
        (err, rows) => {
          if (err) return reject(err);
          resolve(rows);
        }
      );
    });
  }

  /**
   * 获取区域统计
   * @returns {Promise<Object>} 统计信息
   */
  static getZoneStats() {
    return new Promise((resolve, reject) => {
      db.all(
        `SELECT 
           zone,
           COUNT(*) as count,
           GROUP_CONCAT(agent_id) as agentIds
         FROM agent_positions 
         GROUP BY zone`,
        [],
        (err, zoneRows) => {
          if (err) return reject(err);
          
          db.all(
            `SELECT 
               status,
               COUNT(*) as count
             FROM agent_positions 
             GROUP BY status`,
            [],
            (err, statusRows) => {
              if (err) return reject(err);
              
              // 构建区域统计
              const zones = {};
              zoneRows.forEach(row => {
                zones[row.zone] = {
                  count: row.count,
                  agents: row.agentIds ? row.agentIds.split(',') : []
                };
              });
              
              // 构建状态统计
              const statusBreakdown = {};
              statusRows.forEach(row => {
                statusBreakdown[row.status] = row.count;
              });
              
              // 计算总数
              const totalAgents = zoneRows.reduce((sum, row) => sum + row.count, 0);
              
              resolve({
                totalAgents,
                zones,
                statusBreakdown
              });
            }
          );
        }
      );
    });
  }

  /**
   * 获取Agent位置历史
   * @param {string} agentId - Agent ID
   * @param {Object} options - 查询选项
   * @param {number} options.limit - 限制数量
   * @param {number} options.offset - 偏移量
   * @param {string} options.startTime - 开始时间
   * @param {string} options.endTime - 结束时间
   * @returns {Promise<Array>} 历史记录
   */
  static getHistory(agentId, options = {}) {
    return new Promise((resolve, reject) => {
      const { limit = 50, offset = 0, startTime, endTime } = options;
      
      let sql = `SELECT 
                   agent_id as agentId, 
                   x, y, zone, status, 
                   updated_at as updatedAt
                 FROM agent_position_history 
                 WHERE agent_id = ?`;
      const params = [agentId];

      if (startTime) {
        sql += ' AND updated_at >= ?';
        params.push(startTime);
      }

      if (endTime) {
        sql += ' AND updated_at <= ?';
        params.push(endTime);
      }

      sql += ' ORDER BY updated_at DESC LIMIT ? OFFSET ?';
      params.push(limit, offset);

      db.all(sql, params, (err, rows) => {
        if (err) return reject(err);
        resolve(rows);
      });
    });
  }

  /**
   * 删除Agent位置记录
   * @param {string} agentId - Agent ID
   * @returns {Promise<Object>} 删除结果
   */
  static delete(agentId) {
    return new Promise((resolve, reject) => {
      db.run(
        'DELETE FROM agent_positions WHERE agent_id = ?',
        [agentId],
        function(err) {
          if (err) return reject(err);
          resolve({ agentId, deleted: this.changes > 0 });
        }
      );
    });
  }

  /**
   * 清理过期的位置记录（超过24小时未更新）
   * @returns {Promise<number>} 删除的记录数
   */
  static cleanupStale() {
    return new Promise((resolve, reject) => {
      const cutoffTime = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();

      db.run(
        'DELETE FROM agent_positions WHERE updated_at < ?',
        [cutoffTime],
        function(err) {
          if (err) return reject(err);
          resolve(this.changes);
        }
      );
    });
  }

  /**
   * 批量更新Agent位置
   * @param {Array<Object>} positions - 位置数组
   * @returns {Promise<Array>} 更新结果
   */
  static bulkUpdate(positions) {
    return Promise.all(
      positions.map(pos => this.upsert(pos))
    );
  }
}

module.exports = AgentPosition;
