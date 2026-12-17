// Optional, explicitly cleared, all-club input for scorer/keeper projections.
// Never manufacture a missing player's minutes or assign a team clean sheet.
const Roster=(()=>{
 function validate(d,s,prev,now){
   const r=s.roster,old=prev.roster
   const check=(ok,reason)=>{if(!ok)throw Error('Player feed: '+reason)}
   if(!r){check(!old,'lost receipt');return}
   check(r.season==='2026-27'&&r.division===EFL.leagues[d]&&r.publicDisplay===true&&
    typeof r.licence==='string'&&r.licence.trim().length>2&&/^https:\/\//.test(r.source)&&
    !new URL(r.source).username&&!new URL(r.source).password,'missing source or rights')
   check(EFL.day(r.asOf)&&r.asOf<=s.asOf&&r.asOf>=seed[d].asOf&&new Date(r.checked).toISOString()===r.checked&&
    Date.parse(r.checked)<=Date.parse(now)+300000&&(!old||(r.asOf>=old.asOf&&r.checked>=old.checked)),'bad cutoff')
   const totals=EFL.totals(d,r.games), full=EFL.totals(d,s.games), id=([a,b])=>EFL.pair(a,b)
   const games=new Map(s.games.map(row=>[id(row),row.join('|')]))
   check(r.games.every(row=>row.join('|')===games.get(id(row))),'result mismatch')
   check(Array.isArray(r.players)&&r.players.length===2&&Object.keys(r.uncredited).length===24,'partial coverage')
   for(const mode of [0,1]){
     const rows=r.players[mode]
     EFL.validatePlayers(totals,rows,mode,true)
     const seen=new Map(rows.map(row=>[EFL.playerKey(...row),row]))
     for(const [n,c,m,v] of old?.players[mode]||[]){
       const next=seen.get(EFL.playerKey(n,c))
       check(next&&next[2]>=m&&next[3]>=v,'lost or regressed player')
     }
     if(r.checked>=s.checked&&r.games.length===s.games.length)for(const [n,c,v] of s.leaders[mode])
       check(seen.get(EFL.playerKey(n,c))?.[3]>=v,'leader mismatch')
     for(const [club,t] of totals){
       const gap=r.uncredited[club]?.[mode]
       const team=rows.filter(row=>row[1]===club)
       check(t.p>0&&t.p<=full.get(club).p&&Number.isInteger(gap)&&gap>=0&&
         team.reduce((sum,row)=>sum+row[3],0)+gap===(mode?t.cs:t.gf),'unreconciled club totals')
       check(team.reduce((sum,row)=>sum+row[2],0)<=90*t.p*(mode?1:11),'impossible aggregate minutes')
     }
   }
 }
 function accept(d,s,payload,now){
   const {source,licence,season,division,asOf,publicDisplay,players,uncredited}=payload
   if(asOf!==s.asOf||payload.matches!==s.games.length)throw Error('Wrong player match cutoff')
   const roster={source,licence,season,division,asOf,publicDisplay,players,uncredited,games:s.games,checked:now}
   validate(d,{...s,roster},s,now)
   return roster
 }
 return {validate,accept}
})()
