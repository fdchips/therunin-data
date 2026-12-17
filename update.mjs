// Run from this directory. The archive lives outside the website build.
import {readFileSync,existsSync} from 'node:fs'
import {join} from 'node:path'
import {load,transact,atomic} from './lib/store.mjs'
import {settings,sha,forecast} from './lib/history.mjs'
import {season,ids,EFL,utc} from './lib/runtime.mjs'
import {exportFiles} from './lib/export.mjs'
import {putClub,refreshDivision} from './lib/refresh.mjs'

const root=process.env.RUNIN_STORE||'store'
const mode=process.argv[2]||'refresh'
const read=f=>JSON.parse(readFileSync(f,'utf8'))
let saved
if(mode==='init'){
 saved=await transact(root,divisions=>{
   for(const [d,name,r] of read('inputs/club-calendars.json'))putClub(d,divisions[d],name,r)
   return divisions
 },{initial:true})
}else if(['refresh','import','calendars'].includes(mode)){
 saved=await transact(root,async divisions=>{
   const previous=JSON.stringify(divisions)
   let stopped=false
   if(mode==='calendars'){
     for(const [d,name,r] of read(process.argv[3]))putClub(d,divisions[d],name,r)
   }else if(mode==='import'){
     const input=read(process.argv[3])
     if(!Array.isArray(input)||input.length!==3)throw Error('Expected three reviewed division payloads')
     for(const [d,s] of input.entries()){
       EFL.validate(d,s,divisions[d],utc())
       divisions[d]=s
     }
   }else{
     for(const [d,s] of divisions.entries()){
       if(stopped){console.warn(ids[d],'throttled');process.exitCode=1;continue}
       const result=await refreshDivision(d,s,{playerURL:process.env.RUNIN_ROSTER_URL})
       divisions[d]=result.snapshot
       console.log(ids[d],result.problems,result.warnings)
       if(result.problems.some(p=>/^(Results|Minutes)/.test(p)))process.exitCode=1
       stopped=result.throttled
     }
   }
   return previous===JSON.stringify(divisions)?null:divisions
 })
}else if(['verify','replay','export','bundle-data'].includes(mode)){
 saved=load(root)
 if(mode==='replay'){
   for(const [d,stream] of saved.streams.entries())for(const e of stream){
     if(e.modelHash!==settings.modelHash||e.rng!==settings.rng)throw Error('Replay requires archived engine '+e.modelHash)
     if(sha(forecast(d,e.inputs,e))!==sha(e.clubs))throw Error('Replay failed '+e.id)
     console.log('Reproduced',e.id)
   }
 }
}else throw Error('Use init, refresh, import <file>, calendars <file>, verify, replay, export or bundle-data')
if(['refresh','import','calendars','init','export'].includes(mode))exportFiles(saved,mode==='export'&&process.argv[3]||'exports')
if(mode==='bundle-data'||(existsSync('dist/index.html')&&['refresh','init','import','calendars'].includes(mode))){
 atomic('dist/latest.js','const published = '+JSON.stringify(saved.state.divisions).replaceAll('<','\\u003c')+'\n')
}
console.log(season,saved.state.updatedAt)
for(const [d,s] of saved.state.divisions.entries())
 console.log(ids[d],s.games.length,'results through',s.asOf,'checked',s.checked,saved.state.coverage[d],saved.streams[d].length,'recorded forecasts')
