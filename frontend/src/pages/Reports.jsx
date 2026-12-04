import { useEffect, useState } from 'react'
import { Download } from 'lucide-react'
import api from '../api'
import { PageHead, Panel, Status, Empty, ErrorMessage } from '../components/UI'
export default function Reports(){
 const [days,setDays]=useState('7'),[rows,setRows]=useState([]),[error,setError]=useState('')
 async function load(){try{const {data}=await api.get('/reports/summary',{params:{days}});setRows(data.report)}catch(e){setError(e.response?.data?.message||'Unable to load report')}}
 useEffect(()=>{load()},[days])
 function exportCsv(){const csv=['Date,Entries,Exits,Unknown',...rows.map(r=>`${new Date(r.day).toLocaleDateString()},${r.entries},${r.exits},${r.unknown}`)].join('\n');const url=URL.createObjectURL(new Blob([csv],{type:'text/csv'}));const a=document.createElement('a');a.href=url;a.download='rsr-fleet-movement-report.csv';a.click();URL.revokeObjectURL(url)}
 const totals=rows.reduce((a,r)=>({entries:a.entries+r.entries,exits:a.exits+r.exits,unknown:a.unknown+r.unknown}),{entries:0,exits:0,unknown:0})
 return <><PageHead title="Reports & analytics" description="Review daily campus vehicle movement and export summary data."/><ErrorMessage message={error}/><div className="report-controls"><label>Reporting period <select value={days} onChange={e=>setDays(e.target.value)}><option value="7">Last 7 days</option><option value="14">Last 14 days</option><option value="30">Last 30 days</option><option value="90">Last 90 days</option></select></label><button className="primary-btn" onClick={exportCsv}><Download size={16}/>Export CSV</button></div><div className="report-kpis"><ReportKpi label="Verified entries" value={totals.entries}/><ReportKpi label="Verified exits" value={totals.exits}/><ReportKpi label="Unknown scans" value={totals.unknown}/></div><Panel className="table-panel"><div className="panel-title report-title"><div><h3>Daily movement summary</h3><p>Grouped by event date</p></div></div><div className="table-wrap"><table><thead><tr><th>DATE</th><th>ENTRIES</th><th>EXITS</th><th>UNKNOWN SCANS</th></tr></thead><tbody>{rows.map(r=><tr key={r.day}><td><b>{new Date(r.day).toLocaleDateString()}</b></td><td>{r.entries}</td><td>{r.exits}</td><td>{r.unknown}</td></tr>)}</tbody></table>{!rows.length&&<Empty text="No report data for this period yet."/ >}</div></Panel></>
}
function ReportKpi({label,value}){return <Panel className="report-kpi"><small>{label}</small><b>{value}</b></Panel>}
