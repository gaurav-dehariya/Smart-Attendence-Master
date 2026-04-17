/**
 * Attendance Model
 * Records each attendance session
 */

const mongoose = require('mongoose');

// Individual student attendance record within a session
const studentAttendanceSchema = new mongoose.Schema({
  student: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Student',
    required: true
  },
  rollNumber: String,    // Denormalized for fast queries
  studentName: String,   // Denormalized for fast queries
  status: {
    type: String,
    enum: ['present', 'absent', 'late'],
    default: 'absent'
  },
  confidence: {
    type: Number,       // Face recognition confidence score (0-1)
    min: 0,
    max: 1
  },
  markedAt: {
    type: Date,
    default: Date.now
  }
}, { _id: false });

// Full attendance session (one per class + date)
const attendanceSchema = new mongoose.Schema({
  subject: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Subject',
    required: true
  },
  subjectName: String,   // Denormalized
  subjectCode: String,   // Denormalized

  class: {
    type: String,
    required: true
  },

  date: {
    type: Date,
    required: true,
    default: Date.now
  },

  // Capture method
  captureMethod: {
    type: String,
    enum: ['face_recognition', 'manual'],
    default: 'face_recognition'
  },

  // Path to captured class photo
  classPhoto: String,

  // Array of all students in that class with status
  attendanceList: [studentAttendanceSchema],

  // Session statistics
  stats: {
    totalStudents: { type: Number, default: 0 },
    presentCount:  { type: Number, default: 0 },
    absentCount:   { type: Number, default: 0 },
    lateCount:     { type: Number, default: 0 },
    attendancePercentage: { type: Number, default: 0 }
  },

  // Who recorded this attendance
  recordedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },

  notes: String

}, {
  timestamps: true
});

// =====================
// Compound index for common queries
// =====================
attendanceSchema.index({ subject: 1, date: 1 });
attendanceSchema.index({ class: 1, date: 1 });
attendanceSchema.index({ date: 1 });

// =====================
// Pre-save: Auto-calculate stats
// =====================
attendanceSchema.pre('save', function(next) {
  if (this.attendanceList && this.attendanceList.length > 0) {
    const total = this.attendanceList.length;
    const present = this.attendanceList.filter(a => a.status === 'present').length;
    const late = this.attendanceList.filter(a => a.status === 'late').length;
    const absent = total - present - late;

    this.stats = {
      totalStudents: total,
      presentCount: present + late, // late counts as present
      absentCount: absent,
      lateCount: late,
      attendancePercentage: total > 0 ? Math.round(((present + late) / total) * 100) : 0
    };
  }
  next();
});

module.exports = mongoose.model('Attendance', attendanceSchema);
