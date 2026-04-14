const { verifyToken } = require('../config/auth');
const { pool } = require('../config/database');

const protect = async (req, res, next) => {
  try {
    let token;
    
    if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
      token = req.headers.authorization.split(' ')[1];
    }
    
    if (!token) {
      return res.status(401).json({ message: 'Not authorized, no token' });
    }
    
    const decoded = verifyToken(token);
    if (!decoded) {
      return res.status(401).json({ message: 'Not authorized, invalid token' });
    }
    
    const [users] = await pool.query(
      'SELECT id, full_name, email, university, course, is_verified, avatar, rating FROM users WHERE id = ?',
      [decoded.id]
    );
    
    if (users.length === 0) {
      return res.status(401).json({ message: 'User not found' });
    }
    
    req.user = users[0];
    next();
  } catch (error) {
    console.error('Auth middleware error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

const verifyEmail = async (req, res, next) => {
  if (!req.user.is_verified) {
    return res.status(403).json({ message: 'Please verify your email first' });
  }
  next();
};

module.exports = { protect, verifyEmail };