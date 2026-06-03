import { useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import { API_BASE } from '../config/api'
import adminBody from './legacy/adminBody.html?raw'
import { initAdminPanel } from './legacy/adminPanelInit'

/**
 * Full admin dashboard (migrated from backend/admin.html).
 * Logic runs after mount via initAdminPanel; markup from adminBody.html.
 */
export default function AdminPanel() {
  const containerRef = useRef(null)
  const navigate = useNavigate()
  const { logout } = useAuth()

  useEffect(() => {
    const root = containerRef.current
    if (!root) return

    root.innerHTML = adminBody

    import('./admin.css')

    const panel = initAdminPanel({
      apiBase: API_BASE,
      navigate: (path) => navigate(path),
      goToPublicSite: () => navigate('/'),
      logout: () => {
        logout()
        navigate('/', { replace: true })
      },
    })

    document.body.classList.add('admin-page-active')

    return () => {
      panel?.cleanup?.()
      window.showView = undefined
      window.switchChatTab = undefined
      window.toggleChatSidebar = undefined
      window.sendChatMessage = undefined
      window.selectChatConversation = undefined
      window.selectTestimonial = undefined
      window.fetchTestimonials = undefined
      document.body.classList.remove('admin-page-active', 'rail-open', 'chat-view-active')
      root.innerHTML = ''
    }
  }, [logout, navigate])

  return (
    <div
      ref={containerRef}
      className="admin-panel-root"
      data-admin-panel
    />
  )
}
