import { useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Users, Plus, Search, Upload, Trash2, Edit3,
  X, Camera, CheckCircle, AlertCircle, ChevronDown
} from 'lucide-react'
import api from '../utils/api'

export default function StudentsPage() {
  const [students,  setStudents]  = useState([])
  const [loading,   setLoading]   = useState(true)
  const [search,    setSearch]    = useState('')
  const [showModal, setShowModal] = useState(false)
  const [editStudent, setEditStudent] = useState(null)
  const [uploadModal, setUploadModal] = useState(null) // student to upload photos for

  const fetchStudents = (q = '') => {
    setLoading(true)
    api.get('/students', { params: { search: q, limit: 100 } })
      .then(r => setStudents(r.data.students || []))
      .catch(console.error)
      .finally(() => setLoading(false))
  }

  useEffect(() => { fetchStudents() }, [])

  const handleDelete = async id => {
    if (!confirm('Remove this student?')) return
    await api.delete(`/students/${id}`)
    fetchStudents()
  }

  const filtered = students.filter(s =>
    !search || s.name.toLowerCase().includes(search.toLowerCase()) || s.rollNumber.toLowerCase().includes(search.toLowerCase())
  )

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-white flex items-center gap-2">
            <Users className="text-primary-400" size={24} />
            Students
          </h2>
          <p className="text-slate-400 text-sm mt-1">{students.length} registered students</p>
        </div>
        <button
          onClick={() => { setEditStudent(null); setShowModal(true) }}
          className="btn-primary flex items-center gap-2 text-sm"
        >
          <Plus size={16} /> Add Student
        </button>
      </div>

      {/* Search */}
      <div className="relative max-w-sm">
        <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" />
        <input
          className="input-dark pl-9"
          placeholder="Search by name or roll number…"
          value={search}
          onChange={e => { setSearch(e.target.value); fetchStudents(e.target.value) }}
        />
      </div>

      {/* Table */}
      <div className="glass-card overflow-hidden">
        {loading ? (
          <div className="p-6 space-y-3">
            {[1,2,3,4,5].map(i => <div key={i} className="shimmer h-12 rounded-xl" />)}
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-16 text-center">
            <Users size={40} className="text-slate-600 mx-auto mb-3" />
            <p className="text-slate-500">No students found</p>
            <button onClick={() => setShowModal(true)} className="btn-primary text-sm mt-4">
              Register First Student
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Student</th>
                  <th>Roll No.</th>
                  <th>Class</th>
                  <th>Attendance</th>
                  <th>Face Data</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((s, i) => (
                  <motion.tr
                    key={s._id}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: i * 0.03 }}
                  >
                    <td>
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-full bg-gradient-to-br from-primary-500 to-purple-600 flex items-center justify-center text-xs font-bold text-white">
                          {s.name[0]}
                        </div>
                        <div>
                          <p className="font-medium text-slate-200">{s.name}</p>
                          <p className="text-xs text-slate-500">{s.email || '—'}</p>
                        </div>
                      </div>
                    </td>
                    <td><code className="text-primary-400 text-xs">{s.rollNumber}</code></td>
                    <td>{s.class}</td>
                    <td>
                      <div className="flex items-center gap-2">
                        <div className="w-16 h-1.5 rounded-full bg-white/10">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-primary-500 to-emerald-500"
                            style={{ width: `${s.attendanceStats?.percentage || 0}%` }}
                          />
                        </div>
                        <span className="text-xs text-slate-400">{s.attendanceStats?.percentage || 0}%</span>
                      </div>
                    </td>
                    <td>
                      {s.embeddingsGenerated
                        ? <span className="flex items-center gap-1 text-xs text-emerald-400"><CheckCircle size={13} /> Trained</span>
                        : <span className="flex items-center gap-1 text-xs text-amber-400"><AlertCircle size={13} /> Pending</span>
                      }
                    </td>
                    <td>
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => setUploadModal(s)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-primary-400 hover:bg-primary-500/10 transition-colors"
                          title="Upload face images"
                        >
                          <Camera size={15} />
                        </button>
                        <button
                          onClick={() => { setEditStudent(s); setShowModal(true) }}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-blue-400 hover:bg-blue-500/10 transition-colors"
                        >
                          <Edit3 size={15} />
                        </button>
                        <button
                          onClick={() => handleDelete(s._id)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-red-400 hover:bg-red-500/10 transition-colors"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </td>
                  </motion.tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add/Edit modal */}
      <AnimatePresence>
        {showModal && (
          <StudentModal
            student={editStudent}
            onClose={() => setShowModal(false)}
            onSaved={() => { setShowModal(false); fetchStudents() }}
          />
        )}
        {uploadModal && (
          <FaceUploadModal
            student={uploadModal}
            onClose={() => { setUploadModal(null); fetchStudents() }}
          />
        )}
      </AnimatePresence>
    </div>
  )
}

// ── Add/Edit Student Modal ───────────────────────────────────────────────────
function StudentModal({ student, onClose, onSaved }) {
  const [form, setForm] = useState({
    name: student?.name || '',
    rollNumber: student?.rollNumber || '',
    email: student?.email || '',
    class: student?.class || '',
    section: student?.section || '',
    semester: student?.semester || '',
    department: student?.department || '',
  })
  const [saving, setSaving] = useState(false)
  const [error, setError]   = useState('')

  const set = (k, v) => setForm(f => ({ ...f, [k]: v }))

  const handleSubmit = async e => {
    e.preventDefault()
    setSaving(true)
    setError('')
    try {
      if (student) {
        await api.put(`/students/${student._id}`, form)
      } else {
        await api.post('/students', form)
      }
      onSaved()
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to save')
    } finally {
      setSaving(false)
    }
  }

  return (
    <ModalOverlay onClose={onClose}>
      <div className="glass-card p-6 w-full max-w-lg">
        <div className="flex items-center justify-between mb-5">
          <h3 className="font-semibold text-white">{student ? 'Edit Student' : 'Add New Student'}</h3>
          <button onClick={onClose} className="text-slate-500 hover:text-slate-300"><X size={18} /></button>
        </div>

        {error && <p className="text-red-400 text-sm mb-4">{error}</p>}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="col-span-2">
              <label className="block text-xs text-slate-400 mb-1">Full Name *</label>
              <input className="input-dark" required value={form.name} onChange={e => set('name', e.target.value)} />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Roll Number *</label>
              <input className="input-dark" required placeholder="CSE001" value={form.rollNumber} onChange={e => set('rollNumber', e.target.value)} />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Class / Section *</label>
              <input className="input-dark" required placeholder="CSE-A" value={form.class} onChange={e => set('class', e.target.value)} />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Email</label>
              <input className="input-dark" type="email" value={form.email} onChange={e => set('email', e.target.value)} />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Semester</label>
              <input className="input-dark" type="number" min={1} max={8} value={form.semester} onChange={e => set('semester', e.target.value)} />
            </div>
            <div className="col-span-2">
              <label className="block text-xs text-slate-400 mb-1">Department</label>
              <input className="input-dark" placeholder="Computer Science & Engineering" value={form.department} onChange={e => set('department', e.target.value)} />
            </div>
          </div>

          <div className="flex gap-3 pt-2">
            <button type="button" onClick={onClose} className="btn-secondary flex-1 text-sm">Cancel</button>
            <button type="submit" disabled={saving} className="btn-primary flex-1 text-sm">
              {saving ? 'Saving…' : student ? 'Update' : 'Register Student'}
            </button>
          </div>
        </form>
      </div>
    </ModalOverlay>
  )
}

// ── Face Upload Modal ────────────────────────────────────────────────────────
function FaceUploadModal({ student, onClose }) {
  const [files,     setFiles]     = useState([])
  const [uploading, setUploading] = useState(false)
  const [done,      setDone]      = useState(false)
  const [message,   setMessage]   = useState('')

  const handleUpload = async () => {
    if (!files.length) return
    setUploading(true)
    const fd = new FormData()
    files.forEach(f => fd.append('images', f))
    try {
      const { data } = await api.post(`/students/${student._id}/upload-faces`, fd, {
        headers: { 'Content-Type': 'multipart/form-data' }
      })
      setMessage(data.message)
      setDone(true)
    } catch (err) {
      setMessage(err.response?.data?.error || 'Upload failed')
    } finally {
      setUploading(false)
    }
  }

  return (
    <ModalOverlay onClose={onClose}>
      <div className="glass-card p-6 w-full max-w-md">
        <div className="flex items-center justify-between mb-5">
          <div>
            <h3 className="font-semibold text-white">Upload Face Images</h3>
            <p className="text-xs text-slate-400">{student.name} · {student.rollNumber}</p>
          </div>
          <button onClick={onClose} className="text-slate-500 hover:text-slate-300"><X size={18} /></button>
        </div>

        {done ? (
          <div className="text-center py-6 space-y-3">
            <CheckCircle size={40} className="text-emerald-400 mx-auto" />
            <p className="text-slate-300 text-sm">{message}</p>
            <button onClick={onClose} className="btn-primary text-sm">Done</button>
          </div>
        ) : (
          <>
            <label className="block w-full cursor-pointer">
              <div className="border-2 border-dashed border-white/20 rounded-xl p-8 text-center hover:border-primary-500/50 transition-colors">
                <Upload size={28} className="text-slate-500 mx-auto mb-2" />
                <p className="text-slate-400 text-sm">Click to select 3–10 face photos</p>
                <p className="text-slate-600 text-xs mt-1">JPG / PNG / WEBP · Max 10MB each</p>
                {files.length > 0 && (
                  <p className="text-primary-400 text-sm mt-2 font-medium">{files.length} file(s) selected</p>
                )}
              </div>
              <input
                type="file" multiple accept="image/*" className="hidden"
                onChange={e => setFiles(Array.from(e.target.files))}
              />
            </label>

            <div className="mt-4 space-y-2 text-xs text-slate-500">
              <p>📸 Tips for best recognition accuracy:</p>
              <ul className="list-disc list-inside space-y-0.5 ml-2">
                <li>Use clear, well-lit photos</li>
                <li>Include different angles and expressions</li>
                <li>No glasses or masks if possible</li>
                <li>Upload at least 5 photos</li>
              </ul>
            </div>

            <div className="flex gap-3 mt-5">
              <button onClick={onClose} className="btn-secondary flex-1 text-sm">Cancel</button>
              <button onClick={handleUpload} disabled={!files.length || uploading} className="btn-primary flex-1 text-sm">
                {uploading ? 'Uploading…' : 'Upload & Train'}
              </button>
            </div>
          </>
        )}
      </div>
    </ModalOverlay>
  )
}

// ── Shared overlay ───────────────────────────────────────────────────────────
function ModalOverlay({ children, onClose }) {
  return (
    <motion.div
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(4px)' }}
      onClick={e => { if (e.target === e.currentTarget) onClose() }}
    >
      <motion.div initial={{ scale: 0.95, y: 20 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.95 }}>
        {children}
      </motion.div>
    </motion.div>
  )
}
