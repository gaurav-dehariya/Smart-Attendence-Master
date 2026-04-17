/**
 * Reports Routes
 * Analytics + CSV Export
 */

const express = require('express');
const router = express.Router();
const Attendance = require('../models/Attendance');
const Student = require('../models/Student');
const Subject = require('../models/Subject');
const { protect } = require('../middleware/auth');

// =====================
// GET /api/reports/dashboard
// Overall stats for dashboard
// =====================
router.get('/dashboard', protect, async (req, res) => {
  try {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    const [
      totalStudents,
      totalSubjects,
      todayRecords,
      recentRecords
    ] = await Promise.all([
      Student.countDocuments({ isActive: true }),
      Subject.countDocuments({ isActive: true }),
      Attendance.find({ date: { $gte: today, $lt: tomorrow } }),
      Attendance.find({})
        .sort({ date: -1 })
        .limit(5)
        .populate('subject', 'name code')
        .select('subjectName class date stats')
    ]);

    // Today's avg attendance
    const todayAvg = todayRecords.length > 0
      ? Math.round(todayRecords.reduce((sum, r) => sum + r.stats.attendancePercentage, 0) / todayRecords.length)
      : 0;

    // 7-day trend
    const last7Days = [];
    for (let i = 6; i >= 0; i--) {
      const day = new Date(today);
      day.setDate(day.getDate() - i);
      const next = new Date(day);
      next.setDate(next.getDate() + 1);
      
      const recs = await Attendance.find({ date: { $gte: day, $lt: next } });
      const avg = recs.length > 0
        ? Math.round(recs.reduce((s, r) => s + r.stats.attendancePercentage, 0) / recs.length)
        : 0;
      
      last7Days.push({
        date: day.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }),
        attendance: avg
      });
    }

    res.json({
      stats: {
        totalStudents,
        totalSubjects,
        todayClasses: todayRecords.length,
        avgAttendanceToday: todayAvg
      },
      trend: last7Days,
      recentRecords
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch dashboard data' });
  }
});

// =====================
// GET /api/reports/student/:studentId
// Per-student attendance report
// =====================
router.get('/student/:studentId', protect, async (req, res) => {
  try {
    const student = await Student.findById(req.params.studentId);
    if (!student) return res.status(404).json({ error: 'Student not found' });

    // Get all attendance records where this student appears
    const records = await Attendance.find({
      'attendanceList.student': student._id
    })
    .populate('subject', 'name code')
    .sort({ date: -1 });

    // Build per-subject breakdown
    const subjectMap = {};
    
    records.forEach(rec => {
      const entry = rec.attendanceList.find(
        e => e.student.toString() === student._id.toString()
      );
      if (!entry) return;

      const key = rec.subjectName || rec.subject?.name || 'Unknown';
      if (!subjectMap[key]) {
        subjectMap[key] = { total: 0, present: 0, absent: 0 };
      }
      subjectMap[key].total++;
      if (entry.status === 'present' || entry.status === 'late') {
        subjectMap[key].present++;
      } else {
        subjectMap[key].absent++;
      }
    });

    const subjectBreakdown = Object.entries(subjectMap).map(([subject, data]) => ({
      subject,
      total: data.total,
      present: data.present,
      absent: data.absent,
      percentage: data.total > 0 ? Math.round((data.present / data.total) * 100) : 0
    }));

    res.json({
      student: {
        name: student.name,
        rollNumber: student.rollNumber,
        class: student.class
      },
      overall: student.attendanceStats,
      subjectBreakdown,
      totalRecords: records.length
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch student report' });
  }
});

// =====================
// GET /api/reports/export-csv
// Export attendance to CSV
// =====================
router.get('/export-csv', protect, async (req, res) => {
  try {
    const { subjectId, class: cls, startDate, endDate } = req.query;

    const query = {};
    if (subjectId) query.subject = subjectId;
    if (cls) query.class = cls;
    if (startDate || endDate) {
      query.date = {};
      if (startDate) query.date.$gte = new Date(startDate);
      if (endDate) query.date.$lte = new Date(endDate);
    }

    const records = await Attendance.find(query)
      .populate('subject', 'name code')
      .sort({ date: -1 });

    // Build CSV
    const rows = [
      ['Date', 'Subject', 'Subject Code', 'Class', 'Roll Number', 'Student Name', 'Status', 'Confidence']
    ];

    records.forEach(rec => {
      rec.attendanceList.forEach(entry => {
        rows.push([
          new Date(rec.date).toLocaleDateString(),
          rec.subjectName || rec.subject?.name || '',
          rec.subjectCode || rec.subject?.code || '',
          rec.class,
          entry.rollNumber,
          entry.studentName,
          entry.status,
          entry.confidence ? (entry.confidence * 100).toFixed(1) + '%' : 'N/A'
        ]);
      });
    });

    const csv = rows.map(row => row.map(cell => `"${cell}"`).join(',')).join('\n');

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename="attendance_export_${Date.now()}.csv"`);
    res.send(csv);

  } catch (error) {
    res.status(500).json({ error: 'Failed to export CSV' });
  }
});

// =====================
// GET /api/reports/subject/:subjectId
// Subject-wise attendance report
// =====================
router.get('/subject/:subjectId', protect, async (req, res) => {
  try {
    const { startDate, endDate } = req.query;
    
    const query = { subject: req.params.subjectId };
    if (startDate && endDate) {
      query.date = { $gte: new Date(startDate), $lte: new Date(endDate) };
    }

    const records = await Attendance.find(query).sort({ date: -1 });
    
    const summary = {
      totalSessions: records.length,
      avgAttendance: records.length > 0
        ? Math.round(records.reduce((s, r) => s + r.stats.attendancePercentage, 0) / records.length)
        : 0,
      sessionData: records.map(r => ({
        date: r.date,
        present: r.stats.presentCount,
        absent: r.stats.absentCount,
        percentage: r.stats.attendancePercentage
      }))
    };

    res.json(summary);
  } catch (error) {
    res.status(500).json({ error: 'Failed to generate report' });
  }
});

module.exports = router;
