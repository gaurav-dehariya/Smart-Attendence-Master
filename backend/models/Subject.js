/**
 * Subject Model
 */

const mongoose = require('mongoose');

const subjectSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Subject name is required'],
    trim: true
  },

  code: {
    type: String,
    required: [true, 'Subject code is required'],
    uppercase: true,
    trim: true,
    unique: true
  },

  class: {
    type: String,
    required: true
  },

  semester: Number,

  department: String,

  teacher: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },

  totalClasses: {
    type: Number,
    default: 0
  },

  isActive: {
    type: Boolean,
    default: true
  }
}, {
  timestamps: true
});

module.exports = mongoose.model('Subject', subjectSchema);
