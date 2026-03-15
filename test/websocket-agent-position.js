/**
 * WebSocket Agent Position Test Suite
 * 测试 WebSocket 位置同步功能
 */

const { io } = require('socket.io-client');
const http = require('http');
const assert = require('assert');

// 测试配置
const TEST_CONFIG = {
  WS_URL: 'http://localhost:3001',
  API_URL: 'http://localhost:3001',
  AUTH_TOKEN: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ1c2VySWQiOiJ1c2VyXzAwMSIsInVzZXJuYW1lIjoidGVzdCIsImlhdCI6MTcwNDA2MDgwMCwiZXhwIjoxNzM1NTk2ODAwfQ.test',
  TEST_TIMEOUT: 10000,
  CONCURRENT_CONNECTIONS: 100
};

// 测试结果统计
const testResults = {
  passed: 0,
  failed: 0,
  errors: [],
  performance: {
    connectionTimes: [],
    updateLatencies: [],
    broadcastLatencies: []
  }
};

// 测试工具函数
function log(message, type = 'info') {
  const timestamp = new Date().toISOString();
  const prefix = type === 'error' ? '❌' : type === 'success' ? '✅' : type === 'warn' ? '⚠️' : 'ℹ️';
  console.log(`[${timestamp}] ${prefix} ${message}`);
}

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

// 创建 WebSocket 客户端
function createClient(token = TEST_CONFIG.AUTH_TOKEN) {
  return io(TEST_CONFIG.WS_URL, {
    auth: { token },
    transports: ['websocket'],
    reconnection: false,
    timeout: 5000
  });
}

// ============ 测试用例 ============

// 测试 1: 连接成功
async function testConnection() {
  log('测试 1: WebSocket 连接');
  
  return new Promise((resolve, reject) => {
    const startTime = Date.now();
    const client = createClient();
    
    client.on('connect', () => {
      const connectionTime = Date.now() - startTime;
      testResults.performance.connectionTimes.push(connectionTime);
      log(`连接成功，耗时: ${connectionTime}ms`, 'success');
      client.disconnect();
      resolve({ name: '连接成功', passed: true, time: connectionTime });
    });
    
    client.on('connect_error', (err) => {
      log(`连接失败: ${err.message}`, 'error');
      client.disconnect();
      reject(new Error(`连接失败: ${err.message}`));
    });
    
    client.on('auth:result', (result) => {
      if (!result.success) {
        log(`认证失败: ${result.error}`, 'error');
        client.disconnect();
        reject(new Error(`认证失败: ${result.error}`));
      }
    });
    
    setTimeout(() => {
      client.disconnect();
      reject(new Error('连接超时'));
    }, TEST_CONFIG.TEST_TIMEOUT);
  });
}

// 测试 2: 无 token 连接失败
async function testConnectionWithoutToken() {
  log('测试 2: 无 Token 连接应被拒绝');
  
  return new Promise((resolve, reject) => {
    const client = io(TEST_CONFIG.WS_URL, {
      transports: ['websocket'],
      reconnection: false
    });
    
    let authFailed = false;
    
    client.on('auth:result', (result) => {
      if (!result.success) {
        authFailed = true;
        log('无 Token 连接被拒绝（预期行为）', 'success');
        client.disconnect();
        resolve({ name: '无Token拒绝', passed: true });
      }
    });
    
    client.on('disconnect', () => {
      if (!authFailed) {
        log('无 Token 连接被拒绝（断开连接）', 'success');
        resolve({ name: '无Token拒绝', passed: true });
      }
    });
    
    setTimeout(() => {
      client.disconnect();
      if (!authFailed) {
        reject(new Error('无 Token 连接应该被拒绝'));
      }
    }, 3000);
  });
}

// 测试 3: 位置更新
async function testPositionUpdate() {
  log('测试 3: 位置更新');
  
  return new Promise((resolve, reject) => {
    const client = createClient();
    const agentId = `test-agent-${Date.now()}`;
    let updateReceived = false;
    
    client.on('connect', () => {
      log('客户端已连接，发送位置更新');
      
      // 发送位置更新
      const startTime = Date.now();
      client.emit('agent:position:update', {
        agentId,
        x: 50,
        y: 50,
        zone: 'office',
        status: 'idle'
      });
      
      client.on('agent:position:update', (data) => {
        if (data.agentId === agentId && !updateReceived) {
          updateReceived = true;
          const latency = Date.now() - startTime;
          testResults.performance.updateLatencies.push(latency);
          
          if (latency < 100) {
            log(`位置更新成功，延迟: ${latency}ms (< 100ms)`, 'success');
          } else {
            log(`位置更新成功，延迟: ${latency}ms (>= 100ms，需优化)`, 'warn');
          }
          
          client.disconnect();
          resolve({ name: '位置更新', passed: true, latency });
        }
      });
    });
    
    setTimeout(() => {
      client.disconnect();
      if (!updateReceived) {
        reject(new Error('位置更新超时'));
      }
    }, TEST_CONFIG.TEST_TIMEOUT);
  });
}

