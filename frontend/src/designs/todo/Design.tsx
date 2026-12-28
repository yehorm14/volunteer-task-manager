import { Navigate, Outlet, Route, Routes } from 'react-router-dom'
import ProtectedRoute from '../../components/auth/ProtectedRoute'
import { TasksProvider } from '../../context/TasksContext'
import { AuthPage } from './AuthPage'
import { Landing } from './Landing'
import { TasksPage } from './TasksPage'
import './todo.css'

/** A plain to-do app: lists on the left, tasks on the right, and a board as a second view. */
export default function Design() {
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/login" element={<AuthPage key="login" mode="login" />} />
      <Route path="/register" element={<AuthPage key="register" mode="register" />} />
      <Route element={<ProtectedRoute />}>
        <Route
          element={
            <TasksProvider>
              <TasksPage />
              <Outlet />
            </TasksProvider>
          }
        >
          {/* The page reads the address itself, so an open task sits on top of the list. */}
          <Route path="/dashboard" element={null} />
          <Route path="/tasks/:id" element={null} />
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
