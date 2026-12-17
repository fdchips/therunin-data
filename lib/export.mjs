import {join} from 'node:path'
import {mkdirSync} from 'node:fs'
import {movements,clubId} from './history.mjs'
import {atomic} from './store.mjs'
import {Calendar,season,today,EFL,ids,seed} from './runtime.mjs'
function csv(rows){
 const keys=Object.keys(rows[0])
 const cell=value=>'"'+String(value).replaceAll('"','""')+'"'
 return [keys,...rows.map(row=>keys.map(k=>row[k]))].map(r=>r.map(cell).join(',')).join('\r\n')+'\r\n'
}
export function exportFiles({state,streams},out){
 mkdirSync(out,{recursive:true})
 const events=streams.flat(), rows=[]
 for(const e of events)for(const {positionPct,...club} of e.clubs){
   const {id,kind,recordedAt,asOf,season,division,league,modelVersion,modelHash,dataVersion,simulations,rng,seed}=e
   rows.push({id,kind,recordedAt,asOf,season,division,league,modelVersion,modelHash,dataVersion,simulations,rng,seed,
     trigger:e.trigger.join('+'),source:e.source.url,...club,...Object.fromEntries(positionPct.map((v,i)=>['p'+(i+1)+'Pct',v]))})
 }
 const save=(name,value)=>atomic(join(out,name),typeof value==='string'?value:JSON.stringify(value,null,2)+'\n')
 save('history.csv',csv(rows))
 save('history.json',{schema:1,season,events})
 save('movements.json',movements(events))
 const divisions=state.divisions.map((s,d)=>{
   const {fixtures,counts}=Calendar.build(d,s,today(state.updatedAt))
   const clubs=Object.fromEntries(Object.entries(seed[d].aliases).map(([full,name])=>[name,clubId(full)]))
   return {division:ids[d],counts,fixtures:fixtures.map(f=>({...f,fixtureId:[season,ids[d],clubs[f.home],clubs[f.away]].join('/'),
      homeId:clubs[f.home],awayId:clubs[f.away]}))}
 })
 save('fixtures.json',{schema:1,season,generatedAt:state.updatedAt,divisions,changes:state.calendarLog})
 save('sources.json',{season,attribution:'Wikipedia contributors. Names normalised, results and fixtures extracted and reconciled. CC BY-SA 4.0 https://creativecommons.org/licenses/by-sa/4.0/',divisions:state.divisions.map((s,d)=>({
    division:ids[d],results:{url:EFL.article(d,s.revision),asOf:s.asOf,checked:s.checked},
    leaders:s.leaderChecks.map((checked,m)=>checked?{checked,url:EFL.article(d,s.leaderRevisions[m])}:null),
    openFootball:s.datesChecked?{url:EFL.fixtureURL(d),checked:s.datesChecked}:null,
    clubPages:Object.entries(s.calendars||{}).map(([name,r])=>({name,url:'https://en.wikipedia.org/wiki/'+EFL.clubPage(d,name)+'?oldid='+r.revision,checked:r.checked,omitted:r.rejected||[]})),
    roster:s.roster?{url:s.roster.source,licence:s.roster.licence,checked:s.roster.checked,asOf:s.roster.asOf}:null
 }))})
}
