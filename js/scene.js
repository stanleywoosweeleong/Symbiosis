/* js/scene.js: drawing the soil scene (roots, partners, water and nutrient parcels, the plant, labels) and the
   tap-to-inspect box. It reads the model in engine.js and changes no result: it has its own random numbers (drnd). */
// ---------- drawing ----------
const hexRGB=c=>[1,3,5].map(i=>parseInt(c.slice(i,i+2),16));
const mixC=(a,b,f)=>{const A=hexRGB(a),B=hexRGB(b);return'#'+A.map((v,i)=>Math.round(v+(B[i]-v)*f).toString(16).padStart(2,'0')).join('')};
/* Each scenario should read at a glance: soil poor in organic matter (without partners, sandy) turns pale and lifeless,
   drought pales and cracks the topsoil, acid soil goes red, over-limed soil gets white lime, heat tints the sky
   orange with shimmer, cold brings a blue mist; living partners are drawn larger and brighter, with a warm
   glow of root-fed life around the roots that fades when the microbes are gone. */
function draw(){
 const t=tick;
 ctx.setTransform(sc,0,0,sc,0,0);
 for(const k of ['myco','rhiz','bact','path']){const g=S[k]?1:0;vf[k]=reduce?g:vf[k]+(g-vf[k])*.05}
 // sky
 const sk=ctx.createLinearGradient(0,0,0,G);
 const lf=dayF(),b=(.35+S.sun*.65)*(.12+.88*lf);
 sk.addColorStop(0,`rgb(${70*b|0},${150*b|0},${225*b|0})`);sk.addColorStop(1,`rgb(${185*b|0},${220*b|0},${240*b|0})`);
 ctx.fillStyle=sk;ctx.fillRect(0,0,W,G);
 const heat=cl((S.temp-27)/8),cold=cl((20-S.temp)/5);
 if(heat){ctx.fillStyle=`rgba(255,120,30,${(.3*heat).toFixed(3)})`;ctx.fillRect(0,0,W,G)}
 if(cold){ctx.fillStyle=`rgba(205,225,245,${(.3*cold).toFixed(3)})`;ctx.fillRect(0,0,W,G)}
 // sun
 let sx=110,sy=80;const hh=hour();
 if(S.dn){sx=60+880*(hh-6)/12;sy=210-150*Math.sin(Math.PI*(hh-6)/12)}
 if(lf>0){ctx.globalAlpha=.25+S.sun*.75;
 ctx.fillStyle='#ffe58a';ctx.beginPath();ctx.arc(sx,sy,48+S.sun*14,0,7);ctx.fill();
 ctx.fillStyle='#ffd23f';ctx.beginPath();ctx.arc(sx,sy,36,0,7);ctx.fill();ctx.globalAlpha=1}
 else{ctx.fillStyle='#fff';for(let i=0;i<40;i++)ctx.fillRect((i*137)%W,(i*71)%(G-40),2,2);ctx.fillStyle='#f1efe0';ctx.beginPath();ctx.arc(820,70,26,0,7);ctx.fill();ctx.fillStyle=`rgb(${70*b|0},${150*b|0},${225*b|0})`;ctx.beginPath();ctx.arc(832,62,24,0,7);ctx.fill()}
 // clouds and rain
 if(S.rain>.15){
  ctx.fillStyle=`rgba(235,240,245,${.4+S.rain*.5})`;
  [[640,60],[820,90],[380,50]].forEach(([x,y],i)=>{if(i<1+S.rain*3)[[0,0,70,22],[30,-14,40,22],[-34,-6,34,18]].forEach(([a,c,rx,ry])=>{ctx.beginPath();ctx.ellipse(x+a,y+c,rx,ry,0,0,7);ctx.fill()})});
  ctx.strokeStyle='rgba(150,205,245,.85)';ctx.lineWidth=1.4+vk*.8;ctx.beginPath();const rl=12+S.rain*14;
  const nr=Math.round(S.rain*40);
  for(let i=0;i<nr;i++){const x=(i*97+t*1.3)%W,y=(i*53+t*7)%(G-90)+80;ctx.moveTo(x,y);ctx.lineTo(x-3,y+rl)}
  ctx.stroke();
 }
 // soil
 const sg=ctx.createLinearGradient(0,G,0,H);
 const lean=cl((.6-S.om)/.6)*.6,dry=cl((.15-S.rain)/.15),acid=cl((5.9-S.ph)/1.2)*.4;
 const sc3=TX().c.map((c,i)=>mixC(mixC(mixC(c,['#7d6b58','#9a8670','#b3a088'][i],lean),['#a68a62','#9c8260','#8e7656'][i],dry*.55),['#8a3218','#a4441e','#b85a2a'][i],acid));
 sg.addColorStop(0,sc3[0]);sg.addColorStop(.45,sc3[1]);sg.addColorStop(1,sc3[2]);
 ctx.fillStyle=sg;ctx.fillRect(0,G,W,H-G);
 ctx.fillStyle='rgba(0,0,0,.12)';PEB.forEach(p=>{ctx.beginPath();ctx.ellipse(p.x,p.y,p.rx,p.ry,p.r,0,7);ctx.fill()});
 ctx.fillStyle='rgba(160,130,100,.25)';PEB.forEach(p=>{ctx.beginPath();ctx.ellipse(p.x-1,p.y-1,p.rx*.7,p.ry*.6,p.r,0,7);ctx.fill()});
 // organic matter
 const nom=Math.round(S.om*omF*OM.length);
 ctx.fillStyle='#1d0f07';
 for(let i=0;i<nom;i++){const o=OM[i];ctx.save();ctx.translate(o.x,o.y);ctx.rotate(o.r);ctx.fillRect(-o.s,-1.4,o.s*2,2.8);ctx.restore()}
 if(dry>.05){ctx.strokeStyle=`rgba(35,20,8,${(.8*dry).toFixed(3)})`;ctx.lineWidth=1.2+vk;ctx.lineJoin='round';ctx.beginPath();
  for(const x0 of [70,180,300,390,560,650,760,880]){let x=x0,y=G+3;ctx.moveTo(x,y);for(let k=0;k<6;k++){x+=((k*37+x0)%15)-7;y+=11+(x0%5);ctx.lineTo(x,y);if(k==2){ctx.moveTo(x,y);ctx.lineTo(x+12,y+14);ctx.moveTo(x,y)}}}ctx.stroke()}
 {const lime=cl((S.ph-7.3)/.9);if(lime){ctx.fillStyle=`rgba(246,242,228,${(.9*lime).toFixed(3)})`;ctx.fillRect(0,G+3,W,(3+2*vk)*lime);
  for(let i=0;i<Math.round(OM.length*lime);i++){const o=OM[i];ctx.beginPath();ctx.arc((o.x*1.7+40)%W,G+8+((o.y-G)*.7+i*13)%(H-G-16),1.4+vk*.9,0,7);ctx.fill()}}}
 // grass line
 ctx.fillStyle='#4b7a2c';ctx.fillRect(0,G-4,W,8);
 ctx.strokeStyle='#5e9a36';ctx.lineWidth=2;ctx.beginPath();
 for(let x=4;x<W;x+=9){if(Math.abs(x-CX)<14)continue;const h=5+((x*7)%9);ctx.moveTo(x,G);ctx.lineTo(x+2,G-h)}ctx.stroke();
 if(heat){ctx.strokeStyle=`rgba(255,235,190,${(.55*heat).toFixed(3)})`;ctx.lineWidth=1+vk*.7;ctx.beginPath();
  for(let k=0;k<4;k++){const y0=G-26-k*30;for(let x=0;x<=W;x+=10){const y=y0+Math.sin(x*.035+t*.08+k*1.7)*5;x?ctx.lineTo(x,y):ctx.moveTo(x,y)}}ctx.stroke()}
 if(cold){const mg=ctx.createLinearGradient(0,G-90,0,G+30);mg.addColorStop(0,'rgba(235,242,250,0)');mg.addColorStop(.7,`rgba(235,242,250,${(.6*cold).toFixed(3)})`);mg.addColorStop(1,'rgba(235,242,250,0)');ctx.fillStyle=mg;ctx.fillRect(0,G-90,W,120)}
 // water standing on the surface once every pore is full: a sheet over the grass, with slow ripples
 if(pondW>=3){const ph=Math.min(16,3+pondW*.32),y0=G+3-ph;ctx.fillStyle='rgba(70,140,200,.55)';ctx.fillRect(0,y0,W,ph);
  ctx.strokeStyle='rgba(215,238,255,.85)';ctx.lineWidth=1+vk*.6;ctx.beginPath();
  for(let x=0;x<=W;x+=8){const y=y0+Math.sin(x*.05+t*.06)*1.2;x?ctx.lineTo(x,y):ctx.moveTo(x,y)}ctx.stroke()}
 // waterlogging
 // each soil layer short of air is tinted blue by how full of water it is, the same layers that leave roots short of air
 {const bh=(H-G)/NB;let top=-1;for(let b=0;b<NB;b++){const y=G+b*bh,w=wlAt(y+bh/2);if(w>.05){ctx.fillStyle=`rgba(60,130,190,${(.32*w).toFixed(3)})`;ctx.fillRect(0,y,W,bh);if(top<0&&w>=.5)top=y}}
  if(top>=0){ctx.fillStyle='rgba(140,200,240,.6)';ctx.fillRect(0,top,W,2)}}
 // shared fungal network to a neighbouring seedling
 drawSeed();
 // rhizosphere glow
 ctx.fillStyle=`rgba(255,215,120,${(.01+.1*lv.bact*vf.bact).toFixed(3)})`;
 for(let k=0;k<visN.length;k+=2){const n=nodes[visN[k]];ctx.beginPath();ctx.arc(n.x,n.y,5+3*px,0,7);ctx.fill()}
 // hyphae are drawn thinner than the finest root (real ones are a fiftieth of its width):
 // bright white while the plant feeds them, dimmer when it cuts their pay (plenty of phosphate),
 // brown and shrinking back to the root when the fungus is switched off; switched on, they shoot out of the roots
 {const fed=vf.myco*(soilP>60&&suff().p>.95?.55:1),hg=S.myco?Math.min(1,.12+vf.myco):vf.myco;
 if(hg>.01){ctx.beginPath();visH.forEach(h=>{h.dl=Math.max(2,Math.round(h.len*hg));ctx.moveTo(h.pts[0].x,h.pts[0].y);for(let j=1;j<h.dl;j++)ctx.lineTo(h.pts[j].x,h.pts[j].y)});
 const hc=mixC('#6e5440','#d6eeff',fed);ctx.lineJoin='round';ctx.lineCap='round';
 ctx.globalAlpha=.45;ctx.strokeStyle='#1b120a';ctx.lineWidth=1.5*px;ctx.stroke();ctx.globalAlpha=1;ctx.strokeStyle=hc;ctx.lineWidth=.9*px;ctx.stroke();
 ctx.fillStyle=mixC('#7d6047','#f4faff',fed);visH.forEach(h=>{const q=h.pts[h.dl-1];ctx.beginPath();ctx.arc(q.x,q.y,1.1*px*(.6+.4*fed),0,7);ctx.fill()})}}
 // roots; those beyond a root rot lesion turn dark brown and lose their root hairs
 const nRot=Math.round(lv.path*LES.length);
 // each piece of root is drawn in the same state the model gives it (rootSt): dead roots grey-black with no root hairs,
 // living roots in a water-filled layer short of air drawn blue-grey, working roots pale cream
 const rst=visN.map(i=>rootSt(i)),stOf=new Map(visN.map((i,k)=>[i,rst[k]])),drown=i=>stOf.get(i)===0;
 ctx.lineCap='round';
 for(let pass=0;pass<2;pass++){
  for(const i of visN){if(i==0)continue;const n=nodes[i],q=nodes[n.p];
   const w=Math.max((n.o==0?3:n.o==1?1.9:1.3)*px*(1-n.d/maxD*.4),(n.o==0?7:n.o==1?3.6:2)*(1-n.d/maxD*.6)*(.6+P.rd*.5));
   const rot=ROT[i]<nRot,sti=stOf.get(i),dr=sti===0,air=sti===1;ctx.strokeStyle=pass?(dr?'#6d6a5c':rot?'#5a3b22':air?'#9fb4bd':'#f1dfc0'):(dr?'#26261f':rot?'#1f1108':air?'#3a4a52':'#8a6a48');ctx.lineWidth=pass?w*.5:w+1.5;
   ctx.beginPath();ctx.moveTo(q.x,q.y-(pass?w*.15:0));ctx.lineTo(n.x,n.y-(pass?w*.15:0));ctx.stroke()}
 }
 // root hairs: short fuzz on the root surface a little behind each tip; the tip itself stays bare
 ctx.strokeStyle='rgba(241,223,192,.65)';ctx.lineWidth=.7;ctx.beginPath();
 const alT=cl((5.3-S.ph)/.6);
 for(const i of visN){const n=nodes[i];if(!i||kids[i]&&n.b<P.rd-.08||ROT[i]<nRot||drown(i)||alT>.5||burnF()>.5)continue;const q=nodes[n.p],dx=n.x-q.x,dy=n.y-q.y,L=Math.hypot(dx,dy)||1,ux=dx/L,uy=dy/L;
  for(let a=0;a<8;a++){const bk=Math.min(L*.9,5+a*1.6),s=a%2?1:-1,bx=n.x-ux*bk,by=n.y-uy*bk;ctx.moveTo(bx,by);ctx.lineTo(bx-uy*s*5.5-ux*1.5,by+ux*s*5.5-uy*1.5)}}
 ctx.stroke();
 // in very acid soil, dissolved aluminium kills root tips: each growing tip ends in a dark, swollen stub
 if(alT>0){const par=new Set(visN.map(i=>nodes[i].p));ctx.fillStyle=`rgba(60,24,8,${(.95*alT).toFixed(3)})`;for(const i of visN){const n=nodes[i];if(!i||par.has(i))continue;ctx.beginPath();ctx.arc(n.x,n.y,1.9*px,0,7);ctx.fill()}}
 // too much fertiliser salt: growing tips dry out and turn brown, a burnt end with no root hairs
 {const sb=burnF();if(sb>.25){const par=new Set(visN.map(i=>nodes[i].p)),a=cl((sb-.25)/.35);
  for(const i of visN){const n=nodes[i];if(!i||par.has(i))continue;ctx.fillStyle=`rgba(201,119,47,${(.9*a).toFixed(3)})`;ctx.beginPath();ctx.arc(n.x,n.y,2.4*px,0,7);ctx.fill();
   ctx.fillStyle=`rgba(92,48,16,${a.toFixed(3)})`;ctx.beginPath();ctx.arc(n.x,n.y,1.4*px,0,7);ctx.fill()}}}
 // root rot lesions
 {const nl=nRot;for(let i=0;i<nl;i++){const n=nodes[LES[i]];if(n.b>P.rd)continue;const z=px*.9;ctx.fillStyle='rgba(70,30,12,.95)';ctx.beginPath();ctx.ellipse(n.x,n.y,6*z,4*z,0,0,7);ctx.fill();ctx.fillStyle='#c2553a';ctx.beginPath();ctx.arc(n.x+7*z,n.y-5*z,2.2*z,0,7);ctx.arc(n.x-6*z,n.y+6*z,2*z,0,7);ctx.fill()}}
 // root rot spores swimming through the wet soil toward the roots
 if(vf.path>.02){const nz=Math.round(ZOO.length*vf.path),zz=px*.75;ctx.lineWidth=1.2;
  for(let k=0;k<nz;k++){const z=ZOO[k],n=nodes[z.a];if(n.b>P.rd)continue;const ph=reduce?.4:(z.ph+t*.003)%1,e=1-ph,x=n.x+z.dx*e,y=Math.max(G+8,n.y+z.dy*e),an=Math.atan2(n.y-y,n.x-x)+(reduce?0:Math.sin(t*.25+k)*.35);
   ctx.save();ctx.translate(x,y);ctx.rotate(an);ctx.scale(zz,zz);ctx.globalAlpha=Math.min(1,ph*5,e*5+.3);
   ctx.strokeStyle='#e7dcff';ctx.beginPath();ctx.moveTo(-4,0);ctx.quadraticCurveTo(-9,3,-13,0);ctx.moveTo(-4,0);ctx.quadraticCurveTo(-9,-3,-13,-1);ctx.stroke();
   ctx.fillStyle='#c9b3f5';ctx.strokeStyle='#2a1640';ctx.beginPath();ctx.ellipse(0,0,4.6,3,0,0,7);ctx.fill();ctx.stroke();ctx.restore()}
  ctx.globalAlpha=1}
 // nodules: pink while they fix nitrogen; pale green-grey when the plant stops feeding them (rhizobia off, or plenty of nitrate)
 {const na=vf.rhiz*(soilN>90?.3:1);
 // drawn as the farm check shows them: a tan-brown skin, and inside pink to red (leghaemoglobin) while working, green-white when idle
 // a nodule on a dead root is dead too (grey); one short of air works little (pale core), like the model's fixation
 visNod.forEach(n=>{const q=nodes[n],r=(2+lv.rhiz)*px*(.4+.6*vf.rhiz),ns=rootSt(n);ctx.fillStyle=ns?'#b98a62':'#5e5a4c';ctx.strokeStyle='rgba(40,20,10,.6)';ctx.lineWidth=1;ctx.beginPath();ctx.arc(q.x,q.y,r,0,7);ctx.fill();ctx.stroke();ctx.fillStyle=ns?mixC('#c9d6b0','#e0506e',na*(ns==1?.15:1)):'#3e3b32';ctx.beginPath();ctx.arc(q.x,q.y,r*.64,0,7);ctx.fill()})}
 // bacteria
 if(vf.bact>.03)visB.forEach((b,i)=>{if(!reduce)b.r+=.03*(i%2?1:-1);
  ctx.save();ctx.translate(b.x,b.y);ctx.rotate(b.r);const bz=px*.5*vf.bact;ctx.scale(bz,bz);ctx.fillStyle='#b8f57a';ctx.strokeStyle='#1d3b10';ctx.lineWidth=1;ctx.beginPath();ctx.ellipse(0,0,4.8,2.2,0,0,7);ctx.fill();ctx.stroke();ctx.restore()});
 // particles; phosphate locked by iron and aluminium (acid) or calcium (over-limed) sits in a rust or chalk crust
 const pz=1+(vk-1)*.45,lockP=cl((.75-phAv().P)/.5),lockC=S.ph<6.5?'#6b2410':'#efe6cf';
 // nitrogen below the deepest root is washing away: it trails a streak as draining water carries it down
 rootBot=G;for(const i of visN)if(nodes[i].y>rootBot)rootBot=nodes[i].y;
 ctx.lineWidth=2*pz;ctx.lineCap='round';deepN=0;
 const dvd=drainV(); // only water that is really draining carries nitrogen down, so dry or merely damp soil shows no streaks
 for(const p of parts){if(p.s||p.t!='N'&&p.t!='A'||p.y<rootBot+18||dvd<=0||soilN<85&&dvd<.25)continue;deepN++;
  const g=ctx.createLinearGradient(p.x,p.y-16*pz,p.x,p.y);g.addColorStop(0,'rgba(181,124,255,0)');g.addColorStop(1,p.t=='N'?'rgba(181,124,255,.85)':'rgba(34,184,160,.85)');
  ctx.strokeStyle=g;ctx.beginPath();ctx.moveTo(p.x,p.y-16*pz);ctx.lineTo(p.x,p.y-3*pz);ctx.stroke()}
 ctx.lineCap='butt';
 const falling=drops.length?new Set(drops.map(d=>d.p)):null;
 for(const p of parts){if(falling&&falling.has(p))continue;
  ctx.globalAlpha=p.s==2?Math.max(0,p.life/30):1;
  ctx.save();ctx.translate(p.x,p.y);ctx.scale(p.s==1?pz*1.25:pz,p.s==1?pz*1.25:pz);ctx.translate(-p.x,-p.y);
  if(p.s==1){ctx.fillStyle='rgba(255,250,235,.55)';ctx.beginPath();ctx.arc(p.x,p.y,5.6,0,7);ctx.fill()}
  if(p.s==3){ctx.strokeStyle='rgba(235,240,245,.85)';ctx.lineWidth=1.4;ctx.beginPath();ctx.arc(p.x,p.y,3.6,0,7);ctx.stroke();ctx.restore();continue}
  const c={N:'#b57cff',A:'#22b8a0',P:'#ff8a1f',K:'#ff4d6d',W:'#3fb6f2',S:'#ffd23f'}[p.t];ctx.fillStyle=c;
  if(p.t=='A'){ctx.beginPath();ctx.roundRect(p.x-3.4,p.y-3.4,6.8,6.8,2);ctx.fill()}
  else if(p.t=='K'){ctx.beginPath();ctx.moveTo(p.x,p.y-4);ctx.lineTo(p.x+4,p.y+3);ctx.lineTo(p.x-4,p.y+3);ctx.fill()}
  else if(p.t=='N'){ctx.beginPath();ctx.moveTo(p.x,p.y-4);ctx.lineTo(p.x+4,p.y);ctx.lineTo(p.x,p.y+4);ctx.lineTo(p.x-4,p.y);ctx.fill()}
  else if(p.t=='W'){ctx.beginPath();ctx.arc(p.x,p.y+1,2.8,0,Math.PI);ctx.lineTo(p.x,p.y-4);ctx.fill()}
  else if(p.t=='S'){ctx.fillRect(p.x-2.6,p.y-2.6,5.2,5.2)}
  else if(lockP>.2&&p.s==0){ctx.fillStyle=lockC;ctx.beginPath();ctx.arc(p.x,p.y,4.8,0,7);ctx.fill();ctx.fillStyle=mixC(c,'#7a5a44',lockP*.6);ctx.beginPath();ctx.arc(p.x,p.y,2.6,0,7);ctx.fill()}
  else{ctx.beginPath();ctx.arc(p.x,p.y,3.2,0,7);ctx.fill()}
  ctx.restore();
 }
 ctx.globalAlpha=1;
 drawFert();
 drawPlant(t);
 drawPops();
 if(S.labels)drawLabels();
 if(hl&&hl.until>performance.now())drawHL();
}
function gran(t,x,y,pz){
 ctx.save();ctx.translate(x,y);ctx.scale(pz,pz);ctx.fillStyle=FC[t];ctx.strokeStyle='#fff';ctx.lineWidth=1.2;ctx.beginPath();
 if(t=='A')ctx.roundRect(-3.4,-3.4,6.8,6.8,2);else if(t=='K'){ctx.moveTo(0,-4);ctx.lineTo(4,3);ctx.lineTo(-4,3);ctx.closePath()}
 else if(t=='N'){ctx.moveTo(0,-4);ctx.lineTo(4,0);ctx.lineTo(0,4);ctx.lineTo(-4,0);ctx.closePath()}else ctx.arc(0,0,3.4,0,7);
 ctx.fill();ctx.stroke();ctx.restore()}
