require('dotenv').config();

module.exports = {
  port: process.env.PORT || 3000,
  nodeEnv: process.env.NODE_ENV || 'development',
  dbPath: process.env.DATABASE_URL || process.env.DB_PATH || './database/clawcafe.db',
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:5173',
  jwt: {
    secret: process.env.JWT_SECRET || 'clawcafe-secret-key',
    expiresIn: process.env.JWT_EXPIRES_IN || '7d'
  },
  ai: {
    openaiApiKey: process.env.OPENAI_API_KEY || '',
    defaultModel: process.env.DEFAULT_MODEL || 'gpt-4'
  }
};
