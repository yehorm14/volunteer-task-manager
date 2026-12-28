import { useEffect } from 'react'
import { MotionConfig } from 'motion/react'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import ProtectedRoute from '../../components/auth/ProtectedRoute'
import { TasksProvider } from '../../context/TasksContext'
import AuthPage from './pages/AuthPage'
import Landing from './pages/Landing'
import TaskPage from './pages/TaskPage'
import Tasks from './pages/Tasks'
import Workspace from './pages/Workspace'
import Room from './room/Room'
import './styles/base.css'
import './styles/room.css'
import './styles/stage.css'
import './styles/pages.css'

export default function Design() {
  const { pathname } = useLocation()
  useEffect(() => {
    document.documentElement.scrollTop = 0
  }, [pathname])

  return (
    <MotionConfig reducedMotion="user">
      <Room>
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/login" element={<AuthPage key="login" mode="login" />} />
          <Route path="/register" element={<AuthPage key="register" mode="register" />} />
          <Route element={<ProtectedRoute />}>
            <Route
              element={
                <TasksProvider>
                  <Workspace />
                </TasksProvider>
              }
            >
              <Route path="/dashboard" element={<Tasks />} />
              <Route path="/tasks/:id" element={<TaskPage />} />
            </Route>
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Room>
    </MotionConfig>
  )
}
