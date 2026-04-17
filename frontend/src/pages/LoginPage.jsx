import { useState } from 'react'
import { motion } from 'framer-motion'
import { GraduationCap, Mail, Lock, Eye, EyeOff, AlertCircle } from 'lucide-react'
import { useAuth } from '../context/AuthContext'

export default function LoginPage() {
  const { login, register, loading } = useAuth()
  const [isLogin, setIsLogin]   = useState(true)
  const [showPass, setShowPass] = useState(false)
  const [error, setError]       = useState('')
  const [form, setForm]         = useState({ name: '', email: '', password: '', role: 'teacher' })

  const set = (k, v) => setForm(f => ({ ...f, [k]: v }))

  const handleSubmit = async e => {
    e.preventDefault()
    setError('')
    const result = isLogin
      ? await login(form.email, form.password)
      : await register(form.name, form.email, form.password, form.role)
    if (!result.success) setError(result.error)
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4 relative overflow-hidden">
      {/* Animated background blobs */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <motion.div
          animate={{ x: [0, 30, 0], y: [0, -20, 0] }}
          transition={{ duration: 8, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute top-1/4 left-1/4 w-96 h-96 rounded-full opacity-20"
          style={{ background: 'radial-gradient(circle, #4f6ef0 0%, transparent 70%)' }}
        />
        <motion.div
          animate={{ x: [0, -20, 0], y: [0, 30, 0] }}
          transition={{ duration: 10, repeat: Infinity, ease: 'easeInOut', delay: 2 }}
          className="absolute bottom-1/4 right-1/4 w-80 h-80 rounded-full opacity-15"
          style={{ background: 'radial-gradient(circle, #a855f7 0%, transparent 70%)' }}
        />
      </div>

      <motion.div
        initial={{ opacity: 0, y: 30, scale: 0.95 }}
        animate={{ opacity: 1, y: 0,  scale: 1 }}
        transition={{ duration: 0.5 }}
        className="glass-card w-full max-w-md p-8 relative z-10"
      >
        {/* Header */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-gradient-to-br from-primary-500 to-purple-600 mb-4 shadow-lg shadow-primary-500/30">
            <GraduationCap size={32} className="text-white" />
          </div>
          <h1 className="text-2xl font-bold text-white">SmartAttend</h1>
          <p className="text-slate-400 text-sm mt-1">AI-Powered Attendance System</p>
        </div>

        {/* Tab toggle */}
        <div className="flex rounded-xl p-1 mb-6" style={{ background: 'rgba(255,255,255,0.05)' }}>
          {['Sign In', 'Register'].map((label, i) => (
            <button
              key={label}
              onClick={() => { setIsLogin(i === 0); setError('') }}
              className={`flex-1 py-2 text-sm font-medium rounded-lg transition-all ${
                (isLogin ? i === 0 : i === 1)
                  ? 'bg-primary-600 text-white shadow'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Error banner */}
        {error && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1,  y:  0 }}
            className="flex items-center gap-2 px-4 py-3 rounded-xl mb-4 text-sm text-red-400 border border-red-500/30"
            style={{ background: 'rgba(239,68,68,0.1)' }}
          >
            <AlertCircle size={16} />
            {error}
          </motion.div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Name (register only) */}
          {!isLogin && (
            <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }}>
              <label className="block text-xs font-medium text-slate-400 mb-1.5">Full Name</label>
              <input
                className="input-dark"
                placeholder="Dr. Ramesh Kumar"
                value={form.name}
                onChange={e => set('name', e.target.value)}
                required
              />
            </motion.div>
          )}

          {/* Email */}
          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1.5">Email</label>
            <div className="relative">
              <Mail size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" />
              <input
                className="input-dark pl-9"
                type="email"
                placeholder="teacher@college.edu"
                value={form.email}
                onChange={e => set('email', e.target.value)}
                required
              />
            </div>
          </div>

          {/* Password */}
          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1.5">Password</label>
            <div className="relative">
              <Lock size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" />
              <input
                className="input-dark pl-9 pr-10"
                type={showPass ? 'text' : 'password'}
                placeholder="••••••••"
                value={form.password}
                onChange={e => set('password', e.target.value)}
                required
              />
              <button
                type="button"
                onClick={() => setShowPass(s => !s)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300"
              >
                {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>

          {/* Role (register only) */}
          {!isLogin && (
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1.5">Role</label>
              <select
                className="input-dark"
                value={form.role}
                onChange={e => set('role', e.target.value)}
              >
                <option value="teacher">Teacher</option>
                <option value="admin">Admin</option>
              </select>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="btn-primary w-full flex items-center justify-center gap-2 mt-2"
          >
            {loading ? (
              <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
            ) : null}
            {isLogin ? 'Sign In' : 'Create Account'}
          </button>
        </form>

        {/* Demo credentials */}
        <div className="mt-6 pt-5 border-t border-white/[0.07]">
          <p className="text-xs text-slate-500 text-center mb-3">Demo Credentials</p>
          <div className="grid grid-cols-2 gap-2">
            {[
              { label: 'Admin',   email: 'admin@college.edu',   pass: 'Admin@123' },
              { label: 'Teacher', email: 'teacher@college.edu', pass: 'Teacher@123' },
            ].map(c => (
              <button
                key={c.label}
                onClick={() => { set('email', c.email); set('password', c.pass); setIsLogin(true) }}
                className="text-xs px-3 py-2 rounded-lg text-slate-400 hover:text-slate-200 transition-colors border border-white/[0.07] hover:border-white/20"
              >
                <span className="font-medium">{c.label}</span>
                <br />
                <span className="text-slate-600 text-[10px]">{c.email}</span>
              </button>
            ))}
          </div>
        </div>
      </motion.div>
    </div>
  )
}
