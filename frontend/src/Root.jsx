import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import PublicSite from './pages/PublicSite'
import AdminRoute from './admin/AdminRoute'

export default function Root() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<PublicSite />} />
        <Route path="/admin/*" element={<AdminRoute />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  )
}