const DROPMS=560; // time a paused-clock granule takes to fall from the top of the picture to its spot in the soil (by the clock, so the same on any phone)
function drawFert(){
 if(reduce){drops.length=0;return}
 const pz=1.7+(vk-1)*.6,now=performance.now();
 for(const d of pend){const y=G-(d.at-tick-(S.run?Math.min(1,acc):0))*9;if(y<0||y>G)continue;gran(d.t,d.x,y,pz)}
 // falling like a dropped grain: slow at first, faster near the ground; a ring where every third one lands
 for(let k=drops.length-1;k>=0;k--){const d=drops[k],p=d.p,f=(now-d.at)/DROPMS;if(f<0)continue;
  if(f>=1){drops.splice(k,1);if(k%3==0&&pops.length<80)pops.push({ring:1,x:p.x,y:G,c:FC[p.t],life:22});continue}
  const y=-8+(p.y+8)*f*f;gran(p.t,p.x,y,y>G?pz*(1-.3*(y-G)/(p.y-G+1)):pz)}
}
function drawPops(){
 for(let k=pops.length-1;k>=0;k--){const o=pops[k];if(--o.life<=0){pops.splice(k,1);continue}
  if(o.ring){const g=22-o.life;ctx.globalAlpha=o.life/22;ctx.strokeStyle=o.c;ctx.lineWidth=1.6*px;ctx.beginPath();ctx.ellipse(o.x,o.y+2,g*1.8,g*.55,0,0,7);ctx.stroke()}
  else if(o.burst){const g=1-o.life/40;ctx.globalAlpha=(1-g)*.9;ctx.strokeStyle=o.c;ctx.lineWidth=3*px*(1-g)+1;ctx.beginPath();ctx.ellipse(CX,G+150,60+g*330,30+g*170,0,0,7);ctx.stroke()}
  else if(o.name){const a=Math.min(1,o.life/25),fs=Math.max(40,22*W/cv.clientWidth);ctx.globalAlpha=a;ctx.textAlign='center';
   ctx.font=`800 ${fs}px system-ui,-apple-system,"Segoe UI",Roboto,"Noto Sans","PingFang SC","Microsoft YaHei",sans-serif`;ctx.lineJoin='round';ctx.lineWidth=fs*.22;ctx.strokeStyle='rgba(20,12,6,.85)';
   const y=H-40-(110-o.life)*.3;ctx.strokeText(o.txt,W/2,y);ctx.fillStyle=o.c;ctx.fillText(o.txt,W/2,y);
   if(o.off){const tw=ctx.measureText(o.txt).width;ctx.fillRect(W/2-tw/2-6,y-fs*.36,tw+12,fs*.1)}ctx.textAlign='start'}
  else{const a=Math.min(1,o.life/25),fs=Math.max(54,30*W/cv.clientWidth);ctx.globalAlpha=a;
   ctx.font=`800 ${fs}px system-ui,-apple-system,"Segoe UI",Roboto,sans-serif`;ctx.lineJoin='round';ctx.lineWidth=fs*.16;ctx.strokeStyle='rgba(255,255,255,.95)';
   const y=o.y-(90-o.life)*.5;ctx.strokeText(o.txt,o.x,y);ctx.fillStyle=o.c;ctx.fillText(o.txt,o.x,y)}
 }
 ctx.globalAlpha=1;
}
/* The plant, drawn as the crop picked. Leaf colour tells the plant's nutrition in every crop: nitrogen shortage yellows
   old leaves, phosphorus shortage purples, potassium shortage scorches old leaf edges, drought dulls, and iron or magnesium
   shortage yellows between green veins (iron on young leaves, magnesium on old). Shapes follow each crop:
   legume (long bean): trifoliate leaves, lilac pea flowers, long hanging pods; durian: woody stem, narrow leaves, dark green
   above and coppery below; oil palm seedling: pinnate fronds fanning from the base, no trunk yet; chilli: forked stem,
   oval leaves, small white flowers, hanging fruits that ripen from green to red. */
