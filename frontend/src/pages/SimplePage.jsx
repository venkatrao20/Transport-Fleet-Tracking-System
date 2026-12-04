import { useEffect, useState } from 'react'
import api from '../api'
import { PageHead, Panel, Loading, ErrorMessage, Empty } from '../components/UI'
export default function SimplePage({endpoint,dataKey,title,description}){
 const [data,setData]=useState(null),[error,setError]=useState('')
 useEffect(()=>{api.get(endpoint).then(r=>setData(r.data[dataKey])).catch(e=>setError(e.response?.data?.message||'Unable to load information'))},[endpoint,dataKey])
 return <><PageHead title={title} description={description}/><ErrorMessage message={error}/><Panel className="simple-content">{data===null?<Loading/>:Array.isArray(data)?data.length?<pre>{JSON.stringify(data,null,2)}</pre>:<Empty/>:<div className="settings-grid">{Object.entries(data).map(([k,v])=><div key={k}><small>{k.replace(/[A-Z]/g,' $&').toUpperCase()}</small><b>{String(v)}</b></div>)}</div>}</Panel></>
}
