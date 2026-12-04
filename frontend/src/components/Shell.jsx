import { useEffect, useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import {
  Activity, AlertTriangle, ArrowLeftRight, Bell, BusFront, CarFront, ChartNoAxesCombined,
  ChevronDown, ClipboardList, LayoutDashboard, LogOut, Menu, Radio, RadioTower,
  Settings, ShieldCheck, Tags, Users, X, Moon, Sun
} from 'lucide-react'

const groups = [
  { label: 'OVERVIEW', items: [{ to: '/', label: 'Dashboard', icon: LayoutDashboard }] },
  { label: 'FLEET MANAGEMENT', items: [
    { to: '/vehicles', label: 'All Vehicles', icon: CarFront },
    { to: '/faculty', label: 'Faculty Vehicles', icon: Users },
    { to: '/buses', label: 'College Buses', icon: BusFront },
    { to: '/tags', label: 'RFID Tags', icon: Tags },
  ] },
  { label: 'GATE OPERATIONS', items: [
    { to: '/simulator', label: 'RFID Simulator', icon: RadioTower },
    { to: '/movements', label: 'Movement History', icon: ArrowLeftRight },
    { to: '/unknown', label: 'Unknown Vehicles', icon: AlertTriangle },
    { to: '/readers', label: 'Reader Devices', icon: Radio },
  ] },
  { label: 'MANAGEMENT', items: [
    { to: '/reports', label: 'Reports', icon: ChartNoAxesCombined },
    { to: '/users', label: 'Users & Roles', icon: Users },
    { to: '/audit', label: 'Audit Logs', icon: ClipboardList },
    { to: '/settings', label: 'Settings', icon: Settings },
  ] },
]
export default function Shell({ user, onLogout }) {
  const [open, setOpen] = useState(false)
  const [darkMode, setDarkMode] = useState(() => localStorage.getItem('rsr_theme') === 'dark')
  const location = useLocation()
  const title = groups.flatMap(g => g.items).find(i => i.to === location.pathname)?.label || 'Dashboard'
  useEffect(() => {
    document.documentElement.dataset.theme = darkMode ? 'dark' : 'light'
    localStorage.setItem('rsr_theme', darkMode ? 'dark' : 'light')
  }, [darkMode])
  return <div className="layout">
    {open && <button className="backdrop" onClick={() => setOpen(false)} aria-label="Close menu" />}
    <aside className={`sidebar ${open ? 'show' : ''}`}>
      <div className="brand"><div className="brand-icon"><BusFront size={22}/></div><div><b>RSR <span>Smart Fleet</span></b><small>TRANSPORT MANAGEMENT</small></div><button className="mobile-x" onClick={() => setOpen(false)}><X size={18}/></button></div>
      <div className="campus"><ShieldCheck size={18}/><div><b>Campus Operations</b><small>Main Campus</small></div><ChevronDown size={14}/></div>
      <nav>{groups.map(group => <div className="nav-group" key={group.label}><label>{group.label}</label>{group.items.filter(item => (!['/users','/audit'].includes(item.to) || ['ADMIN','SUPER_ADMIN'].includes(user?.role))).map(item => { const Icon = item.icon; return <NavLink end to={item.to} key={item.to} onClick={() => setOpen(false)} className={({isActive}) => `nav-item ${isActive ? 'selected' : ''}`}><Icon size={17}/><span>{item.label}</span></NavLink> })}</div>)}</nav>
      <div className="sidebar-bottom"><div className="sim-info"><RadioTower size={17}/><b>Hardware simulation</b><small>RFID events are simulated</small><span><i/> Simulation active</span></div><div className="sidebar-account"><div className="avatar">{(user?.name || 'A').slice(0,1).toUpperCase()}</div><div><b>{user?.name || 'Administrator'}</b><small>{user?.role || 'ADMIN'}</small></div><button onClick={onLogout} title="Sign out"><LogOut size={16}/></button></div></div>
    </aside>
    <div className="main">
      <header className="topbar"><div className="top-left"><button className="menu-toggle" onClick={() => setOpen(true)}><Menu size={20}/></button><span>RSR Smart Fleet</span><b>/</b><strong>{title}</strong></div><div className="top-right"><div className="mode-pill"><i/> SIMULATION MODE</div><button className="theme-toggle" onClick={() => setDarkMode(value => !value)} aria-label={`Switch to ${darkMode ? 'light' : 'dark'} mode`} title={`Switch to ${darkMode ? 'light' : 'dark'} mode`}>{darkMode ? <Sun size={17}/> : <Moon size={17}/>}</button><div className="top-avatar">{(user?.name || 'A').slice(0,1).toUpperCase()}</div><span className="top-user">{user?.name || 'Admin'}</span><button className="logout-top" onClick={onLogout} aria-label="Sign out"><LogOut size={16}/></button></div></header>
      <main className="content"><div key={location.pathname} className="route-transition"><Outlet/></div><footer>© {new Date().getFullYear()} RSR Technologies <span>Smart Fleet Management System · v1.1.0</span></footer></main>
    </div>
  </div>
}
