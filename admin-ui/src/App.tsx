import { Routes, Route, Navigate } from 'react-router-dom'
import Layout from './components/Layout'
import Login from './pages/Login'
import Frontend from './pages/Frontend'
import ConfigDashboard from './pages/ConfigDashboard'
import { getToken } from './api/client'
import { useUser } from './hooks/useUser'

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const token = getToken()
  if (!token) return <Navigate to="/" replace />
  return <>{children}</>
}

function AdminOnlyRoute({ children }: { children: React.ReactNode }) {
  const { user, loading } = useUser()
  if (loading) return <div style={{ padding: '2rem', textAlign: 'center' }}>Laden…</div>
  if (!user || user.role !== 'admin') return <Navigate to="/" replace />
  return <>{children}</>
}

function App() {
  const isLoggedIn = !!getToken()

  return (
    <Routes>
      <Route path="/" element={isLoggedIn ? <Frontend /> : <Login />} />
      <Route
        path="/config/*"
        element={
          <ProtectedRoute>
            <AdminOnlyRoute>
              <Layout>
                <ConfigDashboard />
              </Layout>
            </AdminOnlyRoute>
          </ProtectedRoute>
        }
      />
    </Routes>
  )
}

export default App
