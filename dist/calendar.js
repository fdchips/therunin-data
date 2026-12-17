// Calendar evidence is kept apart from model inputs. Every unplayed home/away
// pairing exists, including those without a date or with an unresolved conflict.
const Calendar=(()=>{
 const check=(ok,message)=>{if(!ok)throw Error(message)}
 const key=([a,b])=>EFL.pair(a,b)
 function validateClub(d,club,r,now,old){
   check(EFL.clubs(d).includes(club)&&Number.isSafeInteger(r.revision)&&r.revision>0&&
    r.revision>=(old?.revision||0),'Bad club revision')
   check(new Date(r.checked).toISOString()===r.checked&&Date.parse(r.checked)<=Date.parse(now)+300000&&
     (!old||r.checked>=old.checked),'Bad club check time')
   const all=[...r.dates,...(r.postponed||[])]
   check(all.length>0&&all.length<=46&&all.every(([a,b])=>a===club||b===club),'Invalid club fixtures')
   EFL.validateDates(d,r.dates)
   for(const f of r.postponed||[])EFL.validateDates(d,[f])
   check(new Set(all.map(key)).size===all.length,'Duplicate club pairing')
   check(!r.rejected||(Array.isArray(r.rejected)&&r.rejected.length<=46&&r.rejected.every(row=>row.length===3&&row.every(x=>typeof x==='string'&&x.length<81))),'Malformed rejected dates')
   return r
 }
 function validate(d,s,now,prev={}){
   for(const [club,r] of Object.entries(s.calendars||{}))validateClub(d,club,r,now,prev.calendars?.[club])
   for(const club of Object.keys(prev.calendars||{}))check(s.calendars?.[club],'Lost club calendar')
   return s
 }
 function build(d,s,today,local={}){
   const played=new Set(s.games.map(key)), names=EFL.clubs(d), slots=new Map()
   for(const a of names)for(const b of names)if(a!==b&&!played.has(EFL.pair(a,b)))
     slots.set(EFL.pair(a,b),{home:a,away:b,evidence:[]})
   function add(f,source,checked,postponed=false){
     const slot=slots.get(key(f))
     if(slot)slot.evidence.push({source,date:f[2],checked,postponed})
   }
   for(const f of s.dates)add(f,'OpenFootball',s.datesChecked)
   if(!s.dates.length)for(const [club,r] of Object.entries({...s.calendars,...local})){
     for(const f of r.dates)add(f,club,r.checked)
     for(const f of r.postponed||[])add(f,club,r.checked,true)
   }
   const occupied=new Map()
   for(const slot of slots.values()){
     const list=slot.evidence, dates=new Set(list.filter(e=>!e.postponed).map(e=>e.date))
     const held=list.some(e=>e.postponed)
     slot.date=dates.size===1&&!held?[...dates][0]:null
     slot.status=!list.length?'undated':held&&!dates.size?'postponed':!slot.date?'conflict':slot.date<today?'overdue':'scheduled'
     slot.checked=list.map(e=>e.checked).sort().at(-1)||null
     if(slot.date)for(const name of [slot.home,slot.away]){
       const k=EFL.pair(name,slot.date),other=occupied.get(k)
       if(other)other.status=slot.status='conflict'
       occupied.set(k,slot)
     }
   }
   const fixtures=[...slots.values()]
   check(fixtures.length+s.games.length===552,'Missing pairing')
   const dates=fixtures.filter(f=>f.status==='scheduled').map(f=>[f.home,f.away,f.date])
   EFL.validateDates(d,dates)
   return {fixtures,dates,counts:Object.fromEntries(['scheduled','undated','overdue','postponed','conflict'].map(k=>[k,fixtures.filter(f=>f.status===k).length]))}
 }
 function changes(before,after){
   const index=new Map(before.fixtures.map(f=>[EFL.pair(f.home,f.away),f]))
   return after.fixtures.flatMap(f=>{
     const old=index.get(EFL.pair(f.home,f.away))
     if(!old||(old.status===f.status&&old.date===f.date))return []
     const type=f.status==='scheduled' && (old.status==='postponed'||(old.date&&old.date!==f.date))?'rescheduled':f.status
     return [{home:f.home,away:f.away,type,was:old.status,from:old.date,to:f.date}]
   })
 }
 return {build,validate,validateClub,changes}
})()