// 测试 4: 广播功能
async function testBroadcast() {
  log('测试 4: 位置广播');
  
  return new Promise((resolve, reject) => {
    const client1 = createClient();
    const client2 = createClient();
    const agentId = `broadcast-agent-${Date.now()}`;
    let broadcastReceived = false;
    
    Promise.all([
      new Promise(r => client1.on('connect', r)),
      new Promise(r => client2.on('connect', r))
    ]).then(() => {
      log('两个客户端已连接');
      
      // client2 监听广播
      client2.on('agent:position:update', (data) => {
        if (data.agentId === agentId && !broadcastReceived) {
          broadcastReceived = true;
          const latency = Date.now() - broadcastStartTime;
          testResults.performance.broadcastLatencies.push(latency);
          
          log(`广播接收成功，延迟: ${latency}ms`, 'success');
          
          client1.disconnect();
          client2.disconnect();
          resolve({ name: '位置广播', passed: true, latency });
        }
      });
      
      // client1 发送位置更新
      const broadcastStartTime = Date.now();
      client1.emit('agent:position:update', {
        agentId,
        x: 30,
        y: 70,
        zone: 'lounge',
        status: 'working'
      });
    });
    
    setTimeout(() => {
      client1.disconnect();
      client2.disconnect();
      if (!broadcastReceived) {
        reject(new Error('广播测试超时'));
      }
    }, TEST_CONFIG.TEST_TIMEOUT);
  });
}

// 测试 5: 数据验证错误
async function testValidationErrors() {
  log('测试 5: 数据验证错误处理');
  
  return new Promise((resolve, reject) => {
    const client = createClient();
    let validationErrorReceived = false;
    
    client.on('connect', () => {
      // 发送无效数据（缺少必填字段）
      client.emit('agent:position:update', {
        agentId: 'test-agent',
        // 缺少 x, y
      });
      
      client.on('agent:position:error', (error) => {
        if (error.code === 'VALIDATION_ERROR') {
          validationErrorReceived = true;
          log(`验证错误正确返回: ${error.message}`, 'success');
          client.disconnect();
          resolve({ name: '数据验证', passed: true });
        }
      });
      
      // 发送无效坐标
      setTimeout(() => {
        client.emit('agent:position:update', {
          agentId: 'test-agent',
          x: 150, // 无效坐标
          y: 50
        });
      }, 500);
    });
    
    setTimeout(() => {
      client.disconnect();
      if (!validationErrorReceived) {
        reject(new Error('未收到验证错误'));
      }
    }, TEST_CONFIG.TEST_TIMEOUT);
  });
}

// 测试 6: 区域切换
async function testZoneChange() {
  log('测试 6: 区域切换');
  
  return new Promise((resolve, reject) => {
    const client = createClient();
    const agentId = `zone-agent-${Date.now()}`;
    let zoneChangeReceived = false;
    
    client.on('connect', () => {
      // 先设置初始位置
      client.emit('agent:position:update', {
        agentId,
        x: 50,
        y: 50,
        zone: 'office',
        status: 'idle'
      });
      
      setTimeout(() => {
        // 切换区域
        client.emit('agent:zone:change', {
          agentId,
          zone: 'lounge',
          x: 60,
          y: 40
        });
      }, 500);
      
      client.on('agent:zone:change', (data) => {
        if (data.agentId === agentId && data.to === 'lounge') {
          zoneChangeReceived = true;
          log(`区域切换成功: ${data.from} -> ${data.to}`, 'success');
          client.disconnect();
          resolve({ name: '区域切换', passed: true });
        }
      });
    });
    
    setTimeout(() => {
      client.disconnect();
      if (!zoneChangeReceived) {
        reject(new Error('区域切换测试超时'));
      }
    }, TEST_CONFIG.TEST_TIMEOUT);
  });
}

