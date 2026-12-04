import { lazy, Suspense, useEffect, useState } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import api from './api'
const Login = lazy(() => import('./pages/Login'))
import Shell from './components/Shell'
const Dashboard = lazy(() => import('./pages/Dashboard'))
const Vehicles = lazy(() => import('./pages/Vehicles'))
const Tags = lazy(() => import('./pages/Tags'))
const Simulator = lazy(() => import('./pages/Simulator'))
const Events = lazy(() => import('./pages/Events'))
const Readers = lazy(() => import('./pages/Readers'))
const Reports = lazy(() => import('./pages/Reports'))
const Users = lazy(() => import('./pages/Users'))
const SimplePage = lazy(() => import('./pages/SimplePage'))

function Protected({ children, authChecked }) {
  if (!authChecked) return <div className="loading">Restoring your session...</div>
  return localStorage.getItem('rsr_token') ? children : <Navigate to="/login" replace />
}
export default function App() {
  const [authChecked, setAuthChecked] = useState(() => !localStorage.getItem('rsr_token'))
  const [user, setUser] = useState(() => {
    try { return JSON.parse(localStorage.getItem('rsr_user') || 'null') } catch { return null }
  })
  useEffect(() => {
    if (localStorage.getItem('rsr_token')) {
      api.get('/auth/me').then(({ data }) => {
        setUser(data.user); localStorage.setItem('rsr_user', JSON.stringify(data.user))
      }).catch(() => {
        localStorage.removeItem('rsr_token')
        localStorage.removeItem('rsr_user')
        setUser(null)
      }).finally(() => setAuthChecked(true))
    }
  }, [])
  const login = (data) => {
    localStorage.setItem('rsr_token', data.token)
    localStorage.setItem('rsr_user', JSON.stringify(data.user))
    setUser(data.user)
  }
  const logout = () => {
    localStorage.removeItem('rsr_token'); localStorage.removeItem('rsr_user'); setUser(null)
  }
  return <Suspense fallback={<div className="loading">Loading page...</div>}><Routes>
    <Route path="/login" element={user ? <Navigate to="/" replace /> : <Login onLogin={login} />} />
    <Route element={<Protected authChecked={authChecked}><Shell user={user} onLogout={logout} /></Protected>}>
      <Route path="/" element={<Dashboard />} />
      <Route path="/vehicles" element={<Vehicles />} />
      <Route path="/faculty" element={<Vehicles ownership="FACULTY" title="Faculty Vehicles" />} />
      <Route path="/buses" element={<Vehicles type="BUS" title="College Buses" />} />
      <Route path="/tags" element={<Tags />} />
      <Route path="/simulator" element={<Simulator />} />
      <Route path="/movements" element={<Events />} />
      <Route path="/unknown" element={<Events unknown />} />
      <Route path="/readers" element={<Readers />} />
      <Route path="/reports" element={<Reports />} />
      <Route path="/users" element={<Users />} />
      <Route path="/audit" element={<SimplePage endpoint="/audit-logs" dataKey="logs" title="Audit Logs" description="Review system activity and administrative changes." />} />
      <Route path="/settings" element={<SimplePage endpoint="/settings" dataKey="settings" title="Settings" description="Campus and application configuration." />} />
    </Route>
    <Route path="*" element={<Navigate to="/" replace />} />
  </Routes></Suspense>
}
