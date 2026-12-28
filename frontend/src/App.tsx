import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import ProtectedRoute from './components/auth/ProtectedRoute'
import { TasksProvider } from './context/TasksContext'
import { AuthPage } from './pages/AuthPage'
import { Landing } from './pages/Landing'
import { TasksPage } from './pages/TasksPage'

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/login" element={<AuthPage key="login" mode="login" />} />
        <Route path="/register" element={<AuthPage key="register" mode="register" />} />

        <Route element={<ProtectedRoute />}>
          <Route
            element={
              <TasksProvider>
                <TasksPage />
              </TasksProvider>
            }
          >
            {/* TasksPage reads the address itself, so an open task sits on top of the same list. */}
            <Route path="/dashboard" element={null} />
            <Route path="/tasks/:id" element={null} />
          </Route>
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  )
}
