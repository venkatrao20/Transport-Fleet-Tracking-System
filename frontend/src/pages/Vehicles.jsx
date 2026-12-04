import { useEffect, useState } from 'react'
import { Pencil, Power, Tag } from 'lucide-react'
import api from '../api'
import { PageHead, Panel, SearchBox, Modal, Field, Status, Loading, Empty, ErrorMessage, Toast } from '../components/UI'

const blank={registration_number:'',vehicle_type:'CAR',ownership_type:'COLLEGE',display_name:'',owner_name:'',department:'',phone:'',tag_type:'UHF',epc:'',notes:''}
export default function Vehicles({type='',ownership='',title='All Vehicles'}) {
  const [rows,setRows]=useState([]),[search,setSearch]=useState(''),[modal,setModal]=useState(false),[form,setForm]=useState(blank),[editing,setEditing]=useState(null),[error,setError]=useState(''),[notice,notify]=useState('')
  async function load(){try{const {data}=await api.get('/vehicles',{params:{search,type,ownership}});setRows(data.vehicles)}catch(e){setError(e.response?.data?.message||'Failed to load vehicles')}}
  useEffect(()=>{load()},[search,type,ownership])
  function openNew(){setEditing(null);setForm({...blank,vehicle_type:type||'CAR',ownership_type:ownership||'COLLEGE'});setError('');setModal(true)}
  function openEdit(v){setEditing(v.id);setForm({...blank,...v,epc:''});setError('');setModal(true)}
  async function save(e){e.preventDefault();setError('');try{if(editing){await api.put(`/vehicles/${editing}`,form)}else{await api.post('/vehicles',form)}setModal(false);notify(editing?'Vehicle updated':'Vehicle registered');load()}catch(err){setError(err.response?.data?.message||'Unable to save vehicle')}}
  async function deactivate(v){if(!confirm(`Deactivate ${v.registration_number}?`))return;try{await api.delete(`/vehicles/${v.id}`);notify('Vehicle deactivated');load()}catch(e){setError(e.response?.data?.message||'Unable to deactivate vehicle')}}
  const visible=rows.filter(v=>`${v.registration_number} ${v.owner_name||''} ${v.display_name||''}`.toLowerCase().includes(search.toLowerCase()))
  return <>
    <PageHead title={title} description="Register vehicles, manage ownership details and assign RFID identifiers." action="Add vehicle" onAction={openNew}/>
    <ErrorMessage message={error}/>
    <Panel className="table-panel"><div className="table-toolbar"><SearchBox value={search} onChange={setSearch} placeholder="Search registration, owner or vehicle..."/><span className="record-count">{visible.length} vehicles</span></div><div className="table-wrap"><table><thead><tr><th>REGISTRATION</th><th>VEHICLE TYPE</th><th>OWNERSHIP</th><th>OWNER / DEPARTMENT</th><th>RFID TAG</th><th>CAMPUS STATUS</th><th>ACTIONS</th></tr></thead><tbody>{visible.map(v=><tr key={v.id}><td><b>{v.registration_number}</b><small>{v.display_name||'—'}</small></td><td>{v.vehicle_type}</td><td>{v.ownership_type}</td><td>{v.owner_name||'—'}<small>{v.department||''}</small></td><td><span className="inline-tag"><Tag size={13}/>{v.tags?.[0]?.tag_type||v.tag_type}</span><small>{v.tags?.[0]?.epc||'No tag assigned'}</small></td><td><Status value={v.is_inside?'INSIDE':'OUTSIDE'}/></td><td><div className="row-actions"><button title="Edit" onClick={()=>openEdit(v)}><Pencil size={15}/></button><button title="Deactivate" onClick={()=>deactivate(v)}><Power size={15}/></button></div></td></tr>)}</tbody></table>{!visible.length&&<Empty text="No vehicles found. Add your first vehicle to get started."/ >}</div></Panel>
    <Toast message={notice}/>
    {modal&&<Modal title={editing?'Edit vehicle':'Register vehicle'} onClose={()=>setModal(false)} wide><form onSubmit={save} className="form-grid">
      <Field label="Registration number" required><input required value={form.registration_number} onChange={e=>setForm({...form,registration_number:e.target.value.toUpperCase()})} placeholder="e.g. AP21AB1234"/></Field>
      <Field label="Vehicle type" required><select value={form.vehicle_type} onChange={e=>setForm({...form,vehicle_type:e.target.value})}><option value="CAR">Car</option><option value="BIKE">Two-wheeler</option><option value="BUS">Bus</option></select></Field>
      <Field label="Ownership" required><select value={form.ownership_type} onChange={e=>setForm({...form,ownership_type:e.target.value})}><option value="COLLEGE">College-owned</option><option value="FACULTY">Faculty-owned</option></select></Field>
      <Field label="Display name"><input value={form.display_name||''} onChange={e=>setForm({...form,display_name:e.target.value})} placeholder="e.g. Robotics faculty car"/></Field>
      <Field label="Owner / department"><input value={form.owner_name||''} onChange={e=>setForm({...form,owner_name:e.target.value})} placeholder="Owner or department"/></Field>
      <Field label="Department"><input value={form.department||''} onChange={e=>setForm({...form,department:e.target.value})}/></Field>
      <Field label="Phone"><input value={form.phone||''} onChange={e=>setForm({...form,phone:e.target.value})}/></Field>
      <Field label="Tag type"><select value={form.tag_type} onChange={e=>setForm({...form,tag_type:e.target.value})}><option value="FASTAG">Existing FASTag</option><option value="UHF">New UHF RFID</option></select></Field>
      {!editing&&<Field label="RFID EPC / tag ID"><input value={form.epc} onChange={e=>setForm({...form,epc:e.target.value})} placeholder="Optional unique EPC"/></Field>}
      <Field label="Notes"><input value={form.notes||''} onChange={e=>setForm({...form,notes:e.target.value})}/></Field>
      {error&&<div className="form-error">{error}</div>}
      <div className="form-actions"><button type="button" className="secondary-btn" onClick={()=>setModal(false)}>Cancel</button><button className="primary-btn">{editing?'Save changes':'Register vehicle'}</button></div>
    </form></Modal>}
  </>
}
