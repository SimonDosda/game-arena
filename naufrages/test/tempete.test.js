require('../sim.js');const S=Sim,A=require('assert');let out=0,dead=0,inside=0,weak=0,weakDead=0,why={hunger:0,thirst:0,storm:0};
for(let seed=1;seed<=600;seed++){const s=S.skipIntro(S.create(seed));A.equal(S.beds(s),2);
 while(s.storms<1){s.res.food=s.res.water=30;s.p.forEach((p,i)=>p.hp=seed%2?100:p.id===s.p[3].id?70:100);S.step(s)}
 const ids=[...s.exposed.ids],all=s.p.map(p=>p.id);A.equal(ids.length,all.length-2);for(const i of ids){const d=s.exposed.dmg[i]*S.CFG.stormHours;A(d>=75&&d<=125)}
 if(!(seed%2))A(!ids.includes(all[3])); // le blessé passe en premier
 while(s.tick<=s.stormEnd){s.res.food=s.res.water=30;S.step(s)}const live=s.p.map(p=>p.id);out+=ids.length;dead+=ids.filter(i=>!live.includes(i)).length;inside+=all.filter(i=>!ids.includes(i)&&!live.includes(i)).length;for(const k in why)why[k]+=(s.why||{})[k]||0}
A.equal(inside,0);A(Math.abs(dead/out-.5)<.05,dead/out);A.equal(why.storm,dead);A.equal(why.hunger+why.thirst,0);A.equal(S.doom(100),.5);A.equal(S.doom(75),1);
for(const[k,c]of[['food','hunger'],['water','thirst']]){const s=S.skipIntro(S.create(3));while(!s.over){s.res.food=s.res.water=20;s.b.forEach(b=>b.st=0);s.res[k]=0;s.tick%192>150&&(s.stormEnd=-1);S.step(s);if(s.storms)break}A(s.why[c]>0,k)}
console.log('dehors',out,'morts',dead,'abrités morts',inside)
