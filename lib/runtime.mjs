// Assemble trusted local browser modules in the Node realm. Remote input is JSON only.
import {readFileSync} from 'node:fs'
const sources=['data','feeds','model','calendar','roster'].map(n=>readFileSync(new URL('../dist/'+n+'.js',import.meta.url),'utf8'))
export const {seed,EFL,createSeason,Calendar,Roster,minutesBase}=Function('"use strict";\n'+sources.join('\n')+'\nreturn {seed,EFL,createSeason,Calendar,Roster,minutesBase}')()
export const season='2026-27'
export const ids=['eng-championship','eng-league-one','eng-league-two']
export const utc=()=>new Date().toISOString()
export const today=now=>new Date(now).toLocaleDateString('sv-SE',{timeZone:'Europe/London'})
