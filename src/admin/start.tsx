import {createRoot} from 'react-dom/client'
import {draft,initial,useStudio,type Project,type Draft} from './state'
import Studio from './Studio'
import {categories} from '../data.js'
import Login from './Login'
import './studio.css'

const local=location.protocol==='file:'
const admin=(local&&location.pathname.endsWith("DevDesk_Studio.html"))||location.pathname.replace(/\/$/,'')==='/admin'||(local&&['#studio','#preview'].includes(location.hash))
const preview=admin&&location.hash==='#preview'
export let editing=false
export let current:Project=initial()
let root:ReturnType<typeof createRoot>
const media=new Map<string,string>()
export const resolveMedia=(url:string)=>media.get(url)??url
function reload(hash:string){location.hash=hash;location.reload()}
export async function start(){
 const holder=document.createElement('div');holder.id='studio';document.body.append(holder)
 root=createRoot(holder)
 let session={owner:local,sha:'offline',canPublish:false}
 if(admin&&!local){
   let notice=''
   try{
     const response=await fetch('/api/session',{cache:'no-store'})
     const data=await response.json()
     if(response.ok)session=data
     else notice=data.error
   }catch{notice='Could not reach the admin server.'}
   if(session.owner!==true){
     document.getElementById('loading')!.hidden=true
     root.render(<Login notice={notice}/>)
     return false
   }
 }
 if(!local){
   const response=await fetch('/workbench.json',{cache:'no-cache'})
   if(response.ok&&response.headers.get('content-type')?.includes('application/json'))current=await response.json()
 }
 if(!admin){categories.splice(0,8,...structuredClone(current.categories) as typeof categories);return true}
 const saved=await draft()
 const original=structuredClone(current)
 const data:Draft=saved??{baseSha:session.sha,document:current,files:[]}
 current=structuredClone(data.document)
 categories.splice(0,8,...structuredClone(current.categories) as typeof categories)
 if(preview){
 for(const file of data.files){
 const type=({jpg:'image/jpeg',webp:'image/webp',pdf:'application/pdf',png:'image/png'} as Record<string,string>)[file.name.split('.').pop()!]
 if(type)media.set('/media/'+file.name,URL.createObjectURL(new Blob([Uint8Array.from(atob(file.data),c=>c.charCodeAt(0))],{type})))
 }
 root.render(<button className="returnStudio" onClick={()=>reload('#studio')}>← Edit draft</button>)
 }else{
 editing=true;document.body.classList.add('editing')
 useStudio.setState({doc:current})
 root.render(<Studio original={original} data={data} local={local} canPublish={session.canPublish} sha={session.sha} preview={()=>reload('#preview')}/>)
 }
 return true
}
