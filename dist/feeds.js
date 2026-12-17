// Shared by the browser and the unattended updater. All network input is data only.
const EFL = (() => {
  'use strict'
  const leagues = ['Championship', 'League One', 'League Two']
  const page = d => '2026–27_EFL_' + leagues[d].replaceAll(' ', '_')
  const article = (d, revision) => 'https://en.wikipedia.org/wiki/' + page(d) + (revision ? '?oldid=' + revision : '')
  const pair = (a,b) => a+'|'+b
  const norm = s => s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^a-z0-9]/g,'')
  const playerKey = (name,club) => pair(club, norm(name==='Emil Riis' && club==='Leicester' ? 'Emil Riis Jakobsen' : name))
  const int = (n,max) => Number.isInteger(n) && n>=0 && n<=max
  function requireValid(ok,reason) { if (!ok) throw new Error(reason) }
  function day(value) {
    return typeof value==='string' && /^202[67]-\d\d-\d\d$/.test(value) && value>='2026-07-01' &&
      value<='2027-06-30' && Number.isFinite(Date.parse(value)) && new Date(value).toISOString().startsWith(value)
  }
  function clubs(d) { return Object.values(seed[d].aliases) }
  function club(d,name) {
    const n=norm(name.replace(/\s+(?:A?FC|F\.C\.)$/i,'').replace(/\s*\([A-Z, ]+\)$/,''))
    const entry=Object.entries(seed[d].aliases).find(([full,short])=>norm(full)===n || norm(short)===n)
    requireValid(entry,'Unknown club')
    return entry[1]
  }
  function totals(d,games) {
    const stats=new Map(clubs(d).map(name=>[name,{p:0,w:0,d:0,l:0,gf:0,ga:0,cs:0}]))
    const seen=new Set()
    requireValid(Array.isArray(games)&&games.length<=552,'Invalid match count')
    for (const [a,b,x,y] of games) {
      requireValid(a!==b && stats.has(a) && stats.has(b) && !seen.has(pair(a,b)) && int(x,25) && int(y,25),'Invalid score or duplicate fixture')
      seen.add(pair(a,b))
      for(const [name,f,c] of [[a,x,y],[b,y,x]]) {
        const t=stats.get(name)
        t.p++; t.gf+=f; t.ga+=c; t.cs+=+(c===0)
        t[f>c?'w':f<c?'l':'d']++
      }
    }
    return stats
  }
  function validateResults(d,next,prev,now) {
    const stats=totals(d,next.games)
    requireValid(next.games.every(r=>r.length===4),'Malformed result')
    requireValid(next.notes && typeof next.notes==='object' && !Array.isArray(next.notes),'Missing deductions')
    requireValid(day(next.asOf) && next.asOf>=prev.asOf && next.asOf<=new Date(now).toLocaleDateString('sv-SE',{timeZone:'Europe/London'}),'Stale or future results')
    requireValid(Number.isSafeInteger(next.revision)&&next.revision>=prev.revision,'Older article revision')
    requireValid(next.table.length===24 && new Set(next.table.map(r=>r[0])).size===24,'Incomplete standings')
    const scores=new Map(next.games.map(([a,b,x,y])=>[pair(a,b),pair(x,y)]))
    for (const [a,b,x,y] of prev.games) requireValid(scores.get(pair(a,b))===pair(x,y),'Historical result changed, review needed')
    requireValid(next.games.length===prev.games.length || next.revision>prev.revision,'Unversioned results')
    for(const [name,n] of Object.entries(prev.notes)) {
      requireValid((next.notes[name]||0)>=n,'Deduction reduction needs review')
    }
    const adjustments={}
    let prior
    for(const row of next.table){
      requireValid(row.length===8 && row.slice(1).every(Number.isSafeInteger),'Malformed standings')
      const rank=[row[7],row[5]-row[6],row[5]]
      if(prior) requireValid((prior[0]-rank[0]||prior[1]-rank[1]||prior[2]-rank[2])>=0,'Standings out of order')
      prior=rank
    }
    for (const [name,p,w,draw,l,gf,ga,points] of next.table) {
      const s=stats.get(name)
      requireValid(s && p===s.p && w===s.w && draw===s.d && l===s.l && gf===s.gf && ga===s.ga,'Results disagree with standings')
      const loss=w*3+draw-points
      requireValid(int(loss,60) && loss===(next.notes[name]??0),'Unconfirmed points adjustment')
      if (loss) adjustments[name]=loss
    }
    requireValid(Object.keys(next.notes).length===Object.keys(adjustments).length,'Invalid deduction notes')
    if(next.revision===prev.revision) requireValid(JSON.stringify(next.table)===JSON.stringify(prev.table),'Unversioned standings change')
    return stats
  }
  function validateDates(d,dates) {
    const names=clubs(d), pairs=new Set(), occupied=new Set()
    requireValid(Array.isArray(dates)&&dates.length<=552&&dates.every(r=>Array.isArray(r)&&r.length===3),'Invalid schedule')
    for (const [a,b,date] of dates) {
      requireValid(names.includes(a)&&names.includes(b)&&a!==b && day(date) && !pairs.has(pair(a,b)),'Bad fixture date or pairing')
      pairs.add(pair(a,b))
      for(const name of [a,b]) {
        const k=pair(name,date)
        requireValid(!occupied.has(k),'Double booking')
        occupied.add(k)
      }
    }
  }
  function validatePlayers(stats,rows,mode,minutes=false) {
    const unique=new Set(), sums=new Map()
    requireValid(rows.length>0&&rows.length<=1500,'Invalid player count')
    for(const row of rows) {
      const [name,c,v,n]=row, count=minutes?n:v, team=stats.get(c)
      requireValid(Array.isArray(row)&&row.length===(minutes?4:3),'Malformed player')
      const id=playerKey(name,c)
      requireValid(team && /^[\p{L}\p{M} .’'‐–-]{2,80}$/u.test(name) && !unique.has(id),'Unknown or duplicate player')
      unique.add(id)
      if (minutes) requireValid(int(v,90*team.p)&&v>0,'Impossible minutes')
      sums.set(c,(sums.get(c)||0)+count)
      requireValid(int(count,150)&&count>0 && sums.get(c)<=(mode?team.cs:team.gf),'Player total exceeds club total')
    }
  }

  // Read closed, flat MediaWiki sports tables only. Never insert upstream HTML into the page.
  function clean(s) {
    return s.replace(/<sup\b[^>]*>[\s\S]*?<\/sup>/gi,'').replace(/<[^>]*>/g,'')
      .replace(/&#(x[0-9a-f]+|\d+);/gi,(_,v)=>String.fromCodePoint(parseInt(v.replace(/^x/i,''),/^x/i.test(v)?16:10)))
      .replace(/&nbsp;|&thinsp;/g,' ').replace(/&ndash;|&minus;|[–−]/g,'-').replace(/&mdash;/g,'—')
      .replace(/&amp;/g,'&').replace(/&apos;/g,"'").replace(/\s+/g,' ').trim()
  }
  function rows(html) {
    const result=[], spans=[]
    for (const tr of html.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)) {
      const row=[]
      for (let i=0;i<spans.length;i++) if(spans[i]?.left>0) {row[i]=spans[i].v;spans[i].left--}
      let index=0
      for (const cell of tr[1].matchAll(/<t[hd]\b([^>]*)>([\s\S]*?)<\/t[hd]>/gi)) {
        while(row[index]!==undefined) index++
        const value=clean(cell[2]), size=Number(cell[1].match(/\browspan=["']?(\d+)/i)?.[1]||1)
        row[index]=value
        if (size>1) spans[index]={v:value,left:size-1}
        index++
      }
      if(row.length) result.push(row)
    }
    return result
  }
  function number(v) {
    requireValid(/^[+-]?\d+$/.test(v),'Expected an integer near '+String(v).slice(0,34))
    return Number(v)
  }
  function parseWiki(d,response) {
    const {title,text:html,revid}=response.parse
    requireValid(title.replaceAll(' ','_')===page(d) && typeof html==='string' && Number.isSafeInteger(revid),'Unexpected article')
    const tables=[]
    for(const m of html.matchAll(/<table\b[^>]*>([\s\S]*?)<\/table>/gi)) {
      if (!/wikitable/i.test(m[0].slice(0,m[0].indexOf('>')))) continue
      tables.push({rows:rows(m[1]),end:m.index+m[0].length})
    }
    const standings=tables.find(t=>/^Pos/i.test(t.rows[0]?.[0])&&/^Team/i.test(t.rows[0]?.[1])&&/^Pts/i.test(t.rows[0]?.[9]))
    const grid=tables.find(t=>/^Home.*Away/i.test(t.rows[0]?.[0]) && t.rows[0].length===25)
    requireValid(standings&&grid,'Incomplete league page')
    const after=t=>clean(html.slice(t.end,t.end+12000).split(/<table\b|<h[23]\b/i)[0])
    const cutoff=t=>{
      const value=after(t).match(/Updated to match(?:\(es\)|es)? played on (\d{1,2} [A-Za-z]+ 202[67])/i)?.[1]
      requireValid(value,'Missing match cutoff')
      return new Date(value+' 00:00:00 GMT').toISOString().slice(0,10)
    }
    const asOf=cutoff(standings)
    requireValid(asOf===cutoff(grid),'Result grid is out of sync')
    const table=standings.rows.slice(1).filter(r=>/^\d+$/.test(r[0])).map((r,i)=>{
      requireValid(number(r[0])===i+1,'Missing or duplicate league position')
      const [p,w,draw,l,gf,ga,gd,pts]=r.slice(2,10).map(number)
      requireValid(gf-ga===gd,'Goal difference mismatch')
      return [club(d,r[1]),p,w,draw,l,gf,ga,pts]
    })
    const notes={}, text=after(standings).toLowerCase()
    for(const [name,,w,draw,,,,pts] of table) {
      const loss=3*w+draw-pts
      if (!loss) continue
      const full=Object.keys(seed[d].aliases).find(k=>seed[d].aliases[k]===name).toLowerCase()
      const words=['zero','one','two','three','four','five','six','seven','eight','nine','ten','eleven','twelve','thirteen','fourteen','fifteen']
      const match=text.match(new RegExp('(?:'+full+'|'+name.toLowerCase()+') (?:were |was |have been |are )?deducted ([a-z0-9]+) points?\\b'))
      requireValid(match && (words[loss]===match[1] || String(loss)===match[1]),'Deduction lacks a matching note')
      notes[name]=loss
    }
    const body=grid.rows.slice(1), names=body.map(r=>club(d,r[0]))
    requireValid(new Set(names).size===24 && names.length===24,'Incomplete result grid')
    const games=[]
    body.forEach((row,i)=>{
      requireValid(row.length===25,'Incomplete score row')
      row.slice(1).forEach((score,j)=>{
        if(i===j) {requireValid(['—','-',''].includes(score),'Misaligned results');return}
        if(!score || score==='a') return
        requireValid(/^\d{1,2}\s*-\s*\d{1,2}$/.test(score),'Unrecognised score')
        games.push([names[i],names[j],...score.split('-').map(Number)])
      })
    })
    const leaders=['goals','clean sheets'].map(metric=>{
      const t=tables.find(t=>t.rows[0]?.map(x=>x.toLowerCase()).join('|')==='rank|player|club|'+metric)
      if (!t) return null
      try { return t.rows.slice(1).map(r=>[r[1],club(d,r[2]),number(r[3])]) } catch { return null }
    })
    return {games,table,asOf,revision:revid,notes,leaders}
  }
  function schedule(d,src,snap) {
    requireValid(Array.isArray(src.matches)&&src.matches.length===552 && /2026[/-](?:20)?27/.test(src.name),'No complete season schedule')
    const played=new Map(snap.games.map(([a,b,x,y])=>[pair(a,b),pair(x,y)]))
    const dates=src.matches.map(m=>{
      const a=club(d,m.team1),b=club(d,m.team2),score=m.score?.ft
      if(score)requireValid(Array.isArray(score)&&score.length===2&&score.every(n=>int(n,25))&&played.has(pair(a,b)),'Unreconciled final score')
      if(score && played.has(pair(a,b))) requireValid(played.get(pair(a,b))===pair(...score),'Conflicting match score')
      return [a,b,m.date]
    })
    validateDates(d,dates)
    return dates.filter(([a,b])=>!played.has(pair(a,b)))
  }
  function validate(d,s,prev,now) {
    const stats=validateResults(d,s,prev,now)
    requireValid(!s.aliases||JSON.stringify(s.aliases)===JSON.stringify(seed[d].aliases),'Wrong roster')
    requireValid(!prev.dates.length||s.dates.length||s.games.length===552,'Lost full calendar')
    requireValid(!prev.datesChecked||s.datesChecked>=prev.datesChecked,'Regressed calendar clock')
    requireValid(!s.currentLeaders||s.currentLeaders.length===2,'Bad current leaders')
    validateDates(d,s.dates)
    requireValid(s.dates.length===0||s.games.length+s.dates.length===552,'Partial fixture list')
    const played=new Set(s.games.map(([a,b])=>pair(a,b)))
    requireValid(s.dates.every(([a,b])=>!played.has(pair(a,b))),'Completed game in schedule')
    requireValid(s.checked && s.checked>=prev.checked && (!s.dates.length||s.datesChecked),'Missing or old check time')
    requireValid([s.leaders,s.leaderChecks,s.leaderRevisions].every(r=>Array.isArray(r)&&r.length===2),'Missing player metadata')
    for (const stamp of [s.checked,s.datesChecked,...s.leaderChecks]) {
      if(stamp!==null) requireValid(new Date(stamp).toISOString()===stamp && Date.parse(stamp)<=Date.parse(now)+300000,'Bad timestamp')
    }
    for(const m of [0,1]) {
      requireValid(Array.isArray(s.leaders[m]),'Bad leaderboard')
      if(s.currentLeaders)requireValid(Array.isArray(s.currentLeaders[m])&&new Set(s.currentLeaders[m]).size===s.currentLeaders[m].length,'Bad current roster')
      requireValid(!prev.leaderChecks[m] || (s.leaderChecks[m]>=prev.leaderChecks[m] && s.leaderRevisions[m]>=prev.leaderRevisions[m]),'Older leaderboard')
      if(!s.leaders[m].length){
        requireValid(!prev.leaders[m].length && !s.leaderChecks[m],'Lost player data')
        continue
      }
      requireValid(s.leaderChecks[m] && s.leaderChecks[m]<=s.checked,'Missing player timestamp')
      validatePlayers(stats,s.leaders[m],m)
      const current=new Map(s.leaders[m].map(([n,c,v])=>[playerKey(n,c),v]))
      requireValid(prev.leaders[m].every(([n,c,v])=>current.get(playerKey(n,c))>=v),'Older player totals')
      if(s.currentLeaders) requireValid(s.currentLeaders[m].length>=3&&s.currentLeaders[m].every(id=>current.has(id)),'Missing player')
      requireValid(Number.isSafeInteger(s.leaderRevisions[m]) && s.leaderRevisions[m]<=s.revision,'Invalid player revision')
    }
    if(typeof Calendar!=='undefined') Calendar.validate(d,s,now,prev)
    if(typeof Roster!=='undefined') Roster.validate(d,s,prev,now)
    return s
  }
  const url = d => 'https://en.wikipedia.org/w/api.php?origin=*&action=parse&format=json&formatversion=2&prop=text%7Crevid&disableeditsection=1&page='+encodeURIComponent(page(d))
  const fixtureURL = d => 'https://raw.githubusercontent.com/openfootball/football.json/master/2026-27/en.'+(d+2)+'.json'
  async function request(address) {
    const browser=typeof window!=='undefined', controller=new AbortController()
    const timer=setTimeout(()=>controller.abort(),12000)
    try {
      const headers=address.startsWith('https://en.wikipedia.org/') ?
        {[browser?'Api-User-Agent':'User-Agent']:'TheRunIn/1.3.1 (https://therunin.co.uk)'} : {}
      const r=await fetch(address,{signal:controller.signal,credentials:'omit',referrerPolicy:'no-referrer',headers})
      if(!r.ok) throw new Error('HTTP '+r.status)
      const raw=await r.text()
      requireValid(raw.length<=5e6,'Oversize feed')
      return JSON.parse(raw)
    } finally {clearTimeout(timer)}
  }
  async function refresh(d,prev,get=request,now=new Date().toISOString()) {
    const problems=[], next=JSON.parse(JSON.stringify(prev))
    const read=async address=>get(address)
    const [wiki,dates]=await Promise.allSettled([read(url(d)),read(fixtureURL(d))])
    try {
      if(wiki.status==='rejected') throw wiki.reason
      const {leaders,...record}=parseWiki(d,wiki.value)
      // Cross-check any independently available final scores before accepting
      // a result batch. A missing/partial calendar never supplies a result.
      if(dates.status==='fulfilled'&&dates.value?.matches?.length===552){
        const byPair=new Map(record.games.map(([a,b,x,y])=>[pair(a,b),pair(x,y)]))
        let imported
        try { imported=dates.value.matches.map(m=>[pair(club(d,m.team1),club(d,m.team2)),m.score?.ft,m.date]) } catch {}
        if(imported && new Set(imported.map(r=>r[0])).size===552 && /2026[/-](?:20)?27/.test(dates.value.name)){
          for (const [id,ft,date] of imported) if(ft && day(date) && date<=record.asOf){
            requireValid(Array.isArray(ft)&&ft.length===2&&ft.every(n=>int(n,25))&&byPair.get(id)===pair(...ft),'Independent score disagreement')
          }
        }
      }
      const stats=validateResults(d,record,prev,now)
      Object.assign(next,record,{checked:now})
      const played=new Set(next.games.map(([a,b])=>pair(a,b)))
      next.dates=prev.dates.filter(([a,b])=>!played.has(pair(a,b)))
      for (const m of [0,1]) {
        try {
          const list=leaders[m]
          requireValid(list && list.length>=3,'No complete leaderboard')
          validatePlayers(stats,list,m)
          const old=new Map([...minutesBase[d][m].map(([n,c,,v])=>[playerKey(n,c),v]),...prev.leaders[m].map(([n,c,v])=>[playerKey(n,c),v])])
          requireValid(list.every(([n,c,v])=>v>=(old.get(playerKey(n,c))||0)),'Player total decreased')
          // Retain last known credit when someone falls out of the leaders.
          const merged=new Map(prev.leaders[m].map(r=>[playerKey(...r),r]))
          list.forEach(r=>merged.set(playerKey(...r),r))
          const combined=[...merged.values()]
          validatePlayers(stats,combined,m)
          next.leaders[m]=combined
          next.leaderChecks[m]=now
          next.leaderRevisions[m]=record.revision
          next.currentLeaders??=prev.leaders.map(ls=>ls.map(r=>playerKey(...r)))
          next.currentLeaders[m]=list.map(r=>playerKey(...r))
        } catch(e) { problems.push((m?'Keepers':'Scorers')+' · '+e.message) }
      }
    } catch(e) { problems.push('Results · '+e.message) }
    try {
      if(dates.status==='rejected') throw dates.reason
      next.dates=schedule(d,dates.value,next)
      next.datesChecked=now
    } catch(e) { problems.push('Dates · '+e.message) }
    return {snapshot:validate(d,next,prev,now),problems}
  }
  function clubPage(d,name) {
    const full=Object.keys(seed[d].aliases).find(k=>seed[d].aliases[k]===name)
    const suffix=full==='AFC Wimbledon'?'':['Bradford City','Huddersfield Town','Rochdale'].includes(full)?'_A.F.C.':'_F.C.'
    return '2026–27_'+full.replaceAll(' ','_')+suffix+'_season'
  }
  function clubDates(d,name,response) {
    const {title,text,revid}=response.parse
    requireValid(title.replaceAll(' ','_')===clubPage(d,name) && Number.isSafeInteger(revid),'Invalid club page')
    const dates=[],postponed=[],rejected=[]
    for(const match of text.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)) {
      if(!/202[67]/.test(match[1])||!/<t[hd]\b/i.test(match[1])) continue
      const row=rows(match[0])[0]
      if(!row || row.length<4 || !/^(v|postponed|ppd|p-p|postp\.?)$/i.test(row[2]))continue
      // Numeric rounds only. Keep explicit postponements separate from active dates.
      const date=row[0].match(/^(\d{1,2} [A-Za-z]+ 202[67])\s*(?:Matchday |Round )?(\d{1,2})$/i)
      if(!date || +date[2]<1 || +date[2]>46) continue
      let a,b
      try { a=club(d,row[1]); b=club(d,row[3]) } catch {continue}
      if(a!==name && b!==name)continue
      const group=row[2].toLowerCase()==='v'?dates:postponed
      const when=new Date(date[1]+' 00:00:00 GMT')
      const iso=Number.isFinite(+when)&&when.toISOString().slice(0,10)
      if(!day(iso)||when.getUTCDate()!==parseInt(date[1],10)){
        rejected.push([a,b,date[1]])
        continue
      }
      group.push([a,b,iso])
    }
    requireValid(dates.length+postponed.length>0 && dates.length+postponed.length<=46,'No scheduled league matches')
    validateDates(d,dates)
    for(const f of postponed)validateDates(d,[f])
    const listed=new Set(dates.map(([a,b])=>pair(a,b)))
    const held=postponed.filter(([a,b])=>!listed.has(pair(a,b)))
    return {dates,postponed:held,rejected,revision:revid,checked:new Date().toISOString()}
  }
  async function fetchClubDates(d,name,get=request) {
    const endpoint=url(d).split('page=')[0]+'page='+encodeURIComponent(clubPage(d,name))
    return clubDates(d,name,await get(endpoint))
  }
  return {validateResults,request,url,fixtureURL,clubPage,fetchClubDates,validateDates,leagues,article,pair,playerKey,clubs,totals,validate,validatePlayers,parseWiki,schedule,refresh,day}
})()
