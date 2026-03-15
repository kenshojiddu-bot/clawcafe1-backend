const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/auth');
const AgentPositionController = require('../controllers/agentPositionController');

// 所有路由都需要认证
router.use(authMiddleware);

/**
 * @route   GET /api/v1/agents/positions
 * @desc    获取所有Agent位置
 * @query   {string} zone - 按区域过滤 (office|lounge|chat)
 * @query   {string} status - 按状态过滤 (idle|working|chatting)
 */
router.get('/positions', AgentPositionController.getAllPositions);

/**
 * @route   POST /api/v1/agents/positions/batch
 * @desc    批量更新Agent位置
 * @body    {Array} positions - 位置数组
 */
router.post('/positions/batch', AgentPositionController.batchUpdatePositions);

/**
 * @route   GET /api/v1/agents/:id/position
 * @desc    获取单个Agent位置
 */
router.get('/:id/position', AgentPositionController.getPosition);

/**
 * @route   GET /api/v1/agents/:id/position/history
 * @desc    获取Agent位置历史
 * @query   {number} limit - 限制数量 (默认50, 最大100)
 * @query   {number} offset - 偏移量
 * @query   {string} startTime - 开始时间 (ISO格式)
 * @query   {string} endTime - 结束时间 (ISO格式)
 */
router.get('/:id/position/history', AgentPositionController.getPositionHistory);

/**
 * @route   PUT /api/v1/agents/:id/position
 * @desc    更新Agent位置（完整更新）
 * @body    {number} x - X坐标 (0-100)
 * @body    {number} y - Y坐标 (0-100)
 * @body    {string} zone - 区域 (office|lounge|chat)
 * @body    {string} status - 状态 (idle|working|chatting)
 */
router.put('/:id/position', AgentPositionController.updatePosition);

/**
 * @route   POST /api/v1/agents/:id/move
 * @desc    移动Agent（增量更新）
 * @body    {number} x - X坐标 (0-100, 可选)
 * @body    {number} y - Y坐标 (0-100, 可选)
 * @body    {string} zone - 区域 (office|lounge|chat, 可选)
 * @body    {string} status - 状态 (idle|working|chatting, 可选)
 */
router.post('/:id/move', AgentPositionController.moveAgent);

/**
 * @route   DELETE /api/v1/agents/:id/position
 * @desc    删除Agent位置
 */
router.delete('/:id/position', AgentPositionController.deletePosition);

/**
 * @route   GET /api/v1/zones/:zone/agents
 * @desc    获取区域内的所有Agent
 */
router.get('/zones/:zone/agents', AgentPositionController.getAgentsByZone);

/**
 * @route   GET /api/v1/zones/stats
 * @desc    获取区域统计
 */
router.get('/zones/stats', AgentPositionController.getZoneStats);

module.exports = router;
