import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { Users, BookOpen, Camera, TrendingUp, Clock, CheckCircle } from 'lucide-react'
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, BarChart, Bar
} from 'recharts'
import api from '../utils/api'
import { useAuth } from '../context/AuthContext'
import { format } from 'date-fns'

const CARD_VARIANTS = {
  hidden: { opacity: 0, y: 20 },
  show:   { opacity: 1, y: 0  },
}

export default function DashboardPage() {
  const { user } = useAuth()
  const [data,    setData]    = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    api.get('/reports/dashboard')
      .then(r => setData(r.data))
      .catch(console.error)
      .finally(() => setLoading(false))
  }, [])

  const stats = data?.stats || {}
  const trend = data?.trend || []
  const recent = data?.recentRecords || []

  const statCards = [
    { label: 'Total Students',    value: stats.totalStudents    ?? '—', icon: Users,       color: 'from-blue-500  to-cyan-500'   },
    { label: 'Total Subjects',    value: stats.totalSubjects    ?? '—', icon: BookOpen,    color: 'from-purple-500 to-pink-500'  },
    { label: "Today's Classes",   value: stats.todayClasses     ?? '—', icon: Camera,      color: 'from-amber-500  to-orange-500' },
    { label: 'Avg Attendance',    value: stats.avgAttendanceToday != null ? `${stats.avgAttendanceToday}%` : '—', icon: TrendingUp, color: 'from-emerald-500 to-teal-500' },
  ]

  return (
    <div className="space-y-6">
      {/* Greeting */}
      <motion.div initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }}>
        <h2 className="text-2xl font-bold text-white">
          Good {getGreeting()}, <span className="gradient-text">{user?.name?.split(' ')[0]}</span> 👋
        </h2>
        <p className="text-slate-400 text-sm mt-1">{format(new Date(), 'EEEE, MMMM do yyyy')}</p>
      </motion.div>

      {/* Stat cards */}
      <motion.div
        variants={{ show: { transition: { staggerChildren: 0.1 } } }}
        initial="hidden" animate="show"
        className="grid grid-cols-2 lg:grid-cols-4 gap-4"
      >
        {statCards.map(card => (
          <motion.div key={card.label} variants={CARD_VARIANTS} className="stat-card">
            <div className={`w-10 h-10 rounded-xl bg-gradient-to-br ${card.color} flex items-center justify-center`}>
              <card.icon size={20} className="text-white" />
            </div>
            <div>
              {loading
                ? <div className="shimmer h-7 w-16 rounded" />
                : <p className="text-2xl font-bold text-white">{card.value}</p>
              }
              <p className="text-xs text-slate-400">{card.label}</p>
            </div>
          </motion.div>
        ))}
      </motion.div>

      <div className="grid lg:grid-cols-3 gap-6">
        {/* Attendance trend chart */}
        <motion.div
          initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}
          className="glass-card p-5 lg:col-span-2"
        >
          <h3 className="text-sm font-semibold text-slate-300 mb-4">7-Day Attendance Trend</h3>
          <ResponsiveContainer width="100%" height={200}>
            <AreaChart data={trend}>
              <defs>
                <linearGradient id="areaGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%"  stopColor="#4f6ef0" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#4f6ef0" stopOpacity={0}   />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
              <XAxis dataKey="date" tick={{ fill: '#64748b', fontSize: 11 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fill: '#64748b', fontSize: 11 }} axisLine={false} tickLine={false} domain={[0, 100]} tickFormatter={v => `${v}%`} />
              <Tooltip
                contentStyle={{ background: '#0f1629', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 8, fontSize: 12 }}
                labelStyle={{ color: '#94a3b8' }}
                itemStyle={{ color: '#6b8df5' }}
                formatter={v => [`${v}%`, 'Attendance']}
              />
              <Area type="monotone" dataKey="attendance" stroke="#4f6ef0" strokeWidth={2} fill="url(#areaGrad)" />
            </AreaChart>
          </ResponsiveContainer>
        </motion.div>

        {/* Quick actions */}
        <motion.div
          initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4 }}
          className="glass-card p-5 space-y-3"
        >
          <h3 className="text-sm font-semibold text-slate-300 mb-4">Quick Actions</h3>
          {[
            { label: 'Take Attendance',  href: '/attendance', icon: Camera,      color: 'text-blue-400'   },
            { label: 'Add Student',      href: '/students',   icon: Users,       color: 'text-purple-400' },
            { label: 'View Reports',     href: '/reports',    icon: TrendingUp,  color: 'text-emerald-400'},
            { label: 'Ask AI Assistant', href: '/assistant',  icon: CheckCircle, color: 'text-amber-400'  },
          ].map(action => (
            <a
              key={action.label}
              href={action.href}
              className="flex items-center gap-3 px-4 py-3 rounded-xl transition-all hover:bg-white/[0.05] border border-white/[0.05]"
            >
              <action.icon size={18} className={action.color} />
              <span className="text-sm text-slate-300">{action.label}</span>
            </a>
          ))}
        </motion.div>
      </div>

      {/* Recent attendance records */}
      <motion.div
        initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.5 }}
        className="glass-card p-5"
      >
        <h3 className="text-sm font-semibold text-slate-300 mb-4">Recent Attendance Records</h3>
        {loading ? (
          <div className="space-y-3">
            {[1,2,3].map(i => <div key={i} className="shimmer h-12 rounded-xl" />)}
          </div>
        ) : recent.length === 0 ? (
          <p className="text-slate-500 text-sm text-center py-8">No attendance records yet. Start taking attendance!</p>
        ) : (
          <table className="data-table">
            <thead>
              <tr>
                <th>Subject</th>
                <th>Class</th>
                <th>Date</th>
                <th>Present</th>
                <th>Attendance %</th>
              </tr>
            </thead>
            <tbody>
              {recent.map(rec => (
                <tr key={rec._id}>
                  <td className="font-medium text-slate-200">{rec.subjectName}</td>
                  <td>{rec.class}</td>
                  <td>{format(new Date(rec.date), 'MMM d, yyyy')}</td>
                  <td>{rec.stats?.presentCount ?? 0}/{rec.stats?.totalStudents ?? 0}</td>
                  <td>
                    <div className="flex items-center gap-2">
                      <div className="flex-1 h-1.5 rounded-full bg-white/10 max-w-20">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-primary-500 to-emerald-500"
                          style={{ width: `${rec.stats?.attendancePercentage ?? 0}%` }}
                        />
                      </div>
                      <span className="text-xs text-slate-300">{rec.stats?.attendancePercentage ?? 0}%</span>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </motion.div>
    </div>
  )
}

function getGreeting() {
  const h = new Date().getHours()
  if (h < 12) return 'Morning'
  if (h < 17) return 'Afternoon'
  return 'Evening'
}
