import {useState,useEffect,useRef} from 'react'
import {useStudio,draft,asset,type Draft,type Project,type Module} from './state'
import ContentEditor from './ContentEditor'
import {defaultLayout,availableSignals,canPlace} from '../engine/layout.js'

import {partNames as parts,catalog,coreParts} from '../../shared/catalog.js' 
const name=(item:Module)=>(parts as Record<string,string>)[item.kind]||item.kind
type Props={data:Draft,original:Project,local:boolean,canPublish:boolean,sha:string,preview:()=>void}
export default function Studio({data,original,local,canPublish,sha,preview}:Props){
 const {doc,edit,select,selected,undo,redo,back,forward}=useStudio()
 const [tab,setTab]=useState('Build'),[note,setNote]=useState('Drag a sensor on the mat to move it.'),[saved,setSaved]=useState('Draft'),[busy,setBusy]=useState(false),[url,setURL]=useState('')
 const item=doc.layout.find(x=>x.id===selected)??doc.layout[0]
 const [kind,setKind]=useState('flame'),[filter,setFilter]=useState('')
 const files=useRef(data.files)
 const base=useRef(data.baseSha)
 function snapshot(){
 const content=JSON.stringify([doc.categories,doc.profilePhoto])
 return {document:doc,baseSha:base.current,files:files.current.filter(f=>content.includes('/media/'+f.name))}
 }
 async function save(){try{await draft(snapshot());setSaved('Saved locally');return true}catch{setSaved('Save failed');setNote('Browser storage unavailable. Free space or enable storage.');return false}}
 useEffect(()=>{setSaved('Saving…');const t=setTimeout(save,240);return()=>clearTimeout(t)},[doc])
 useEffect(()=>{
 const notify=(e:Event)=>setNote((e as CustomEvent).detail)
 const keys=(e:KeyboardEvent)=>{
 if((e.target as HTMLElement)?.matches('input,textarea,select'))return
 if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();e.shiftKey?redo():undo()}
 }
 window.addEventListener('studio-note',notify);window.addEventListener('keydown',keys)
 return()=>{window.removeEventListener('studio-note',notify);window.removeEventListener('keydown',keys)}
 },[])
 function update(patch:Partial<Module>){
 const layout=doc.layout.map(x=>x===item?{...item,...patch}:x)
 if(!canPlace(layout,item.id))return setNote('No clearance. Move the module away from other parts first.')
 edit({...doc,layout});setNote('Connections updated.')
 }
 function add(){
 const signal=availableSignals(doc.layout,'')[0]
 if(!signal)return setNote('No digital pins left. Remove an extra module first.')
 const next:Module={id:kind+'-'+crypto.randomUUID().slice(0,8),kind,x:0,z:0,angle:0,signal,section:doc.layout.length%8}
 const layout=[...doc.layout,next]
 for(let z=12;z>=-14;z--)for(let x=-24;x<=24;x++){
 next.x=x;next.z=z
 if(canPlace(layout,next.id)&&canPlace([...doc.layout,{...next,angle:90}],next.id)){edit({...doc,layout});select(next.id);setNote('Placed on the mat. Power, ground and the free signal are routed automatically.');return}
 }
 setNote('Make room for this component.')
 }
 async function upload(file:File){
 const entry=await asset(file)
 if(!files.current.some(f=>f.name===entry.name)){
 const used=snapshot().files
 if(used.length>=10||used.reduce((n,f)=>n+f.data.length,entry.data.length)>8*1024*1024)throw Error('Draft upload limit is 10 files or 6 MB.')
 files.current=[...used,entry]
 }
 return '/media/'+entry.name
 }
 async function publish(){
 if(!await save())return
 if(!confirm('Open a pull request to main with this layout, content and attachments? Files committed to GitHub may be public.'))return
 setBusy(true)
 try{
 const payload=JSON.stringify(snapshot())
 if(new TextEncoder().encode(payload).length>4*1024*1024)throw Error('This draft exceeds the 4 MiB publishing limit. Export the draft or remove attachments before publishing.')
 const r=await fetch('/api/publish',{method:'POST',headers:{'Content-Type':'application/json'},body:payload})
 const body=await r.json()
 if(!r.ok)throw Error(body.error||'Publish failed')
 setURL(body.url);setNote('Review and merge the PR on GitHub to publish.')
 }catch(e){setNote(e instanceof Error?e.message:'Publish failed')}finally{setBusy(false)}
 }
 return <div className="workshop">
 <div className="studioBar"><strong>DevDesk <em>/ Studio</em></strong><span>{saved}</span>
 <button disabled={!back.length} onClick={undo}>Undo</button><button disabled={!forward.length} onClick={redo}>Redo</button>
 <button className="primary" onClick={async()=>{if(await save())preview()}}>Preview</button></div>
 <aside className="inspector">
 <div className="tabs">{['Build','Content','Publish'].map(t=><button key={t} aria-pressed={tab===t} onClick={()=>setTab(t)}>{t}</button>)}</div>
 <div className="fields" key={tab}>
 {tab==='Build'?<>
 <small>MODULE {String(doc.layout.indexOf(item)+1).padStart(2,'0')} / {doc.layout.length}</small>
 <h2>{name(item)}</h2>
 <select aria-label="Selected module" value={item.id} onChange={e=>select(e.target.value)}>{doc.layout.map(x=><option key={x.id} value={x.id}>{name(x)} · D{x.signal}</option>)}</select>
 <div className="row"><button onClick={()=>update({angle:(item.angle+270)%360})}>↶ 90°</button><button onClick={()=>update({angle:(item.angle+90)%360})}>↷ 90°</button><output>{item.angle}°</output></div>
 <div className="row">{(['x','z'] as const).map(k=><label key={k}>{k.toUpperCase()} position<input type="number" step=".25" value={item[k]} onChange={e=>update({[k]:Number(e.target.value)})}/></label>)}</div>
 <label>Signal connection<select value={item.signal} onChange={e=>update({signal:Number(e.target.value)})}>{availableSignals(doc.layout,item.id).map(n=><option key={n} value={n}>Arduino Uno · D{n}</option>)}</select></label>
 <label>Portfolio channel<select value={item.section} onChange={e=>update({section:Number(e.target.value)})}>{doc.categories.map((c,i)=><option value={i} key={i}>{c.label}</option>)}</select></label>
 <p>{item.kind in catalog?'Simulated isolated adapter · '+(catalog as Record<string,{protocol:string}>)[item.kind].protocol+' · not a physical pinout.':'Power and ground follow the module. Signal leads use free Arduino pins.'}</p>
 {item.id!==item.kind&&<button onClick={()=>{edit({...doc,layout:doc.layout.filter(x=>x!==item)});select(doc.layout[0].id)}}>Remove module</button>}
 <hr/><small>PARTS TRAY · {Object.keys(parts).length} COMPONENTS</small>
 <input aria-label="Find component" placeholder="Search parts or protocol" value={filter} onChange={e=>setFilter(e.target.value)}/>
 <select aria-label="New part" value={kind} onChange={e=>setKind(e.target.value)}>{Object.entries(coreParts).filter(([id,label])=>!filter||id===kind||label.toLowerCase().includes(filter.toLowerCase())).map(([id,label])=><option value={id} key={id}>{label}</option>)}{Object.entries(catalog).filter(([id,p])=>!filter||id===kind||(p.label+' '+p.group+' '+p.protocol).toLowerCase().includes(filter.toLowerCase())).map(([id,p])=><option key={id} value={id}>{p.group} · {p.label}</option>)}</select>
 <button className="primary" disabled={doc.layout.length>=8} onClick={add}>+ Place module</button>
 {item.id!==item.kind&&<button onClick={()=>{const next={...item,id:kind+'-'+crypto.randomUUID().slice(0,8),kind};const layout=doc.layout.map(x=>x===item?next:x);if(!canPlace(layout,next.id))return setNote('Replacement needs more clearance. Move the current module first.');edit({...doc,layout});select(next.id);setNote('Replacement wired using the selected signal.')}}>Replace selected module</button>}
 <p>{availableSignals(doc.layout,'').length} free signal channels · up to 8 active modules. Core anchors retain their role in the guided tour.</p>
 <button onClick={()=>{edit({...doc,layout:defaultLayout()});select('ultrasonic')}}>Reset layout</button>
 </>:tab==='Content'?<>
 <label>Profile photo<input type="file" accept="image/png,image/jpeg,image/webp" onChange={async e=>{const f=e.target.files?.[0];if(!f)return;try{if(!["image/png","image/jpeg","image/webp"].includes(f.type))throw Error("Choose a supported image.");edit({...doc,profilePhoto:await upload(f)});setNote("Profile photo saved to draft.")}catch(err){setNote(err instanceof Error?err.message:"Upload failed")}}}/></label>
 {doc.profilePhoto&&<button onClick={()=>edit({...doc,profilePhoto:undefined})}>Remove profile photo</button>}
 <label>ASCII portrait<input type="file" accept=".txt" onChange={async e=>{const file=e.target.files?.[0];if(!file)return
 if(file.size>100000)return setNote('Portrait too large. Use a text file under 100 KB.')
 const portrait=(await file.text()).replace(/\r/g,'')
 if(!portrait.trim()||/[^\x20-\x7e\n]/.test(portrait)||portrait.split('\n').length>300||portrait.split('\n').some(row=>row.length>300))return setNote('Use printable ASCII up to 300 columns and rows.')
 edit({...doc,portrait});setNote('Preview About to see the portrait.')
 }}/></label>
 <ContentEditor categories={doc.categories} onChange={categories=>edit({...doc,categories})} upload={upload}/>
 </>:<>
 <small>{local?'LOCAL PREVIEW':'OWNER / DEVDESK'}</small>
 <h2>Review changes</h2><p>{doc.layout.length} modules · {doc.categories.reduce((sum,c)=>sum+c.pages.length,0)} pages · {snapshot().files.length} attachments</p>
 <ol className="publish-path"><li><strong>Draft</strong> — this browser, IndexedDB.</li><li><strong>Preview</strong> — local draft, not public.</li><li><strong>Open PR</strong> — writes public/workbench.json and referenced files in public/media/ to a new GitHub branch.</li><li><strong>Merge → deploy</strong> — after owner review, Vercel builds main; visitors receive the newly deployed workbench.</li></ol>
 {!canPublish?<p>Drafts and previews are available. PR publishing is offline.</p>:<>
 {base.current!==sha&&<p>The main branch has changed. Keep a copy of your draft and reload the published version before editing.</p>}
 <button disabled={busy||base.current!==sha||!!url} className="primary" onClick={publish}>{busy?'Creating PR…':'Open GitHub PR'}</button>
 {url&&<a href={url} target="_blank" rel="noopener noreferrer">Review pull request ↗</a>}
 </>}
 {!local&&<button onClick={async()=>{await save();try{const res=await fetch('/api/logout',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'});if(!res.ok)throw Error();location.replace('/admin')}catch{setNote('Sign out failed. Try again.')}}}>Sign out</button>}
 <button onClick={()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(snapshot())],{type:'application/json'}));a.download='DevDesk-draft.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)}}>Download draft</button>
 <button onClick={async()=>{if(confirm('Discard this local draft and reload the published version?')){await draft(null);location.reload()}}}>Discard draft</button>
 </>}
 </div><div role="status" className="note">{note}</div>
 </aside></div>
}
