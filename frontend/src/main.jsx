import React from 'react'
import { createRoot } from 'react-dom/client'
import Root from './Root'
import { AuthProvider } from './contexts/AuthContext'
import { NotificationProvider } from './contexts/NotificationContext'
import { ToastProvider } from './contexts/ToastContext'
import { unregisterStaleServiceWorkers } from './utils/unregisterServiceWorkers'
import './styles.css'

unregisterStaleServiceWorkers()

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <AuthProvider>
      <NotificationProvider>
        <ToastProvider>
          <Root />
        </ToastProvider>
      </NotificationProvider>
    </AuthProvider>
  </React.StrictMode>
)
