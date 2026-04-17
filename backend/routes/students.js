/**
 * Student Routes
 * Full CRUD + face image upload + embedding generation
 */

const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const fetch = require('node-fetch');
const FormData = require('form-data');
const Student = require('../models/Student');
const { protect } = require('../middleware/auth');
const logger = require('../utils/logger');

// =====================
// Multer config for face images
// =====================
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const dir = path.join(__dirname, '../uploads/students', req.params.id || 'temp');
    fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    cb(null, `face_${Date.now()}${ext}`);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB per image
  fileFilter: (req, file, cb) => {
    const allowed = /jpeg|jpg|png|webp/;
    if (allowed.test(path.extname(file.originalname).toLowerCase())) {
      cb(null, true);
    } else {
      cb(new Error('Only JPEG/PNG/WEBP images allowed'));
    }
  }
});

// =====================
// GET /api/students
// =====================
router.get('/', protect, async (req, res) => {
  try {
    const { class: studentClass, search, page = 1, limit = 50 } = req.query;
    
    const query = { isActive: true };
    if (studentClass) query.class = studentClass;
    if (search) {
      query.$or = [
        { name: { $regex: search, $options: 'i' } },
        { rollNumber: { $regex: search, $options: 'i' } }
      ];
    }

    const students = await Student.find(query)
      .select('-__v')
      .sort({ rollNumber: 1 })
      .skip((page - 1) * limit)
      .limit(parseInt(limit));

    const total = await Student.countDocuments(query);

    res.json({
      students,
      total,
      page: parseInt(page),
      pages: Math.ceil(total / limit)
    });
  } catch (error) {
    logger.error(`Get students error: ${error.message}`);
    res.status(500).json({ error: 'Failed to fetch students' });
  }
});

// =====================
// GET /api/students/:id
// =====================
router.get('/:id', protect, async (req, res) => {
  try {
    const student = await Student.findById(req.params.id).populate('registeredBy', 'name email');
    if (!student) return res.status(404).json({ error: 'Student not found' });
    res.json({ student });
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch student' });
  }
});

// =====================
// POST /api/students
// =====================
router.post('/', protect, async (req, res) => {
  try {
    const { name, rollNumber, email, phone, class: studentClass, section, semester, department } = req.body;

    // Check for duplicate roll number
    const existing = await Student.findOne({ rollNumber: rollNumber.toUpperCase() });
    if (existing) {
      return res.status(400).json({ error: 'Roll number already registered' });
    }

    const student = await Student.create({
      name, rollNumber, email, phone,
      class: studentClass, section, semester, department,
      registeredBy: req.user._id
    });

    logger.info(`Student registered: ${rollNumber} - ${name}`);
    res.status(201).json({ message: 'Student registered successfully', student });

  } catch (error) {
    logger.error(`Create student error: ${error.message}`);
    res.status(500).json({ error: error.message });
  }
});

// =====================
// PUT /api/students/:id
// =====================
router.put('/:id', protect, async (req, res) => {
  try {
    const student = await Student.findByIdAndUpdate(req.params.id, req.body, {
      new: true, runValidators: true
    });
    if (!student) return res.status(404).json({ error: 'Student not found' });
    res.json({ message: 'Student updated', student });
  } catch (error) {
    res.status(500).json({ error: 'Failed to update student' });
  }
});

// =====================
// DELETE /api/students/:id
// =====================
router.delete('/:id', protect, async (req, res) => {
  try {
    const student = await Student.findByIdAndUpdate(
      req.params.id,
      { isActive: false },
      { new: true }
    );
    if (!student) return res.status(404).json({ error: 'Student not found' });
    res.json({ message: 'Student removed successfully' });
  } catch (error) {
    res.status(500).json({ error: 'Failed to delete student' });
  }
});

// =====================
// POST /api/students/:id/upload-faces
// Upload face images for a student
// =====================
router.post('/:id/upload-faces', protect, upload.array('images', 10), async (req, res) => {
  try {
    const student = await Student.findById(req.params.id);
    if (!student) return res.status(404).json({ error: 'Student not found' });

    if (!req.files || req.files.length === 0) {
      return res.status(400).json({ error: 'No images uploaded' });
    }

    // Save image paths
    const imagePaths = req.files.map(f => f.path);
    student.faceImages.push(...imagePaths);
    await student.save();

    // Now trigger embedding generation via Python AI service
    try {
      const form = new FormData();
      form.append('student_id', student._id.toString());
      form.append('roll_number', student.rollNumber);
      
      req.files.forEach(f => {
        form.append('images', fs.createReadStream(f.path), f.filename);
      });

      const aiResponse = await fetch(`${process.env.AI_SERVICE_URL}/face/register`, {
        method: 'POST',
        body: form,
        headers: form.getHeaders()
      });

      if (aiResponse.ok) {
        student.embeddingsGenerated = true;
        student.lastTrainedAt = new Date();
        await student.save();
        logger.info(`Embeddings generated for student ${student.rollNumber}`);
      }
    } catch (aiError) {
      // AI service may not be running; continue without embeddings
      logger.warn(`AI service not available: ${aiError.message}`);
    }

    res.json({
      message: `${req.files.length} image(s) uploaded successfully`,
      imagesCount: student.faceImages.length,
      embeddingsGenerated: student.embeddingsGenerated
    });

  } catch (error) {
    logger.error(`Upload faces error: ${error.message}`);
    res.status(500).json({ error: 'Failed to upload face images' });
  }
});

// =====================
// POST /api/students/:id/retrain
// Retrain face embeddings
// =====================
router.post('/:id/retrain', protect, async (req, res) => {
  try {
    const student = await Student.findById(req.params.id);
    if (!student) return res.status(404).json({ error: 'Student not found' });

    const response = await fetch(`${process.env.AI_SERVICE_URL}/face/retrain/${student._id}`, {
      method: 'POST'
    });

    if (response.ok) {
      student.lastTrainedAt = new Date();
      await student.save();
      res.json({ message: 'Face model retrained successfully' });
    } else {
      res.status(500).json({ error: 'Retraining failed at AI service' });
    }
  } catch (error) {
    res.status(500).json({ error: 'AI service unavailable' });
  }
});

module.exports = router;
