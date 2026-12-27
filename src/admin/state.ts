import type {PortfolioCategory} from './ContentEditor'
import { create } from 'zustand'
import {categories} from '../data.js'
import {defaultLayout} from '../engine/layout.js'
export type Module={id:string,kind:string,x:number,z:number,angle:number,section:number,signal?:number}
export type Project={categories:PortfolioCategory[],layout:Module[],portrait?:string,profilePhoto?:string}
export type FileRecord={name:string,data:string}
export type Draft={document:Project,baseSha:string,files:FileRecord[]}
export function initial():Project{return structuredClone({categories,layout:defaultLayout()})}
type Studio={doc:Project,back:Project[],forward:Project[],selected:string,
 select:(id:string)=>void,edit:(doc:Project)=>void,undo:()=>void,redo:()=>void}
export const useStudio=create<Studio>(set=>({
 doc:initial(),back:[],forward:[],selected:'ultrasonic',
 select:selected=>set({selected}),
 edit:doc=>set(s=>({doc,back:[...s.back.slice(-49),s.doc],forward:[]})),
 undo:()=>set(s=>s.back.length?{doc:s.back.at(-1)!,back:s.back.slice(0,-1),forward:[s.doc,...s.forward]}:{}),
 redo:()=>set(s=>s.forward.length?{doc:s.forward[0],back:[...s.back,s.doc],forward:s.forward.slice(1)}:{})
}))
let db:Promise<IDBDatabase>|undefined
export async function draft(value?:Draft|null):Promise<Draft|undefined>{
 db??=new Promise((resolve,reject)=>{
 const req=indexedDB.open('devdesk-owner',1)
 req.onupgradeneeded=()=>req.result.createObjectStore('drafts')
 req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error)
 })
 const store=await db
 return new Promise((resolve,reject)=>{
 const tx=store.transaction('drafts',value===undefined?'readonly':'readwrite')
 const box=tx.objectStore('drafts')
 const req=value===undefined?box.get('current'):value===null?box.delete('current'):box.put(value,'current')
 tx.oncomplete=()=>resolve(value===undefined?req.result:undefined)
 tx.onabort=()=>reject(tx.error)
 })
}
export async function asset(file:File):Promise<FileRecord>{
 const ext=({'image/png':'png','image/jpeg':'jpg','image/webp':'webp','application/pdf':'pdf'} as Record<string,string>)[file.type]
 if(!ext||!file.size||file.size>3*1024*1024)throw Error('Use a PNG, JPEG, WebP or PDF up to 3 MB.')
 const bytes=new Uint8Array(await file.arrayBuffer())
 const hash=new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))
 let data=''
 for(let i=0;i<bytes.length;i+=16384)data+=String.fromCharCode(...bytes.subarray(i,i+16384))
 return {name:Array.from(hash,b=>b.toString(16).padStart(2,'0')).join('')+'.'+ext,data:btoa(data)}
}
