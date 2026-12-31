// Plays ?Carcinosoma like a person who knows only what the screen shows: hint, arrow, warning arc, ring and storm.
// Usage: node tools/carcinosoma.cjs [seconds of real time] [stage to start from] [phone]
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
(async () => {
  const phone=process.argv.includes('phone'), nums=process.argv.slice(2).filter(x=>/^\d+$/.test(x)).map(Number), max=(nums[0]??60)*1000, from=nums[1]??0;
  const root=path.join(__dirname,'..','dist'), types={'.html':'text/html','.js':'text/javascript','.css':'text/css'};
  const srv=http.createServer((q,r)=>fs.readFile(path.join(root,path.normalize(q.url.split('?')[0]).replace(/^\/$/,'/index.html')),(e,d)=>{r.writeHead(e?404:200,{'content-type':types[path.extname(q.url.split('?')[0])||'.html']||'application/octet-stream'});r.end(d);})); await new Promise(r=>srv.listen(0,'127.0.0.1',r));
  const b=await chromium.launch({args:['--enable-unsafe-webgpu','--enable-features=Vulkan','--use-vulkan=swiftshader','--use-angle=swiftshader','--use-webgpu-adapter=swiftshader','--disable-vulkan-surface']});
  try{ const c=await b.newContext(phone?{viewport:{width:390,height:780},hasTouch:true,isMobile:true}:{viewport:{width:640,height:400}}), page=await c.newPage(); page.on('pageerror',e=>console.log('pageerror',e.message));
  await page.goto(`http://127.0.0.1:${srv.address().port}/?mode=${process.env.MODE||'medium'}&manual&quality=low&period=fezouata`); await page.waitForSelector('body.ready, body.failed',{timeout:120000});
  await page.evaluate(([from])=>{const P=window.primordial; P.choose('carcinosoma'); const l=P.play.life; l.stage=from; l.length=l.now.length; P.play.begin(true); document.body.classList.add('playing'); P.controls.enabled=true;
    window.T=0; window.down=new Set(); window.log=[]; window.keys=(w)=>{for(const k of down)if(!w.includes(k)){dispatchEvent(new KeyboardEvent('keyup',{code:k}));down.delete(k);}for(const k of w)if(!down.has(k)){dispatchEvent(new KeyboardEvent('keydown',{code:k}));down.add(k);}};
    window.S={last:{stage:from,deaths:0,quest:0},meal:0,eaten:0,dry:{},strikes:0,gold:0,red:0,hist:[],f:0,target:null,tt:0,off:0,ot:0,quiet:0,bites:0,wound:0,hints:{},stay:0};
  },[from]);
  const start=Date.now(); let out;
  do out=await page.evaluate(()=>{const P=window.primordial,DT=1/30,until=Date.now()+1500,$=(i)=>document.getElementById(i);
    while(Date.now()<until){ const G=P.play,l=G.life,p=P.animal.position,L=l.length,card=document.body.classList.contains('card')?$('cardtitle').textContent:'';
      if(!l.alive){keys([]); if(card){log.push(`${T.toFixed(0)}s card: ${card}`);$('again').click();} P.step(DT,1);T+=DT;continue;}
      if(card&&G.quest===2)return{done:true,T:Math.round(T),title:card,deaths:l.deaths,...sum()};
      const tip=$('tip').classList.contains('show')?$('tip').textContent:'',sc=$('scent'),arrow=sc.classList.contains('show')?parseFloat(sc.style.getPropertyValue('--turn')):null,riv=$('river').hidden?null:parseFloat($('river').style.getPropertyValue('--turn')),th=+$('threat').style.opacity||0,ta=parseFloat(($('threat').style.transform.match(/-?[\d.]+/)||[0])[0]);
      const R=G.ring,col=R.visible?(R.material.color.g>0.9?'white':R.material.color.g>0.6?'gold':'red'):'';
      // what it knows is a third of a second old
      S.hist.push({tip,arrow,above:sc.classList.contains('above'),below:sc.classList.contains('below'),riv,th,ta,col,rx:R.position.x,rz:R.position.z,yaw:P.controls.yaw,quest:G.quest}); if(S.hist.length>10)S.hist.shift(); const k=S.hist[0],want=[]; S.f-=DT;S.tt-=DT;S.stay-=DT;S.away=(S.away??0)-DT; if((S.ot-=DT)<=0){S.ot=.8;S.off=(Math.random()-.5)*.7;}
      const face=(w,r=2.6)=>{const d=Math.atan2(Math.sin(w+S.off-P.controls.yaw),Math.cos(w+S.off-P.controls.yaw));P.controls.yaw+=Math.max(-r*DT,Math.min(r*DT,d));}, scr=(a)=>face(k.yaw-a); let why='';
      const h=k.tip.replace(/\s+/g,' ');
      if(/skin|outgrown/.test(h)&&/Hold/.test(h)&&/climb out of it/.test(h)){want.push('KeyF');why='moult';}
      else if(/now!$/.test(h)&&/Strike|^F/.test(h)){if(!down.has('KeyF'))want.push('KeyF');why='grip';}
      else if(/Wait for the ring/.test(h)){why='grip wait';}
      else if(/The silt has you|Too close!|climb above the silt|Climb out of the silt/.test(h)){want.push('Space','KeyW');why='climb'; if(k.riv!==null)scr(k.riv);}
      else if(k.th>.25&&S.quest!==1&&!G.front){ why='danger'; if(/Let go/.test(h)){if(T%.6<.3)want.push('ShiftLeft');} else if(/cannot see you/.test(h)){} else {face(P.controls.yaw+1); want.push('KeyW'); if(k.th>.6)want.push('ShiftLeft'); if(/Climb/.test(h))want.push('Space'); if(/Get down/.test(h))want.push('KeyE');} }
      else if(k.col==='gold'||S.f>0){ if(S.f<=0&&!down.has('KeyF'))S.f=.65+Math.random()*.2; if(S.f>.06)want.push('KeyF'); if(k.col)face(Math.atan2(k.rx-p.x,k.rz-p.z)+Math.PI); why='strike'; }
      else if(/dig in|Dig|until only your eyes/.test(h)&&/Hold E|Hold Dive/.test(h)||S.dig>0){ if(!(S.dig>0))S.dig=8; S.dig-=DT; if(!G.dug)want.push('KeyE'); why='dig'; if(/Swim off|Nothing new/.test(h)){S.dig=0;S.away=2;} }
      else if(/Keep still|only your eyes|Something is coming/i.test(h)&&!/Swim off and/.test(h)){why='lurk';}
      else if(S.away>0){want.push('KeyW');why='away';}
      else if(k.col==='red'){ why='red'; face(Math.atan2(k.rx-p.x,k.rz-p.z)+Math.PI); if(Math.hypot(k.rx-p.x,k.rz-p.z)>L*.7)want.push('KeyW'); if(l.stage===2&&/behind/.test(S.taught??'')&&Math.random()<.01)S.f=.7; want.push('Space'); S.redT=(S.redT??0)+DT; if(S.redT>4){S.f=.7;S.redT=0;} }
      else if(k.riv!==null){scr(k.riv);want.push('KeyW');why='away storm';}
      else if(k.arrow!==null){scr(k.arrow);want.push('KeyW');if(k.above)want.push('Space');if(k.below)want.push('KeyE');why='arrow';}
      else { why='looks'; const C=P.community.small.list; if(S.tt<=0||!S.target||S.target.gone>0){S.tt=4;const seen=C.filter(t=>t.gone<=0&&!t.held&&t.length>L*.05&&Math.hypot(t.x-p.x,t.y-p.y,t.z-p.z)<L*14+20&&G.onScreen(P.animal.position.clone().set(t.x,t.y,t.z)));S.target=seen.sort((a,b)=>Math.hypot(a.x-p.x,a.z-p.z)/a.length**.3-Math.hypot(b.x-p.x,b.z-p.z)/b.length**.3)[0]??null; if(S.target){const f=G.suits(S.target);S[f?'right':'wrong']=(S[f?'right':'wrong']??0)+1;if(!f){S.no??={};const q=S.target.id+l.stage;S.no[q]=(S.no[q]??0)+1;}}}
        const t=S.target;if(t){face(Math.atan2(t.x-p.x,t.z-p.z)+Math.PI);const f=Math.hypot(t.x-p.x,t.z-p.z);if(f>L*.7)want.push('KeyW');if(p.y<t.y+f*.5)want.push('Space');else if(p.y>t.y+f*.9+L)want.push('KeyE');}else want.push('KeyW'); }
      S.why??={}; S.why[why+l.stage]=(S.why[why+l.stage]??0)+DT; keys(want); const w=l.wound,L0=G.lunge,e0=l.eaten+G.part; P.step(DT,1); T+=DT; if(l.wound>w){S.bites++;log.push(`${T.toFixed(0)}s wounded`);} if(G.lunge&&!L0){S.strikes++;S[G.lunge.unseen?'hidden':'open']=(S[G.lunge.unseen?'hidden':'open']??0)+1;}
      if(G.held&&!S.was)S.caught=(S.caught??0)+1; S.was=!!G.held;
      if(l.eaten+G.part>e0){ if(T-S.meal>18)log.push(`${T.toFixed(0)}s after ${(T-S.meal).toFixed(0)}s without a catch at size ${l.stage}: ${JSON.stringify(Object.fromEntries(Object.entries(S.dry).map(([a,b])=>[a,Math.round(b)])))}`); S.meal=T;S.dry={}; } else S.dry[why]=(S.dry[why]??0)+DT;
      if(l.stage!==S.last.stage){log.push(`${T.toFixed(0)}s ${l.now.name}`);S.last.stage=l.stage;} if(G.quest!==S.last.quest){log.push(`${T.toFixed(0)}s quest ${G.quest}`);S.last.quest=G.quest;S.meal=T;S.dry={};}
      const q=h.slice(0,90); if(q){S.hints[q]=(S.hints[q]??0)+DT;}
    } function sum(){return{log:log.splice(0),strikes:S.strikes,hidden:S.hidden,open:S.open,caught:S.caught,bites:S.bites,right:S.right,wrong:S.wrong,no:S.no,why:Object.fromEntries(Object.entries(S.why??{}).map(([a,b])=>[a,Math.round(b)])),hints:S.hints}}
    const l=P.play.life; return{T:Math.round(T),stage:l.stage,food:l.food,energy:l.energy.toFixed(2),quest:P.play.quest,n:P.play.caught,deaths:l.deaths,...sum()};
  }); while(!out.done&&Date.now()-start<max&&(out.log.forEach(x=>console.log(' ',x)),true));
  out.log.forEach(x=>console.log(' ',x)); delete out.log; const hints=out.hints; delete out.hints; console.log(JSON.stringify(out)); if(process.argv.includes('hints'))for(const[k,v]of Object.entries(hints))console.log('   ',v.toFixed(0)+'s',k);
  } finally{await b.close();srv.close();}
})().catch(e=>{console.error(e);process.exit(1)});
