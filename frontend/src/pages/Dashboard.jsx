import { useEffect, useState } from 'react'
import { Activity, ArrowDownLeft, ArrowUpRight, BusFront, CarFront, RadioTower, Users } from 'lucide-react'
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import api from '../api'
import { PageHead, Panel, Loading, ErrorMessage, Status } from '../components/UI'

const colors={CAR:'#326cf4',BIKE:'#18a77b',BUS:'#f1a23b'}
export default function Dashboard() {
  const [data,setData]=useState(null),[error,setError]=useState('')
  async function load(){try{const r=await api.get('/dashboard');setData(r.data);setError('')}catch(e){setError(e.response?.data?.message||'Could not load dashboard. Is the backend running?')}}
  useEffect(()=>{load();const id=setInterval(load,12000);return()=>clearInterval(id)},[])
  return <>
    <PageHead eyebrow="OVERVIEW" title="Campus dashboard" description="Monitor campus fleet, vehicle movements and gate operations."/>
    <ErrorMessage message={error}/>
    {!data?<Loading/>:<>
      <div className="kpi-grid">
        <Kpi title="Total vehicles" value={data.totalVehicles} subtitle="Active registrations" icon={CarFront} tone="blue"/>
        <Kpi title="Inside campus" value={data.insideCampus} subtitle="Current campus occupancy" icon={Activity} tone="green"/>
        <Kpi title="Today's entries" value={data.entriesToday} subtitle="Verified gate entries" icon={ArrowDownLeft} tone="violet"/>
        <Kpi title="Today's exits" value={data.exitsToday} subtitle="Verified gate exits" icon={ArrowUpRight} tone="orange"/>
        <Kpi title="College buses" value={data.buses} subtitle="Registered buses" icon={BusFront} tone="cyan"/>
        <Kpi title="RFID readers online" value={`${data.readers.online}/${data.readers.total}`} subtitle="Connected reader devices" icon={RadioTower} tone="green"/>
      </div>
      <div className="dashboard-charts">
        <Panel><div className="panel-title"><div><h3>Vehicle movement</h3><p>Today's entries and exits by hour</p></div><span className="live-label"><i/> Live data</span></div>
          <div className="chart-legend"><span><i className="blue-dot"/>Entries</span><span><i className="green-dot"/>Exits</span></div>
          <div className="chart-area"><ResponsiveContainer width="100%" height="100%"><BarChart data={data.hourlyMovements} margin={{top:10,right:10,left:-20,bottom:0}}><CartesianGrid stroke="#edf0f5" vertical={false}/><XAxis dataKey="hour" tick={{fontSize:10,fill:'#8b96a8'}} axisLine={false} tickLine={false}/><YAxis allowDecimals={false} tick={{fontSize:10,fill:'#8b96a8'}} axisLine={false} tickLine={false}/><Tooltip/><Bar dataKey="entries" name="Entries" fill="#326cf4" radius={[4,4,0,0]}/><Bar dataKey="exits" name="Exits" fill="#18a77b" radius={[4,4,0,0]}/></BarChart></ResponsiveContainer></div>
        </Panel>
        <Panel><div className="panel-title"><div><h3>Fleet distribution</h3><p>Registered active vehicles</p></div></div>
          <div className="fleet-chart"><div className="donut"><ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={data.fleetDistribution} dataKey="value" nameKey="name" innerRadius={58} outerRadius={82} paddingAngle={4}>{data.fleetDistribution.map(x=><Cell key={x.name} fill={colors[x.name]||'#8c75db'}/>)}</Pie><Tooltip/></PieChart></ResponsiveContainer><div className="donut-label"><b>{data.totalVehicles}</b><small>Vehicles</small></div></div><div className="fleet-legend">{data.fleetDistribution.map(x=><div key={x.name}><span><i style={{background:colors[x.name]||'#8c75db'}}/>{x.name}</span><b>{x.value}</b></div>)}</div></div>
        </Panel>
      </div>
      <div className="lower-grid">
        <Panel className="table-panel"><div className="panel-title"><div><h3>Recent vehicle activity</h3><p>Latest gate events from PostgreSQL</p></div><a href="/movements">View all →</a></div><div className="table-wrap"><table><thead><tr><th>VEHICLE / TAG</th><th>MOVEMENT</th><th>GATE</th><th>TIME</th><th>STATUS</th></tr></thead><tbody>{data.recentMovements.map(x=><tr key={x.id}><td><b>{x.registration_number||'Unknown tag'}</b><small>{x.tag_epc}</small></td><td><Status value={x.direction}/></td><td>{x.gate_name}</td><td>{new Date(x.occurred_at).toLocaleTimeString()}</td><td><Status value={x.event_status}/></td></tr>)}</tbody></table>{!data.recentMovements.length&&<div className="empty">No vehicle movements yet. Use RFID Simulator to create your first event.</div>}</div></Panel>
        <Panel><div className="panel-title"><div><h3>Reader connectivity</h3><p>Campus gate reader devices</p></div><a href="/readers">Manage →</a></div><div className="reader-dashboard"><div className="reader-count"><RadioTower size={19}/><div><b>{data.readers.online} of {data.readers.total} online</b><small>Reader devices available</small></div></div><div className="reader-hint">Reader health is updated when a scan is received from that reader.</div></div></Panel>
      </div>
      <div className="demo-banner"><RadioTower size={17}/><span><b>Simulation environment:</b> RFID events are generated by the built-in simulator. Dashboard data is persisted in PostgreSQL.</span></div>
    </>}
  </>
}
function Kpi({title,value,subtitle,icon:Icon,tone}){return <Panel className="kpi"><div className={`kpi-icon ${tone}`}><Icon size={20}/></div><strong>{value}</strong><b>{title}</b><small>{subtitle}</small></Panel>}
