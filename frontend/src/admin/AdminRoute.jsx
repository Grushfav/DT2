import { lazy, Suspense } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'

const AdminPanel = lazy(() => import('./AdminPanel'))

/**
 * Protects /admin/* — requires authenticated user with role === 'admin'.
 */
export default function AdminRoute() {
  const { user, loading, isAdmin } = useAuth()
  const location = useLocation()

  if (loading) {
    return (
      <div className="min-h-screen bg-[#060a12] flex items-center justify-center text-slate-300">
        <div className="text-center">
          <div className="w-10 h-10 border-2 border-teal-400/30 border-t-teal-400 rounded-full animate-spin mx-auto mb-4" />
          <p>Checking access…</p>
        </div>
      </div>
    )
  }

  if (!user) {
    return <Navigate to="/" replace state={{ openLogin: true, from: location.pathname }} />
  }

  if (!isAdmin) {
    return (
      <div className="min-h-screen bg-[#060a12] flex items-center justify-center p-6">
        <div className="max-w-md text-center text-slate-200">
          <h1 className="text-2xl font-semibold text-white mb-2">Access denied</h1>
          <p className="text-slate-400 mb-6">
            Your account does not have admin permissions. Contact an administrator if you need access.
          </p>
          <a
            href="/"
            className="inline-block px-5 py-2.5 rounded-lg bg-teal-500/20 text-teal-300 border border-teal-500/40 hover:bg-teal-500/30"
          >
            Back to site
          </a>
        </div>
      </div>
    )
  }

  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#060a12] flex items-center justify-center text-slate-300">
          <div className="w-10 h-10 border-2 border-teal-400/30 border-t-teal-400 rounded-full animate-spin" />
        </div>
      }
    >
      <AdminPanel />
    </Suspense>
  )
}
