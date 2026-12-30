// Renders fixed moments of the game in software and saves pictures. Usage: node tools/shot.cjs <outdir> [webgl] [names...]
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs');
const path = require('path');
const PIK = "P.choose('pikaia');", ANO = "P.choose('anomalocaris');", AWAY = "P.play.overhead?.begin(P.animal.position.x,P.animal.position.z,95);";
const PUT = "const put=(id,d,n=9)=>{const a=P.animal,x=a.position.x+Math.sin(a.yaw)*d,z=a.position.z+Math.cos(a.yaw)*d;P.community.edge=385;for(const s of P.community.swarms)if(s.id===id)s.shoal.settle(0,x,z,0,1,P.community.size[id]);let i=0;for(const l of P.community.loners)if(l.id===id&&i<n){l.path=[];l.x=x+(i%3-1)*5;l.z=z+(i%2)*4;l.yaw=l.goal=a.yaw+1.2+i;l.y=P.terrain.height(l.x,l.z)+(l.id==='opabinia'?2:l.id==='sanctacaris'?4:0);i++}};";
const LIFE = (n) => `const l=P.play.life;l.stage=${n};l.length=l.now.length;P.play.begin();l.grace=99;P.step(1/60,2);`;
const ORS = (id, n) => `P.choose('${id}');` + LIFE(n);
const scenes = {
  // China. The same, with one unit to a centimetre.
  ...Object.fromEntries([['haik', 'haikouichthys', [0, 3]], ['fuxi', 'fuxianhuia', [0, 2, 3]], ['ampl', 'amplectobelua', [0, 1, 3]]].flatMap(([n, id, stages]) => stages.flatMap((k) => [[n + k, { js: ORS(id, k), cam: [2.3, 0.18, 13], walk: 1 }], [n + k + 'f', { js: ORS(id, k), cam: [0.6, 0.12, 13], walk: 0.6 }], [n + k + 'w', { js: ORS(id, k), cam: [2.9, 0.2, 34], walk: 1 }]]))),
  ...Object.fromEntries(['haikouichthys', 'fuxianhuia', 'amplectobelua', 'yunnanozoon', 'isoxys', 'leanchoilia', 'eoredlichia', 'kunmingella', 'cricocosmia', 'diandongia', 'omnidens', 'leptomitus'].flatMap((id) => [['c' + id, { js: `P.guide.toggle(true,'${id}'); P.guide.onShow('${id}')`, guide: 1 }], ['d' + id, { js: `for(const n of [1,2,3])P.journal.learn('${id}',n); P.guide.toggle(true,'${id}'); P.guide.select('${id}')`, guide: 1, turn: [2.3, 0.6, 0.8] }]])),
  csweep: { js: ORS('fuxianhuia', 2), cam: [2.5, 0.5, 18], plough: 5 }, cdug: { js: ORS('fuxianhuia', 2), cam: [2.3, 0.25, 14], hold: ['KeyE', 2.5] }, cgather: { js: ORS('fuxianhuia', 3), cam: [2.3, 0.4, 15], hold: ['Space', 2.5] },
  cflood: { js: ORS('fuxianhuia', 2) + "const F=P.community.flood;P.play.life.eaten=9;F.start();for(let i=0;i<700;i++)F.update(1/60,true)", cam: [2.7, 0.02, 30] }, crain: { js: ORS('haikouichthys', 2) + "const F=P.community.flood;P.play.life.eaten=9;F.start();for(let i=0;i<1300;i++)F.update(1/60,true)", cam: [2.7, 0.1, 26] },
  cdim: { js: ORS('haikouichthys', 2) + "P.terrain.follow(480,60);P.animal.place(480,60,1,6)", cam: [2.7, 0.12, 26] }, comni: { js: ORS('haikouichthys', 2) + "const o=P.community.lurkers.list[0],m=P.community.lurkers.mouth(o);P.terrain.follow(m.x,m.z);P.animal.place(m.x-20,m.z-10,1.1,9);o.gape=.6", cam: [2.9, 0.4, 40] },
  camplcatch: { js: ORS('amplectobelua', 1) + "const a=P.animal,L=l.length,t=P.community.small.list.filter(t=>t.id==='yunnanozoon').slice(0,6);t.forEach((q,i)=>{q.held=true;P.play.held.push(q)});P.play.eatTime=9;P.play.catchId='yunnanozoon'", cam: [0.7, 0.1, 13] },
  chunt: { js: ORS('fuxianhuia', 1) + "l.grace=0;const h=P.play.hunters[0].mind,a=P.animal;h.x=a.position.x+Math.sin(a.yaw)*26;h.z=a.position.z+Math.cos(a.yaw)*26;h.y=a.position.y+6;h.leave=0", cam: [3.3, 0.1, 20] },
  ...Object.fromEntries([['haikouichthys', 2.5], ['fuxianhuia', 8, 3], ['amplectobelua', 90]].flatMap(([id, length, young]) => [['a', 0.6], ['b', 3.8], ['c', 12]].map(([n, t]) => ['crock' + n + id[0], { fossil: { id, length, scar: 0, young }, at: t }]))),
  ...Object.fromEntries([['far', 3.4], ['near', 5.6], ['in', 7.6]].map(([n, t]) => ['cflow' + n, { js: ORS('fuxianhuia', 3) + 'P.ending.close();P.ending.begin(P.play);P.controls.yaw=P.animal.yaw+.4', cam: [2.9, 0.14, 15], flow: t }])),
  // Sweden, where one unit is a tenth of a millimetre. ORS(animal, stage) starts a life at a size.
  ...Object.fromEntries([['henn', 'henningsmoenicaris', [0, 3]], ['rehb', 'rehbachiella', [0, 1, 2, 3, 4, 5]], ['agno', 'agnostus', [0, 2, 4]]].flatMap(([n, id, stages]) => stages.flatMap((k) => [[n + k, { js: ORS(id, k), cam: [2.3, 0.18, 13], walk: 1 }], [n + k + 'f', { js: ORS(id, k), cam: [0.6, 0.12, 13], walk: 0.6 }], [n + k + 'w', { js: ORS(id, k), cam: [2.9, 0.2, 34], walk: 1 }]]))),
  ...Object.fromEntries(['henningsmoenicaris', 'rehbachiella', 'agnostus', 'cambropachycope', 'skara', 'oelandocaris', 'martinssonia', 'hesslandona', 'shadow'].flatMap((id) => [['o' + id, { js: `P.guide.toggle(true,'${id}'); P.guide.onShow('${id}')`, guide: 1 }], ['p' + id, { js: `for(const n of [1,2,3])P.journal.learn('${id}',n); P.guide.toggle(true,'${id}'); P.guide.select('${id}')`, guide: 1, turn: [2.3, 0.6, 0.8] }]])),
  hennlook: { js: ORS('henningsmoenicaris', 1) + "const t=P.community.small.list.find(t=>t.id==='rehbachiella'),a=P.animal.position;P.play.life.eaten=5;Object.assign(t,{x:a.x+Math.sin(P.animal.yaw)*18,y:a.y+2,z:a.z+Math.cos(P.animal.yaw)*18,gone:0,fear:0})", cam: [2.7, 0.2, 15] },
  orehfeed: { js: ORS('rehbachiella', 3) + "const c=P.play.low.list[0],a=P.animal.position;c.x=a.x;c.z=a.z+4;a.y=P.play.low.height(c)", cam: [2.3, 0.15, 15] }, orehhigh: { js: ORS('rehbachiella', 1) + "const c=P.play.high.list[0],a=P.animal.position;c.x=a.x;c.z=a.z;a.y=P.play.high.height(c)", cam: [2.3, 0.15, 17], walk: 0.6 },
  oagfeed: { js: ORS('agnostus', 2) + "const c=P.play.food.list[0],a=P.animal.position;c.x=a.x;c.z=a.z", cam: [2.3, 0.3, 15] }, oagshut: { js: ORS('agnostus', 3), cam: [1.6, 0.15, 13], hold: ['KeyF', 1.2] },
  otuft: { js: ORS('rehbachiella', 3) + "const a=P.animal.position,t=[...P.community.tufts].sort((p,q)=>Math.hypot(p.x-a.x,p.z-a.z)-Math.hypot(q.x-a.x,q.z-a.z))[0];P.animal.place(t.x-t.r-6,t.z,1.57,14);P.play.last.copy(P.animal.position)", cam: [0.4, 0.15, 24] },
  ...Object.fromEntries([['a', 3], ['b', 6], ['c', 10], ['d', 21]].map(([n, t]) => ['osink' + n, { js: ORS('henningsmoenicaris', 3) + "P.controls.reset(P.animal.yaw+2);P.ending.close();P.ending.begin(P.play);", sink: t }])),
  osurge: { js: ORS('rehbachiella', 3) + "P.play.life.eaten=9;P.community.storm.start()", cam: [2.7, 0.15, 26], hold: ['KeyQ', 15] }, ostale: { js: ORS('rehbachiella', 3) + "const a=P.animal.position;P.community.stale.spread(a.x,a.z,60);const o=P.community.stale.pools[0];P.controls.yaw=Math.atan2(o.x-a.x,o.z-a.z)", cam: [0, 0.1, 22], look: "const c=P.controls,a=P.animal.position,o=P.community.stale.pools[0],y=Math.atan2(a.x-o.x,a.z-o.z),k=P.camera;k.position.set(a.x+Math.sin(y)*16,a.y+4,a.z+Math.cos(y)*16);k.lookAt(o.x,a.y-6,o.z);k.updateMatrixWorld()" },
  ohunt: { js: ORS('rehbachiella', 3) + "P.play.life.grace=0;const h=P.play.hunters[1].mind,a=P.animal;h.x=a.position.x+Math.sin(a.yaw)*40;h.z=a.position.z+Math.cos(a.yaw)*40;h.y=a.position.y+6;h.leave=0", cam: [3.3, 0.1, 20] }, oover: { js: ORS('henningsmoenicaris', 3) + "P.play.life.grace=0;const h=P.play.hunters[2].mind,a=P.animal;h.x=a.position.x+Math.sin(a.yaw)*120;h.z=a.position.z+Math.cos(a.yaw)*120;h.y=a.position.y+50;h.leave=0", cam: [3.4, 0.02, 24] },
  ...Object.fromEntries([['henningsmoenicaris', 25], ['rehbachiella', 17], ['agnostus', 100]].map(([id, length]) => ['scope' + id[0], { scope: { id, length, scar: 0 } }])),
  pikaia: { js: PIK, cam: [2.1, 0.15, 13], walk: 1 }, pikfeed: { js: PIK + "const c=P.play.food.list[0],a=P.animal.position;c.x=a.x+2;c.z=a.z+2", cam: [2.3, 0.3, 17] },
  pikhunt: { js: PIK + "const m=P.play.overhead,a=P.animal; m.move.place(a.position.x+Math.sin(a.yaw)*48,a.position.z+Math.cos(a.yaw)*48,a.yaw+Math.PI,14); m.mind.mood='stoop'; m.mind.timer=9; P.play.life.grace=99", cam: [3.5, 0.02, 24] },
  pikadult: { js: PIK + "const l=P.play.life; l.stage=3; l.length=5.5", cam: [1.7, 0.1, 9], walk: 0.6 },
  ano: { js: ANO, cam: [2.3, 0.2, 15], walk: 1 }, anofront: { js: ANO, cam: [0.5, 0.05, 14], walk: 1 }, anotop: { js: ANO, cam: [2.8, 1.0, 17], walk: 1.5 },
  anoadult: { js: ANO + "const l=P.play.life; l.stage=3; l.length=37", cam: [2.5, 0.15, 17], walk: 2 },
  anochase: { js: ANO + "const a=P.animal; P.play.shoal.settle(0,a.position.x+Math.sin(a.yaw)*26,a.position.z+Math.cos(a.yaw)*26,0,1,4)", cam: [3.0, 0.25, 17], walk: 0.3 },
  overhead: { js: "P.choose('olenoides'); const m=P.play.overhead,a=P.animal; m.move.place(a.position.x+Math.sin(a.yaw)*34,a.position.z+Math.cos(a.yaw)*34,a.yaw+2,16)", cam: [3.3, 0.02, 22] },
  guide4: { js: "for(const n of [1,2,3]){P.journal.learn('pikaia',n);P.journal.learn('anomalocaris',n)} P.guide.toggle(true,'anomalocaris'); P.guide.select('anomalocaris')", guide: 1 },
  tail: { js: "P.journal.learn('anomalocaris',1); P.guide.toggle(true,'anomalocaris'); P.guide.select('anomalocaris')", guide: 1, turn: [2.6, 0.5, 0.55] }, belly: { js: "P.guide.select('anomalocaris')", guide: 1, turn: [0.5, 0.05, 0.6] },
  guide5: { js: "for(const n of [1,2]) P.journal.learn('pikaia',n); P.guide.toggle(true,'pikaia'); P.guide.select('pikaia')", guide: 1 },
  ...Object.fromEntries(['marrella', 'opabinia', 'waptia', 'metaspriggina', 'hallucigenia', 'wiwaxia', 'haplophrentis', 'sanctacaris', 'canadaspis', 'cambroraster', 'burgessomedusa', 'liangshanella', 'elrathina'].flatMap((id) => [[id, { js: `P.guide.toggle(true,'${id}'); P.guide.onShow('${id}')`, guide: 1 }], [id + 'b', { js: `P.guide.toggle(true,'${id}'); P.guide.onShow('${id}')`, guide: 1, turn: [2.5, 0.75, 0.8] }]])),
  seamarrella: { js: "P.choose('olenoides');"+PUT+"put('marrella',9)", cam: [3.3, 0.12, 13] }, seamud: { js: "P.choose('olenoides');"+PUT+"put('wiwaxia',10,3);put('haplophrentis',7,3);put('opabinia',12,2)", cam: [3.3, 0.2, 14] },
  seaswim: { js: PIK+PUT+"put('metaspriggina',14);put('waptia',9);put('sanctacaris',17)", cam: [3.3, 0.1, 17] },
seaclimb: { js: "P.choose('olenoides');P.play.life.grace=99;P.play.dangers;", cam: [0.4, 0.3, 12], look: "const l=[...P.community.all()].filter(l=>l.id==='hallucigenia'&&l.loner.path.length)[0],c=P.camera,y=(l.loner||l.fish).yaw+2.4;c.position.set(l.x+Math.sin(y)*6,l.y+1,l.z+Math.cos(y)*6);c.lookAt(l.x,l.y,l.z);P.water.update(.1,P.animal.position.clone().set(l.x,l.y,l.z),c,1);P.view.focus.value=6" },
  seawiw: { js: "P.choose('olenoides');P.play.life.grace=99;P.play.dangers;", cam: [0.4, 0.3, 12], look: "const l=[...P.community.all()].filter(l=>l.id==='wiwaxia')[0],c=P.camera,y=(l.loner||l.fish).yaw+0.8;c.position.set(l.x+Math.sin(y)*9,l.y+3,l.z+Math.cos(y)*9);c.lookAt(l.x,l.y,l.z);P.water.update(.1,P.animal.position.clone().set(l.x,l.y,l.z),c,1);P.view.focus.value=9" }, seahap: { js: "P.choose('olenoides');P.play.life.grace=99;P.play.dangers;", cam: [0.4, 0.3, 12], look: "const l=[...P.community.all()].filter(l=>l.id==='haplophrentis')[0],c=P.camera,y=(l.loner||l.fish).yaw+0.8;c.position.set(l.x+Math.sin(y)*7,l.y+2.5,l.z+Math.cos(y)*7);c.lookAt(l.x,l.y,l.z);P.water.update(.1,P.animal.position.clone().set(l.x,l.y,l.z),c,1);P.view.focus.value=7" }, seaopa: { js: "P.choose('olenoides');P.play.life.grace=99;P.play.dangers;", cam: [0.4, 0.3, 12], look: "const l=[...P.community.all()].filter(l=>l.id==='opabinia')[0],c=P.camera,y=(l.loner||l.fish).yaw+0.8;c.position.set(l.x+Math.sin(y)*12,l.y+3,l.z+Math.cos(y)*12);c.lookAt(l.x,l.y,l.z);P.water.update(.1,P.animal.position.clone().set(l.x,l.y,l.z),c,1);P.view.focus.value=12" }, seasan: { js: "P.choose('olenoides');P.play.life.grace=99;P.play.dangers;", cam: [0.4, 0.3, 12], look: "const l=[...P.community.all()].filter(l=>l.id==='sanctacaris')[0],c=P.camera,y=(l.loner||l.fish).yaw+0.8;c.position.set(l.x+Math.sin(y)*15,l.y+3,l.z+Math.cos(y)*15);c.lookAt(l.x,l.y,l.z);P.water.update(.1,P.animal.position.clone().set(l.x,l.y,l.z),c,1);P.view.focus.value=15" },
  ...Object.fromEntries([['liangshanella', 3.2, 1.5], ['elrathina', 5, 2.4]].map(([id, r, h]) => ['sea' + id, { js: "P.choose('olenoides');P.play.life.grace=99;", cam: [0.4, 0.3, 12], look: `const l=[...P.community.all()].filter(l=>l.id==='${id}')[0],c=P.camera,y=l.loner.yaw+0.8;c.position.set(l.x+Math.sin(y)*${r},l.y+${h},l.z+Math.cos(y)*${r});c.lookAt(l.x,l.y,l.z);P.community.update(1/60,{x:l.x+30,y:0,z:l.z},[],11,78,385);P.water.update(.1,P.animal.position.clone().set(l.x,l.y,l.z),c,1);P.view.focus.value=${r}` }])),
  seafloor: { js: "P.choose('olenoides');"+PUT+"put('liangshanella',5,20);put('elrathina',9,3)", cam: [3.3, 0.35, 13] },
  seacan: { js: "P.choose('olenoides');P.play.life.grace=99;", cam: [0.4, 0.3, 12], look: "const l=[...P.community.all()].filter(l=>l.id==='canadaspis')[0],c=P.camera,y=(l.loner||l.fish).yaw+0.8;c.position.set(l.x+Math.sin(y)*11,l.y+2.5,l.z+Math.cos(y)*11);c.lookAt(l.x,l.y,l.z);P.water.update(.1,P.animal.position.clone().set(l.x,l.y,l.z),c,1);P.view.focus.value=11" },
  seacam: { js: "P.choose('olenoides');P.play.life.grace=99;", cam: [0.4, 0.3, 12], look: "const l=[...P.community.all()].filter(l=>l.id==='cambroraster')[0],c=P.camera,y=(l.loner||l.fish).yaw+0.7;c.position.set(l.x+Math.sin(y)*34,l.y+13,l.z+Math.cos(y)*34);c.lookAt(l.x,l.y,l.z);P.water.update(.1,P.animal.position.clone().set(l.x,l.y,l.z),c,1);P.view.focus.value=34" },
  seamed: { js: "P.choose('olenoides');P.play.life.grace=99;", cam: [0.4, 0.3, 12], look: "const l=[...P.community.all()].filter(l=>l.id==='burgessomedusa')[0],c=P.camera,y=(l.loner||l.fish).yaw+0.8;c.position.set(l.x+Math.sin(y)*38,l.y+-1,l.z+Math.cos(y)*38);c.lookAt(l.x,l.y,l.z);P.water.update(.1,P.animal.position.clone().set(l.x,l.y,l.z),c,1);P.view.focus.value=38" },
  ...Object.fromEntries(['canadaspis', 'cambroraster', 'burgessomedusa', 'liangshanella', 'elrathina'].map((id) => ['page' + id, { js: `for(const n of [1,2,3])P.journal.learn('${id}',n); P.guide.toggle(true,'${id}'); P.guide.select('${id}')`, guide: 1 }])),
  sponge: { js: "P.choose('olenoides');P.play.life.grace=99;", cam: [0.4, 0.3, 12], look: "const a=P.animal.position,o=P.play.sea.rocks.filter(o=>!o.slim).sort((p,q)=>Math.hypot(p.x-a.x,p.z-a.z)-Math.hypot(q.x-a.x,q.z-a.z))[0],c=P.camera;c.position.set(o.x+12,o.top+2,o.z+13);c.lookAt(o.x,o.top-o.h*0.45,o.z);c.updateMatrixWorld()" },
  seaano: { js: ANO+PUT+"put('metaspriggina',34);put('waptia',26)", cam: [3.2, 0.2, 17] },
  anobump: { js: ANO + "const l=P.play.life; l.stage=3; l.length=37; const r=P.play.sea.rocks[4]; P.animal.place(r.x-38,r.z-6,1.5,3)", cam: [2.4, 0.3, 17], walk: 2 },
  shelf: { js: "const L=['olenoides','sidneyia','ottoia','pikaia','anomalocaris',...Object.keys(P.community.size)];for(const id of L)for(const n of [1,2,3])P.journal.learn(id,n);P.guide.toggle(true,'opabinia');P.guide.select('opabinia')", guide: 1 },
  ...Object.fromEntries([['far', 3.4], ['near', 5.6], ['hit', 6.4], ['in', 7.6]].flatMap(([n, t]) => [['olenoides', 'o'], ['anomalocaris', 'a']].map(([id, k]) => ['flow' + n + k, { js: `P.choose('${id}');const l=P.play.life;l.stage=3;l.length=l.now.length;P.play.finish=-1;P.play.done=true;P.ending.close();P.ending.begin(P.play);P.controls.yaw=P.animal.yaw+.4`, cam: [2.2 + Math.PI - 2.5, 0.14, 15], flow: t }]))),
  ...Object.fromEntries([['olenoides', 8, 0.5], ['pikaia', 5.5, 0], ['anomalocaris', 37, 0]].flatMap(([id, length, scar]) => [['a', 0.6], ['b', 3.8], ['c', 12]].map(([n, t]) => ['fossil' + n + id[0], { fossil: { id, length, scar }, at: t }]))),
  ohio: { cam: [2.2, 0.22, 15], walk: 1.5 }, ohiofront: { cam: [0.5, 0.12, 12], walk: 1 }, ohiotop: { cam: [0.7, 1.15, 15], walk: 1 }, ohiowide: { cam: [2.9, 0.16, 30], walk: 1 },
  ohioplough: { cam: [2.6, 0.6, 24], walk: 0.1, plough: 9 }, ohiolily: { js: "P.animal.place(26,34,0.75)", cam: [2.4, 0.12, 15], walk: 2.4 },
  ohioshell: { js: "const s=P.play.sea.community.shells[0];P.animal.place(s.x-34,s.z-20,1)", cam: [2.4, 0.3, 17] }, ohioguide: { js: "for(const n of [1,2,3])P.journal.learn('isotelus',n);P.guide.toggle(true,'isotelus');P.guide.select('isotelus')", guide: 1 },
  // The life of Isotelus. Each starts at a size: LIFE(stage).
  isoyoung: { js: LIFE(0), cam: [2.3, 0.3, 14], walk: 1 }, isoroll: { js: LIFE(1), cam: [2.0, 0.25, 12], hold: ['Space', 1.2] }, isorollb: { js: LIFE(2), cam: [0.6, 0.12, 12], hold: ['Space', 1.2] }, isorollc: { js: LIFE(2), cam: [1.57, 0.02, 11], hold: ['Space', 1.2] }, isorollmid: { js: LIFE(2), cam: [1.57, 0.05, 11], hold: ['Space', 0.13], quick: 1 },
  isoburrow: { js: LIFE(1) + "const b=P.play.burrows.list[0],a=P.animal,L=8;Object.assign(b,{x:a.position.x+Math.sin(a.yaw)*7,z:a.position.z+Math.cos(a.yaw)*7,yaw:a.yaw+.5,bend:-1.2,long:20,tip:14,wide:.8,state:'in',stale:true})", cam: [2.7, 0.5, 17] },
  isoworm: { js: LIFE(1) + "const b=P.play.burrows.list[0],a=P.animal;b.length=2.8;P.play.burrows.surface(b,{x:a.position.x+Math.sin(a.yaw)*7,z:a.position.z+Math.cos(a.yaw)*7,yaw:a.yaw+1.3});b.timer=99", cam: [2.2, 0.3, 13] },
  isoscorp: { js: LIFE(2) + "const s=P.play.scorpions[0],a=P.animal;s.body.place(a.position.x+Math.sin(a.yaw)*44,a.position.z+Math.cos(a.yaw)*44,a.yaw+2.5);s.mind.feed(99);s.mind.feed=()=>{};s.mind.mood='notice';s.mind.timer=9", cam: [2.8, 0.16, 20] },
  isochase: { js: LIFE(1) + "const s=P.play.scorpions[0],a=P.animal;l.grace=0;s.body.place(a.position.x-Math.sin(a.yaw)*26,a.position.z-Math.cos(a.yaw)*26,a.yaw);s.mind.begin(s.body.position.x/s.body.size,s.body.position.z/s.body.size);s.mind.mood='chase'", cam: [0.35, 0.2, 22], walk: 0.4 },
  isohang: { js: LIFE(1) + "const h=P.play.hangers[0].mind,a=P.animal.position;h.x=a.x+Math.sin(P.animal.yaw)*50;h.z=a.z+Math.cos(P.animal.yaw)*50;h.h=9;h.sated=99", cam: [2.75, 0.02, 34] }, isodrop: { js: LIFE(1) + "const h=P.play.hangers[0].mind,a=P.animal.position;l.grace=0;h.x=a.x+1;h.z=a.z;h.sated=0;h.h=14;h.mood='notice';h.timer=.4", cam: [2.4, 0.05, 24], hold: ['Space', 0.6] },
  isostorm: { js: LIFE(1) + "P.animal.place(26,34,0.75);const s=P.play.sea.community.storm;s.start();for(let i=0;i<900;i++)s.update(1/60,true)", cam: [2.4, 0.12, 20], hold: ['KeyE', 1.5] }, isowarn: { js: LIFE(1) + "P.animal.place(26,34,0.75);const s=P.play.sea.community.storm;s.start();for(let i=0;i<500;i++)s.update(1/60,true)", cam: [2.4, 0.1, 24] },
  isoclimb: { js: LIFE(4) + "const o=P.play.sea.rocks.find((r)=>r.h<5&&r.wide>14),a=P.animal;P.terrain.follow(o.x,o.z);a.place(o.x,o.z,0.7)", cam: [1.9, 0.12, 15] }, isocoral: { js: LIFE(4) + "const o=P.play.sea.rocks.find((r)=>r.h<6.2&&r.wide<6&&r.wide>2),a=P.animal;P.terrain.follow(o.x,o.z);a.place(o.x+2,o.z-9,0.2)", cam: [1.7, 0.1, 15] }, isopress: { js: LIFE(3) + "const o=P.play.sea.rocks.find((r)=>r.h>14),a=P.animal;P.terrain.follow(o.x,o.z);a.place(o.x,o.z-o.wide-16,0)", cam: [1.7, 0.2, 17], walk: 3 },
  // The small neighbours. Each is brought to the player, and the camera goes to it.
  ...Object.fromEntries([['flexi', "const R=S.bugs;R.slice(0,3).forEach((b,i)=>{Object.assign(b,{x:X+i*3.4-3,z:Z+(i%2)*2.4,yaw:1+i,act:i===1?1:0,ball:i===1,calm:99,timer:99,stride:1})});T=[X,Z,8]"], ['shells', "S.shells.slice(0,6).forEach((b,i)=>Object.assign(b,{x:X+(i%3)*5-5,z:Z+(i>2?5:0),shut:-9}));T=[X,Z+2,14]"], ['snap', "S.shells.slice(0,6).forEach((b,i)=>Object.assign(b,{x:X+(i%3)*5-5,z:Z+(i>2?5:0),shut:3,hop:i%2?.5:0,act:0}));T=[X,Z+2,14]"], ['star', "const s=S.stars[0];Object.assign(s.clams[0],{x:X,z:Z});Object.assign(s,{x:X,z:Z,act:1,at:0,time:20});s.clams[1].x=X+9;s.clams[1].z=Z+2;T=[X,Z,13]"], ['starwalk', "const s=S.stars[0];s.clams.forEach((c)=>Object.assign(c,{x:X+4,z:Z+7,act:1}));Object.assign(s,{x:X,z:Z,act:0,at:1,time:0});T=[X,Z,13]"], ['snail', "Object.assign(S.crawlers[0],{x:X,z:Z,yaw:1,hide:-1});T=[X,Z,6]"]].map(([n, js]) => ['near' + n, { js: LIFE(2) + "const S=P.community.small;", cam: [0.4, 0.3, 12], look: `const S=P.community.small,a=P.animal,X=a.position.x+Math.sin(a.yaw)*24,Z=a.position.z+Math.cos(a.yaw)*24,c=P.camera;let T;${js};S.puff=()=>{};S.update(1/60,{x:a.position.x,z:a.position.z,yaw:a.yaw,length:15,speed:0,digging:false},[],true);const y=P.terrain.height(T[0],T[1]);c.position.set(T[0]+T[2]*.75,y+T[2]*.42,T[1]+T[2]*.55);c.lookAt(T[0],y+.6,T[1]);c.updateMatrixWorld();P.water.update(.1,a.position.clone().set(T[0],y,T[1]),c,1);P.view.focus.value=T[2]` }])),
  nearperch: { js: LIFE(2), cam: [0.4, 0.3, 12], look: "const a=P.animal.position,S=P.community.small,p=[...S.perches].sort((u,v)=>Math.hypot(u.x-a.x,u.z-a.z)-Math.hypot(v.x-a.x,v.z-a.z))[0],c=P.camera;c.position.set(p.x+13,p.y+3,p.z+9);c.lookAt(p.x,p.y,p.z);c.updateMatrixWorld();P.water.update(.1,a.clone().set(p.x,p.y,p.z),c,1);P.view.focus.value=15" },
  isomoult: { js: LIFE(1) + "l.food=9;while(!l.moult(0.1,true));P.play.moulted(P.animal.size)", cam: [2.1, 0.35, 15] },
  ...Object.fromEntries(['megalograptus', 'treptoceras', 'endocerid', 'oenonites', 'flexicalymene', 'promopalaeaster', 'cyclonema', 'rafinesquina'].flatMap((id) => [[id, { js: `for(const n of [1,2,3])P.journal.learn('${id}',n);P.guide.toggle(true,'${id}');P.guide.select('${id}')`, guide: 1 }], [id + 'b', { js: `P.journal.learn('${id}',1);P.guide.toggle(true,'${id}');P.guide.onShow('${id}')`, guide: 1, turn: [0.35, 0.95, 0.7] }]])),
  meadow: { js: "P.choose('olenoides');const l=P.play.life;l.stage=3;l.length=8;P.terrain.follow(210,-160);P.animal.place(210,-160,1);P.community.gather(210,-160,11,78,385)", cam: [2.6, 0.2, 34] },
  outside: { js: ANO + "const l=P.play.life;l.stage=3;l.length=37;P.terrain.follow(520,300);P.animal.place(520,300,1,14);P.community.gather(520,300,30,135,785)", cam: [2.6, 0.3, 30] },
  rim: { js: "P.choose('olenoides');P.play.life.stage=3;P.play.life.length=8;P.terrain.follow(384,0);P.animal.place(384,0,1.57)", cam: [3.14, 0.18, 24] },
  title: { cam: [2.2, 0.3, 14] },
  side: { cam: [2.1, 0.22, 13], walk: 1.2 },
  top: { cam: [0.6, 1.15, 14] },
  front: { cam: [0.55, 0.12, 9], walk: 0.6 },
  dig: { cam: [2.4, 0.4, 15], dig: 2.2 },
  swim: { cam: [2.0, 0.05, 17], swim: 1.6 },
  wide: { cam: [0.2, 0.16, 32] },
  worm: { cam: [2.2, 0.45, 13], js: "const w=P.play.worms.list[0]; P.play.worms.put(w,P.animal.position.x+Math.sin(P.animal.yaw)*3.6,P.animal.position.z+Math.cos(P.animal.yaw)*3.6); w.state='out'; w.timer=99; w.wriggle=0.6" },
  burrow: { cam: [2.4, 0.3, 15], js: "P.play.worms.put(P.play.worms.list[0],P.animal.position.x+Math.sin(P.animal.yaw)*4,P.animal.position.z+Math.cos(P.animal.yaw)*4)" },
  hunt: { cam: [2.75, 0.2, 22], js: "const h=P.play.hunters[0],a=P.animal; h.body.place(a.position.x-Math.sin(a.yaw)*15,a.position.z-Math.cos(a.yaw)*15,a.yaw); h.mind.mood='chase'; h.mind.breath=9" },
  hunter: { cam: [-0.5, 0.3, 40], js: "const h=P.play.hunters[0],a=P.animal; h.body.place(a.position.x-Math.sin(a.yaw)*10,a.position.z-Math.cos(a.yaw)*10,a.yaw+0.35); h.mind.feed(99)" },
  moult: { cam: [2.1, 0.35, 17], js: "const l=P.play.life; l.food=l.now.food; while(!l.moult(0.1,true)); P.play.moulted(P.animal.size)" },
  adult: { cam: [2.2, 0.5, 13], js: "const l=P.play.life; l.stage=3; l.scar=1; l.length=8" },
  chase: { cam: [2.9, 0.4, 30], js: "const h=P.play.hunters[0],a=P.animal; P.play.life.grace=0; h.body.place(a.position.x-Math.sin(a.yaw)*17,a.position.z-Math.cos(a.yaw)*17,a.yaw); h.mind.mood='notice'; h.mind.timer=0.3" },
  death: { cam: [2.2, 0.5, 34], js: "const h=P.play.hunters[0],a=P.animal; P.play.life.soft=1; P.play.life.grace=0; h.body.place(a.position.x-Math.sin(a.yaw)*5,a.position.z-Math.cos(a.yaw)*5,a.yaw); P.play.struck(h)", wait: 2600 },
  // Playing as Treptoceras, in the Ordovician.
  tstart: { cam: [2.6, 0.22, 15], js: "P.choose('treptoceras')" },
  tyoung: { cam: [2.2, 0.3, 15], js: "P.choose('treptoceras'); const G=P.play; G.life.stage=2; G.life.length=18; G.begin(true)" },
  tgrown: { cam: [2.5, 0.2, 15], js: "P.choose('treptoceras'); const G=P.play; G.life.stage=4; G.life.length=46; G.begin(true)" },
  tplough: { cam: [2.8, 0.25, 17], js: "P.choose('treptoceras'); const G=P.play; G.life.stage=3; G.life.length=30; G.begin(true); const g=G.herd.grown; G.herd.settle(g,G.diver.x,G.diver.z,G.diver.yaw+0.3,45,37); g.ploughing=true; g.timer=9" },
  tring: { cam: [2.6, 0.5, 13], js: "P.choose('treptoceras'); const G=P.play,b=G.sea.community.small.bugs[0]; G.life.stage=1; G.life.length=10; G.begin(true); Object.assign(b,{x:G.diver.x+0.4,z:G.diver.z+0.3,yaw:1,act:0,ball:false,timer:99,stride:-1})" },
  tdrop: { quick: 1, cam: [2.6, 0.25, 11], js: "P.choose('treptoceras'); const G=P.play,b=G.sea.community.small.bugs[0]; G.life.stage=2; G.life.length=18; G.begin(true); P.step(1/60,30); Object.assign(b,{x:G.diver.x+0.4,z:G.diver.z+0.3,yaw:1,act:0,ball:false,timer:99,stride:-1}); dispatchEvent(new KeyboardEvent('keydown',{code:'KeyF'})); P.step(1/60,14)" },
  tfeed: { quick: 1, cam: [2.2, 0.3, 8], js: "P.choose('treptoceras'); const G=P.play,b=G.sea.community.small.bugs[0]; G.life.stage=2; G.life.length=18; G.begin(true); P.step(1/60,30); Object.assign(b,{x:G.diver.x+0.4,z:G.diver.z+0.3,yaw:1,act:0,ball:false,timer:99,stride:-1}); dispatchEvent(new KeyboardEvent('keydown',{code:'KeyF'})); P.step(1/60,50)" },
  tclose: { cam: [2.6, 0.1, 7], js: "P.choose('treptoceras'); const G=P.play; G.life.stage=3; G.life.length=30; G.begin(true); P.controls.pitch=0.1" },
  tgiant: { quick: 1, cam: [3.3, -0.12, 60], js: "P.choose('treptoceras'); const G=P.play,g=G.giant; G.life.stage=2; G.life.length=18; G.begin(true); g.begin(G.diver.x+Math.sin(G.diver.yaw+0.2)*95,G.diver.z+Math.cos(G.diver.yaw+0.2)*95,120,18); P.step(1/60,60)" },
  tseized: { quick: 1, cam: [2.4, -0.25, 60], js: "P.choose('treptoceras'); const G=P.play,g=G.giant; G.life.stage=2; G.life.length=18; G.begin(true); G.diver.y+=45; g.begin(G.diver.x+3,G.diver.z+2,120,18); g.sated=0; g.mood='reach'; g.timer=9; G.life.grace=0; P.step(1/60,70)" },
  tscorpion: { quick: 1, cam: [2.4, 0.2, 18], js: "P.choose('treptoceras'); const G=P.play,s=G.scorpions[0]; G.life.stage=2; G.life.length=18; G.begin(true); s.body.place(G.diver.x+Math.sin(G.diver.yaw)*32,G.diver.z+Math.cos(G.diver.yaw)*32,G.diver.yaw+3.1); s.mind.mood='chase'; s.mind.breath=9; P.step(1/60,25)" },
  guide: { js: "P.journal.learn('olenoides',1);P.journal.learn('olenoides',2);P.journal.learn('sidneyia',1);P.journal.learn('ottoia',1); P.guide.toggle(true,'olenoides')", guide: 1 },
  guide2: { js: "P.journal.learn('sidneyia',1);P.journal.learn('sidneyia',2);P.journal.learn('sidneyia',3); P.guide.toggle(true,'sidneyia'); P.guide.select('sidneyia')", guide: 1 },
  guide3: { js: "P.journal.learn('ottoia',1); P.guide.toggle(true,'ottoia'); P.guide.select('ottoia')", guide: 1 },
};
(async () => {
  const [out = '/tmp/shots', ...rest] = process.argv.slice(2), gl = rest.includes('webgl');
  const names = rest.filter((x) => !['webgl', 'low', 'phone', 'x2', 'ordovician', 'orsten', 'chengjiang'].includes(x)), root = path.join(__dirname, '..');
  // A tiny static server for the built game, so several runs can go side by side.
  const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
  const srv = http.createServer((q, r) => {
    const f = path.join(root, 'dist', path.normalize(q.url.split('?')[0]).replace(/^\/$/, '/index.html'));
    fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); r.end(d); });
  });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const port = srv.address().port;
  const b = await chromium.launch({ args: ['--enable-unsafe-webgpu', '--enable-features=Vulkan', '--use-vulkan=swiftshader', '--use-angle=swiftshader', '--use-webgpu-adapter=swiftshader', '--disable-vulkan-surface'] });
  try {
    const page = await b.newPage({ viewport: rest.includes('phone') ? { width: 390, height: 780 } : { width: 1200, height: 700 }, deviceScaleFactor: rest.includes('x2') ? 2 : 1, hasTouch: rest.includes('phone'), isMobile: rest.includes('phone') });
    page.on('console', (m) => { if (m.type() !== "log") console.log(m.type(), m.text().slice(0, 700)); });
    page.on('pageerror', (e) => console.log('pageerror', (e.stack||e.message).slice(0, 300)));
    await page.goto(`http://127.0.0.1:${port}/?manual&quality=${rest.includes('low') ? 'low' : 'high'}${gl ? '&webgl' : ''}${['ordovician', 'orsten', 'chengjiang'].filter((x) => rest.includes(x)).map((x) => '&period=' + x)}`);
    await page.waitForSelector('body.ready, body.failed', { timeout: 280000 });
    console.log('backend', await page.evaluate(() => window.primordial?.backend));
    for (const n of names.length ? names : Object.keys(scenes)) {
      const s = scenes[n], t = Date.now();
      const info = await page.evaluate(async ([s, title]) => {
        const P = window.primordial, c = P.controls;
        if (!title) document.body.classList.add('playing');
        c.enabled = !title;
        const run = (codes, sec) => { codes.forEach((k) => dispatchEvent(new KeyboardEvent('keydown', { code: k }))); P.step(1 / 60, Math.round(sec * 60)); };
        if (!/period=(o|chen)/.test(location.search) && !s.guide && !/choose/.test(s.js || '') && P.play.id !== 'olenoides') P.choose('olenoides');
        if (s.scope) { const E = P.ending; if (E.inRock) E.close(); E.show(s.scope); while (!E.ready) await new Promise((r) => setTimeout(r, 100)); P.step(1 / 20, 30); P.ending.scope.settle(); for (let i = 0; i < 3; i++) P.render(); await new Promise((r) => setTimeout(r, 300)); P.render(); return {}; }
        if (s.fossil) {
          const E = P.ending; if (E.inRock) E.close(); E.show(s.fossil); while (!E.ready) await new Promise((r) => setTimeout(r, 100));
          E.fossil.time = s.at - 0.5; E.fossil.open = 0; E.burial.act = 'reveal'; E.burial.time = 5; P.step(1 / 60, 2); E.fossil.time = s.at - 0.5; E.fossilTime = s.at < 9 ? -9 : 9; P.step(1 / 60, 1);
          for (let i = 0; i < 30; i++) P.render(); await new Promise((r) => setTimeout(r, 1200)); P.render(); await new Promise((r) => setTimeout(r, 300)); return {};
        }
        if (s.js) new Function('P', s.js)(P);
        if (s.guide) { for (let i = 0; i < 30; i++) { const m = P.studio.models.get(P.studio.shown); m.walker?.update(1 / 60, { x: 0, z: 0 }, () => {}); m.live?.(1 / 60); } P.studio.render(1 / 60); await new Promise((r) => setTimeout(r, 200)); for (let i = 0; i < 25; i++) P.studio.render(1 / 60); if (s.turn) { P.studio.yaw = s.turn[0]; P.studio.pitch = s.turn[1]; P.studio.zoom = s.turn[2]; for (let i = 0; i < 25; i++) P.studio.render(1 / 60); } await new Promise((r) => setTimeout(r, 300)); P.studio.render(1 / 60); await new Promise((r) => setTimeout(r, 300)); return {}; }
        if (s.sink) { P.step(1 / 60, s.sink * 60); P.render(); await new Promise((r) => setTimeout(r, 300)); P.render(); return { act: P.ending.act, alt: P.animal.altitude }; }
        if (P.guide.open) P.guide.toggle(false);
        if (s.walk) run(['KeyW'], s.walk); if (s.plough) run(['KeyW', 'KeyE'], s.plough); if (s.dig) run(['KeyE'], s.dig); if (s.hold) run([s.hold[0]], s.hold[1]); if (s.swim) run(['Space', 'KeyW'], s.swim);
        if (s.cam) { c.yaw = P.animal.yaw + s.cam[0]; c.pitch = s.cam[1]; c.far = s.cam[2]; c.distance = c.far * P.play.view.scale; c.idle = 0; }
        if (s.flow) { c.yaw = 2.2 + 0.35; P.step(1 / 60, Math.round(s.flow * 60)); P.render(); await new Promise((r) => setTimeout(r, 300)); P.render(); return { act: P.ending.burial.act, gap: P.ending.burial.gap }; }
        if (!s.quick) P.step(1 / 60, 50); else P.step(1 / 60, 1);
        for (let i = 0; i < 40; i++) P.water.update(1 / 10, P.animal.position, P.camera, P.play.view.scale);
        if (s.look) new Function('P', s.look)(P);
        P.render(); await new Promise((r) => setTimeout(r, 200)); P.render();
        ['KeyW', 'KeyE', 'Space'].forEach((k) => dispatchEvent(new KeyboardEvent('keyup', { code: k })));
        return { pos: P.animal.position.toArray().map((v) => +v.toFixed(2)), alt: +(P.animal.altitude ?? 0).toFixed(2) };
      }, [s, n === 'title']);
      await page.waitForTimeout(s.wait ?? 400);
      await page.screenshot({ path: path.join(out, n + '.png'), timeout: 120000 }); console.log(n, JSON.stringify(info), Date.now() - t + 'ms');
      if (s.swim) await page.evaluate(() => window.primordial.step(1 / 60, 300));
    }
  } finally { await b.close(); srv.close();; }
})().catch((e) => { console.error(e); process.exit(1); });
