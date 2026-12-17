import {readFileSync,writeFileSync,renameSync,openSync,closeSync,unlinkSync,mkdirSync,existsSync,linkSync,fsyncSync} from 'node:fs'
import {join} from 'node:path'
import {randomUUID} from 'node:crypto'
import {EFL,seed,season,ids,utc,Calendar,today} from './runtime.mjs'
import {sha,versions,settings,record,verifyEvent} from './history.mjs'
const read=p=>JSON.parse(readFileSync(p,'utf8'))
export function atomic(file,data,immutable=false){
 const tmp=file+'.'+randomUUID()+'.tmp'
 const fd=openSync(tmp,'wx')
 try{
   try{writeFileSync(fd,data);fsyncSync(fd)}finally{closeSync(fd)}
   if(immutable)linkSync(tmp,file)
   else renameSync(tmp,file)
 }finally{if(existsSync(tmp))unlinkSync(tmp)}
}
const pathFor=(dir,id)=>join(dir,'recorded',id+'.json')
const ensure=(ok,why)=>{if(!ok)throw Error(why)}
export function load(root,now=utc()){
 const dir=join(root,season),current=join(dir,'current.json')
 const state=read(current)
 const {checksum,...body}=state
 ensure(sha(body)===checksum,'Damaged current dataset. Restore verified backup.')
 ensure(state.schema===1&&state.season===season&&state.divisions.length===ids.length,'Wrong season or schema')
 const streams=ids.map((key,d)=>{
   const s=state.divisions[d]
   EFL.validate(d,s,seed[d],now)
   const index=state.index[key], events=[]
   ensure(index.length&&new Set(index.map(r=>r.id)).size===index.length,'Empty or duplicate stream')
   for(const {id,hash} of index){
     ensure(/^[a-f0-9]{64}$/.test(id),'Invalid event ID')
     const e=read(pathFor(dir,id))
     ensure(e.id===id&&sha(e)===hash,'Corrupt archive member')
     verifyEvent(d,e,events.at(-1));events.push(e)
   }
   ensure(versions(d,s).dataVersion===events.at(-1).dataVersion,'Unrecorded standings')
   return events
 })
 return {state,streams}
}
// Create-only event files precede the one atomic commit point, current.json.
// A crash before the rename leaves harmless unindexed objects. Exact retries
// can adopt them, but readers never see a half-written transaction.
export async function transact(root,mutate,{initial=false,config=settings,clock=utc}={}){
 mkdirSync(root,{recursive:true})
 const lock=join(root,'.writer.lock'),fd=openSync(lock,'wx')
 try{
   const dir=join(root,season), current=join(dir,'current.json')
   if(initial)ensure(!existsSync(current),'Archive already exists')
   const prior=initial?null:load(root,clock())
   const before=prior?.state.divisions||seed
   const next=await mutate(structuredClone(before))
   if(!next)return prior
   ensure(next.length===ids.length,'Incomplete league set')
   const at=clock()
   for(const [d,s] of next.entries())EFL.validate(d,s,before[d],at)
   const index=structuredClone(prior?.state.index||Object.fromEntries(ids.map(id=>[id,[]])))
   const calendarLog=structuredClone(prior?.state.calendarLog||[])
   const coverage=[]
   mkdirSync(join(dir,'recorded'),{recursive:true})
   for(const [d,s] of next.entries()){
     const last=prior?.streams[d].at(-1)
     const v=versions(d,s,config)
     const fixtures=Calendar.build(d,s,today(at))
     coverage.push(fixtures.counts)
     if(last){
       const changes=Calendar.changes(Calendar.build(d,before[d],today(prior.state.updatedAt)),fixtures)
       if(changes.length)calendarLog.push({checked:at,division:ids[d],changes})
     }
     if(last?.id===v.id)continue
     const file=pathFor(dir,v.id), rows=index[ids[d]]
     ensure(!rows.some(r=>r.id===v.id),'Duplicate historical state. Review manually.')
     const exists=existsSync(file)
     const e=exists?read(file):record(d,s,last,config,clock)
     if(exists){
       verifyEvent(d,e,last)
       ensure(e.id===v.id&&e.recordedAt<=clock(),'Unrelated staged event')
     }
     if(!exists)atomic(file,JSON.stringify(e)+'\n',true)
     ensure(sha(read(file))===sha(e),'Failed event readback')
     rows.push({id:e.id,hash:sha(e)})
   }
   const body={schema:1,season,updatedAt:clock(),divisions:next,index,coverage,calendarLog}
   const state={...body,checksum:sha(body)}
   if(prior)atomic(join(dir,'previous.json'),JSON.stringify(prior.state)+'\n')
   atomic(current,JSON.stringify(state)+'\n')
   return load(root,clock())
 }finally{closeSync(fd);unlinkSync(lock)}
}
