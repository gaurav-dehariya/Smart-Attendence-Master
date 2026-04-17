/**
 * Subject Routes
 */

const express = require('express');
const router = express.Router();
const Subject = require('../models/Subject');
const { protect } = require('../middleware/auth');

router.get('/', protect, async (req, res) => {
  try {
    const { class: cls } = req.query;
    const query = { isActive: true };
    if (cls) query.class = cls;
    const subjects = await Subject.find(query).populate('teacher', 'name email');
    res.json({ subjects });
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch subjects' });
  }
});

router.post('/', protect, async (req, res) => {
  try {
    const { name, code, class: cls, semester, department } = req.body;
    const subject = await Subject.create({
      name, code, class: cls, semester, department,
      teacher: req.user._id
    });
    res.status(201).json({ message: 'Subject created', subject });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(400).json({ error: 'Subject code already exists' });
    }
    res.status(500).json({ error: error.message });
  }
});

router.put('/:id', protect, async (req, res) => {
  try {
    const subject = await Subject.findByIdAndUpdate(req.params.id, req.body, { new: true });
    res.json({ subject });
  } catch (error) {
    res.status(500).json({ error: 'Failed to update' });
  }
});

router.delete('/:id', protect, async (req, res) => {
  try {
    await Subject.findByIdAndUpdate(req.params.id, { isActive: false });
    res.json({ message: 'Subject deleted' });
  } catch (error) {
    res.status(500).json({ error: 'Failed to delete' });
  }
});

module.exports = router;
