import { useState } from 'react'
import { Plus, Search, X } from 'lucide-react'

export function PageHead({ eyebrow='FLEET OPERATIONS', title, description, action, onAction }) {
  return <div className="page-head"><div><div className="eyebrow">{eyebrow}</div><h1>{title}</h1><p>{description}</p></div>{action && <button className="primary-btn" onClick={onAction}><Plus size={16}/>{action}</button>}</div>
}
export function Panel({ children, className='' }) { return <section className={`panel ${className}`}>{children}</section> }
export function Loading({ label='Loading data...' }) { return <div className="loading">{label}</div> }
export function ErrorMessage({ message }) { return message ? <div className="error-box">{message}</div> : null }
export function Empty({ text='No records found.' }) { return <div className="empty">{text}</div> }
export function SearchBox({ value, onChange, placeholder='Search...' }) { return <label className="search-box"><Search size={16}/><input value={value} onChange={e=>onChange(e.target.value)} placeholder={placeholder}/></label> }
export function Modal({ title, onClose, children, wide=false }) {
  return <div className="modal-backdrop" onMouseDown={onClose}><div className={`modal ${wide?'wide':''}`} onMouseDown={e=>e.stopPropagation()}><div className="modal-head"><h2>{title}</h2><button onClick={onClose}><X size={19}/></button></div>{children}</div></div>
}
export function Field({ label, children, required=false }) { return <label className="field"><span>{label}{required && ' *'}</span>{children}</label> }
export function Status({ value }) {
  const val = String(value || '').toUpperCase()
  const cls = ['ONLINE','ACTIVE','VERIFIED','ENTRY'].includes(val) ? 'green' : ['UNKNOWN','OFFLINE','LOST','REJECTED'].includes(val) ? 'red' : ['EXIT','DUPLICATE','MAINTENANCE','INACTIVE'].includes(val) ? 'orange' : 'blue'
  return <span className={`status ${cls}`}>{value || '—'}</span>
}
export function useNotify() {
  const [notice, setNotice] = useState('')
  const show = (message) => { setNotice(message); setTimeout(() => setNotice(''), 3500) }
  return [notice, show]
}
export function Toast({ message }) { return message ? <div className="toast">{message}</div> : null }
