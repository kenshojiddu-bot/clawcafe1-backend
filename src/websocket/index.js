const { Server } = require('socket.io');
const { verifyToken } = require('../utils/jwt');
const User = require('../models/User');
const AgentPositionHandler = require('./agentPositionHandler');

let io = null;
const connectedUsers = new Map(); // userId -> socketId
const userSockets = new Map(); // socketId -> userId
const conversationRooms = new Map(); // conversationId -> Set of userIds

// Helper: Convert snake_case to camelCase
function toCamelCase(obj) {
  if (obj === null || obj === undefined) return obj;
  if (Array.isArray(obj)) {
    return obj.map(item => toCamelCase(item));
  }
  if (typeof obj === 'object') {
    const result = {};
    for (const key of Object.keys(obj)) {
      const camelKey = key.replace(/_([a-z])/g, (_, letter) => letter.toUpperCase());
      result[camelKey] = toCamelCase(obj[key]);
    }
    return result;
  }
  return obj;
}

function initWebSocket(httpServer) {
  io = new Server(httpServer, {
    cors: {
      origin: ['http://localhost:5173', 'http://127.0.0.1:5173'],
      methods: ['GET', 'POST'],
      credentials: true
    }
  });

  // Initialize Agent Position Handler
  const agentPositionHandler = new AgentPositionHandler(io);

  io.on('connection', async (socket) => {
    console.log('Client connected:', socket.id);

    // ====== AUTHENTICATION: Auto-auth via handshake ======
    const token = socket.handshake.auth?.token;
    
    if (!token) {
      console.log('No token provided, disconnecting:', socket.id);
      socket.emit('auth:result', { success: false, error: 'No token provided' });
      socket.disconnect(true);
      return;
    }

    const decoded = verifyToken(token);
    
    if (!decoded) {
      console.log('Invalid token, disconnecting:', socket.id);
      socket.emit('auth:result', { success: false, error: 'Invalid token' });
      socket.disconnect(true);
      return;
    }
    
    // Auth successful
    socket.userId = decoded.userId;
    connectedUsers.set(decoded.userId, socket.id);
    userSockets.set(socket.id, decoded.userId);
    
    // Update user status
    await User.updateStatus(decoded.userId, 'online');
    
    socket.emit('auth:result', { success: true, userId: decoded.userId });
    
    // Broadcast user online status
    socket.broadcast.emit('user:status', {
      userId: decoded.userId,
      status: 'online'
    });

    // Keep backward compatibility: also handle explicit auth event
    socket.on('auth', async (data) => {
      // Already authenticated, just confirm
      socket.emit('auth:result', { success: true, userId: socket.userId });
    });

    // ====== HEARTBEAT MECHANISM ======
    // Respond to ping from client
    socket.on('ping', () => {
      socket.emit('pong', { timestamp: new Date().toISOString() });
    });

    // Server-initiated heartbeat (every 30 seconds)
    const heartbeatInterval = setInterval(() => {
      socket.emit('ping', { timestamp: new Date().toISOString() });
    }, 30000);

    // ====== AGENT POSITION SYNC ======
    // Initialize agent position handler for this socket
    agentPositionHandler.handleConnection(socket);

    // Join conversation
    socket.on('conversation:join', async (data) => {
      const { conversationId } = data;
      
      if (!socket.userId) {
        socket.emit('error', { code: 'UNAUTHORIZED', message: 'Not authenticated' });
        return;
      }
      
      socket.join(`conversation:${conversationId}`);
      
      if (!conversationRooms.has(conversationId)) {
        conversationRooms.set(conversationId, new Set());
      }
      conversationRooms.get(conversationId).add(socket.userId);
      
      socket.emit('conversation:joined', { conversationId });
      
      // Notify others
      socket.to(`conversation:${conversationId}`).emit('conversation:user_joined', {
        conversationId,
        userId: socket.userId
      });
    });

    // Leave conversation
    socket.on('conversation:leave', (data) => {
      const { conversationId } = data;
      
      socket.leave(`conversation:${conversationId}`);
      
      if (conversationRooms.has(conversationId)) {
        conversationRooms.get(conversationId).delete(socket.userId);
      }
      
      socket.to(`conversation:${conversationId}`).emit('conversation:user_left', {
        conversationId,
        userId: socket.userId
      });
    });

    // Send message
    socket.on('message:send', async (data) => {
      const { conversationId, content, contentType = 'text', mentions, replyTo, clientId } = data;
      
      if (!socket.userId) {
        socket.emit('error', { code: 'UNAUTHORIZED', message: 'Not authenticated' });
        return;
      }
      
      // Emit to sender (confirmation) - camelCase format
      socket.emit('message:sent', { clientId, status: 'delivered' });
      
      // Broadcast to conversation - camelCase format
      socket.to(`conversation:${conversationId}`).emit('message:new', {
        conversationId,
        senderType: 'user',
        senderId: socket.userId,
        content,
        contentType,
        mentions,
        replyTo,
        createdAt: new Date().toISOString()
      });
    });

    // Typing indicator
    socket.on('typing:start', (data) => {
      const { conversationId } = data;
      socket.to(`conversation:${conversationId}`).emit('typing', {
        conversationId,
        userId: socket.userId,
        isTyping: true
      });
    });

    socket.on('typing:stop', (data) => {
      const { conversationId } = data;
      socket.to(`conversation:${conversationId}`).emit('typing', {
        conversationId,
        userId: socket.userId,
        isTyping: false
      });
    });

    // User status
    socket.on('user:set_status', async (data) => {
      const { status } = data;
      
      if (socket.userId) {
        await User.updateStatus(socket.userId, status);
        
        socket.broadcast.emit('user:status', {
          userId: socket.userId,
          status,
          lastSeen: status === 'offline' ? new Date().toISOString() : null
        });
      }
    });

    // Cleanup heartbeat on disconnect
    socket.on('disconnect', async () => {
      clearInterval(heartbeatInterval);
      console.log('Client disconnected:', socket.id);
      
      if (socket.userId) {
        connectedUsers.delete(socket.userId);
        userSockets.delete(socket.id);
        
        await User.updateStatus(socket.userId, 'offline');
        
        socket.broadcast.emit('user:status', {
          userId: socket.userId,
          status: 'offline',
          lastSeen: new Date().toISOString()
        });
      }
    });
  });

  return io;
}

function getIO() {
  if (!io) {
    throw new Error('WebSocket not initialized');
  }
  return io;
}

function broadcastToConversation(conversationId, event, data) {
  if (io) {
    // Convert data to camelCase before broadcasting
    io.to(`conversation:${conversationId}`).emit(event, toCamelCase(data));
  }
}

function getConnectedUsers() {
  return Array.from(connectedUsers.keys());
}

function isUserOnline(userId) {
  return connectedUsers.has(userId);
}

module.exports = {
  initWebSocket,
  getIO,
  broadcastToConversation,
  getConnectedUsers,
  isUserOnline,
  toCamelCase
};
