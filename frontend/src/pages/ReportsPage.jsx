import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import {
  BarChart3, Download, Filter, TrendingUp,
  Calendar, BookOpen, Users
} from 'lucide-react'
import {
  BarChart, Bar, LineChart, Line, XAxis, YAxis,
  CartesianGrid, Tooltip, ResponsiveContainer, Cell
} from 'recharts'
import api from '../utils/api'
import { format, subDays } from 'date-fns'

export default function ReportsPage() {
  const [subjects,     setSubjects]     = useState([])
  const [students,     setStudents]     = useState([])
  const [records,      setRecords]      = useState([])
  const [loading,      setLoading]      = useState(true)
  const [filters,      setFilters]      = useState({ subject: '', startDate: '', endDate: '', student: '' })
  const [exportLoading,setExportLoading]= useState(false)

  const setFilter = (k, v) => setFilters(f => ({ ...f, [k]: v }))

  useEffect(() => {
    Promise.all([
      api.get('/subjects'),
      api.get('/students', { params: { limit: 200 } })
    ]).then(([subRes, stuRes]) => {
      setSubjects(subRes.data.subjects || [])
      setStudents(stuRes.data.students || [])
    })
    fetchRecords()
  }, [])

  const fetchRecords = async (f = filters) => {
    setLoading(true)
    try {
      const params = {}
      if (f.subject)   params.subject   = f.subject
      if (f.startDate) params.startDate = f.startDate
      if (f.endDate)   params.endDate   = f.endDate
      const { data } = await api.get('/attendance', { params: { ...params, limit: 100 } })
      setRecords(data.records || [])
    } catch (e) { console.error(e) }
    finally { setLoading(false) }
  }

  const handleFilter = () => fetchRecords(filters)

  const handleExport = async () => {
    setExportLoading(true)
    try {
      const params = new URLSearchParams()
      if (filters.subject)   params.append('subjectId',  filters.subject)
      if (filters.startDate) params.append('startDate',  filters.startDate)
      if (filters.endDate)   params.append('endDate',    filters.endDate)

      const res = await api.get(`/reports/export-csv?${params}`, { responseType: 'blob' })
      const url = URL.createObjectURL(new Blob([res.data]))
      const a = document.createElement('a')
      a.href = url
      a.download = `attendance_${Date.now()}.csv`
      a.click()
      URL.revokeObjectURL(url)
    } catch (e) { alert('Export failed') }
    finally { setExportLoading(false) }
  }

  // Chart data
  const chartData = records.slice(0, 14).reverse().map(r => ({
    date:  format(new Date(r.date), 'MMM d'),
    pct:   r.stats?.attendancePercentage || 0,
    present: r.stats?.presentCount || 0,
    absent:  r.stats?.absentCount  || 0,
  }))

  const avgPct = records.length
    ? Math.round(records.reduce((s, r) => s + (r.stats?.attendancePercentage || 0), 0) / records.length)
    : 0

  // Student attendance summary
  const studentSummary = students.slice(0, 10).map(s => ({
    name: s.name.split(' ')[0],
    pct:  s.attendanceStats?.percentage || 0,
  }))

  const BAR_COLORS = ['#4f6ef0','#7c3aed','#ec4899','#f59e0b','#10b981',
                      '#06b6d4','#6366f1','#8b5cf6','#14b8a6','#f97316']

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h2 className="text-2xl font-bold text-white flex items-center gap-2">
            <BarChart3 className="text-primary-400" size={24} />
            Reports & Analytics
          </h2>
          <p className="text-slate-400 text-sm mt-1">Analyze attendance patterns and export data</p>
        </div>
        <button
          onClick={handleExport}
          disabled={exportLoading}
          className="btn-primary flex items-center gap-2 text-sm"
        >
          <Download size={15} />
          {exportLoading ? 'Exporting…' : 'Export CSV'}
        </button>
      </div>

      {/* Filters */}
      <div className="glass-card p-4">
        <div className="flex items-center gap-2 mb-3">
          <Filter size={14} className="text-slate-400" />
          <span className="text-xs font-medium text-slate-400">Filter Records</span>
        </div>
        <div className="grid sm:grid-cols-4 gap-3">
          <div>
            <label className="block text-xs text-slate-500 mb-1">Subject</label>
            <select className="input-dark text-xs" value={filters.subject} onChange={e => setFilter('subject', e.target.value)}>
              <option value="">All Subjects</option>
              {subjects.map(s => <option key={s._id} value={s._id}>{s.name}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs text-slate-500 mb-1">Start Date</label>
            <input type="date" className="input-dark text-xs" value={filters.startDate} onChange={e => setFilter('startDate', e.target.value)} />
          </div>
          <div>
            <label className="block text-xs text-slate-500 mb-1">End Date</label>
            <input type="date" className="input-dark text-xs" value={filters.endDate} onChange={e => setFilter('endDate', e.target.value)} />
          </div>
          <div className="flex items-end">
            <button onClick={handleFilter} className="btn-primary w-full text-sm">Apply Filters</button>
          </div>
        </div>
      </div>

      {/* Summary stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {[
          { label: 'Total Sessions', value: records.length,     icon: Calendar,   color: 'from-blue-500 to-cyan-500' },
          { label: 'Avg Attendance', value: `${avgPct}%`,        icon: TrendingUp, color: 'from-emerald-500 to-teal-500' },
          { label: 'Total Students', value: students.length,    icon: Users,      color: 'from-purple-500 to-pink-500' },
          { label: 'Total Subjects', value: subjects.length,    icon: BookOpen,   color: 'from-amber-500 to-orange-500' },
        ].map(s => (
          <motion.div
            key={s.label}
            initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}
            className="stat-card"
          >
            <div className={`w-9 h-9 rounded-xl bg-gradient-to-br ${s.color} flex items-center justify-center`}>
              <s.icon size={18} className="text-white" />
            </div>
            <div>
              <p className="text-xl font-bold text-white">{s.value}</p>
              <p className="text-xs text-slate-400">{s.label}</p>
            </div>
          </motion.div>
        ))}
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        {/* Line chart – attendance over time */}
        <div className="glass-card p-5">
          <h3 className="text-sm font-semibold text-slate-300 mb-4">Attendance Trend</h3>
          {chartData.length === 0 ? (
            <p className="text-center text-slate-500 text-sm py-10">No data for selected filters</p>
          ) : (
            <ResponsiveContainer width="100%" height={200}>
              <LineChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                <XAxis dataKey="date" tick={{ fill: '#64748b', fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: '#64748b', fontSize: 11 }} axisLine={false} tickLine={false} domain={[0, 100]} tickFormatter={v => `${v}%`} />
                <Tooltip
                  contentStyle={{ background: '#0f1629', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 8, fontSize: 12 }}
                  formatter={v => [`${v}%`, 'Attendance']}
                />
                <Line type="monotone" dataKey="pct" stroke="#4f6ef0" strokeWidth={2} dot={{ fill: '#4f6ef0', r: 3 }} />
              </LineChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* Bar chart – per-student attendance */}
        <div className="glass-card p-5">
          <h3 className="text-sm font-semibold text-slate-300 mb-4">Top Students Attendance %</h3>
          {studentSummary.length === 0 ? (
            <p className="text-center text-slate-500 text-sm py-10">No student data</p>
          ) : (
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={studentSummary} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" horizontal={false} />
                <XAxis type="number" tick={{ fill: '#64748b', fontSize: 10 }} axisLine={false} tickLine={false} domain={[0, 100]} tickFormatter={v => `${v}%`} />
                <YAxis type="category" dataKey="name" tick={{ fill: '#94a3b8', fontSize: 11 }} axisLine={false} tickLine={false} width={60} />
                <Tooltip
                  contentStyle={{ background: '#0f1629', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 8, fontSize: 12 }}
                  formatter={v => [`${v}%`, 'Attendance']}
                />
                <Bar dataKey="pct" radius={[0, 4, 4, 0]}>
                  {studentSummary.map((_, i) => <Cell key={i} fill={BAR_COLORS[i % BAR_COLORS.length]} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      {/* Records table */}
      <div className="glass-card overflow-hidden">
        <div className="px-5 py-4 border-b border-white/[0.07]">
          <h3 className="text-sm font-semibold text-slate-300">Attendance Records ({records.length})</h3>
        </div>
        {loading ? (
          <div className="p-5 space-y-3">{[1,2,3].map(i => <div key={i} className="shimmer h-10 rounded" />)}</div>
        ) : records.length === 0 ? (
          <p className="text-center text-slate-500 text-sm py-10">No records found</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="data-table">
              <thead><tr><th>Date</th><th>Subject</th><th>Class</th><th>Present</th><th>Absent</th><th>Rate</th></tr></thead>
              <tbody>
                {records.map(r => (
                  <tr key={r._id}>
                    <td>{format(new Date(r.date), 'MMM d, yyyy')}</td>
                    <td className="font-medium text-slate-200">{r.subjectName}</td>
                    <td>{r.class}</td>
                    <td className="text-emerald-400">{r.stats?.presentCount ?? 0}</td>
                    <td className="text-red-400">{r.stats?.absentCount ?? 0}</td>
                    <td>
                      <span className={`text-xs font-medium ${
                        (r.stats?.attendancePercentage || 0) >= 75 ? 'text-emerald-400' :
                        (r.stats?.attendancePercentage || 0) >= 50 ? 'text-amber-400' : 'text-red-400'
                      }`}>
                        {r.stats?.attendancePercentage ?? 0}%
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
