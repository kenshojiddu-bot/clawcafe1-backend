-- 图片生成记录表
CREATE TABLE IF NOT EXISTS generated_images (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  prompt TEXT NOT NULL,
  optimized_prompt TEXT,
  image_url TEXT NOT NULL,
  local_path TEXT,
  style VARCHAR(50) DEFAULT 'default',
  size VARCHAR(20) DEFAULT '1024x1024',
  model VARCHAR(50) DEFAULT 'dall-e-3',
  conversation_id INTEGER,
  message_id INTEGER,
  generated_by_type VARCHAR(20) DEFAULT 'user',
  generated_by_id INTEGER,
  metadata JSON,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE SET NULL,
  FOREIGN KEY (message_id) REFERENCES messages(id) ON DELETE SET NULL
);

-- 图片生成索引
CREATE INDEX IF NOT EXISTS idx_generated_images_conversation ON generated_images(conversation_id);
CREATE INDEX IF NOT EXISTS idx_generated_images_created_at ON generated_images(created_at);
