import { useEffect, useRef, useState, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Camera, RefreshCw, CheckCircle, XCircle,
  Users, Zap, AlertTriangle, ChevronDown
} from 'lucide-react'
import api from '../utils/api'
import { format } from 'date-fns'

export default function AttendancePage() {
  const videoRef    = useRef(null)
  const canvasRef   = useRef(null)
  const streamRef   = useRef(null)

  const [subjects,     setSubjects]     = useState([])
  const [selectedSub,  setSelectedSub]  = useState('')
  const [selectedClass,setSelectedClass]= useState('')
  const [webcamOn,     setWebcamOn]     = useState(false)
  const [capturing,    setCapturing]    = useState(false)
  const [processing,   setProcessing]   = useState(false)
  const [result,       setResult]       = useState(null)
  const [error,        setError]        = useState('')
  const [classes,      setClasses]      = useState([])

  // Fetch subjects & derive class list
  useEffect(() => {
    api.get('/subjects').then(r => {
      setSubjects(r.data.subjects || [])
      const cls = [...new Set((r.data.subjects || []).map(s => s.class).filter(Boolean))]
      setClasses(cls)
      if (cls.length) setSelectedClass(cls[0])
    }).catch(console.error)
  }, [])

  // Start webcam
  const startWebcam = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: 1280, height: 720, facingMode: 'user' }
      })
      streamRef.current = stream
      if (videoRef.current) {
        videoRef.current.srcObject = stream
        await videoRef.current.play()
      }
      setWebcamOn(true)
      setError('')
    } catch (err) {
      setError('Cannot access webcam. Please allow camera permissions.')
    }
  }

  // Stop webcam
  const stopWebcam = useCallback(() => {
    streamRef.current?.getTracks().forEach(t => t.stop())
    streamRef.current = null
    setWebcamOn(false)
  }, [])

  // Cleanup on unmount
  useEffect(() => () => stopWebcam(), [stopWebcam])

  // Capture frame → send to backend
  const captureAndRecognize = async () => {
    if (!videoRef.current || !canvasRef.current) return
    if (!selectedSub || !selectedClass) {
      setError('Please select a subject and class first.')
      return
    }

    setCapturing(true)

    // Draw current video frame to canvas
    const canvas = canvasRef.current
    canvas.width  = videoRef.current.videoWidth
    canvas.height = videoRef.current.videoHeight
    canvas.getContext('2d').drawImage(videoRef.current, 0, 0)

    canvas.toBlob(async blob => {
      setCapturing(false)
      setProcessing(true)
      setResult(null)
      setError('')

      try {
        const formData = new FormData()
        formData.append('classPhoto', blob, 'class_photo.jpg')
        formData.append('subjectId', selectedSub)
        formData.append('class', selectedClass)

        const { data } = await api.post('/attendance/recognize', formData, {
          headers: { 'Content-Type': 'multipart/form-data' }
        })
        setResult(data)
        stopWebcam()
      } catch (err) {
        setError(err.response?.data?.error || 'Failed to process attendance')
      } finally {
        setProcessing(false)
      }
    }, 'image/jpeg', 0.9)
  }

  const reset = () => {
    setResult(null)
    setError('')
  }

  return (
    <div className="space-y-6 max-w-5xl">
      {/* Header */}
      <div>
        <h2 className="text-2xl font-bold text-white flex items-center gap-2">
          <Camera className="text-primary-400" size={24} />
          Take Attendance
        </h2>
        <p className="text-slate-400 text-sm mt-1">Capture class photo for automatic face recognition</p>
      </div>

      {/* Config row */}
      <div className="grid sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-medium text-slate-400 mb-1.5">Subject</label>
          <div className="relative">
            <select
              className="input-dark appearance-none pr-8"
              value={selectedSub}
              onChange={e => setSelectedSub(e.target.value)}
            >
              <option value="">— Select Subject —</option>
              {subjects.map(s => (
                <option key={s._id} value={s._id}>{s.name} ({s.code})</option>
              ))}
            </select>
            <ChevronDown size={14} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none" />
          </div>
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-400 mb-1.5">Class / Section</label>
          <div className="relative">
            <select
              className="input-dark appearance-none pr-8"
              value={selectedClass}
              onChange={e => setSelectedClass(e.target.value)}
            >
              <option value="">— Select Class —</option>
              {classes.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
            <ChevronDown size={14} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none" />
          </div>
        </div>
      </div>

      {/* Error */}
      <AnimatePresence>
        {error && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="flex items-center gap-2 px-4 py-3 rounded-xl text-sm text-red-400 border border-red-500/30"
            style={{ background: 'rgba(239,68,68,0.1)' }}
          >
            <AlertTriangle size={16} /> {error}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Webcam / Result area */}
      <AnimatePresence mode="wait">
        {result ? (
          /* ── Result View ── */
          <motion.div key="result" initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }}>
            <ResultView result={result} onReset={reset} />
          </motion.div>
        ) : (
          /* ── Camera View ── */
          <motion.div key="camera" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <div className="glass-card overflow-hidden">
              {/* Video area */}
              <div className="relative bg-dark-900 aspect-video flex items-center justify-center">
                <video
                  ref={videoRef}
                  className={`w-full h-full object-cover ${webcamOn ? 'block' : 'hidden'}`}
                  muted
                  playsInline
                />
                <canvas ref={canvasRef} className="hidden" />

                {!webcamOn && (
                  <div className="text-center space-y-3">
                    <div className="w-20 h-20 rounded-full border-2 border-dashed border-slate-600 flex items-center justify-center mx-auto">
                      <Camera size={32} className="text-slate-500" />
                    </div>
                    <p className="text-slate-500 text-sm">Camera is off</p>
                  </div>
                )}

                {/* Processing overlay */}
                {processing && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center bg-dark-900/80 backdrop-blur-sm">
                    <div className="w-12 h-12 border-3 border-primary-500/30 border-t-primary-500 rounded-full animate-spin mb-3" style={{ borderWidth: 3 }} />
                    <p className="text-slate-300 text-sm font-medium">Recognizing faces…</p>
                    <p className="text-slate-500 text-xs mt-1">This may take a few seconds</p>
                  </div>
                )}

                {/* Capture flash */}
                {capturing && (
                  <motion.div
                    initial={{ opacity: 0.8 }} animate={{ opacity: 0 }}
                    className="absolute inset-0 bg-white"
                  />
                )}

                {/* Live indicator */}
                {webcamOn && !processing && (
                  <div className="absolute top-3 left-3 flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-red-500/20 text-red-400 border border-red-500/30">
                    <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse" />
                    LIVE
                  </div>
                )}
              </div>

              {/* Controls */}
              <div className="p-4 flex items-center justify-between gap-3 border-t border-white/[0.07]">
                <div className="text-xs text-slate-500">
                  {webcamOn
                    ? 'Position the class in frame, then capture'
                    : 'Start camera to begin attendance'}
                </div>
                <div className="flex gap-2">
                  {webcamOn ? (
                    <>
                      <button onClick={stopWebcam} className="btn-secondary flex items-center gap-1.5 text-xs">
                        <XCircle size={14} /> Stop
                      </button>
                      <button
                        onClick={captureAndRecognize}
                        disabled={processing || !selectedSub}
                        className="btn-primary flex items-center gap-1.5 text-xs disabled:opacity-50"
                      >
                        <Zap size={14} /> Capture & Recognize
                      </button>
                    </>
                  ) : (
                    <button onClick={startWebcam} className="btn-primary flex items-center gap-1.5 text-xs">
                      <Camera size={14} /> Start Camera
                    </button>
                  )}
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

// ─── Result component ───────────────────────────────────────────────────────
function ResultView({ result, onReset }) {
  const { attendance } = result
  const { stats, attendanceList } = attendance

  return (
    <div className="glass-card p-6 space-y-5">
      {/* Success header */}
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-xl bg-emerald-500/20 flex items-center justify-center border border-emerald-500/30">
            <CheckCircle size={24} className="text-emerald-400" />
          </div>
          <div>
            <h3 className="font-semibold text-white">Attendance Recorded!</h3>
            <p className="text-xs text-slate-400">{attendance.subject} · {attendance.class} · {format(new Date(attendance.date), 'PPp')}</p>
          </div>
        </div>
        <button onClick={onReset} className="btn-secondary text-xs flex items-center gap-1">
          <RefreshCw size={13} /> New
        </button>
      </div>

      {/* Summary stats */}
      <div className="grid grid-cols-4 gap-3">
        {[
          { label: 'Total',   value: stats.totalStudents,  color: 'text-slate-300' },
          { label: 'Present', value: stats.presentCount,   color: 'text-emerald-400' },
          { label: 'Absent',  value: stats.absentCount,    color: 'text-red-400' },
          { label: 'Rate',    value: `${stats.attendancePercentage}%`, color: 'text-primary-400' },
        ].map(s => (
          <div key={s.label} className="glass-card-light p-3 text-center">
            <p className={`text-xl font-bold ${s.color}`}>{s.value}</p>
            <p className="text-xs text-slate-500">{s.label}</p>
          </div>
        ))}
      </div>

      {/* Progress bar */}
      <div className="h-2 rounded-full bg-white/10 overflow-hidden">
        <motion.div
          initial={{ width: 0 }}
          animate={{ width: `${stats.attendancePercentage}%` }}
          transition={{ duration: 0.8, ease: 'easeOut' }}
          className="h-full rounded-full bg-gradient-to-r from-primary-500 to-emerald-500"
        />
      </div>

      {/* Attendance list */}
      <div className="max-h-72 overflow-y-auto space-y-1.5 pr-1">
        {attendanceList?.map((entry, i) => (
          <motion.div
            key={entry.rollNumber}
            initial={{ opacity: 0, x: -10 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: i * 0.03 }}
            className="flex items-center justify-between px-3 py-2.5 rounded-lg"
            style={{ background: 'rgba(255,255,255,0.03)' }}
          >
            <div className="flex items-center gap-2.5">
              <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold ${
                entry.status === 'present' ? 'bg-emerald-500/20 text-emerald-400' : 'bg-red-500/20 text-red-400'
              }`}>
                {entry.studentName?.[0] || '?'}
              </div>
              <div>
                <p className="text-sm text-slate-200 font-medium">{entry.studentName}</p>
                <p className="text-xs text-slate-500">{entry.rollNumber}</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {entry.confidence > 0 && (
                <span className="text-xs text-slate-500">{(entry.confidence * 100).toFixed(0)}%</span>
              )}
              <span className={entry.status === 'present' ? 'badge-present' : 'badge-absent'}>
                {entry.status}
              </span>
            </div>
          </motion.div>
        ))}
      </div>
    </div>
  )
}
