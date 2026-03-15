// Agent Position Migration
// 添加agent_positions表用于存储Agent位置信息

const migration = `
-- Agent Positions table for real-time location tracking
CREATE TABLE IF NOT EXISTS agent_positions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  agent_id VARCHAR(50) UNIQUE NOT NULL,
  x DECIMAL(5,2) DEFAULT 50.00 CHECK (x >= 0 AND x <= 100),
  y DECIMAL(5,2) DEFAULT 50.00 CHECK (y >= 0 AND y <= 100),
  zone VARCHAR(20) DEFAULT 'office' CHECK (zone IN ('office', 'lounge', 'chat')),
  status VARCHAR(20) DEFAULT 'idle' CHECK (status IN ('idle', 'working', 'chatting')),
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Agent Position History table for tracking position changes over time
CREATE TABLE IF NOT EXISTS agent_position_history (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  agent_id VARCHAR(50) NOT NULL,
  x DECIMAL(5,2) NOT NULL,
  y DECIMAL(5,2) NOT NULL,
  zone VARCHAR(20) NOT NULL,
  status VARCHAR(20) NOT NULL,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_agent_positions_zone ON agent_positions(zone);
CREATE INDEX IF NOT EXISTS idx_agent_positions_status ON agent_positions(status);
CREATE INDEX IF NOT EXISTS idx_agent_positions_updated ON agent_positions(updated_at);
CREATE INDEX IF NOT EXISTS idx_agent_position_history_agent_id ON agent_position_history(agent_id);
CREATE INDEX IF NOT EXISTS idx_agent_position_history_updated ON agent_position_history(updated_at);
`;

module.exports = { migration };