/* The nutrient colours follow the same growth-sum shares as the bars (limA, averaged over the last few hours): leaves show
   a shortage only when that nutrient has been holding growth back, as real deficiency colours do, not every time a store
   dips between two deliveries. */
function drawPlant(t){
 const f0=suff(),sh=k=>limA[k]==null?1:limA[k],f={w:f0.w,n:sh('nitrogen'),p:sh('phosphorus'),k:sh('potassium')};
 const top=stemTop(),dead=P.dead,droop=dead?1:1-f.w,cr=S.crop||'legume';
 const sway=reduce?0:Math.sin(t*.02)*2;
 const pt=s=>({x:CX+sway*s*s+droop*42*s*s*s,y:G-(G-top)*s+droop*30*s*s*s});
 const col=age=>{let h=110,l=S.plant=='shade'?28:36,sat=55;
  const nd=1-f.n;h-=nd*age*60;l+=nd*age*22;
  const pd=1-f.p;h+=pd*(.35+age*.65)*150;l-=pd*6;
  sat-=droop*20;if(cr=='durian'){l-=5;sat-=6}
  const chl=Math.min(1,Math.max((1-P.fe)*(1-age*.7)*1.7,(1-P.mg)*age*1.5));if(chl>.12){h-=chl*58;l+=chl*24;sat+=chl*25}
  return{fill:dead?'hsl(30,40%,34%)':`hsl(${h},${sat}%,${l}%)`,chl,kd:(1-f.k)*age}};
 // one leaf blade along +x from the origin; under=true shows a coppery underside along the lower edge (durian)
 const leaf=(len,lw,c,under)=>{
  if(under){ctx.fillStyle=dead?'hsl(30,30%,28%)':'#b8864a';ctx.beginPath();ctx.moveTo(0,0);ctx.quadraticCurveTo(len*.5,-len*lw*.8,len,len*.02);ctx.quadraticCurveTo(len*.5,len*lw*1.45,0,0);ctx.fill()}
  ctx.fillStyle=c.fill;ctx.beginPath();ctx.moveTo(0,0);ctx.quadraticCurveTo(len*.5,-len*lw,len,0);ctx.quadraticCurveTo(len*.5,len*lw,0,0);ctx.fill();
  if(c.kd>.15){ctx.strokeStyle=`rgba(120,70,25,${Math.min(1,c.kd*1.4)})`;ctx.lineWidth=1+c.kd*3.5;ctx.stroke()}
  if(c.chl>.12){ctx.strokeStyle='#2f6b25';ctx.lineWidth=1.1;ctx.beginPath();ctx.moveTo(2,0);ctx.lineTo(len*.92,0);for(const t of [.35,.6]){ctx.moveTo(len*t,0);ctx.lineTo(len*(t+.14),-len*lw*.5);ctx.moveTo(len*t,0);ctx.lineTo(len*(t+.14),len*lw*.5)}ctx.stroke()}
  ctx.strokeStyle='rgba(255,255,255,.25)';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(2,0);ctx.lineTo(len*.9,0);ctx.stroke()};
 const stem=(c,w,s1=1)=>{ctx.strokeStyle=c;ctx.lineWidth=w;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(CX,G);for(let s=.05;s<=s1+.001;s+=.05){const q=pt(s);ctx.lineTo(q.x,q.y)}ctx.stroke();ctx.lineCap='butt'};
 const ang=side=>side>0?(.35+droop*.9):(Math.PI-.35-droop*.9);
 const q=pt(1);
 if(cr=='palm'){
  // an oil palm seedling: fronds rise from a short swollen base; the outer ones are oldest and shortest, the spear in the middle is the newest
  const nf=3+Math.floor(P.bio/11),Lm=(G-top)*1.1;
  ctx.fillStyle=dead?'#5e4630':'#6b7438';ctx.beginPath();ctx.ellipse(CX,G-5,6+P.bio*.07,8+P.bio*.06,0,0,7);ctx.fill();
  for(let j=0;j<nf;j++){const age=1-j/nf,c=col(age),side=j%2?1:-1,sp=side*(.12+1.25*(1-(j+1)/nf)),L=Lm*(.5+.5*(j+1)/nf);
   const b0={x:CX,y:G-8},e=sp*(1+.45*droop),c1={x:b0.x+Math.sin(sp*.6)*L*.6,y:b0.y-Math.cos(sp*.6)*L*.6},e1={x:b0.x+Math.sin(e*1.2)*L+sway*2,y:b0.y-Math.cos(e*1.2)*L*.86};
   const at=u=>({x:(1-u)**2*b0.x+2*(1-u)*u*c1.x+u*u*e1.x,y:(1-u)**2*b0.y+2*(1-u)*u*c1.y+u*u*e1.y});
   ctx.lineCap='round';ctx.strokeStyle=c.fill;ctx.lineWidth=2.4;
   for(let u=.22;u<=1;u+=.06){const p=at(u),p2=at(Math.min(1,u+.02)),dx=p2.x-p.x,dy=p2.y-p.y,d=Math.hypot(dx,dy)||1,tx=dx/d,ty=dy/d,ll=4+L*.14*Math.sin(Math.PI*Math.min(1,u*1.05));
    for(const sd of [-1,1]){const nx=-ty*sd,ny=tx*sd,ex=p.x+(nx*.8+tx*.6)*ll,ey=p.y+(ny*.8+ty*.6)*ll+ll*.25*droop;
     ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.lineTo(ex,ey);ctx.stroke();
     if(c.kd>.15){ctx.strokeStyle=`rgba(214,120,30,${Math.min(1,c.kd*1.3)})`;ctx.beginPath();ctx.moveTo((p.x+ex)/2,(p.y+ey)/2);ctx.lineTo(ex,ey);ctx.stroke();ctx.strokeStyle=c.fill}}}
   ctx.strokeStyle=dead?'#5e4630':'#557a2c';ctx.lineWidth=2.6;ctx.beginPath();ctx.moveTo(b0.x,b0.y);ctx.quadraticCurveTo(c1.x,c1.y,e1.x,e1.y);ctx.stroke();ctx.lineCap='butt'}
  if(!dead){ctx.strokeStyle='#8cc063';ctx.lineWidth=3.5;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(CX,G-8);ctx.lineTo(CX+sway,G-8-(G-top)*.55);ctx.stroke();ctx.lineCap='butt'}
  return}
 if(cr=='chilli'){
  // a chilli plant forks into two branches; flowers come at the forks, then fruits that hang and ripen from green to red
  stem(dead?'#6e5230':'#4f8a35',3.5+P.bio*.05,.5);
  const fk=pt(.5),spread=22+P.bio*.55,br=[{x:q.x-spread,y:q.y+14},{x:q.x+spread*.9,y:q.y+4}];
  const bp=(B,u)=>{const cx=fk.x+(B.x-fk.x)*.15,cy=(fk.y+B.y)/2;return{x:(1-u)**2*fk.x+2*(1-u)*u*cx+u*u*B.x,y:(1-u)**2*fk.y+2*(1-u)*u*cy+u*u*B.y}};
  ctx.strokeStyle=dead?'#6e5230':'#4f8a35';ctx.lineWidth=2.5+P.bio*.03;ctx.lineCap='round';
  for(const B of br){ctx.beginPath();ctx.moveTo(fk.x,fk.y);for(let u=.1;u<=1.001;u+=.1){const p=bp(B,u);ctx.lineTo(p.x,p.y)}ctx.stroke()}ctx.lineCap='butt';
  const len0=14+P.bio*.5,lv0=[];
  for(const s1 of [.2,.38]){const p=pt(s1);lv0.push([p,s1<.3?-1:1,1,len0*.9])}
  const nb=1+Math.floor(P.bio/14);br.forEach((B,bi)=>{for(let k=0;k<nb;k++){const u=(k+1)/(nb+1),p=bp(B,u);lv0.push([p,(k+bi)%2?1:-1,.85-u*.7,len0*(1-u*.25)])}});
  for(const [p,side,age,len] of lv0){ctx.save();ctx.translate(p.x,p.y);ctx.rotate(ang(side));leaf(len,.42,col(age));ctx.restore()}
  if(P.bio>40&&!dead){ctx.fillStyle='#fbfbf4';const nfl=P.bio>55?1:2;for(const B of br){const p=bp(B,.5);for(let k=0;k<nfl;k++){const x=p.x+(k?8:-2),y=p.y+9;
   for(let a=0;a<5;a++){ctx.beginPath();ctx.ellipse(x+Math.cos(a*1.257)*3,y+Math.sin(a*1.257)*3,2.6,1.6,a*1.257,0,7);ctx.fill()}}}}
  if(P.bio>55){const ripe=P.bio>78,L=10+(P.bio-55)*.45;
   br.forEach((B,bi)=>{for(const u of bi?[.4,.75]:[.55]){const p=bp(B,u),x=p.x+(bi?5:-5);
    ctx.strokeStyle='#3f7a2a';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.lineTo(x,p.y+6);ctx.stroke();
    ctx.fillStyle=dead?'#7a5a3a':ripe?'#d23a2a':'#4f9a36';ctx.beginPath();ctx.moveTo(x-3.2,p.y+6);ctx.quadraticCurveTo(x-4,p.y+6+L*.6,x+(bi?2:-2),p.y+6+L);ctx.quadraticCurveTo(x+4,p.y+6+L*.5,x+3.2,p.y+6);ctx.closePath();ctx.fill();
    ctx.fillStyle='#3f7a2a';ctx.beginPath();ctx.ellipse(x,p.y+6,3.6,2,0,0,7);ctx.fill()}})}
  for(const B of br){ctx.fillStyle=dead?'#6e5230':'#4f9a36';ctx.beginPath();ctx.arc(B.x,B.y,3,0,7);ctx.fill()}
 }else if(cr=='durian'){
  // a durian seedling: a straight woody stem with narrow leaves held out flat, dark green above and coppery below
  stem(dead?'#5e4630':'#6b4a2a',4+P.bio*.07);
  const nl=2+Math.floor(P.bio/7);
  for(let i=0;i<nl;i++){const s1=(i+1)/(nl+1)*.97,p=pt(s1),side=i%2?1:-1,age=1-i/nl,len=(18+P.bio*.72)*(.55+.45*Math.min(1,(nl-i)/3))*(1-s1*.25);
   ctx.save();ctx.translate(p.x,p.y);ctx.rotate(side>0?(.18+droop*.9):(Math.PI-.18-droop*.9));
   ctx.strokeStyle=dead?'#5e4630':'#6b5a2a';ctx.lineWidth=1.8;ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(5,0);ctx.stroke();ctx.translate(5,0);
   leaf(len,.24,col(age),true);ctx.restore()}
  ctx.fillStyle=dead?'#6e5230':'#b8864a';ctx.beginPath();ctx.ellipse(q.x,q.y-2,2.6,5,0,0,7);ctx.fill();
 }else{
  // a legume such as long bean: leaves of three leaflets on a stalk, lilac pea flowers, then long thin pods
  stem(dead?'#6e5230':'#3c7a2a',4+P.bio*.06);
  const nl=2+Math.floor(P.bio/10);
  for(let i=0;i<nl;i++){const s1=(i+1)/(nl+1)*.95,p=pt(s1),side=i%2?1:-1,age=1-i/nl,len=(24+P.bio*.75)*(.55+.45*Math.min(1,(nl-i)/3))*(1-s1*.3),c=col(age);
   ctx.save();ctx.translate(p.x,p.y);ctx.rotate(ang(side));
   ctx.strokeStyle=dead?'#6e5230':'#4b8a33';ctx.lineWidth=1.8;ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(len*.42,0);ctx.stroke();
   ctx.translate(len*.28,0);for(const r of [-1,1]){ctx.save();ctx.rotate(r);leaf(len*.46,.44,c);ctx.restore()}
   ctx.translate(len*.14,0);leaf(len*.56,.44,c);ctx.restore()}
  if(P.bio>82){const L=18+(P.bio-82)*4;ctx.strokeStyle=dead?'#7a6a4a':'#5f9e3a';ctx.lineWidth=3;ctx.lineCap='round';
   for(const [s1,sd] of [[.5,-1],[.68,1]]){const p=pt(s1);for(const o of [0,5]){ctx.beginPath();ctx.moveTo(p.x+sd*o*.4,p.y);ctx.quadraticCurveTo(p.x+sd*(12+o),p.y+L*.5,p.x+sd*(5+o),p.y+L);ctx.stroke()}}ctx.lineCap='butt'}
  if(P.bio>65){const r=4+(P.bio-65)*.12;ctx.fillStyle=dead?'#8a7a6a':'#c3aef0';ctx.beginPath();ctx.ellipse(q.x,q.y-r*.5,r*1.2,r,0,0,7);ctx.fill();
   ctx.fillStyle=dead?'#7a6a5a':'#8f72d6';ctx.beginPath();ctx.ellipse(q.x+r*.55,q.y+r*.35,r*.75,r*.5,.5,0,7);ctx.fill();ctx.beginPath();ctx.ellipse(q.x-r*.55,q.y+r*.35,r*.75,r*.5,-.5,0,7);ctx.fill()}
  else{ctx.fillStyle='#4f9a36';ctx.beginPath();ctx.arc(q.x,q.y,4,0,7);ctx.fill()}
 }
 // aphids crowd onto the soft, lush shoot tips of a plant fed too much nitrogen
 {const ap=cl((soilN-85)/35);if(ap>.1){const na=Math.round(5+ap*16),az=px*.9;
  for(let k=0;k<na;k++){const s1=.72+.28*((k*.618)%1),p=pt(s1),o=(k%2?1:-1)*(2+((k*2.3)%1)*5);
   ctx.save();ctx.translate(p.x+o,p.y+((k*1.7)%1)*4-2);ctx.rotate(k);ctx.scale(az,az);ctx.fillStyle='#a6d64e';ctx.strokeStyle='#24360c';ctx.lineWidth=.8;
   ctx.beginPath();ctx.ellipse(0,0,2.6,1.8,0,0,7);ctx.fill();ctx.stroke();ctx.restore()}}}
}
function drawSeed(){
 const on=bridge&&S.myco&&lv.myco>.25;
 if(on){ctx.strokeStyle='rgba(165,210,255,.8)';ctx.lineWidth=1.3;for(const o of [-4,0,4]){ctx.beginPath();bridge.forEach((q,i)=>i?ctx.lineTo(q.x,q.y+o):ctx.moveTo(q.x,q.y+o));ctx.stroke()}}
 ctx.strokeStyle='#8a6a48';ctx.lineWidth=2.5;ctx.beginPath();ctx.moveTo(SX,G);ctx.lineTo(SX,G+60);ctx.moveTo(SX,G+25);ctx.lineTo(SX-14,G+45);ctx.moveTo(SX,G+30);ctx.lineTo(SX+12,G+52);ctx.stroke();
 ctx.strokeStyle='#4b8a33';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(SX,G);ctx.lineTo(SX,G-32);ctx.stroke();
 ctx.fillStyle='#6aa84f';for(const sd of [-1,1]){ctx.beginPath();ctx.ellipse(SX+sd*9,G-30,10,4.5,sd*.4,0,7);ctx.fill()}
}
/* Labels are kept at 15 px or more on screen, so on a phone each one is large next to the picture.
   They are placed in order of importance; one that would overlap a placed label moves up or down
   to a free spot, and is left out when there is no room. */