// 测试 7: 并发连接测试
async function testConcurrentConnections() {
  log(`测试 7: 并发连接测试 (${TEST_CONFIG.CONCURRENT_CONNECTIONS} 连接)`);
  
  const clients = [];
  const connectionPromises = [];
  
  for (let i = 0; i < TEST_CONFIG.CONCURRENT_CONNECTIONS; i++) {
    const promise = new Promise((resolve, reject) => {
      const client = createClient();
      const startTime = Date.now();
      
      client.on('connect', () => {
        const time = Date.now() - startTime;
        clients.push({ client, connected: true, time });
        resolve({ time });
      });
      
      client.on('connect_error', (err) => {
        clients.push({ client, connected: false, error: err.message });
        reject(err);
      });
      
      setTimeout(() => {
        reject(new Error('连接超时'));
      }, 10000);
    });
    
    connectionPromises.push(promise);
  }
  
  try {
    const results = await Promise.allSettled(connectionPromises);
    const successful = results.filter(r => r.status === 'fulfilled').length;
    const failed = results.filter(r => r.status === 'rejected').length;
    
    log(`并发连接结果: ${successful} 成功, ${failed} 失败`, successful === TEST_CONFIG.CONCURRENT_CONNECTIONS ? 'success' : 'warn');
    
    // 清理连接
    clients.forEach(c => c.client && c.client.disconnect());
    
    return {
      name: '并发连接',
      passed: successful === TEST_CONFIG.CONCURRENT_CONNECTIONS,
      successful,
      failed
    };
  } catch (error) {
    clients.forEach(c => c.client && c.client.disconnect());
    throw error;
  }
}

// 测试 8: 心跳机制
async function testHeartbeat() {
  log('测试 8: 心跳机制');
  
  return new Promise((resolve, reject) => {
    const client = createClient();
    let pongReceived = false;
    
    client.on('connect', () => {
      log('发送 ping');
      client.emit('ping');
      
      client.on('pong', (data) => {
        pongReceived = true;
        log(`收到 pong: ${data.timestamp}`, 'success');
        client.disconnect();
        resolve({ name: '心跳机制', passed: true });
      });
    });
    
    setTimeout(() => {
      client.disconnect();
      if (!pongReceived) {
        reject(new Error('心跳测试超时'));
      }
    }, 5000);
  });
}

// 测试 9: 状态更新
async function testStatusUpdate() {
  log('测试 9: 状态更新');
  
  return new Promise((resolve, reject) => {
    const client = createClient();
    const agentId = `status-agent-${Date.now()}`;
    let statusUpdateReceived = false;
    
    client.on('connect', () => {
      // 先创建位置
      client.emit('agent:position:update', {
        agentId,
        x: 50,
        y: 50,
        zone: 'office',
        status: 'idle'
      });
      
      setTimeout(() => {
        // 更新状态
        client.emit('agent:status:update', {
          agentId,
          status: 'working'
        });
      }, 500);
      
      client.on('agent:status:update', (data) => {
        if (data.agentId === agentId && data.status === 'working') {
          statusUpdateReceived = true;
          log(`状态更新成功: ${data.previousStatus} -> ${data.status}`, 'success');
          client.disconnect();
          resolve({ name: '状态更新', passed: true });
        }
      });
    });
    
    setTimeout(() => {
      client.disconnect();
      if (!statusUpdateReceived) {
        reject(new Error('状态更新测试超时'));
      }
    }, TEST_CONFIG.TEST_TIMEOUT);
  });
}

// 测试 10: 断开重连
async function testReconnection() {
  log('测试 10: 断开重连');
  
  return new Promise((resolve, reject) => {
    const agentId = `reconnect-agent-${Date.now()}`;
    let firstClient = createClient();
    let reconnectCount = 0;
    
    firstClient.on('connect', () => {
      log('首次连接成功');
      
      // 发送初始位置
      firstClient.emit('agent:position:update', {
        agentId,
        x: 50,
        y: 50,
        zone: 'office',
        status: 'idle'
      });
      
      setTimeout(() => {
        log('断开连接');
        firstClient.disconnect();
        
        // 重新连接
        setTimeout(() => {
          log('尝试重连');
          const secondClient = createClient();
          const reconnectStart = Date.now();
          
          secondClient.on('connect', () => {
            reconnectCount++;
            const reconnectTime = Date.now() - reconnectStart;
            log(`重连成功，耗时: ${reconnectTime}ms`, 'success');
            secondClient.disconnect();
            resolve({ name: '断开重连', passed: true, reconnectTime });
          });
          
          secondClient.on('connect_error', (err) => {
            secondClient.disconnect();
            reject(new Error(`重连失败: ${err.message}`));
          });
          
          setTimeout(() => {
            secondClient.disconnect();
            reject(new Error('重连超时'));
          }, 5000);
        }, 1000);
      }, 1000);
    });
    
    setTimeout(() => {
      firstClient.disconnect();
      reject(new Error('重连测试超时'));
    }, TEST_CONFIG.TEST_TIMEOUT * 2);
  });
}

