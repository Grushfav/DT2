import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import FormModal from './forms/FormModal'
import { FormField, FORM_INPUT_CLASS, FORM_SELECT_CLASS } from './forms/FormField'

const SHOW_ADMIN_HINT =
  import.meta.env.DEV || import.meta.env.VITE_SHOW_ADMIN_HINT === 'true'

export default function LoginModal({ open, onClose }) {
  const [isLogin, setIsLogin] = useState(true)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [phone, setPhone] = useState('')
  const [gender, setGender] = useState('')
  const [ageRange, setAgeRange] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const { login, register } = useAuth()
  const navigate = useNavigate()

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setLoading(true)

    const result = isLogin
      ? await login(email, password)
      : await register(email, password, firstName, lastName, phone, gender, ageRange)

    if (result.success) {
      resetForm()
      const userIsAdmin = result.user && result.user.role === 'admin'

      if (isLogin && userIsAdmin) {
        onClose()
        setTimeout(() => navigate('/admin', { replace: true }), 200)
        setLoading(false)
        return
      }

      onClose()
    } else {
      setError(result.error || 'Something went wrong')
    }

    setLoading(false)
  }

  const resetForm = () => {
    setEmail('')
    setPassword('')
    setFirstName('')
    setLastName('')
    setPhone('')
    setGender('')
    setAgeRange('')
    setError('')
  }

  const handleClose = () => {
    resetForm()
    onClose()
  }

  return (
    <FormModal
      open={open}
      onClose={handleClose}
      title={isLogin ? 'Login' : 'Create Account'}
      subtitle={
        isLogin ? 'Welcome back to BT2' : 'Join BT2 to manage your travel'
      }
      maxWidth="max-w-md"
    >
      {error && <div className="form-modal-light__error mb-4">{error}</div>}

      <form onSubmit={handleSubmit}>
        {!isLogin && (
          <>
            <div className="grid grid-cols-2 gap-3 mb-4">
              <FormField id="reg-first" label="First Name" required>
                <input
                  id="reg-first"
                  type="text"
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  required
                  className={FORM_INPUT_CLASS}
                  placeholder="First name"
                  autoComplete="given-name"
                />
              </FormField>
              <FormField id="reg-last" label="Last Name" required>
                <input
                  id="reg-last"
                  type="text"
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  required
                  className={FORM_INPUT_CLASS}
                  placeholder="Last name"
                  autoComplete="family-name"
                />
              </FormField>
            </div>

            <FormField id="reg-phone" label="Phone Number" required>
              <input
                id="reg-phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                required
                className={FORM_INPUT_CLASS}
                placeholder="+1 876 555 1234"
                autoComplete="tel"
              />
            </FormField>

            <FormField id="reg-gender" label="Gender (optional)">
              <select
                id="reg-gender"
                value={gender}
                onChange={(e) => setGender(e.target.value)}
                className={FORM_SELECT_CLASS}
              >
                <option value="">Select gender</option>
                <option value="male">Male</option>
                <option value="female">Female</option>
                <option value="other">Other</option>
                <option value="prefer_not_to_say">Prefer not to say</option>
              </select>
            </FormField>

            <FormField id="reg-age" label="Age range (optional)">
              <select
                id="reg-age"
                value={ageRange}
                onChange={(e) => setAgeRange(e.target.value)}
                className={FORM_SELECT_CLASS}
              >
                <option value="">Select age range</option>
                <option value="12-18">12-18</option>
                <option value="19-29">19-29</option>
                <option value="30-39">30-39</option>
                <option value="40-49">40-49</option>
                <option value="50-59">50-59</option>
                <option value="60-69">60-69</option>
                <option value="70-79">70-79</option>
              </select>
            </FormField>
          </>
        )}

        <FormField id="auth-email" label="Email" required>
          <input
            id="auth-email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            className={FORM_INPUT_CLASS}
            placeholder="your@email.com"
            autoComplete="email"
          />
        </FormField>

        <FormField
          id="auth-password"
          label="Password"
          required
          hint={!isLogin ? 'Minimum 6 characters' : undefined}
        >
          <input
            id="auth-password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            className={FORM_INPUT_CLASS}
            placeholder="••••••••"
            minLength={6}
            autoComplete={isLogin ? 'current-password' : 'new-password'}
          />
        </FormField>

        <button
          type="submit"
          disabled={loading}
          className="form-modal-light__btn-primary w-full mt-2 py-3"
        >
          {loading ? 'Please wait...' : isLogin ? 'Login' : 'Create Account'}
        </button>
      </form>

      <div className="mt-4 text-center">
        <button
          type="button"
          onClick={() => {
            setIsLogin(!isLogin)
            resetForm()
          }}
          className="text-sm text-teal hover:underline bg-transparent border-none cursor-pointer"
        >
          {isLogin ? "Don't have an account? Sign up" : 'Already have an account? Login'}
        </button>
      </div>

      {isLogin && SHOW_ADMIN_HINT && (
        <div className="mt-4 p-3 bg-blue-50 border border-blue-200 rounded text-xs text-blue-700">
          <strong>Dev admin:</strong> admin@bt2.com / admin123
        </div>
      )}
    </FormModal>
  )
}
