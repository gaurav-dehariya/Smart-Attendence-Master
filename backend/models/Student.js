/**
 * Student Model
 * Stores student info + face embedding references
 */

const mongoose = require('mongoose');

const studentSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Student name is required'],
    trim: true
  },

  rollNumber: {
    type: String,
    required: [true, 'Roll number is required'],
    unique: true,
    uppercase: true,
    trim: true
  },

  email: {
    type: String,
    lowercase: true,
    trim: true,
    sparse: true // allows multiple null values
  },

  phone: String,

  class: {
    type: String,
    required: [true, 'Class is required'],
    trim: true
    // e.g. "CSE-A", "IT-3B"
  },

  section: {
    type: String,
    trim: true
  },

  semester: {
    type: Number,
    min: 1,
    max: 8
  },

  department: {
    type: String,
    trim: true
  },

  // Paths to uploaded face images
  faceImages: [{
    type: String // file paths
  }],

  // Whether face embeddings have been generated for this student
  embeddingsGenerated: {
    type: Boolean,
    default: false
  },

  // Timestamp of last face re-training
  lastTrainedAt: Date,

  // Quick attendance stats (updated on each attendance record)
  attendanceStats: {
    totalClasses: { type: Number, default: 0 },
    attendedClasses: { type: Number, default: 0 },
    percentage: { type: Number, default: 0 }
  },

  isActive: {
    type: Boolean,
    default: true
  },

  registeredBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  }
}, {
  timestamps: true
});

// =====================
// Virtual: Attendance %
// =====================
studentSchema.virtual('attendancePercentage').get(function() {
  if (!this.attendanceStats.totalClasses) return 0;
  return Math.round(
    (this.attendanceStats.attendedClasses / this.attendanceStats.totalClasses) * 100
  );
});

// =====================
// Index for fast roll number lookup
// =====================
studentSchema.index({ rollNumber: 1 });
studentSchema.index({ class: 1 });

module.exports = mongoose.model('Student', studentSchema);