// ============ 主测试运行器 ============

async function runTests() {
  log('=================================');
  log('WebSocket Agent Position 测试套件');
  log('=================================');
  log(`测试服务器: ${TEST_CONFIG.WS_URL}`);
  log(`并发连接数: ${TEST_CONFIG.CONCURRENT_CONNECTIONS}`);
  log('=================================\n');
  
  const tests = [
    testConnection,
    testConnectionWithoutToken,
    testPositionUpdate,
    testBroadcast,
    testValidationErrors,
    testZoneChange,
    testStatusUpdate,
    testHeartbeat,
    testReconnection,
    testConcurrentConnections
  ];
  
  const results = [];
  
  for (const test of tests) {
    try {
      const result = await test();
      results.push(result);
      testResults.passed++;
    } catch (error) {
      log(`测试失败: ${error.message}`, 'error');
      results.push({ name: test.name, passed: false, error: error.message });
      testResults.failed++;
      testResults.errors.push({ test: test.name, error: error.message });
    }
    
    // 测试间隔
    await sleep(500);
  }
  
  // 生成报告
  generateReport(results);
}

function generateReport(results) {
  log('\n=================================');
  log('测试报告');
  log('=================================');
  
  results.forEach((result, index) => {
    const status = result.passed ? '✅ 通过' : '❌ 失败';
    const details = result.latency ? ` (${result.latency}ms)` : 
                    result.time ? ` (${result.time}ms)` :
                    result.reconnectTime ? ` (${result.reconnectTime}ms)` : '';
    console.log(`${index + 1}. ${result.name}: ${status}${details}`);
    if (result.error) {
      console.log(`   错误: ${result.error}`);
    }
  });
  
  log('\n=================================');
  log('性能统计');
  log('=================================');
  
  const { connectionTimes, updateLatencies, broadcastLatencies } = testResults.performance;
  
  if (connectionTimes.length > 0) {
    const avgConnection = connectionTimes.reduce((a, b) => a + b, 0) / connectionTimes.length;
    console.log(`平均连接时间: ${avgConnection.toFixed(2)}ms`);
  }
  
  if (updateLatencies.length > 0) {
    const avgUpdate = updateLatencies.reduce((a, b) => a + b, 0) / updateLatencies.length;
    const maxUpdate = Math.max(...updateLatencies);
    const minUpdate = Math.min(...updateLatencies);
    console.log(`位置更新延迟: 平均 ${avgUpdate.toFixed(2)}ms, 最大 ${maxUpdate}ms, 最小 ${minUpdate}ms`);
    
    const under100ms = updateLatencies.filter(l => l < 100).length;
    const passRate = (under100ms / updateLatencies.length * 100).toFixed(1);
    console.log(`延迟 < 100ms: ${under100ms}/${updateLatencies.length} (${passRate}%)`);
  }
  
  if (broadcastLatencies.length > 0) {
    const avgBroadcast = broadcastLatencies.reduce((a, b) => a + b, 0) / broadcastLatencies.length;
    console.log(`广播延迟: 平均 ${avgBroadcast.toFixed(2)}ms`);
  }
  
  log('\n=================================');
  log('总结');
  log('=================================');
  log(`通过: ${testResults.passed}`, 'success');
  log(`失败: ${testResults.failed}`, testResults.failed > 0 ? 'error' : 'success');
  log(`成功率: ${((testResults.passed / (testResults.passed + testResults.failed)) * 100).toFixed(1)}%`);
  
  // 验收标准检查
  log('\n=================================');
  log('验收标准检查');
  log('=================================');
  
  const allTestsPassed = testResults.failed === 0;
  const avgLatency = updateLatencies.length > 0 
    ? updateLatencies.reduce((a, b) => a + b, 0) / updateLatencies.length 
    : 0;
  const latencyUnder50ms = avgLatency < 50;
  
  console.log(`✅ WebSocket 测试全部通过: ${allTestsPassed ? '是' : '否'}`);
  console.log(`✅ API 响应时间 < 50ms: ${latencyUnder50ms ? '是' : '否'} (平均: ${avgLatency.toFixed(2)}ms)`);
  console.log(`✅ 支持 100 并发连接: 待测试`);
  console.log(`✅ 错误处理完善: ${testResults.errors.length === 0 ? '是' : '否'}`);
  
  log('\n=================================');
  
  // 退出码
  process.exit(testResults.failed > 0 ? 1 : 0);
}

// 运行测试
runTests().catch(error => {
  log(`测试套件错误: ${error.message}`, 'error');
  console.error(error);
  process.exit(1);
});
