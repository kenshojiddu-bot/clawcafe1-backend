const User = require('../models/User');
const { generateToken } = require('../utils/jwt');

const authController = {
  async register(req, res) {
    try {
      const { username, email, password } = req.body;
      
      if (!username || !email || !password) {
        return res.status(400).json({ code: 400, message: 'Missing required fields' });
      }
      
      const existingUser = await User.findByEmail(email);
      if (existingUser) {
        return res.status(409).json({ code: 409, message: 'Email already registered' });
      }
      
      const user = await User.create({ username, email, password });
      const token = generateToken({ userId: user.id, email: user.email });
      
      res.json({
        code: 200,
        data: { token, user: { id: user.id, username: user.username, email: user.email } }
      });
    } catch (err) {
      console.error('Register error:', err);
      res.status(500).json({ code: 500, message: 'Internal server error' });
    }
  },

  async login(req, res) {
    try {
      const { email, password } = req.body;
      
      if (!email || !password) {
        return res.status(400).json({ code: 400, message: 'Missing email or password' });
      }
      
      const user = await User.findByEmail(email);
      if (!user) {
        return res.status(401).json({ code: 401, message: 'Invalid credentials' });
      }
      
      const isValid = await User.verifyPassword(user, password);
      if (!isValid) {
        return res.status(401).json({ code: 401, message: 'Invalid credentials' });
      }
      
      const token = generateToken({ userId: user.id, email: user.email });
      
      res.json({
        code: 200,
        data: {
          token,
          user: {
            id: user.id,
            username: user.username,
            email: user.email,
            avatar_url: user.avatar_url
          }
        }
      });
    } catch (err) {
      console.error('Login error:', err);
      res.status(500).json({ code: 500, message: 'Internal server error' });
    }
  },

  async me(req, res) {
    try {
      const user = await User.findById(req.user.userId);
      if (!user) {
        return res.status(404).json({ code: 404, message: 'User not found' });
      }
      res.json({ code: 200, data: user });
    } catch (err) {
      console.error('Get me error:', err);
      res.status(500).json({ code: 500, message: 'Internal server error' });
    }
  }
};

module.exports = authController;