let LQ=[];
function label(x,y,txt,ax,ay){LQ.push([x,y,txt,ax,ay])}
function placeLabels(){
 const fs=Math.max(15,14*W/cv.clientWidth),hh=fs*1.5,gap=6,done=[];
 ctx.font=`600 ${fs}px system-ui,-apple-system,"Segoe UI",Roboto,"Noto Sans","PingFang SC","Microsoft YaHei",sans-serif`;
 const hit=(a)=>done.some(b=>a.x<b.x+b.w+gap&&b.x<a.x+a.w+gap&&a.y<b.y+b.h+gap&&b.y<a.y+a.h+gap);
 for(const [x0,y0,txt,ax,ay] of LQ){
  const w=ctx.measureText(txt).width+fs*.8,x=cl(x0,4,W-w-4);let box=null;
  for(const k of [0,1,-1,2,-2,3,-3]){const y=y0+k*(hh+gap);if(y<4||y>H-hh-4)continue;const b={x,y,w,h:hh};if(!hit(b)){box=b;break}}
  if(box)done.push(Object.assign(box,{txt,ax,ay}));
 }
 // every leader line first, then the boxes, so no line runs across another label
 ctx.strokeStyle='rgba(255,255,255,.7)';ctx.lineWidth=Math.max(1,fs/15);
 for(const b of done){ctx.beginPath();ctx.moveTo(b.ax,b.ay);ctx.lineTo(cl(b.ax,b.x,b.x+b.w),b.y+hh/2);ctx.stroke()}
 for(const b of done){ctx.fillStyle='rgba(20,12,6,.82)';ctx.beginPath();ctx.roundRect(b.x,b.y,b.w,hh,6);ctx.fill();ctx.fillStyle='#fff';ctx.fillText(b.txt,b.x+fs*.4,b.y+fs*1.08)}
 LQ=[];
}
function drawLabels(){
 const top=stemTop();
 if(wlF()>.2)label(20,H-60,tt('Waterlogged: no air in the pores'),60,H-20);
 if(pondW>=3)label(CX+170,G-70,tt('Water standing on the surface'),CX+240,G-4);
 if(lv.path>.15){const n=nodes[LES[0]];label(n.x-170,n.y+30,tt('Root rot lesion'),n.x,n.y)}
 label(CX+90,top+50,tt('Leaves make sugar'),CX+30,top+60);
 label(CX-300,top+10,cropLabel(),CX-6,top+40);
 let tip=null;for(const i of visN){const n=nodes[i];if(!kids[i]&&(!tip||n.y>tip.y))tip=n}
 if(tip)label(tip.x+14,Math.min(H-30,tip.y+8),tt('Root tip and hairs'),tip.x,tip.y);
 if(visH.length){const h=visH[visH.length-1],q=h.pts[(h.dl||h.len)-1];label(q.x+16,q.y+14,tt('Fungal hyphae'),q.x,q.y)}
 if(visNod.length){const n=nodes[visNod[0]];label(n.x-150,n.y-40,tt('Rhizobia nodule'),n.x,n.y)}
 if(visB.length){const b=visB[Math.min(3,visB.length-1)];label(b.x+20,b.y+26,tt('Bacteria'),b.x,b.y)}
 if(bridge&&S.myco&&lv.myco>.25){const q=bridge[8];label(q.x-40,q.y+40,tt('Shared fungal network (debated)'),q.x,q.y)}
 if(S.om>.15)label(700,G+16,tt('Organic matter'),760,G+40);
 label(SX-110,G-90,tt('Neighbour seedling'),SX,G-30);
 placeLabels();
}
function drawHL(){
 ctx.strokeStyle='#ffe14d';ctx.lineWidth=3;
 const ring=(x,y,r)=>{ctx.beginPath();ctx.arc(x,y,r,0,7);ctx.stroke()};
 const k=hl.k;
 if(k=='hypha')visH.slice(0,8).forEach(h=>{const q=h.pts[h.len-1];ring(q.x,q.y,12)});
 if(k=='nodule')visNod.forEach(n=>ring(nodes[n].x,nodes[n].y,13));
 if(k=='bact')visB.slice(0,10).forEach(b=>ring(b.x,b.y,11));
 if(k=='root')visN.filter(i=>!kids[i]).forEach(i=>ring(nodes[i].x,nodes[i].y,13));
}

