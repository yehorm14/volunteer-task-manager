import { MotionConfig } from 'motion/react'
import { Navigate, Outlet, Route, Routes } from 'react-router-dom'
import ProtectedRoute from '../../components/auth/ProtectedRoute'
import { TasksProvider } from '../../context/TasksContext'
import { AuthPage } from './AuthPage'
import { Landing } from './Landing'
import { Wall } from './Wall'
import './styles/base.css'
import './styles/board.css'
import './styles/dialog.css'
import './styles/pages.css'
import './styles/looks.css'

/** The wall: three colour fields, one per status, with every task as a sheet you move between them. */
export default function Design() {
  return (
    <MotionConfig reducedMotion="user" transition={{ type: 'spring', duration: 0.4, bounce: 0.12 }}>
      <div className="wall-app">
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/login" element={<AuthPage key="login" mode="login" />} />
          <Route path="/register" element={<AuthPage key="register" mode="register" />} />
          <Route element={<ProtectedRoute />}>
            <Route
              element={
                <TasksProvider>
                  <Wall />
                  <Outlet />
                </TasksProvider>
              }
            >
              {/* The wall reads the address itself, so an open task sits on top of it. */}
              <Route path="/dashboard" element={null} />
              <Route path="/tasks/:id" element={null} />
            </Route>
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </div>
    </MotionConfig>
  )
}
