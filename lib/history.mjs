import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {seed,EFL,createSeason,season,ids,utc} from './runtime.mjs'

export const sha=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex')
const digest=sha(readFileSync(new URL('../dist/model.js',import.meta.url),'utf8').replaceAll('\r\n','\n'))
export const settings=Object.freeze({modelVersion:'v1.3',modelHash:digest,simulations:100000,
 rng:'mulberry32-v1',seed:0x52494e31,scenario:null})
export const clubId=name=>'eng-'+name.toLowerCase().replace(/[^a-z0-9]+/g,'-')
export function randomStream(seed){
 let a=seed>>>0
 return ()=>{
   a=(a+0x6D2B79F5)>>>0
   let t=Math.imul(a^(a>>>15),a|1)
   t^=t+Math.imul(t^(t>>>7),t|61)
   return ((t^(t>>>14))>>>0)/4294967296
 }
}
const byKey=(a,b)=>JSON.stringify(a)<JSON.stringify(b)?-1:JSON.stringify(a)>JSON.stringify(b)?1:0
const stableNotes=s=>Object.fromEntries(Object.entries(s.notes).sort(byKey))
export function versions(d,s,config=settings){
 const resultsVersion=sha([season,ids[d],[...s.games].sort(byKey)])
 const deductionVersion=sha(stableNotes(s))
 const dataVersion=sha([resultsVersion,deductionVersion,s.table])
 const series=sha([season,ids[d],config])
 return {resultsVersion,deductionVersion,dataVersion,series,id:sha([series,dataVersion])}
}
function reason(prev,v){
 if(!prev)return ['initial']
 const reasons=[]
 if(prev.series!==v.series)reasons.push('model-or-settings')
 if(prev.resultsVersion!==v.resultsVersion)reasons.push('results')
 if(prev.deductionVersion!==v.deductionVersion)reasons.push('deduction')
 if(!reasons.length&&prev.dataVersion!==v.dataVersion)reasons.push('standings')
 return reasons
}
export function forecast(d,s,config=settings){
 const model=createSeason(d,s,randomStream(config.seed))
 model.simulate(config.simulations,null,0)
 const full=new Map(Object.entries(seed[d].aliases).map(([f,n])=>[n,f]))
 const pct=n=>Number((100*n/config.simulations).toFixed(8))
 const sum=xs=>xs.reduce((n,x)=>n+x,0)
 return [...model.teams].sort((a,b)=>b.sum-a.sum).map((t,k)=>{
    const position=s.table.findIndex(row=>row[0]===t.name)+1
    if(s.table[position-1][7]!==t.p)throw Error('Simulation starting points differ')
    return {clubId:clubId(full.get(t.name)),name:t.name,fullName:full.get(t.name),played:t.m,
      position,points:t.p,goalDifference:t.g,projectedPoints:t.sum/config.simulations,
      projectedPosition:k+1,meanPosition:sum(t.pos.map((n,i)=>n*(i+1)))/config.simulations,
      titlePct:pct(t.pos[0]),automaticPct:pct(sum(t.pos.slice(0,model.auto))),
      playoffsPct:pct(sum(t.pos.slice(model.auto,model.end))),promotionPct:pct(t.up),
      relegationPct:pct(t.down),positionPct:t.pos.map(pct)}
 })
}
export function record(d,s,previous,config=settings,clock=utc){
 const v=versions(d,s,config)
 if(previous?.id===v.id)return null
 const clubs=forecast(d,s,config)
 const event={schema:1,kind:'recorded',...v,recordedAt:clock(),season,division:ids[d],league:EFL.leagues[d],
  ...config,previousId:previous?.id||null,trigger:reason(previous,v),asOf:s.asOf,
  source:{url:EFL.article(d,s.revision),revision:s.revision,checked:s.checked},
  inputs:{games:s.games,table:s.table,notes:s.notes},clubs}
 verifyEvent(d,event,previous)
 return event
}
const check=(ok,why)=>{if(!ok)throw Error('Archive integrity: '+why)}
const close=(a,b)=>Math.abs(a-b)<1e-5
export function verifyEvent(d,e,prev){
 check(e.kind==='recorded'&&e.schema===1&&e.season===season&&e.division===ids[d],'wrong stream')
 check(e.previousId===(prev?.id||null)&&e.id!==prev?.id,'out of order or repeated event')
 check(new Date(e.recordedAt).toISOString()===e.recordedAt&&e.recordedAt>=e.source.checked&&
   (!prev||e.recordedAt>=prev.recordedAt),'invalid recording clock')
 const {modelVersion,modelHash,simulations,rng,seed:randomSeed,scenario}=e
 const keys=versions(d,e.inputs,{modelVersion,modelHash,simulations,rng,seed:randomSeed,scenario})
 check(Object.entries(keys).every(([k,v])=>e[k]===v),'wrong input fingerprint')
 const from=x=>({...x.inputs,asOf:x.asOf,revision:x.source.revision})
 EFL.validateResults(d,from(e),prev?from(prev):seed[d],e.recordedAt)
 check(e.clubs.length===24&&new Set(e.clubs.map(c=>c.clubId)).size===24,'missing club')
 const sum=f=>e.clubs.reduce((n,c)=>n+f(c),0)
 for(const [i,c] of e.clubs.entries()){
   const row=e.inputs.table[c.position-1]
   check(row?.[0]===c.name&&row[1]===c.played&&row[7]===c.points&&row[5]-row[6]===c.goalDifference&&
     seed[d].aliases[c.fullName]===c.name&&c.clubId===clubId(c.fullName),'club facts')
   check(c.projectedPosition===i+1&&c.projectedPoints>=c.points&&c.projectedPoints<=c.points+3*(46-c.played),'projection')
   check(c.positionPct.length===24&&close(c.positionPct.reduce((a,b)=>a+b,0),100)&&
     [...c.positionPct,c.titlePct,c.automaticPct,c.playoffsPct,c.promotionPct,c.relegationPct].every(x=>Number.isFinite(x)&&x>=0&&x<=100),'probabilities')
   check(close(sum(t=>t.positionPct[i]),100)&&close(c.titlePct,c.positionPct[0]),'position sum')
   check(c.promotionPct+1e-5>=c.automaticPct&&c.promotionPct<=c.automaticPct+c.playoffsPct+1e-5,'promotion bounds')
 }
 for(const [metric,total] of Object.entries({automaticPct:[2,2,3],playoffsPct:[6,4,4],promotionPct:[3,3,4],relegationPct:[3,4,2]}))
  check(close(sum(c=>c[metric]),total[d]*100),metric)
}
const delta=(x,y)=>Number((x-y).toFixed(8))
export function compare(from,to){
 if(!from||from.series!==to.series||from.kind!=='recorded'||to.kind!=='recorded')return null
 const old=new Map(from.clubs.map(c=>[c.clubId,c]))
 const clubs=to.clubs.map(c=>{
   const b=old.get(c.clubId)
   const changes={clubId:c.clubId,name:c.name,playedChange:c.played-b.played,
    projectedPoints:delta(c.projectedPoints,b.projectedPoints),
    placesGained:b.projectedPosition-c.projectedPosition,meanPlacesGained:delta(b.meanPosition,c.meanPosition)}
   for(const metric of ['promotion','relegation','title','playoffs','automatic'])
    changes[metric+'PP']=delta(c[metric+'Pct'],b[metric+'Pct'])
   return changes
 })
 const leaders=rank(clubs)
 return {season:to.season,division:to.division,series:to.series,from:from.id,to:to.id,
  fromDate:from.asOf,toDate:to.asOf,fromRecorded:from.recordedAt,toRecorded:to.recordedAt,
  trigger:reason(from,to),resultCount:to.inputs.games.length-from.inputs.games.length,clubs,leaders}
}
function rank(clubs){
 const leaders={}
 for(const metric of ['promotionPP','relegationPP','titlePP','playoffsPP','automaticPP','projectedPoints','placesGained']){
   const sorted=[...clubs].sort((a,b)=>b[metric]-a[metric]||a.clubId.localeCompare(b.clubId))
   const top=rows=>rows.slice(0,5).map(r=>({clubId:r.clubId,name:r.name,change:r[metric],division:r.division}))
   leaders[metric]={increases:top(sorted.filter(c=>c[metric]>0)),decreases:top(sorted.reverse().filter(c=>c[metric]<0))}
 }
 return leaders
}
function acrossDivisions(rows){
 const output=[]
 for(const cutoff of [...new Set(rows.map(r=>r.toDate))].sort()){
   const same=rows.filter(r=>r.toDate===cutoff)
   const groups=same.map(({division,fromDate,toDate,from,to})=>({division,fromDate,toDate,from,to}))
   output.push({cutoff,groups,leaders:rank(same.flatMap(r=>r.clubs.map(c=>({...c,division:r.division}))))})
 }
 return output
}
export function movements(events){
 const consecutive=[],matchdays=[],weekly=[]
 for(const division of new Set(events.map(e=>e.division))){
   const stream=events.filter(e=>e.division===division&&e.kind==='recorded')
   let group=[]
   const flush=()=>{
     // Last actual observation at each source results cutoff. No split or
     // interpolation when a feed catches up several dates in a single poll.
     const daily=[...new Map(group.map(e=>[e.asOf,e])).values()]
     daily.forEach((e,i)=>{
       if(i)matchdays.push(compare(daily[i-1],e))
       const week=daily.findLast(x=>Date.parse(x.asOf)<=Date.parse(e.asOf)-7*86400000)
       if(week)weekly.push(compare(week,e))
     })
     group=[]
   }
   for(const e of stream){
     if(group.length&&group.at(-1).series!==e.series)flush()
     if(group.length)consecutive.push(compare(group.at(-1),e))
     group.push(e)
   }
   flush()
 }
 return {schema:1,units:'probabilities in percentage points, positive places gained = improvement',consecutive,matchdays,weekly,allDivisionsByCutoff:acrossDivisions(matchdays),allDivisionsWeekly:acrossDivisions(weekly)}
}
