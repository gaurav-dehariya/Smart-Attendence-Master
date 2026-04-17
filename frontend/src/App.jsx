import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { AuthProvider, useAuth } from './context/AuthContext'
import Layout from './components/common/Layout'
import LoginPage       from './pages/LoginPage'
import DashboardPage   from './pages/DashboardPage'
import AttendancePage  from './pages/AttendancePage'
import StudentsPage    from './pages/StudentsPage'
import ReportsPage     from './pages/ReportsPage'
import AssistantPage   from './pages/AssistantPage'

// Route guard
function PrivateRoute({ children }) {
  const { user } = useAuth()
  return user ? children : <Navigate to="/login" replace />
}

function AppRoutes() {
  const { user } = useAuth()
  return (
    <Routes>
      <Route path="/login" element={user ? <Navigate to="/" replace /> : <LoginPage />} />
      <Route path="/" element={<PrivateRoute><Layout /></PrivateRoute>}>
        <Route index          element={<DashboardPage />} />
        <Route path="attendance" element={<AttendancePage />} />
        <Route path="students"   element={<StudentsPage />} />
        <Route path="reports"    element={<ReportsPage />} />
        <Route path="assistant"  element={<AssistantPage />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </AuthProvider>
  )
}
