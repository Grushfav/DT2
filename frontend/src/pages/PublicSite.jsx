import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import App from '../App'

/** Marketing / customer-facing home (existing App). */
export default function PublicSite() {
  const location = useLocation()
  const openLogin = Boolean(location.state?.openLogin)

  useEffect(() => {
    if (openLogin) {
      window.history.replaceState({}, document.title, location.pathname)
    }
  }, [openLogin, location.pathname])

  return <App initialLoginOpen={openLogin} />
}
