/**
 * Quick test for AgentPosition model
 */

const { AgentPosition } = require('../src/models');

async function test() {
  console.log('Testing AgentPosition model...\n');

  try {
    // 1. 创建/更新位置
    console.log('1. Creating/updating position...');
    const pos1 = await AgentPosition.upsert({
      agentId: 'test-agent-001',
      x: 50.5,
      y: 75.0,
      zone: 'office',
      status: 'working'
    });
    console.log('✅ Created:', pos1);

    // 2. 查询单个位置
    console.log('\n2. Finding by agent ID...');
    const found = await AgentPosition.findByAgentId('test-agent-001');
    console.log('✅ Found:', found);

    // 3. 更新位置坐标
    console.log('\n3. Updating position coordinates...');
    const updated = await AgentPosition.updatePosition('test-agent-001', 60.0, 40.0);
    console.log('✅ Updated:', updated);

    // 4. 更新区域
    console.log('\n4. Updating zone...');
    const zoneUpdated = await AgentPosition.updateZone('test-agent-001', 'lounge');
    console.log('✅ Zone updated:', zoneUpdated);

    // 5. 更新状态
    console.log('\n5. Updating status...');
    const statusUpdated = await AgentPosition.updateStatus('test-agent-001', 'chatting');
    console.log('✅ Status updated:', statusUpdated);

    // 6. 查询所有位置
    console.log('\n6. Finding all positions...');
    const allPositions = await AgentPosition.findAll();
    console.log('✅ All positions:', allPositions);

    // 7. 按区域查询
    console.log('\n7. Finding by zone (lounge)...');
    const loungeAgents = await AgentPosition.findByZone('lounge');
    console.log('✅ Lounge agents:', loungeAgents);

    // 8. 按区域过滤查询
    console.log('\n8. Finding with filter (zone=lounge)...');
    const filtered = await AgentPosition.findAll({ zone: 'lounge' });
    console.log('✅ Filtered:', filtered);

    // 9. 创建第二个Agent
    console.log('\n9. Creating second agent...');
    await AgentPosition.upsert({
      agentId: 'test-agent-002',
      x: 25.0,
      y: 25.0,
      zone: 'office',
      status: 'idle'
    });

    // 10. 批量更新
    console.log('\n10. Bulk update...');
    await AgentPosition.bulkUpdate([
      { agentId: 'test-agent-001', x: 10, y: 10, zone: 'chat', status: 'idle' },
      { agentId: 'test-agent-002', x: 90, y: 90, zone: 'office', status: 'working' }
    ]);
    console.log('✅ Bulk update completed');

    // 11. 最终查询
    console.log('\n11. Final positions:');
    const final = await AgentPosition.findAll();
    console.log(final);

    // 清理
    console.log('\n12. Cleaning up...');
    await AgentPosition.delete('test-agent-001');
    await AgentPosition.delete('test-agent-002');
    console.log('✅ Cleanup completed');

    console.log('\n✅ All tests passed!');

  } catch (error) {
    console.error('\n❌ Test failed:', error.message);
    console.error(error.stack);
  } finally {
    const db = require('../src/models/db');
    db.close();
    process.exit(0);
  }
}

test();
