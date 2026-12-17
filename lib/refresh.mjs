import {setTimeout as sleep} from 'node:timers/promises'
import {EFL,Calendar,Roster,utc,today,ids} from './runtime.mjs'
export function putClub(d,s,club,r,now=utc()){
 const old=s.calendars?.[club]
 Calendar.validateClub(d,club,r,now,old)
 const key=([a,b])=>EFL.pair(a,b)
 const present=new Set([...s.games,...r.dates,...(r.postponed||[])].map(key))
 if([...(old?.dates||[]),...(old?.postponed||[])].some(row=>!present.has(key(row))&&row[2]>=today(now)))
   throw Error('Partial club calendar')
 ;(s.calendars??={})[club]=r
}
export async function refreshDivision(d,prev,{get=EFL.request,clock=utc,pause=sleep,playerURL,force=false}={}){
 let result
 const warnings=[]
 for(let attempt=0;attempt<2;attempt++){
   try{result=await EFL.refresh(d,prev,get,clock())}
   catch(e){result={snapshot:structuredClone(prev),problems:['Results · '+e.message]}}
   if(!result.problems.some(p=>p.startsWith('Results'))||result.problems.some(p=>/429|403/.test(p)))break
   if(!attempt)await pause(2500)
 }
 const {snapshot:s,problems}=result
 let throttled=problems.some(p=>/429|403/.test(p))
 if(!s.dates.length&&s.games.length<552){
   for(const name of EFL.clubs(d)){
     if(throttled)break
     const old=s.calendars?.[name]
     if(!force&&Date.parse(clock())-Date.parse(old?.checked)<23*3600000)continue
     try{
       await pause(1100)
       const r=await EFL.fetchClubDates(d,name,get)
       r.checked=clock()
       putClub(d,s,name,r,clock())
     }catch(e){
       warnings.push(name+' · '+e.message)
       if(/429|403/.test(e.message))throttled=true
     }
   }
 }
 if(playerURL){
   try{
     if(!/^https:\/\//.test(playerURL))throw Error('HTTPS required')
     const payload=await get(playerURL.replace('{division}',ids[d]))
     s.roster=Roster.accept(d,s,payload,clock())
   }catch(e){problems.push('Minutes · '+e.message)}
 }
 EFL.validate(d,s,prev,clock())
 return {snapshot:s,problems,warnings,throttled}
}
