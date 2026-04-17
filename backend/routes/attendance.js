/**
 * Attendance Routes
 * Core face recognition + manual attendance
 */

const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const fetch = require('node-fetch');
const FormData = require('form-data');
const Attendance = require('../models/Attendance');
const Student = require('../models/Student');
const Subject = require('../models/Subject');
const { protect } = require('../middleware/auth');
const logger = require('../utils/logger');

// Multer for class photos
const classPhotoStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    const dir = path.join(__dirname, '../uploads/attendance', new Date().toISOString().split('T')[0]);
    fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename: (req, file, cb) => {
    cb(null, `class_${Date.now()}.jpg`);
  }
});

const uploadPhoto = multer({ storage: classPhotoStorage });

// =====================
// POST /api/attendance/recognize
// Capture class photo → recognize faces → mark attendance
// =====================
router.post('/recognize', protect, uploadPhoto.single('classPhoto'), async (req, res) => {
  try {
    const { subjectId, class: studentClass } = req.body;

    if (!req.file) return res.status(400).json({ error: 'Class photo required' });
    if (!subjectId) return res.status(400).json({ error: 'Subject ID required' });

    const subject = await Subject.findById(subjectId);
    if (!subject) return res.status(404).json({ error: 'Subject not found' });

    // Get all students in this class
    const allStudents = await Student.find({ class: studentClass, isActive: true });

    let recognizedRollNumbers = [];
    let recognitionDetails = [];

    // Call Python AI service for face recognition
    try {
      const form = new FormData();
      form.append('image', fs.createReadStream(req.file.path), req.file.filename);
      form.append('class', studentClass);

      const aiResponse = await fetch(`${process.env.AI_SERVICE_URL}/face/recognize`, {
        method: 'POST',
        body: form,
        headers: form.getHeaders()
      });

      if (aiResponse.ok) {
        const result = await aiResponse.json();
        recognizedRollNumbers = result.recognized || [];
        recognitionDetails = result.details || [];
        logger.info(`Recognition result: ${recognizedRollNumbers.length} faces recognized`);
      } else {
        logger.warn('Face recognition service returned error, using empty list');
      }
    } catch (aiError) {
      logger.warn(`AI service unavailable: ${aiError.message}`);
      // Continue with empty recognition - admin can mark manually
    }

    // Build attendance list
    const attendanceList = allStudents.map(student => {
      const detail = recognitionDetails.find(d => d.roll_number === student.rollNumber);
      const isPresent = recognizedRollNumbers.includes(student.rollNumber);
      
      return {
        student: student._id,
        rollNumber: student.rollNumber,
        studentName: student.name,
        status: isPresent ? 'present' : 'absent',
        confidence: detail ? detail.confidence : 0
      };
    });

    // Create attendance record
    const attendance = await Attendance.create({
      subject: subject._id,
      subjectName: subject.name,
      subjectCode: subject.code,
      class: studentClass,
      date: new Date(),
      captureMethod: 'face_recognition',
      classPhoto: req.file.path,
      attendanceList,
      recordedBy: req.user._id
    });

    // Update student attendance stats
    for (const record of attendanceList) {
      await Student.findByIdAndUpdate(record.student, {
        $inc: {
          'attendanceStats.totalClasses': 1,
          'attendanceStats.attendedClasses': record.status === 'present' ? 1 : 0
        }
      });
    }

    // Recalculate percentage for updated students
    for (const record of attendanceList) {
      const student = await Student.findById(record.student);
      if (student) {
        student.attendanceStats.percentage = student.attendanceStats.totalClasses > 0
          ? Math.round((student.attendanceStats.attendedClasses / student.attendanceStats.totalClasses) * 100)
          : 0;
        await student.save();
      }
    }

    logger.info(`Attendance recorded for ${studentClass}, ${subject.name} - ${attendance.stats.presentCount}/${attendance.stats.totalStudents} present`);

    res.status(201).json({
      message: 'Attendance recorded successfully',
      attendance: {
        id: attendance._id,
        subject: subject.name,
        class: studentClass,
        date: attendance.date,
        stats: attendance.stats,
        attendanceList: attendance.attendanceList
      }
    });

  } catch (error) {
    logger.error(`Recognize attendance error: ${error.message}`);
    res.status(500).json({ error: 'Failed to process attendance' });
  }
});

// =====================
// POST /api/attendance/manual
// Manual attendance entry
// =====================
router.post('/manual', protect, async (req, res) => {
  try {
    const { subjectId, class: studentClass, date, attendanceData } = req.body;
    // attendanceData: [{ studentId, status }]

    const subject = await Subject.findById(subjectId);
    if (!subject) return res.status(404).json({ error: 'Subject not found' });

    const attendanceList = attendanceData.map(d => ({
      student: d.studentId,
      rollNumber: d.rollNumber,
      studentName: d.studentName,
      status: d.status
    }));

    const attendance = await Attendance.create({
      subject: subject._id,
      subjectName: subject.name,
      subjectCode: subject.code,
      class: studentClass,
      date: date ? new Date(date) : new Date(),
      captureMethod: 'manual',
      attendanceList,
      recordedBy: req.user._id
    });

    res.status(201).json({ message: 'Attendance saved', attendance });
  } catch (error) {
    res.status(500).json({ error: 'Failed to save attendance' });
  }
});

// =====================
// GET /api/attendance
// List attendance sessions
// =====================
router.get('/', protect, async (req, res) => {
  try {
    const { subject, class: cls, date, startDate, endDate, page = 1, limit = 20 } = req.query;
    
    const query = {};
    if (subject) query.subject = subject;
    if (cls) query.class = cls;
    if (date) {
      const d = new Date(date);
      query.date = {
        $gte: new Date(d.setHours(0,0,0,0)),
        $lt: new Date(d.setHours(23,59,59,999))
      };
    }
    if (startDate && endDate) {
      query.date = { $gte: new Date(startDate), $lte: new Date(endDate) };
    }

    const total = await Attendance.countDocuments(query);
    const records = await Attendance.find(query)
      .populate('subject', 'name code')
      .populate('recordedBy', 'name')
      .select('-attendanceList') // Omit list for performance in overview
      .sort({ date: -1 })
      .skip((page - 1) * limit)
      .limit(parseInt(limit));

    res.json({ records, total, page: parseInt(page) });
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch attendance' });
  }
});

// =====================
// GET /api/attendance/:id
// Get single attendance record with full list
// =====================
router.get('/:id', protect, async (req, res) => {
  try {
    const record = await Attendance.findById(req.params.id)
      .populate('subject', 'name code')
      .populate('recordedBy', 'name')
      .populate('attendanceList.student', 'name rollNumber class');

    if (!record) return res.status(404).json({ error: 'Record not found' });
    res.json({ record });
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch record' });
  }
});

// =====================
// PATCH /api/attendance/:id/update-student
// Update individual student status
// =====================
router.patch('/:id/update-student', protect, async (req, res) => {
  try {
    const { rollNumber, status } = req.body;
    const record = await Attendance.findById(req.params.id);
    if (!record) return res.status(404).json({ error: 'Record not found' });

    const entry = record.attendanceList.find(e => e.rollNumber === rollNumber);
    if (!entry) return res.status(404).json({ error: 'Student not in this record' });

    entry.status = status;
    await record.save(); // Pre-save hook recalculates stats

    res.json({ message: 'Updated', stats: record.stats });
  } catch (error) {
    res.status(500).json({ error: 'Failed to update' });
  }
});

module.exports = router;
