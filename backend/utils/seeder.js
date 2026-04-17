/**
 * Database Seeder
 * Populates the database with demo users, students, subjects
 * Run: node utils/seeder.js
 */

require('dotenv').config()
const mongoose = require('mongoose')
const User    = require('../models/User')
const Student = require('../models/Student')
const Subject = require('../models/Subject')
const logger  = require('./logger')

const connectDB = async () => {
  await mongoose.connect(process.env.MONGO_URI || 'mongodb://localhost:27017/smart_attendance')
  logger.info('✅ Connected to MongoDB')
}

const seed = async () => {
  await connectDB()

  // Clear existing data
  await Promise.all([User.deleteMany(), Student.deleteMany(), Subject.deleteMany()])
  logger.info('🗑  Cleared existing data')

  // ── Users ──────────────────────────────────────────────────────────────────
  const admin = await User.create({
    name: 'Dr. Admin User',
    email: 'admin@college.edu',
    password: 'Admin@123',
    role: 'admin',
    department: 'Computer Science'
  })

  const teacher = await User.create({
    name: 'Prof. Ramesh Kumar',
    email: 'teacher@college.edu',
    password: 'Teacher@123',
    role: 'teacher',
    department: 'Computer Science'
  })

  logger.info('👤 Users created')

  // ── Subjects ───────────────────────────────────────────────────────────────
  const subjects = await Subject.insertMany([
    { name: 'Data Structures',      code: 'CS301', class: 'CSE-A', semester: 3, department: 'CSE', teacher: teacher._id },
    { name: 'Operating Systems',    code: 'CS302', class: 'CSE-A', semester: 3, department: 'CSE', teacher: teacher._id },
    { name: 'Computer Networks',    code: 'CS401', class: 'CSE-B', semester: 4, department: 'CSE', teacher: teacher._id },
    { name: 'Database Management',  code: 'CS303', class: 'CSE-A', semester: 3, department: 'CSE', teacher: admin._id  },
    { name: 'Machine Learning',     code: 'CS501', class: 'CSE-C', semester: 5, department: 'CSE', teacher: teacher._id },
    { name: 'Web Development',      code: 'CS304', class: 'CSE-B', semester: 3, department: 'CSE', teacher: admin._id  },
  ])

  logger.info(`📚 ${subjects.length} subjects created`)

  // ── Students ───────────────────────────────────────────────────────────────
  const studentData = []
  const classes = ['CSE-A', 'CSE-B', 'CSE-C']
  const firstNames = ['Aarav','Priya','Rahul','Sneha','Arjun','Divya','Karan','Ananya','Vikram','Pooja','Rohit','Meera','Amit','Kavya','Suresh']
  const lastNames  = ['Sharma','Patel','Singh','Kumar','Gupta','Verma','Rao','Joshi','Mehta','Shah','Reddy','Nair','Pillai','Iyer','Sinha']

  let rollCounter = 1
  classes.forEach(cls => {
    for (let i = 0; i < 15; i++) {
      const fn = firstNames[(rollCounter + i) % firstNames.length]
      const ln = lastNames[(rollCounter * 2 + i) % lastNames.length]
      studentData.push({
        name:        `${fn} ${ln}`,
        rollNumber:  `${cls.replace('-', '')}-${String(rollCounter).padStart(3, '0')}`,
        email:       `${fn.toLowerCase()}.${ln.toLowerCase()}${rollCounter}@student.edu`,
        class:       cls,
        department:  'Computer Science',
        semester:    3 + classes.indexOf(cls),
        embeddingsGenerated: false,
        attendanceStats: {
          totalClasses:    Math.floor(Math.random() * 30) + 10,
          attendedClasses: Math.floor(Math.random() * 25) + 5,
          percentage:      Math.floor(Math.random() * 40) + 60,
        },
        registeredBy: teacher._id
      })
      rollCounter++
    }
  })

  const students = await Student.insertMany(studentData)
  logger.info(`🎓 ${students.length} students created`)

  logger.info('\n✅ Database seeded successfully!\n')
  logger.info('Demo credentials:')
  logger.info('  Admin:   admin@college.edu   / Admin@123')
  logger.info('  Teacher: teacher@college.edu / Teacher@123')

  await mongoose.disconnect()
  process.exit(0)
}

seed().catch(err => {
  logger.error(err)
  process.exit(1)
})