// ---------- click to inspect ----------
cv.addEventListener('click',e=>{
 const r=cv.getBoundingClientRect(),x=(e.clientX-r.left)/r.width*W,y=(e.clientY-r.top)/r.height*H;
 let best=null,bd=1e9;
 const test=(k,px,py,bias=0)=>{const d=Math.hypot(px-x,py-y)-bias;if(d<bd){bd=d;best=k}};
 if(y<G){
  if(x>SX-45)return show('cmn');
  if(Math.hypot(x-110,y-80)<70)return show('sun');
  if(Math.abs(x-CX)<90&&y>stemTop()-20)return show('leaf');
  return show('sun');
 }
 parts.forEach(p=>{if(!p.s||p.t=='S')test(p.t,p.x,p.y,2)});
 visNod.forEach(n=>test('nodule',nodes[n].x,nodes[n].y,4));
 visB.forEach(b=>test('bact',b.x,b.y,2));
 visH.forEach(h=>{for(let j=1;j<h.len;j+=2)test('hypha',h.pts[j].x,h.pts[j].y)});
 visN.forEach(i=>test('root',nodes[i].x,nodes[i].y,2));
 LES.slice(0,Math.round(lv.path*LES.length)).forEach(i=>test('path',nodes[i].x,nodes[i].y,6));
 if(bridge&&S.myco&&lv.myco>.25)bridge.forEach(q=>test('cmn',q.x,q.y,2));
 if(x>SX-30&&y<G+70)best='cmn',bd=0;
 if(bd>26)best=S.om>.1?'om':'root';
 show(best);
});
function show(k){
 const [h,p]=INFO[k];$('#inspect').innerHTML=`<h3></h3><p></p>`;
 $('#inspect h3').textContent=h;$('#inspect p').textContent=p;
 const zm={root:'hair',hypha:'arb',nodule:'nod',bact:'tip',path:'tip',A:'agg',N:'agg',om:'agg'}[k];
 if(zm){const b=document.createElement('button');b.textContent=tt('Zoom in under the microscope');b.className='zoom';b.onclick=()=>openMicro(zm);$('#inspect').append(b)}
 hl={k,until:performance.now()+2500};
}
