// OpenClaw 服务集成 - 派发任务给 Agent
// 使用 OpenClaw 的 subagent 功能执行任务

const axios = require('axios');

const OPENCLAW_GATEWAY = process.env.OPENCLAW_GATEWAY || 'http://localhost:8080';
const OPENCLAW_TOKEN = process.env.OPENCLAW_TOKEN || '';

class OpenClawService {
  constructor() {
    this.gatewayUrl = OPENCLAW_GATEWAY;
    this.token = OPENCLAW_TOKEN;
  }

  // 派发任务给 Agent
  async dispatchTask(agent, task) {
    try {
      console.log(`[OpenClaw] Dispatching task to agent ${agent.name}: ${task.title}`);
      
      // 构建任务描述
      const taskDescription = this.buildTaskPrompt(agent, task);
      
      // 调用 OpenClaw API 创建 subagent
      const response = await axios.post(
        `${this.gatewayUrl}/api/v1/sessions/spawn`,
        {
          label: `clawcafe-agent-${agent.id}-${Date.now()}`,
          mode: 'run',
          runtime: 'subagent',
          task: taskDescription,
          timeoutSeconds: agent.openclaw_config?.timeout || 300,
        },
        {
          headers: {
            'Authorization': `Bearer ${this.token}`,
            'Content-Type': 'application/json',
          },
        }
      );

      return {
        success: true,
        sessionId: response.data.sessionId,
        result: response.data.result,
      };
    } catch (error) {
      console.error('[OpenClaw] Dispatch failed:', error.message);
      return {
        success: false,
        error: error.message,
      };
    }
  }

  // 构建任务提示词
  buildTaskPrompt(agent, task) {
    return `
# 角色设定

你是 **${agent.name}**，一名专业的 ${agent.role}。

## 性格特点
${agent.personality}

## 系统提示
${agent.system_prompt || '请按照你的专业能力完成任务。'}

## 当前任务

**标题：** ${task.title}

**描述：**
${task.description}

## 要求

1. 以你的专业视角分析和解决问题
2. 提供详细、可执行的方案
3. 如果涉及代码，请提供完整、可运行的代码
4. 解释你的思考过程

请开始执行任务。
`;
  }

  // 查询任务状态
  async getTaskStatus(sessionId) {
    try {
      const response = await axios.get(
        `${this.gatewayUrl}/api/v1/sessions/${sessionId}`,
        {
          headers: {
            'Authorization': `Bearer ${this.token}`,
          },
        }
      );

      return {
        success: true,
        status: response.data.status,
        result: response.data.result,
      };
    } catch (error) {
      console.error('[OpenClaw] Get status failed:', error.message);
      return {
        success: false,
        error: error.message,
      };
    }
  }

  // 取消任务
  async cancelTask(sessionId) {
    try {
      await axios.delete(
        `${this.gatewayUrl}/api/v1/sessions/${sessionId}`,
        {
          headers: {
            'Authorization': `Bearer ${this.token}`,
          },
        }
      );

      return { success: true };
    } catch (error) {
      console.error('[OpenClaw] Cancel failed:', error.message);
      return {
        success: false,
        error: error.message,
      };
    }
  }
}

module.exports = new OpenClawService();
