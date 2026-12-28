import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App'
import { AuthProvider } from './context/AuthContext'
import { API_CONFIG_ERROR } from './services/api'

const root = createRoot(document.getElementById('root')!)

if (API_CONFIG_ERROR) {
  root.render(
    <div className="auth" role="alert">
      <h1>Configuration error</h1>
      <p>{API_CONFIG_ERROR}</p>
    </div>
  )
} else {
  root.render(
    <StrictMode>
      <AuthProvider>
        <App />
      </AuthProvider>
    </StrictMode>
  )
}
