import { Navigate, Route, Routes } from 'react-router-dom'
import ProtectedRoute from '../../components/auth/ProtectedRoute'
import { TasksProvider } from '../../context/TasksContext'
import AuthPage from './AuthPage'
import Landing from './Landing'
import Workspace from './Workspace'
import './desk.css'

export default function Design() {
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/login" element={<AuthPage key="login" mode="login" />} />
      <Route path="/register" element={<AuthPage key="register" mode="register" />} />

      <Route element={<ProtectedRoute />}>
        {/* One element for both paths, so the list stays put while tasks open beside it. */}
        <Route
          element={
            <TasksProvider>
              <Workspace />
            </TasksProvider>
          }
        >
          <Route path="/dashboard" element={null} />
          <Route path="/tasks/:id" element={null} />
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
