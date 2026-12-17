// v1.3 season equations shared by the interactive UI and the archive.
// Only the random number source is injected. No scenario is set for archived runs.
function createSeason(d,snapshot,random=Math.random){
let teams,fixtures,auto,end,drop,N,base
auto=d==2?3:2;end=[8,6,7][d];drop=[21,20,22][d]
let games=snapshot.games,names=[...new Set(games.flatMap(g=>g.slice(0,2)))].sort(),played=new Set(),h=0,a=0
teams=names.map(name=>({name,p:0,g:0,f:0,m:0}))
for(let [u,v,x,y] of games){let i=names.indexOf(u),j=names.indexOf(v);played.add(i*24+j);h+=x;a+=y;score(teams[i],teams[j],x,y);teams[i].m++;teams[j].m++}
for(const team of teams) team.p-=snapshot.notes[team.name]||0
base=[h/games.length,a/games.length];let mean=(h+a)/2/games.length
for(let t of teams){t.att=(t.f+8*mean)/(t.m+8)/mean;t.def=(t.f-t.g+8*mean)/(t.m+8)/mean}
fixtures=[]
for(let i=0;i<24;i++)for(let j=0;j<24;j++)if(i!=j&&!played.has(i*24+j))fixtures.push([i,j])
function score(t,u,x,y){t.f+=x;u.f+=y;t.g+=x-y;u.g+=y-x;t.p+=x>y?3:+(x==y);u.p+=y>x?3:+(x==y)}
function goals(x){let p=random(),k=0,z=Math.exp(-x);while(p>z){p*=random();k++}return k}
function tie(t,u,legs=2){let x=goals(t.att*u.def*(legs==2?base[0]+base[1]:legs?base[0]:(base[0]+base[1])/2)),y=goals(u.att*t.def*(legs==2?base[0]+base[1]:legs?base[1]:(base[0]+base[1])/2));return x-y+random()>.5?t:u}
function simulate(count,lock,r){
N=count
teams.forEach(t=>{t.pos=Array(24).fill(0);t.up=t.down=t.sum=0})
for(let s=0;s<N;s++){
let b=teams.map(t=>({...t,src:t,key:random()}))
for(let k=0;k<fixtures.length;k++){let [i,j]=fixtures[k],t=b[i],u=b[j];if(r&&k==lock)score(t,u,+(r!=3),+(r!=1));else score(t,u,goals(base[0]*t.att*u.def),goals(base[1]*u.att*t.def))}
b.sort((t,u)=>u.p-t.p||u.g-t.g||u.f-t.f||u.key-t.key)
b.forEach(({src:t,p},i)=>{t.pos[i]++;t.sum+=p;if(i<auto)t.up++;if(i>=drop)t.down++})
let [a,c,e,f,g,h]=b.slice(auto,end)
if(!d){let x=tie(e,h,1),y=tie(f,g,1);[e,f]=b.indexOf(x)<b.indexOf(y)?[x,y]:[y,x]}
tie(tie(a,f),tie(c,e),0).src.up++
}}
return {teams,fixtures,auto,end,drop,base,simulate}
}
