/**
 * Authentication Routes
 * POST /api/auth/register
 * POST /api/auth/login
 * GET  /api/auth/me
 * POST /api/auth/logout
 */

const express = require('express');
const router = express.Router();
const { body, validationResult } = require('express-validator');
const User = require('../models/User');
const { protect } = require('../middleware/auth');
const logger = require('../utils/logger');

// =====================
// @route   POST /api/auth/register
// @desc    Register new teacher/admin
// @access  Public
// =====================
router.post('/register', [
  body('name').notEmpty().withMessage('Name is required').trim(),
  body('email').isEmail().withMessage('Valid email required').normalizeEmail(),
  body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
  body('role').optional().isIn(['admin', 'teacher']).withMessage('Invalid role')
], async (req, res) => {
  // Check validation errors
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ error: errors.array()[0].msg });
  }

  const { name, email, password, role, department } = req.body;

  try {
    // Check if user already exists
    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(400).json({ error: 'Email already registered' });
    }

    // Create user
    const user = await User.create({ name, email, password, role, department });

    // Generate token
    const token = user.generateToken();

    logger.info(`New user registered: ${email} (${role})`);

    res.status(201).json({
      message: 'Account created successfully',
      token,
      user: user.toProfile()
    });

  } catch (error) {
    logger.error(`Register error: ${error.message}`);
    res.status(500).json({ error: 'Server error during registration' });
  }
});

// =====================
// @route   POST /api/auth/login
// @desc    Login and get token
// @access  Public
// =====================
router.post('/login', [
  body('email').isEmail().withMessage('Valid email required'),
  body('password').notEmpty().withMessage('Password is required')
], async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ error: errors.array()[0].msg });
  }

  const { email, password } = req.body;

  try {
    // Find user (include password for comparison)
    const user = await User.findOne({ email }).select('+password');

    if (!user) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    // Check password
    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    // Update last login
    user.lastLogin = new Date();
    await user.save({ validateBeforeSave: false });

    // Generate token
    const token = user.generateToken();

    logger.info(`User logged in: ${email}`);

    res.json({
      message: 'Login successful',
      token,
      user: user.toProfile()
    });

  } catch (error) {
    logger.error(`Login error: ${error.message}`);
    res.status(500).json({ error: 'Server error during login' });
  }
});

// =====================
// @route   GET /api/auth/me
// @desc    Get current user profile
// @access  Protected
// =====================
router.get('/me', protect, async (req, res) => {
  res.json({ user: req.user.toProfile() });
});

// =====================
// @route   PUT /api/auth/update-profile
// @desc    Update user profile
// @access  Protected
// =====================
router.put('/update-profile', protect, async (req, res) => {
  const { name, department } = req.body;

  try {
    const user = await User.findByIdAndUpdate(
      req.user._id,
      { name, department },
      { new: true, runValidators: true }
    );

    res.json({ message: 'Profile updated', user: user.toProfile() });
  } catch (error) {
    res.status(500).json({ error: 'Could not update profile' });
  }
});

module.exports = router;
