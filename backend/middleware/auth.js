/**
 * Authentication Middleware
 * Verifies JWT tokens on protected routes
 */

const jwt = require('jsonwebtoken');
const User = require('../models/User');
const logger = require('../utils/logger');

// =====================
// Protect routes with JWT
// =====================
const protect = async (req, res, next) => {
  let token;

  // Get token from Authorization header: "Bearer <token>"
  if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
    token = req.headers.authorization.split(' ')[1];
  }

  if (!token) {
    return res.status(401).json({ error: 'Access denied. No token provided.' });
  }

  try {
    // Verify token
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    
    // Get user from DB (exclude password)
    req.user = await User.findById(decoded.id).select('-password');

    if (!req.user) {
      return res.status(401).json({ error: 'User not found. Token invalid.' });
    }

    if (!req.user.isActive) {
      return res.status(401).json({ error: 'Account deactivated.' });
    }

    next();
  } catch (error) {
    logger.error(`Auth middleware error: ${error.message}`);

    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({ error: 'Token expired. Please login again.' });
    }

    return res.status(401).json({ error: 'Invalid token.' });
  }
};

// =====================
// Role-based authorization
// =====================
const authorize = (...roles) => {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        error: `Role '${req.user.role}' is not authorized for this action.`
      });
    }
    next();
  };
};

module.exports = { protect, authorize };
