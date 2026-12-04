import { useState } from 'react'
import { BusFront, LockKeyhole, Mail } from 'lucide-react'
import api from '../api'
export default function Login({ onLogin }) {
  const [email,setEmail] = useState('admin@rsrtechnologies.com')
  const [password,setPassword] = useState(import.meta.env.DEV ? 'Admin@123' : '')
  const [error,setError] = useState('')
  const [busy,setBusy] = useState(false)
  async function submit(e) {
    e.preventDefault(); setError(''); setBusy(true)
    try { const {data}=await api.post('/auth/login',{email,password}); onLogin(data) }
    catch(err) { setError(err.response?.data?.message || 'Unable to connect to the API. Check that the backend is running.') }
    finally { setBusy(false) }
  }
  return <div className="login-screen"><div className="login-card"><div className="login-brand"><div className="brand-icon"><BusFront size={25}/></div><div><b>RSR <span>Smart Fleet</span></b><small>TRANSPORT MANAGEMENT</small></div></div><h1>Welcome back</h1><p>Sign in to manage your campus fleet operations.</p><form onSubmit={submit}><label className="login-field"><span>Email address</span><div><Mail size={17}/><input type="email" value={email} onChange={e=>setEmail(e.target.value)} required/></div></label><label className="login-field"><span>Password</span><div><LockKeyhole size={17}/><input type="password" value={password} onChange={e=>setPassword(e.target.value)} required/></div></label>{error&&<div className="error-box">{error}</div>}<button className="primary-btn login-submit" disabled={busy}>{busy?'Signing in...':'Sign in'}</button></form><div className="login-foot">{import.meta.env.DEV?'Local demo: admin@rsrtechnologies.com · Admin@123':'Use the account password supplied in your Render service environment settings.'}</div></div><span className="login-copyright">© {new Date().getFullYear()} RSR Technologies</span></div>
}
