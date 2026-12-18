/* js/microscope.js: the microscope's seven 2D scenes, their 3D views (three.js from vendor/, loaded on demand) and
   pinch-zoom. Drawing only: it never changes the simulation. */
// ---------- microscope ----------
const mcv=$('#mcv'),mx=mcv.getContext('2d'),MW=1000,MH=600;
let mScene='hair',m3on=false,mVis=false,mp=[];
const avail=t=>cl((t=='N'?soilN:t=='P'?soilP:soilK)/70,.15,1.6);
const COL={A:'#22b8a0',N:'#b57cff',P:'#ff8a1f',K:'#ff4d6d',H:'#5a6b7d',S:'#ffd23f',N2:'#5fa8ff',O:'#ff6b6b',U:'#1f4e8c'};
const MTX={
 hair:{h:tt('Root hair: ions crossing a membrane'),sc:tt('One cell, about 0.01 mm wide; ions and pumps enlarged'),
  p:tt('A root hair is a single cell pushed out from the root surface. Nutrients enter as dissolved ions, and the cell spends energy to pull them in, often against the concentration gradient.'),
  li:[['H',tt('Proton pumps burn ATP to push H⁺ out, charging the membrane like a battery.')],['K',tt('K⁺ flows in through channels, drawn by the negative charge inside.')],['N',tt('Nitrate rides in together with H⁺ through symporters.')],['P',tt('Phosphate uses symporters too, but only once it reaches the hair: it barely moves in soil.')]]},
 arb:{h:tt('Arbuscule: a fungus inside a root cell'),sc:tt('One cortex cell, about 0.05 mm across; nutrients enlarged'),
  p:tt('The fungal thread pushes through the cell wall and branches into a tiny tree, the arbuscule. It never breaks the plant\'s membrane, which wraps every branch and makes a huge surface for trade. Each arbuscule lives only days to a couple of weeks, then collapses and a new one forms.'),
  li:[['P',tt('Phosphate gathered far out in the soil is released to the plant across the wrapped membrane.')],['S',tt('Sugar and fatty acids flow the other way: the fungus cannot make its own fats.')],['K',tt('Some potassium and water also come in through the fungus.')]]},
 nod:{h:tt('Nodule: a nitrogen factory'),sc:tt('Whole nodule, 2 to 3 mm across; cells and bacteria enlarged'),
  p:tt('The pink centre is packed with infected cells, each holding thousands of rhizobia changed into bacteroids. Leghaemoglobin, a plant protein related to our haemoglobin, makes it pink: it holds oxygen at a low level, because nitrogenase is destroyed by oxygen.'),
  li:[['N2',tt('Nitrogen gas diffuses in from the soil air.')],['A',tt('Bacteroids turn it into ammonium inside the infected cells.')],['U',tt('Plant cells turn the ammonium into amino acids and ureides, which the vascular bundles carry to the rest of the plant.')],['S',tt('The plant pays in carbon: sugar from the leaves, turned into malate before it reaches the bacteroids.')],['O',tt('An oxygen barrier in the outer layer keeps most oxygen out.')]]}
};
// route swatches for the cross-section legend, drawn like the guide lines in the scene
const RSW={R1:'<path d="M1 6h22" stroke="rgba(40,90,120,.9)" stroke-width="3" stroke-dasharray="5 3"/>',R2:'<path d="M2 6h20" stroke="rgba(60,110,40,.95)" stroke-width="3.5" stroke-linecap="round" stroke-dasharray="0.1 5"/>',R3:'<circle cx="12" cy="6" r="4.5" fill="#fbeef2" stroke="#b0306a" stroke-width="2.5"/>'};
function mtext(){
 const d=MTX[mScene];$('#mh').textContent=d.h;$('#msc').textContent=d.sc;$('#mp').textContent=d.p;
 $('#mul').innerHTML=d.li.map(([c])=>RSW[c]?`<li><svg class="rsw" viewBox="0 0 24 12" aria-hidden="true">${RSW[c]}</svg><span></span></li>`:`<li><i style="background:${COL[c]}"></i><span></span></li>`).join('');
 $('#mul').querySelectorAll('span').forEach((e,i)=>e.textContent=d.li[i][1]);
 document.querySelectorAll('[data-m]').forEach(b=>b.classList.toggle('on',b.dataset.m==mScene));
 mlive();mguide();
}
function mlive(){
 let t;
 if(mScene=='hair')t=tt('In the simulation now: {a} nitrate, {d} ammonium, {b} phosphate and {c} potassium parcels in the soil set how busy these transporters are.',{a:soilN-soilA,d:soilA,b:soilP,c:soilK});
 else if(mScene=='arb')t=S.myco?tt('In the simulation now: the fungus is at {a}% strength.',{a:Math.round(lv.myco*100)}):tt('Mycorrhizal fungi are switched off in the simulation, so the arbuscule has collapsed.');
 else if(mScene=='xs'){const n=routes.Nsoil+routes.Nfix+routes.Nfun+routes.Proot+routes.Pfun+routes.Kroot+routes.Kfun+routes.Wroot+routes.Wfun;t=tt('So far the plant has absorbed {a} parcels of water and nutrients, and every one crossed a living membrane at the endodermis.',{a:n})}
 else if(mScene=='tip')t=S.path?(lv.bact>.3||lv.myco>.4?tt('Root rot spores are swimming in, but protective bacteria ({a}% strength) intercept many of them.',{a:Math.round(lv.bact*100)}):tt('Root rot spores are swimming in and few bacteria guard the tip. Switch soil bacteria on in the simulation.')):tt('No root rot in the simulation: only the odd stray spore drifts past. Switch the pathogen on to see the defence.');
else if(mScene=='cec')t=tt('Soil pH in the simulation is {a}. ',{a:S.ph.toFixed(1)})+(S.ph<5.5?tt('That is acid, like the right side: H⁺ and aluminium hold many places, so nutrients wash away.'):S.ph<6?tt('That is between the two sides.'):tt('That is like the left side: the particles hold plenty of calcium, magnesium and potassium.'))+(S.om<.35?tt(' Organic matter is low, so the soil has few places to hold nutrients.'):'');
 else if(mScene=='agg')t=tt('Soil pH {a} at {b} °C: nitrifiers are working at {c}%. ',{a:S.ph.toFixed(1),b:S.temp,c:Math.round(phN()*Math.min(1,mtF())*100)})+(wlF()>.3?tt('The soil is waterlogged, so the oxygen-free core is large and denitrification is strong.'):(coreR()>1?tt('Most pores hold air, so the oxygen-free core is small.'):tt('The soil is dry, so the crumb has no oxygen-free core.')));
 else t=S.crop!='legume'?tt('This crop grows no nodules: only legumes such as long bean and groundnut do. Pick Legume to see the nodule at work.'):S.rhiz?tt('In the simulation now: nodules are at {a}% strength.',{a:Math.round(lv.rhiz*100)})+(soilN>90?tt(' Soil nitrogen (nitrate and ammonium) is high, so the plant is cutting back on them.'):''):tt('Rhizobia are switched off in the simulation, so the nodule is idle.');
 $('#mlive').textContent=t;
}
function openMicro(k){mScene=k;mp=[];mvReset();mtext();if(m3on&&window.THREE)build3();$('#micro').scrollIntoView({behavior:reduce?'auto':'smooth'})}
document.querySelectorAll('[data-m]').forEach(b=>b.onclick=()=>{mScene=b.dataset.m;mp=[];mvReset();mtext();if(m3on&&window.THREE)build3()});
const mio=new IntersectionObserver(e=>{mVis=e[0].isIntersecting});mio.observe($('#micro'));
function mresize(){const w=mcv.clientWidth,dpr=Math.min(2,devicePixelRatio||1);mcv.width=Math.round(w*dpr);mcv.height=Math.round(w*MH/MW*dpr)}
const mro=new ResizeObserver(()=>{mresize();dirty=true});mro.observe(mcv);

// path following shared by 2D scenes
function follow(p,v){
 while(v>0&&p.j<p.path.length){const q=p.path[p.j],dx=q.x-p.x,dy=q.y-p.y,d=Math.hypot(dx,dy);if(d<=v){p.x=q.x;p.y=q.y;p.j++;v-=d}else{p.x+=dx/d*v;p.y+=dy/d*v;v=0}}
 return p.j>=p.path.length;
}
function mshape(p){
 const c=COL[p.t];mx.fillStyle=c;const x=p.x,y=p.y;mx.beginPath();
 if(p.t=='N'){mx.moveTo(x,y-7);mx.lineTo(x+7,y);mx.lineTo(x,y+7);mx.lineTo(x-7,y)}
 else if(p.t=='K'){mx.moveTo(x,y-7);mx.lineTo(x+7,y+5);mx.lineTo(x-7,y+5)}
 else if(p.t=='S'){mx.rect(x-5,y-5,10,10)}
 else if(p.t=='N2'){mx.arc(x-4,y,5,0,7);mx.arc(x+4,y,5,0,7)}
 else if(p.t=='A'){mx.roundRect(x-6,y-6,12,12,3)}
 else if(p.t=='U'){for(let a=0;a<6;a++){const an=a*Math.PI/3;a?mx.lineTo(x+Math.cos(an)*7.5,y+Math.sin(an)*7.5):mx.moveTo(x+Math.cos(an)*7.5,y+Math.sin(an)*7.5)}mx.closePath()}
 else mx.arc(x,y,p.t=='H'?5.5:p.t=='O'?4:6,0,7);
 mx.fill();
 if(p.t=='H'){mx.strokeStyle='#fff';mx.lineWidth=1.6;mx.beginPath();mx.moveTo(x-3,y);mx.lineTo(x+3,y);mx.moveTo(x,y-3);mx.lineTo(x,y+3);mx.stroke()}
}
function mlabel(x,y,txt,ax,ay){
 const z=MV.z,fs=Math.max(15,13*MW/mcv.clientWidth)/z;mx.font=`600 ${fs}px system-ui,-apple-system,"Segoe UI",Roboto,"Noto Sans","PingFang SC","Microsoft YaHei",sans-serif`;
 const w=mx.measureText(txt).width+fs*.8,hh=fs*1.5,vx=MV.cx-MW/2/z,vy=MV.cy-MH/2/z;
 x=vx+x/z;y=vy+y/z; // keep the label's place on screen, so it stays put while zooming
 x=cl(x,vx+30/z,vx+MW/z-w-30/z);y=cl(y,vy+20/z,vy+MH/z-hh-20/z);
 mx.strokeStyle='rgba(20,30,28,.6)';mx.lineWidth=1.5/z;mx.beginPath();mx.moveTo(ax,ay);mx.lineTo(x+w/2,y+hh/2);mx.stroke();
 mx.fillStyle='rgba(15,29,28,.85)';mx.beginPath();mx.roundRect(x,y,w,hh,6/z);mx.fill();
 mx.fillStyle='#fff';mx.fillText(txt,x+fs*.4,y+fs*1.08);
}
const showLabels=()=>mcv.clientWidth*MV.z>=520;

// ----- 2D root hair -----
const HA=300,HR=52;
const TRS=[];[110,230,350,470,590,710].forEach((x,i)=>{TRS.push({x,y:HA-HR,s:-1,t:['H','K','N','P','H','K'][i]});TRS.push({x:x+60,y:HA+HR,s:1,t:['P','N','H','K','N','P'][i]})});
const ACC={K:['K'],N:['N','H'],P:['P','H'],H:[]};
const BLOB=[[150,95,80,42],[480,525,95,45],[820,105,85,48],[250,545,65,35],[880,500,75,42],[620,70,60,30]];
const CLAYK=BLOB.flatMap(([x,y,rx,ry],i)=>[0,1,2,3,4].map(k=>{const a=k*1.25+i;return{x:x+Math.cos(a)*rx,y:y+Math.sin(a)*ry}}));
function hairStep(){
 for(const t of ['N','P','K'])if(drnd()<.045*avail(t)){
  let x,y;do{x=drnd()*MW;y=drnd()*MH}while(Math.abs(y-HA)<HR+30&&x<860);
  mp.push({t,x,y,s:0,age:0});
 }
 if(drnd()<.02*avail('K')){const c=CLAYK[Math.floor(drnd()*CLAYK.length)];mp.push({t:'K',x:c.x,y:c.y,s:0,age:0})}
 for(const tr of TRS)if(tr.t=='H'&&drnd()<.025)mp.push({t:'H',x:tr.x,y:HA+tr.s*(HR-14),s:2,j:0,path:[{x:tr.x,y:tr.y+tr.s*20},{x:tr.x+(drnd()-.5)*80,y:tr.y+tr.s*(60+drnd()*60)}]});
 for(let k=mp.length-1;k>=0;k--){
  const p=mp[k];
  if(p.s==1){if(follow(p,3))mp.splice(k,1);continue}
  if(p.s==2){if(follow(p,2)){p.s=0;p.age=0}continue}
  p.age++;p.x+=(drnd()-.5)*2.4;p.y+=(drnd()-.5)*2.4;
  if(p.age>1400||p.x<-10||p.x>MW+10||p.y<-10||p.y>MH+10){mp.splice(k,1);continue}
  if(Math.abs(p.y-HA)<HR+12&&p.x<850)p.y+=p.y<HA?-2:2;
  let best=null,bd=150;
  for(const tr of TRS){if(!ACC[tr.t].includes(p.t))continue;const d=Math.hypot(tr.x-p.x,tr.y+tr.s*16-p.y);if(d<bd){bd=d;best=tr}}
  if(best){const mxp=best.x,myp=best.y+best.s*16;p.x+=(mxp-p.x)/bd*.7;p.y+=(myp-p.y)/bd*.7;
   if(bd<10){p.s=1;p.j=0;p.path=[{x:best.x,y:best.y+best.s*16},{x:best.x,y:HA+best.s*(HR-16)},{x:best.x-60,y:HA+best.s*(8+drnd()*24)},{x:-30,y:HA+(drnd()-.5)*50}]}}
 }
}
function hairDraw(){
 mx.fillStyle='#d7ebe6';mx.fillRect(0,0,MW,MH);
 BLOB.forEach(([x,y,rx,ry])=>{mx.fillStyle='rgba(120,190,220,.35)';mx.beginPath();mx.ellipse(x,y,rx+14,ry+12,0,0,7);mx.fill();
  mx.fillStyle='#8a6a48';mx.beginPath();mx.ellipse(x,y,rx,ry,0,0,7);mx.fill();mx.fillStyle='#a3825d';mx.beginPath();mx.ellipse(x-rx*.2,y-ry*.25,rx*.6,ry*.45,0,0,7);mx.fill()});
 CLAYK.forEach(c=>mshape({t:'K',x:c.x,y:c.y}));
 const tube=(r,fill,stroke,lw)=>{mx.beginPath();mx.moveTo(-20,HA-r);mx.lineTo(840,HA-r);mx.arc(840,HA,r,-Math.PI/2,Math.PI/2);mx.lineTo(-20,HA+r);mx.closePath();mx.fillStyle=fill;mx.fill();mx.strokeStyle=stroke;mx.lineWidth=lw;mx.stroke()};
 tube(HR+12,'#f1efd6','#bdb17f',3);tube(HR,'#e4f1cc','#4f9a36',3);
 mx.fillStyle='#f6fbf1';mx.beginPath();mx.roundRect(0,HA-24,700,48,24);mx.fill();
 mx.fillStyle='#c9b4dc';mx.beginPath();mx.arc(790,HA,24,0,7);mx.fill();mx.fillStyle='#9b7fb8';mx.beginPath();mx.arc(794,HA-4,7,0,7);mx.fill();
 for(const tr of TRS){mx.fillStyle=COL[tr.t];mx.strokeStyle='rgba(0,0,0,.35)';mx.lineWidth=1.5;mx.beginPath();mx.roundRect(tr.x-10,tr.y-17,20,34,5);mx.fill();mx.stroke();
  mx.fillStyle='rgba(0,0,0,.25)';mx.fillRect(tr.x-2,tr.y-15,4,30)}
 mp.forEach(mshape);
 if(showLabels()){
  const T0=TRS;mlabel(40,175,tt('Proton pump pushes H⁺ out'),T0[0].x,T0[0].y-17);
  mlabel(250,205,'K⁺ channel',T0[2].x,T0[2].y-17);
  mlabel(380,160,tt('Nitrate + H⁺ symporter'),T0[4].x,T0[4].y-17);
  mlabel(600,205,tt('Phosphate + H⁺ symporter'),T0[6].x,T0[6].y-17);
  mlabel(560,430,tt('Cell membrane'),520,HA+HR);mlabel(150,430,tt('Cell wall'),120,HA+HR+12);
  mlabel(300,HA-14,tt('Vacuole'),300,HA);mlabel(860,240,tt('Nucleus'),790,HA-24);
  mlabel(30,30,tt('Clay clump: holds K⁺'),150,60);mlabel(660,555,tt('Water film'),590,520);
 }
}

// ----- 2D arbuscule -----
const CB={x:230,y:70,w:660,h:460};
const AB=[{x:-20,y:300,p:-1,d:0},{x:150,y:300,p:0,d:0},{x:CB.x+8,y:300,p:1,d:0},{x:330,y:300,p:2,d:0}];
(function abr(pi,ang,len,d){if(d>6)return;const n=AB[pi];const x=cl(n.x+Math.cos(ang)*len,CB.x+26,CB.x+CB.w-26),y=cl(n.y+Math.sin(ang)*len,CB.y+26,CB.y+CB.h-26);AB.push({x,y,p:pi,d});const i=AB.length-1;const sp=(d==1?1.05:.5)+drnd()*.25;abr(i,ang-sp,len*.74,d+1);abr(i,ang+sp,len*.74,d+1)})(3,0,125,1);
const ABK=AB.map(()=>0);AB.forEach(n=>{if(n.p>=0)ABK[n.p]++});
const ABT=AB.map((n,i)=>i).filter(i=>!ABK[i]);
function abChain(i){const a=[];while(i>=0){a.push({x:AB[i].x,y:AB[i].y});i=AB[i].p}return a.reverse()}
function arbStep(){
 const k=S.myco?lv.myco:0;
 if(drnd()<.1*k){const tp=ABT[Math.floor(drnd()*ABT.length)];mp.push({t:'P',x:-20,y:300,j:0,path:abChain(tp).concat([{x:AB[tp].x+(drnd()-.5)*30,y:AB[tp].y+(drnd()-.5)*30},{x:MW+20,y:120+drnd()*360}])})}
 if(drnd()<.03*k){const tp=ABT[Math.floor(drnd()*ABT.length)];mp.push({t:'K',x:-20,y:300,j:0,path:abChain(tp).concat([{x:MW+20,y:120+drnd()*360}])})}
 if(drnd()<.08*k){const tp=ABT[Math.floor(drnd()*ABT.length)],y=120+drnd()*360;mp.push({t:'S',x:MW+20,y,j:0,path:[{x:AB[tp].x+(drnd()-.5)*24,y:AB[tp].y+(drnd()-.5)*24}].concat(abChain(tp).reverse())})}
 for(let i=mp.length-1;i>=0;i--)if(follow(mp[i],2.6))mp.splice(i,1);
}
function arbDraw(){
 mx.fillStyle='#c9b98c';mx.fillRect(0,0,MW,MH);
 const cellR=(x,y,w,h)=>{mx.fillStyle='#e7f0d6';mx.beginPath();mx.roundRect(x,y,w,h,40);mx.fill()};
 cellR(-40,20,230,262);cellR(-40,318,230,262);cellR(CB.x+CB.w+18,20,200,560);
 mx.fillStyle='#eef5df';mx.beginPath();mx.roundRect(CB.x,CB.y,CB.w,CB.h,50);mx.fill();
 mx.strokeStyle='#b3a173';mx.lineWidth=10;mx.stroke();
 mx.fillStyle='#d3c3e2';mx.beginPath();mx.arc(800,150,42,0,7);mx.fill();mx.fillStyle='#a58cc0';mx.beginPath();mx.arc(808,144,12,0,7);mx.fill();
 const k=S.myco?lv.myco:0;mx.globalAlpha=.2+.8*Math.min(1,k*1.4);
 mx.lineCap='round';
 for(const pass of [0,1])AB.forEach((n,i)=>{if(n.p<0)return;const q=AB[n.p],w=Math.max(6,40-n.d*6.5); // trunk about 3 µm, finest branches under 1 µm
  if(pass==0){if(i<3)return;mx.strokeStyle='#5aa04a';mx.lineWidth=w+5}else{mx.strokeStyle='#fbf3dc';mx.lineWidth=w}
  mx.beginPath();mx.moveTo(q.x,q.y);mx.lineTo(n.x,n.y);mx.stroke()});
 mx.globalAlpha=1;
 mp.forEach(mshape);
 if(showLabels()){
  mlabel(20,330,tt('Fungal hypha from the soil'),90,300);mlabel(250,30,tt('Plant cell wall'),CB.x+60,CB.y);
  mlabel(470,555,tt('Arbuscule: fungal tree in the cell'),AB[ABT[5]].x,AB[ABT[5]].y);
  mlabel(560,30,tt('Plant membrane wraps every branch'),AB[ABT[ABT.length-3]].x,AB[ABT[ABT.length-3]].y);
  mlabel(860,210,tt('Nucleus'),800,190);
 }
}

// ----- 2D nodule -----
const NCx=600,NCy=300,NR=255;
const VBs=[0,1,2,3,4,5].map(i=>{const a=-Math.PI*.75+i*Math.PI*1.5/5;return{a,x:NCx+Math.cos(a)*228,y:NCy+Math.sin(a)*228}});
const NCELLS=[];for(let y=NCy-190;y<=NCy+190;y+=44)for(let x=NCx-200+((y-NCy)/44%2?22:0);x<=NCx+200;x+=46){if(Math.hypot(x-NCx,y-NCy)<180){const inf=drnd()<.75;NCELLS.push({x,y,inf,rods:inf?[...Array(11)].map(()=>({x:(drnd()-.5)*26,y:(drnd()-.5)*26,a:drnd()*3})):[]})}}
const INF=NCELLS.filter(c=>c.inf);
function toRoot(vb){const pts=[];let a=vb.a;const end=a<0?-Math.PI:Math.PI;for(let s=0;s<=12;s++){const aa=a+(end-a)*s/12;pts.push({x:NCx+Math.cos(aa)*228,y:NCy+Math.sin(aa)*228})}return pts.concat([{x:300,y:NCy},{x:-30,y:NCy}])}
function nodStep(){
 const k=S.rhiz?lv.rhiz:0;
 if(drnd()<.1*k){const a=drnd()*6.28,c=INF[Math.floor(drnd()*INF.length)];mp.push({t:'N2',x:NCx+Math.cos(a)*420,y:NCy+Math.sin(a)*420,j:0,path:[{x:NCx+Math.cos(a)*205,y:NCy+Math.sin(a)*205},{x:c.x,y:c.y}],c})}
 if(drnd()<.04*k){const vb=VBs[Math.floor(drnd()*VBs.length)],c=INF[Math.floor(drnd()*INF.length)];mp.push({t:'S',x:-30,y:NCy,j:0,path:toRoot(vb).reverse().concat([{x:c.x,y:c.y}])})}
 if(drnd()<.04){const a=drnd()*6.28;mp.push({t:'O',x:NCx+Math.cos(a)*420,y:NCy+Math.sin(a)*420,j:0,path:[{x:NCx+Math.cos(a)*(208+drnd()*20),y:NCy+Math.sin(a)*(208+drnd()*20)}]})}
 for(let i=mp.length-1;i>=0;i--){const p=mp[i];if(follow(p,p.t=='S'?2.4:2)){mp.splice(i,1);
  if(p.t=='N2'){let vb=VBs[0],bd=1e9;VBs.forEach(v=>{const d=Math.hypot(v.x-p.x,v.y-p.y);if(d<bd){bd=d;vb=v}});
   for(const o of [-6,6])mp.push({t:'A',x:p.x+o,y:p.y,j:0,path:[{x:vb.x,y:vb.y}],vb});p.c.f=20}
  else if(p.t=='A'&&p.vb)mp.push({t:'U',x:p.x,y:p.y,j:0,path:toRoot(p.vb)})}}
}
function nodDraw(){
 mx.fillStyle='#e6dcc6';mx.fillRect(0,0,MW,MH);
 mx.fillStyle='#d1bf98';mx.fillRect(-10,NCy-80,400,160);mx.strokeStyle='#5a9a46';mx.lineWidth=10;mx.beginPath();mx.moveTo(-10,NCy);mx.lineTo(360,NCy);mx.stroke();
 mx.fillStyle='#b9826c';mx.beginPath();mx.arc(NCx,NCy,NR,0,7);mx.fill();mx.strokeStyle='#7c4f3c';mx.lineWidth=4;mx.stroke();
 mx.fillStyle='#f2d4d4';mx.beginPath();mx.arc(NCx,NCy,200,0,7);mx.fill();
 mx.setLineDash([8,8]);mx.strokeStyle='rgba(120,40,40,.55)';mx.lineWidth=3;mx.beginPath();mx.arc(NCx,NCy,206,0,7);mx.stroke();mx.setLineDash([]);
 mx.strokeStyle='#5a9a46';mx.lineWidth=5;VBs.forEach(v=>{const p=toRoot(v);mx.beginPath();mx.moveTo(v.x,v.y);p.slice(0,-1).forEach(q=>mx.lineTo(q.x,q.y));mx.stroke()});
 VBs.forEach(v=>{mx.fillStyle='#5a9a46';mx.beginPath();mx.arc(v.x,v.y,12,0,7);mx.fill()});
 const k=S.rhiz?lv.rhiz:0;
 NCELLS.forEach(c=>{
  mx.fillStyle=c.inf?(c.f>0?'#ff9fb8':`rgba(214,96,128,${.35+.6*k})`):'#f8efe2';mx.beginPath();mx.arc(c.x,c.y,21,0,7);mx.fill();
  mx.strokeStyle='rgba(120,60,60,.35)';mx.lineWidth=1.5;mx.stroke();
  if(c.f>0)c.f--;
  if(c.inf){mx.strokeStyle=`rgba(90,45,120,${.3+.7*k})`;mx.lineWidth=3.5;mx.lineCap='round';mx.beginPath();c.rods.forEach(r=>{mx.moveTo(c.x+r.x-Math.cos(r.a)*4,c.y+r.y-Math.sin(r.a)*4);mx.lineTo(c.x+r.x+Math.cos(r.a)*4,c.y+r.y+Math.sin(r.a)*4)});mx.stroke()}
 });
 mp.forEach(mshape);
 if(showLabels()){
  const c=INF[3],u=NCELLS.find(c=>!c.inf);
  mlabel(70,150,tt('Infected cell full of bacteroids'),c.x,c.y);
  if(u)mlabel(u.x+60,u.y+90,tt('Uninfected cell'),u.x,u.y);
  mlabel(150,520,tt('Vascular bundle'),VBs[5].x,VBs[5].y);
  mlabel(840,40,tt('Oxygen barrier'),NCx+150,NCy-140);mlabel(30,NCy+100,tt('Root'),120,NCy+60);
  mlabel(800,100,tt('N₂ from soil air'),NCx+215,NCy-90);
 }
}
const MSC={hair:['10 µm',110],arb:['10 µm',130]}; // the nodule's cells and bacteria are drawn enlarged, so it carries the not-to-scale badge
function mdraw(){
 const sc=mcv.width/MW;mx.setTransform(sc*MV.z,0,0,sc*MV.z,sc*(MW/2-MV.cx*MV.z),sc*(MH/2-MV.cy*MV.z));
 mt+=vdt;
 if(S.run)for(let i=0;i<vt;i++)({hair:hairStep,arb:arbStep,nod:nodStep,xs:xsStep,tip:tipStep,agg:aggStep,cec:ceStep})[mScene]();
 ({hair:hairDraw,arb:arbDraw,nod:nodDraw,xs:xsDraw,tip:tipDraw,agg:aggDraw,cec:ceDraw})[mScene]();
 mx.setTransform(sc,0,0,sc,0,0);
 const vg=mx.createRadialGradient(MW/2,MH/2,MH*.45,MW/2,MH/2,MW*.62);vg.addColorStop(0,'rgba(0,0,0,0)');vg.addColorStop(1,'rgba(0,0,0,.4)');mx.fillStyle=vg;mx.fillRect(0,0,MW,MH);
 const fnt=s=>`700 ${s}px system-ui,-apple-system,"Segoe UI",Roboto,"Noto Sans","PingFang SC","Microsoft YaHei",sans-serif`;
 if(!MSC[mScene]){const t=tt('Illustration, not to scale'),fs=Math.max(22,13*MW/mcv.clientWidth);mx.font=fnt(fs);const w=mx.measureText(t).width+fs*.8;mx.fillStyle='rgba(15,29,28,.78)';mx.beginPath();mx.roundRect(MW-24-w,MH-24-fs*1.6,w,fs*1.6,8);mx.fill();mx.fillStyle='#fff';mx.fillText(t,MW-24-w+fs*.4,MH-24-fs*.5);return}
 let [lab,len]=MSC[mScene];len*=MV.z;
 // keep the scale bar a sensible length when zoomed in: halve the distance it stands for
 while(len>320){const m=lab.match(/^([\d.]+)\s*(.+)$/);if(!m)break;lab=(+m[1]/2)+' '+m[2];len/=2}
 mx.fillStyle='#fff';mx.fillRect(MW-80-len,MH-70,len,6);mx.font=fnt(22);mx.fillText(lab,MW-80-len,MH-80);
}

let mt=0;
// ----- extra microscope scenes: data -----
Object.assign(MTX,{
 xs:{h:tt('Root cross-section: the checkpoint'),sc:tt('Whole root about 0.5 mm across'),
  p:tt('Cut a root across and you see rings: skin (epidermis), a thick spongy cortex, then the endodermis guarding the central cylinder with its xylem pipes. Water and ions can seep through the cortex in the cell walls, but at the endodermis a waxy band, the Casparian strip, seals the walls. Everything must pass through a living membrane before reaching the xylem.'),
  li:[['R1',tt('Through the walls (apoplast): fast, but blocked at the Casparian strip.')],['R2',tt('Cell to cell (symplast): ions cross a membrane at the surface and hop through tiny channels, plasmodesmata.')],['R3',tt('Inside the endodermis, ions are loaded into the xylem and carried up to the leaves.')],['S',tt('Sugar comes down the phloem to feed the root and its partners.')]]},
 tip:{h:tt('Root tip: the front line'),sc:tt('Last 1 mm of a root; microbes enlarged'),
  p:tt('A root tip pushes through soil behind a protective cap. The cap oozes slimy mucilage and sheds living border cells, and the tip leaks sugars and acids. These exudates feed a crowd of microbes, helpful and harmful alike.'),
  li:[['S',tt('Exudates leak from the tip and attract bacteria, which settle into a protective film.')],['K',tt('Border cells peel off the cap, trap pathogens and act as decoys.')],['O',tt('Root rot spores swim toward the tip; protective bacteria intercept them.')],['N',tt('Behind the tip, cells divide, stretch, then grow root hairs.')]]},
 agg:{h:tt('Soil crumb: a tiny nitrogen factory'),sc:tt('One crumb about 1 mm across; microbes enlarged'),
  p:tt('Soil is not dust but crumbs: sand, silt and clay glued with organic matter, fungal threads and microbial slime. Air fills the big pores, water the small ones. Each pore is a different world, and the nitrogen cycle runs through them all.'),
  li:[['A',tt('Decomposers release ammonium from organic matter.')],['N',tt('In airy pores, nitrifying bacteria turn ammonium into nitrate.')],['gas',tt('In the water-filled core there is no oxygen, so denitrifiers turn nitrate into gas that escapes.')],['K',tt('Amoebae and nematodes eat bacteria and release their spare nitrogen as ammonium: the microbial loop.')]]}
});
COL.gas='#e8eef0';COL.Al='#3b3f7a';COL.OM='#3b2a1c';
MTX.cec={h:tt('Nutrient holding (CEC): the soil\'s nutrient bank'),sc:tt('A drawing, not a microscope view: these charges are far too small for any microscope'),
 p:tt('Clay and humus particles carry negative charges on their surfaces. The charges hold positive nutrient ions (cations), so rain cannot wash them away, and swap them with the root when it needs them. How many cations a soil can hold is its cation exchange capacity, CEC.'),
 li:[['K',tt('Calcium, magnesium, potassium and ammonium sit on the negative charges: held, but not locked.')],
  ['H',tt('The root hair gives out H⁺. Each H⁺ takes a place on the particle and frees a nutrient for the root to take up. This swap is the exchange.')],
  ['Al',tt('In acid soil, H⁺ and aluminium (Al³⁺) crowd the places. Nutrients have nowhere to sit and wash down with the rain, and aluminium damages root tips.')],
  ['OM',tt('Gram for gram, humus holds far more than kaolinite, the main clay in weathered tropical soils (about 200 to 400 against 3 to 15 meq per 100 g). So in these soils organic matter does much of the holding.')]]};
MSC.xs=['100 µm',108];MSC.tip=['100 µm',60];MSC.agg=['200 µm',100];
const GUIDE={
 hair:{Sample:tt('Radish, cress or mustard seedlings grown on a damp paper towel for 2 to 4 days.'),Prepare:tt('Lay a whole seedling in a drop of water and lower a coverslip on it.'),Stain:tt('None needed. A drop of dilute neutral red adds contrast.'),Magnification:tt('40× shows the fuzz of hairs; 100 to 400× shows single hair cells and the cytoplasm streaming inside.'),
  'Look for':tt('Hairs starting a few millimetres behind the tip, each one a single cell with its nucleus near the growing end.')},
 arb:{Sample:tt('Fine roots of leek, onion, clover, maize or lawn grass dug from garden soil (not sterile potting compost).'),Prepare:tt('Rinse, then clear the roots in 10% potassium hydroxide (KOH) at about 90 °C for 10 to 30 minutes until see-through. Rinse and soak a few minutes in household vinegar.'),
  Stain:tt('Ink and vinegar: 5% black fountain-pen ink in vinegar, heated for about 3 minutes, then rinsed in plain water.'),Magnification:tt('100× to find stained patches, 400× for arbuscules.'),
  'Look for':tt('Blue threads running between cortex cells, round storage vesicles, and fine bushy arbuscules filling single cells.'),Safety:tt('Hot KOH is corrosive: wear gloves and goggles, and work with an adult or in a lab.')},
 nod:{Sample:tt('Roots of clover, pea, bean or vetch. Nodules are the small round or finger-shaped swellings.'),Prepare:tt('Slice a nodule with a clean blade. Then squash a thin slice in a drop of water under a coverslip.'),
  Stain:tt('Crystal violet or methylene blue for the bacteria. Rhizobia are Gram-negative if you can Gram stain.'),Magnification:tt('A 10× hand lens for colour, 400× for infected cells, 1000× with oil immersion for bacteroids.'),
  'Look for':tt('A pink to red centre means it is fixing nitrogen (leghaemoglobin); white or green means it is inactive. Packed cells full of tiny rods.')},
 xs:{Sample:tt('A young root of maize, broad bean, iris or buttercup. Buttercup root is the classic textbook slide.'),Prepare:tt('Hold the root between two halves of a carrot or a block of polystyrene and slice very thin cross-sections with a new razor blade. Float them in water and pick the thinnest.'),
  Stain:tt('Toluidine blue (0.05%) colours lignified walls blue-green. Phloroglucinol with hydrochloric acid stains lignin red in the xylem and older endodermis.'),Magnification:tt('100× for the layout of rings, 400× for the endodermis and xylem.'),
  'Look for':tt('The central star of xylem, the single ring of endodermis cells around it, and passage cells opposite the xylem arms.'),Safety:tt('Razor blades are very sharp, and hydrochloric acid is corrosive: wear gloves and goggles.')},
 tip:{Sample:tt('An onion or garlic bulb sitting on a jar of water, or pea or maize seedlings on wet paper. Root tips appear in a few days.'),Prepare:tt('Cut the last 1 cm of a root, lay it in a drop of water, and tap the coverslip gently to free cells from the cap.'),
  Stain:tt('Add a little India ink to the water: the ink cannot enter the slime, so a clear halo shows the mucilage. Methylene blue stains the border cells.'),Magnification:tt('40 to 100× for the cap and halo, 400× for single border cells.'),
  'Look for':tt('The dome-shaped cap, loose rounded border cells floating away, and the clear mucilage halo.')},
 agg:{Sample:tt('A pinch of moist garden or forest soil.'),Prepare:tt('Shake about 1 g of soil in 10 mL of water, let it settle for a minute and put a drop of the cloudy water on a slide. For fungal threads, bury a clean slide upright in soil for 1 to 2 weeks (the buried-slide method). For nematodes, wrap soil in tissue on a funnel of water overnight and look at the water that collects at the bottom.'),
  Stain:tt('Methylene blue for bacteria; ink and vinegar or cotton blue for fungal threads.'),Magnification:tt('40 to 100× for nematodes, amoebae and ciliates; 400× for fungal threads and flagellates; 1000× with oil for bacteria.'),
  'Look for':tt('Swimming ciliates, slow amoebae, thrashing nematodes, fungal threads and crumbs of clay and organic matter.')},
 cec:{Sample:tt('Two cups: garden soil rich in compost, and washed sand.'),Prepare:tt('Make a few small holes in the bottom of each cup, half fill them and stand each over a clear glass. Stir a few drops of methylene blue (sold in aquarium shops as a fish medicine) into a glass of water and pour it slowly through both cups.'),
  'Look for':tt('Water through the sand comes out blue. Water through the garden soil comes out clear or pale, and the soil turns blue.'),
  Why:tt('Methylene blue is a positive ion, like potassium or calcium, so the negative charges on clay and humus catch it. Sand has almost none. Adapted from a university soil science lab manual (Schwyter and Vaughan).'),
  Safety:tt('Methylene blue stains skin and clothes: wear gloves and keep it away from the eyes.')}
};
function mguide(){
 const g=GUIDE[mScene];$('#mguide').innerHTML='<h4>'+(mScene=='cec'?tt('Try it yourself without a microscope'):tt('See it with a real microscope'))+'</h4><dl></dl>';
 const dl=$('#mguide dl');
 Object.entries(g).forEach(([k,v])=>{const dt=document.createElement('dt'),dd=document.createElement('dd');dt.textContent=tt(k);dd.textContent=v;if(k=='Safety')dd.className='warn';dl.append(dt,dd)});
}

// ----- 2D root cross-section -----
const XC={x:500,y:300},XCELLS=[];
[[232,17],[196,16],[160,15],[126,13]].forEach(([r,cr],ri)=>{const n=Math.floor(2*Math.PI*r/(cr*2+5));for(let i=0;i<n;i++){const a=(i+ri*.5)/n*6.283;XCELLS.push({x:XC.x+Math.cos(a)*r,y:XC.y+Math.sin(a)*r,r:cr})}});
const ENDO=31,XYL=[0,1,2,3].flatMap(i=>{const a=i*Math.PI/2;return[[62,11],[40,9],[20,7]].map(([r,s])=>({x:XC.x+Math.cos(a)*r,y:XC.y+Math.sin(a)*r,r:s,a}))}).concat([{x:XC.x,y:XC.y,r:12,a:0}]);
const PHL=[0,1,2,3].flatMap(i=>{const a=(i+.5)*Math.PI/2;return[-.18,0,.18].map(o=>({x:XC.x+Math.cos(a+o)*52,y:XC.y+Math.sin(a+o)*52}))});
function xsStep(){
 const av=(avail('N')+avail('P')+avail('K'))/3;
 if(drnd()<.06*av+.02){
  const a=drnd()*6.283,t=['N','A','P','K','W','W'][Math.floor(drnd()*6)],sym=drnd()<.5;
  const pt=(r,o=0)=>({x:XC.x+Math.cos(a+o)*r,y:XC.y+Math.sin(a+o)*r});
  const xa=Math.round(a/(Math.PI/2))*Math.PI/2,vx={x:XC.x+Math.cos(xa)*40,y:XC.y+Math.sin(xa)*40};
  const path=sym?[pt(262),pt(232),pt(196),pt(160),pt(126),pt(100),pt(84),vx]:[pt(280,.06),pt(250,.09),pt(214,.05),pt(178,.1),pt(143,.06),pt(110,.08),pt(100,.06),pt(84),vx];
  mp.push({t,x:XC.x+Math.cos(a)*330,y:XC.y+Math.sin(a)*330,j:0,path,sym,hold:sym?0:6,h:45});
 }
 if(drnd()<.03){const p=PHL[Math.floor(drnd()*PHL.length)],c=XCELLS[Math.floor(drnd()*XCELLS.length)];mp.push({t:'S',x:p.x,y:p.y,j:0,path:[{x:XC.x+(p.x-XC.x)*1.9,y:XC.y+(p.y-XC.y)*1.9},{x:c.x,y:c.y}]})}
 for(let i=mp.length-1;i>=0;i--){const p=mp[i];if(p.hold&&p.j==p.hold&&p.h>0){p.h--;continue}if(follow(p,p.sym?1.6:2.4))mp.splice(i,1)}
}
function xsDraw(){
 mx.fillStyle='#d9e6df';mx.fillRect(0,0,MW,MH);
 mx.strokeStyle='#eef3dc';mx.lineCap='round';mx.lineWidth=12;
 for(let i=0;i<7;i++){const a=i*.9+.3;mx.beginPath();mx.moveTo(XC.x+Math.cos(a)*270,XC.y+Math.sin(a)*270);mx.lineTo(XC.x+Math.cos(a)*350,XC.y+Math.sin(a)*350);mx.stroke()}
 mx.fillStyle='#c9d6b2';mx.beginPath();mx.arc(XC.x,XC.y,276,0,7);mx.fill();
 mx.fillStyle='#eef3dc';mx.beginPath();mx.arc(XC.x,XC.y,272,0,7);mx.fill();
 mx.fillStyle='#d9e6df';mx.beginPath();mx.arc(XC.x,XC.y,252,0,7);mx.fill();
 mx.strokeStyle='#c9d6b2';mx.lineWidth=2;for(let i=0;i<64;i++){const a=i/64*6.283;mx.beginPath();mx.moveTo(XC.x+Math.cos(a)*252,XC.y+Math.sin(a)*252);mx.lineTo(XC.x+Math.cos(a)*272,XC.y+Math.sin(a)*272);mx.stroke()}
 XCELLS.forEach(c=>{mx.fillStyle='#e6f0cf';mx.beginPath();mx.arc(c.x,c.y,c.r,0,7);mx.fill();mx.strokeStyle='#9fb37a';mx.lineWidth=2;mx.stroke()});
 for(let i=0;i<ENDO;i++){const a=i/ENDO*6.283;mx.fillStyle='#d3e3aa';mx.beginPath();mx.arc(XC.x+Math.cos(a)*100,XC.y+Math.sin(a)*100,9.5,0,7);mx.fill();mx.strokeStyle='#8fa25f';mx.lineWidth=1.5;mx.stroke()}
 mx.strokeStyle='#8a3b1f';mx.lineWidth=4;for(let i=0;i<ENDO;i++){const a=(i+.5)/ENDO*6.283;mx.beginPath();mx.moveTo(XC.x+Math.cos(a)*93,XC.y+Math.sin(a)*93);mx.lineTo(XC.x+Math.cos(a)*107,XC.y+Math.sin(a)*107);mx.stroke()}
 mx.fillStyle='#eef4dd';mx.beginPath();mx.arc(XC.x,XC.y,88,0,7);mx.fill();
 XYL.forEach(v=>{mx.fillStyle='#fbeef2';mx.beginPath();mx.arc(v.x,v.y,v.r,0,7);mx.fill();mx.strokeStyle='#b0306a';mx.lineWidth=3.5;mx.stroke()});
 PHL.forEach(p=>{mx.fillStyle='#a9d18e';mx.beginPath();mx.arc(p.x,p.y,6,0,7);mx.fill()});
 // route guides
 mx.setLineDash([10,8]);mx.strokeStyle='rgba(40,90,120,.75)';mx.lineWidth=3;mx.beginPath();for(let r=330;r>=108;r-=6){const a=-.55+Math.sin(r*.08)*.05;r==330?mx.moveTo(XC.x+Math.cos(a)*r,XC.y+Math.sin(a)*r):mx.lineTo(XC.x+Math.cos(a)*r,XC.y+Math.sin(a)*r)}mx.stroke();
 mx.setLineDash([2,7]);mx.strokeStyle='rgba(60,110,40,.9)';mx.lineWidth=4;mx.beginPath();mx.moveTo(XC.x+Math.cos(2.6)*330,XC.y+Math.sin(2.6)*330);mx.lineTo(XC.x+Math.cos(2.6)*70,XC.y+Math.sin(2.6)*70);mx.stroke();mx.setLineDash([]);
 mp.forEach(p=>{mshape(p);if(p.sym&&p.j>0){mx.strokeStyle='#2f6b25';mx.lineWidth=1.5;mx.beginPath();mx.arc(p.x,p.y,9,0,7);mx.stroke()}});
 if(showLabels()){
  mlabel(690,40,tt('Through the walls (apoplast)'),XC.x+Math.cos(-.55)*250,XC.y+Math.sin(-.55)*250);
  mlabel(20,30,tt('Cell to cell (symplast)'),XC.x+Math.cos(2.6)*240,XC.y+Math.sin(2.6)*240);
  mlabel(780,300,tt('Casparian strip seals the walls'),XC.x+100,XC.y+4);
  mlabel(760,470,tt('Endodermis'),XC.x+70,XC.y+70);mlabel(20,520,tt('Cortex'),XC.x-170,XC.y+90);
  mlabel(30,420,tt('Epidermis and root hair'),XC.x-240,XC.y+130);
  mlabel(620,560,tt('Xylem carries water up'),XC.x+18,XC.y+58);mlabel(240,560,tt('Phloem brings sugar down'),PHL[7].x,PHL[7].y);
 }
}

// ----- 2D root tip -----
const TIPX=800,rootR=x=>x<620?105:105*Math.sqrt(Math.max(0,(TIPX-x)/(TIPX-620)));
let BCs=[],EXs=[],TBs=[],ZSs=[],LESs=[];
function rootPath(pad=0){mx.beginPath();mx.moveTo(-20,300-105-pad);for(let x=-20;x<=TIPX+pad;x+=8)mx.lineTo(x,300-rootR(Math.min(x,TIPX))-pad);for(let x=TIPX+pad;x>=-20;x-=8)mx.lineTo(x,300+rootR(Math.min(x,TIPX))+pad);mx.closePath()}
const surf=x=>{const s=drnd()<.5?-1:1;return{x,y:300+s*(rootR(x)+4),s}};
function tipStep(){
 const kb=S.bact?.25+lv.bact:.08;
 if(BCs.length<22&&drnd()<.03){const a=(drnd()-.5)*2.4;BCs.push({x:TIPX-20+Math.cos(a)*30,y:300+Math.sin(a)*60,vx:Math.cos(a)*.25+.1,vy:Math.sin(a)*.25,life:900})}
 BCs.forEach(b=>{b.x+=b.vx;b.y+=b.vy;b.vx*=.995;b.vy*=.995;b.life--});BCs=BCs.filter(b=>b.life>0);
 if(drnd()<.25){const x=560+drnd()*240,s=surf(x);EXs.push({x:s.x,y:s.y,life:260})}
 EXs.forEach(e=>{e.x+=(drnd()-.5)*1.6;e.y+=(drnd()-.5)*1.6;e.life--});EXs=EXs.filter(e=>e.life>0);
 if(TBs.length<10+kb*50&&drnd()<.08){TBs.push({x:drnd()*MW,y:drnd()<.5?10:MH-10,a:drnd()*6,set:0,tg:surf(200+drnd()*580)})}
 if(TBs.length>12+kb*50)TBs.shift();
 TBs.forEach(b=>{if(b.set){b.x+=(drnd()-.5)*.3;return}const dx=b.tg.x-b.x,dy=b.tg.y-b.y,d=Math.hypot(dx,dy);b.a=Math.atan2(dy,dx);b.x+=dx/d*1.4+(drnd()-.5);b.y+=dy/d*1.4+(drnd()-.5);if(d<4)b.set=1});
 if(drnd()<(S.path?.035:.004)){const fromTop=drnd()<.5;ZSs.push({x:300+drnd()*700,y:fromTop?-10:MH+10,dead:0,trap:null})}
 ZSs.forEach(z=>{
  if(z.dead){z.dead++;return}if(z.trap){z.x=z.trap.x+6;z.y=z.trap.y-6;return}
  const dx=TIPX-30-z.x,dy=300-z.y,d=Math.hypot(dx,dy);z.x+=dx/d*1.6+(drnd()-.5)*2;z.y+=dy/d*1.6+(drnd()-.5)*2;
  for(const b of TBs)if(Math.hypot(b.x-z.x,b.y-z.y)<20&&drnd()<.06){z.dead=1;break}
  if(!z.dead)for(const c of BCs)if(Math.hypot(c.x-z.x,c.y-z.y)<14){z.trap=c;break}
  if(!z.dead&&!z.trap&&Math.abs(z.y-300)<rootR(Math.min(z.x,TIPX))+2&&z.x<TIPX+4){z.dead=999;if(LESs.length<12)LESs.push({x:z.x,y:z.y,r:6+drnd()*6})}
 });
 ZSs=ZSs.filter(z=>(z.dead<60||z.dead==999&&false)&&!(z.trap&&z.trap.life<=0)&&z.dead!=999);
 if(!S.path&&LESs.length&&drnd()<.003)LESs.shift();
}
function tipDraw(){
 mx.fillStyle='#d8e4dc';mx.fillRect(0,0,MW,MH);
 mx.strokeStyle='#eef3dc';mx.lineWidth=5;mx.lineCap='round';
 for(let x=10;x<220;x+=16){const l=60+((x*37)%50);mx.beginPath();mx.moveTo(x,195);mx.lineTo(x-8,195-l);mx.moveTo(x+8,405);mx.lineTo(x,405+l);mx.stroke()}
 mx.fillStyle='rgba(170,215,240,.45)';rootPath(34);mx.fill();
 mx.fillStyle='#e6efcf';rootPath();mx.fill();
 mx.save();rootPath();mx.clip();
 mx.strokeStyle='rgba(120,150,80,.55)';mx.lineWidth=1.5;
 for(let y=190;y<=410;y+=22){mx.beginPath();mx.moveTo(-20,y);mx.lineTo(TIPX,y);mx.stroke()}
 for(let x=-20;x<230;x+=60){mx.beginPath();mx.moveTo(x,180);mx.lineTo(x,420);mx.stroke()}
 for(let x=230;x<560;x+=80){mx.beginPath();mx.moveTo(x,180);mx.lineTo(x,420);mx.stroke()}
 for(let x=560;x<700;x+=16){mx.beginPath();mx.moveTo(x,180);mx.lineTo(x,420);mx.stroke()}
 mx.fillStyle='#ead9ac';mx.beginPath();mx.moveTo(700,190);mx.quadraticCurveTo(860,300,700,410);mx.lineTo(900,410);mx.lineTo(900,190);mx.fill();
 mx.strokeStyle='rgba(150,120,60,.5)';for(let k=0;k<3;k++){mx.beginPath();mx.moveTo(720+k*25,195);mx.quadraticCurveTo(860+k*10,300,720+k*25,405);mx.stroke()}
 mx.restore();
 mx.strokeStyle='#8fa25f';mx.lineWidth=2.5;rootPath();mx.stroke();
 LESs.forEach(l=>{mx.fillStyle='rgba(110,55,25,.85)';mx.beginPath();mx.ellipse(l.x,l.y,l.r*1.6,l.r,0,0,7);mx.fill()});
 EXs.forEach(e=>{mx.globalAlpha=Math.min(1,e.life/80);mx.fillStyle=COL.S;mx.fillRect(e.x-2.5,e.y-2.5,5,5)});mx.globalAlpha=1;
 BCs.forEach(b=>{mx.globalAlpha=Math.min(1,b.life/120);mx.fillStyle='#f3e4b8';mx.beginPath();mx.arc(b.x,b.y,10,0,7);mx.fill();mx.strokeStyle='#b39a5c';mx.lineWidth=1.5;mx.stroke()});mx.globalAlpha=1;
 TBs.forEach(b=>{mx.save();mx.translate(b.x,b.y);mx.rotate(b.a);mx.fillStyle=b.set?'#3f9a4a':'#66c070';mx.beginPath();mx.ellipse(0,0,7,3,0,0,7);mx.fill();mx.restore()});
 ZSs.forEach(z=>{mx.globalAlpha=z.dead?Math.max(0,1-z.dead/60):1;mx.fillStyle=z.dead?'#888':'#a8452e';mx.beginPath();mx.ellipse(z.x,z.y,6,4,0,0,7);mx.fill();
  mx.strokeStyle=mx.fillStyle;mx.lineWidth=1.2;mx.beginPath();mx.moveTo(z.x-6,z.y);mx.lineTo(z.x-16,z.y+Math.sin(mt*.3+z.x)*4);mx.stroke()});mx.globalAlpha=1;
 if(showLabels()){
  mlabel(860,120,tt('Root cap'),780,250);mlabel(700,450,tt('Border cells peel off'),BCs[0]?BCs[0].x:820,BCs[0]?BCs[0].y:330);
  mlabel(600,95,tt('Mucilage (slime)'),700,180);mlabel(560,520,tt('Dividing cells'),630,390);
  mlabel(300,520,tt('Cells stretch'),390,400);mlabel(40,40,tt('Root hair zone'),80,150);
  mlabel(420,95,tt('Exudates feed bacteria'),520,198);
  if(S.path)mlabel(860,20,tt('Root rot spores'),ZSs[0]?ZSs[0].x:900,ZSs[0]?ZSs[0].y:60);
 }
}

// ----- 2D soil crumb -----
const AGc={x:500,y:300};
const SAND=[...Array(9)].map(()=>{const a=drnd()*6.28,d=drnd()*165,r=36+drnd()*24;return{x:AGc.x+Math.cos(a)*d*1.2,y:AGc.y+Math.sin(a)*d*.8,pts:[...Array(7)].map((_,i)=>{const aa=i/7*6.28,rr=r*(.75+drnd()*.3);return[Math.cos(aa)*rr,Math.sin(aa)*rr]})}});
const SILT=[...Array(45)].map(()=>{const a=drnd()*6.28,d=Math.sqrt(drnd())*230;return{x:AGc.x+Math.cos(a)*d*1.25,y:AGc.y+Math.sin(a)*d*.85,r:7+drnd()*7}});
const CLAYP=[...Array(150)].map(()=>{const a=drnd()*6.28,d=Math.sqrt(drnd())*240;return{x:AGc.x+Math.cos(a)*d*1.25,y:AGc.y+Math.sin(a)*d*.85,a:drnd()*3}});
const OMF2=[...Array(10)].map(()=>{const a=drnd()*6.28,d=drnd()*200;return{x:AGc.x+Math.cos(a)*d*1.2,y:AGc.y+Math.sin(a)*d*.8,a:drnd()*3}});
const HYF=[...Array(4)].map((_,k)=>{const pts=[];const a0=drnd()*6.28;for(let i=0;i<=26;i++){const a=a0+i*.17,r=230+Math.sin(i*.7+k)*30;pts.push({x:AGc.x+Math.cos(a)*r*1.25,y:AGc.y+Math.sin(a)*r*.85})}return pts});
const AGB=[...Array(70)].map(()=>{const a=drnd()*6.28,d=40+Math.sqrt(drnd())*200;return{x:AGc.x+Math.cos(a)*d*1.2,y:AGc.y+Math.sin(a)*d*.8,a:drnd()*3,gone:0}});
const AMO={x:AGc.x-150,y:AGc.y+60,t:0},NEM={x:-200,y:150,on:0};
const coreR=()=>Math.max(0,wlF()*150+(wfps()-.35)*140);
function aggStep(){
 const m=mtF(),kb=S.bact?.4+lv.bact*.6:.25;
 AGB.forEach((b,i)=>{if(b.gone>0)b.gone--;b.hide=i>=AGB.length*kb});
 if(drnd()<.02*m*(.3+S.om)){const o=OMF2[Math.floor(drnd()*OMF2.length)];mp.push({t:'A',x:o.x,y:o.y,s:0})}
 AMO.t+=.004;AMO.x=AGc.x+Math.cos(AMO.t)*170;AMO.y=AGc.y+Math.sin(AMO.t*1.3)*110;
 for(const b of AGB)if(!b.gone&&!b.hide&&Math.hypot(b.x-AMO.x,b.y-AMO.y)<26){b.gone=400;if(drnd()<.6)mp.push({t:'A',x:AMO.x,y:AMO.y,s:0})}
 if(!NEM.on&&drnd()<.002){NEM.on=1;NEM.x=-120;NEM.y=120+drnd()*360}
 if(NEM.on){NEM.x+=1.2;for(const b of AGB)if(!b.gone&&Math.hypot(b.x-NEM.x-60,b.y-NEM.y)<20){b.gone=400;if(drnd()<.5)mp.push({t:'A',x:NEM.x+60,y:NEM.y,s:0})}if(NEM.x>MW+50)NEM.on=0}
 const cr=coreR();
 for(let i=mp.length-1;i>=0;i--){const p=mp[i];
  if(p.s==3){p.y-=1.4;p.x+=Math.sin(p.y*.05);p.life--;if(p.life<=0||p.y<-10)mp.splice(i,1);continue}
  if(p.fl)p.fl--;
  p.x+=(drnd()-.5)*1.6;p.y+=(drnd()-.5)*1.6;
  const d=Math.hypot((p.x-AGc.x)/1.2,(p.y-AGc.y)/.85);
  if(d>250){p.x+=(AGc.x-p.x)*.02;p.y+=(AGc.y-p.y)*.02}
  if(p.t=='A'&&d>cr+10&&drnd()<.004*phN()*m*kb*1.6){p.t='N';p.fl=25}
  else if(p.t=='N'){p.x+=(AGc.x-p.x)*.004;p.y+=(AGc.y-p.y)*.004;if(d<cr&&drnd()<.012*m*kb*1.6){p.t='gas';p.s=3;p.life=200}}
  if(mp.length>160&&p.s!=3&&drnd()<.002)mp.splice(i,1);
 }
}
function aggDraw(){
 mx.fillStyle='#f3efe6';mx.fillRect(0,0,MW,MH);
 mx.fillStyle='rgba(158,208,234,.35)';mx.beginPath();mx.ellipse(AGc.x,AGc.y,300,215,0,0,7);mx.fill();
 const cr=coreR();if(cr>0){mx.fillStyle='rgba(80,150,210,.45)';mx.beginPath();mx.ellipse(AGc.x,AGc.y,cr*1.2,cr*.85,0,0,7);mx.fill()}
 SAND.forEach(s=>{mx.fillStyle='#d9c08a';mx.beginPath();s.pts.forEach(([x,y],i)=>i?mx.lineTo(s.x+x,s.y+y):mx.moveTo(s.x+x,s.y+y));mx.closePath();mx.fill();mx.strokeStyle='#a98f5a';mx.lineWidth=2;mx.stroke()});
 SILT.forEach(s=>{mx.fillStyle='#b99c75';mx.beginPath();mx.arc(s.x,s.y,s.r,0,7);mx.fill()});
 mx.strokeStyle='#7a5b45';mx.lineWidth=1.6;CLAYP.forEach(c=>{mx.beginPath();mx.moveTo(c.x-Math.cos(c.a)*2.5,c.y-Math.sin(c.a)*2.5);mx.lineTo(c.x+Math.cos(c.a)*2.5,c.y+Math.sin(c.a)*2.5);mx.stroke()});
 OMF2.forEach(o=>{mx.save();mx.translate(o.x,o.y);mx.rotate(o.a);mx.fillStyle='#3a2414';mx.fillRect(-14,-5,28,10);mx.restore()});
 mx.strokeStyle='rgba(90,145,210,.9)';mx.lineWidth=3.5;HYF.forEach(h=>{mx.beginPath();h.forEach((q,i)=>i?mx.lineTo(q.x,q.y):mx.moveTo(q.x,q.y));mx.stroke()});
 AGB.forEach(b=>{if(b.gone||b.hide)return;mx.save();mx.translate(b.x,b.y);mx.rotate(b.a);mx.fillStyle='#3f9a4a';mx.beginPath();mx.ellipse(0,0,6,2.6,0,0,7);mx.fill();mx.restore()});
 // amoeba
 mx.fillStyle='rgba(190,160,220,.85)';mx.beginPath();for(let i=0;i<=12;i++){const a=i/12*6.283,r=24+Math.sin(a*3+mt*.05)*6;i?mx.lineTo(AMO.x+Math.cos(a)*r,AMO.y+Math.sin(a)*r):mx.moveTo(AMO.x+Math.cos(a)*r,AMO.y+Math.sin(a)*r)}mx.fill();
 mx.fillStyle='#8f6fb3';mx.beginPath();mx.arc(AMO.x+4,AMO.y-2,6,0,7);mx.fill();
 if(NEM.on){mx.strokeStyle='rgba(235,225,200,.95)';mx.lineWidth=7;mx.beginPath();for(let i=0;i<=30;i++){const x=NEM.x+i*2.2,y=NEM.y+Math.sin(i*.35+mt*.15)*9;i?mx.lineTo(x,y):mx.moveTo(x,y)}mx.stroke()}
 mp.forEach(p=>{if(p.s==3){mx.strokeStyle='#5b7a8a';mx.lineWidth=2;mx.beginPath();mx.arc(p.x,p.y,5,0,7);mx.stroke();return}
  mshape(p);if(p.fl){mx.strokeStyle='#b57cff';mx.lineWidth=2;mx.beginPath();mx.arc(p.x,p.y,18-p.fl*.4,0,7);mx.stroke()}});
 if(showLabels()){
  mlabel(40,30,tt('Sand grain'),SAND[0].x,SAND[0].y);mlabel(30,540,tt('Clay and silt (clay drawn much larger than life)'),CLAYP[3].x,CLAYP[3].y);
  mlabel(820,30,tt('Fungal thread binds the crumb'),HYF[0][8].x,HYF[0][8].y);
  if(cr>20)mlabel(700,540,tt('Water-filled core: no oxygen'),AGc.x+cr*.8,AGc.y+cr*.4);
  mlabel(20,250,tt('Amoeba eats bacteria'),AMO.x,AMO.y);mlabel(860,250,tt('Air-filled pore'),920,300);
  mlabel(380,560,tt('Organic matter'),OMF2[0].x,OMF2[0].y);
 }
}

// ----- 2D cation exchange (CEC): an illustration, far below microscope scale -----
const CEI={Ca:['Ca²⁺','#f2efe4','#2a2a2a',24],Mg:['Mg²⁺','#7fd36b','#10240c',22],K:['K⁺','#ff4d6d','#fff',22],NH4:['NH₄⁺','#22b8a0','#fff',23],H:['H⁺','#5a6b7d','#fff',16],Al:['Al³⁺','#3b3f7a','#fff',25]};
const CEP=[{px:290,py:340,hx:105,tip:255,ok:true},{px:790,py:340,hx:605,tip:180,ok:false}];
CEP.forEach((p,k)=>{const a=k?['H','Al','H','Ca','Al','H','Al','Al','H','K','H','Al','H','Mg']:['Ca','Ca','K','Mg','Ca','NH4','Ca','Ca','Mg','K','Ca','H','NH4','Mg'];
 p.sites=a.map((t,i)=>{const top=i<7,x=p.px-150+(i%7)*50;return{t,x,y:top?p.py-58:p.py+58,ix:x,iy:top?p.py-58-27:p.py+58+27,busy:0}})});
let cef=[],ceFl=[0,0];
const ceNut=()=>['Ca','Ca','Mg','K','NH4'][Math.floor(drnd()*5)];
function ceStep(){
 const L=CEP[0],R=CEP[1];
 // living side: the root trades H+ for a nutrient, and decaying organic matter tops the spots back up
 if(drnd()<.012){const s=L.sites.filter(s=>s.t!='H'&&!s.busy);if(s.length){const t=s[Math.floor(drnd()*s.length)];t.busy=1;cef.push({t:'H',x:L.hx,y:L.tip,j:0,path:[{x:t.ix,y:t.iy}],site:t,act:'swap',p:0})}}
 if(drnd()<.009){const s=L.sites.filter(s=>s.t=='H'&&!s.busy);if(s.length){const t=s[Math.floor(drnd()*s.length)];t.busy=1;cef.push({t:ceNut(),x:470,y:-30,j:0,path:[{x:430,y:120},{x:t.ix,y:t.iy}],site:t,act:'fill',p:0})}}
 // acid side: fertiliser ions find no free spot and fall through; aluminium knocks off what is left
 if(drnd()<.014){const x=520+drnd()*460,t=ceNut(),near=R.sites.slice(0,7).reduce((b,s)=>Math.abs(s.ix-x)<Math.abs(b.ix-x)?s:b);
  cef.push({t,x,y:-30,j:0,path:[{x:near.ix+(drnd()-.5)*10,y:near.iy-34},{x:near.ix<R.px?R.px-205:R.px+205,y:R.py},{x:near.ix<R.px?R.px-190:R.px+190,y:R.py+120},{x:near.ix<R.px?R.px-170:R.px+170,y:650}],act:'out',p:1})}
 if(drnd()<.006){const s=R.sites.filter(s=>s.t!='H'&&s.t!='Al'&&!s.busy);if(s.length>1){const t=s[Math.floor(drnd()*s.length)];t.busy=1;cef.push({t:'Al',x:t.ix<R.px?520:990,y:t.iy<R.py?100:600,j:0,path:[{x:t.ix,y:t.iy}],site:t,act:'swap',p:1})}
  else{const h=R.sites.filter(s=>s.t=='H'&&!s.busy);if(h.length){const t=h[Math.floor(drnd()*h.length)];t.busy=1;cef.push({t:ceNut(),x:t.ix,y:-30,j:0,path:[{x:t.ix,y:t.iy}],site:t,act:'fill',p:1})}}}
 if(drnd()<.01)cef.push({t:'H',x:R.hx,y:R.tip,j:0,path:[{x:R.hx+30,y:R.tip+120},{x:R.hx+20,y:650}],act:'out',p:1});
 for(let i=cef.length-1;i>=0;i--){const c=cef[i];if(!follow(c,c.act=='out'?1.6:2.2))continue;cef.splice(i,1);
  if(c.act=='root'){ceFl[0]=24;continue}
  const st=c.site,P=CEP[c.p];if(!st)continue;const old=st.t;st.t=c.t;st.busy=0;
  if(c.act=='swap'){if(c.p==0)cef.push({t:old,x:st.ix,y:st.iy,j:0,path:[{x:P.hx,y:P.tip}],act:'root',p:0});
   else cef.push({t:old,x:st.ix,y:st.iy,j:0,path:[{x:st.ix,y:st.iy<P.py?P.py-110:P.py+110},{x:st.ix<P.px?P.px-200:P.px+200,y:P.py+130},{x:st.ix<P.px?P.px-180:P.px+180,y:650}],act:'out',p:1})}
  else if(c.act=='fill')cef.push({t:old,x:st.ix,y:st.iy,j:0,path:[{x:st.ix<P.px?P.px-200:P.px+200,y:P.py+120},{x:st.ix<P.px?P.px-180:P.px+180,y:650}],act:'out',p:c.p});
}
}
function ceIon(t,x,y,s=1){const [lab,bg,fg,r]=CEI[t];mx.fillStyle=bg;mx.strokeStyle=t=='Al'?'#e0503c':'rgba(20,30,28,.55)';mx.lineWidth=t=='Al'?4:2;
 mx.beginPath();mx.arc(x,y,r*s,0,7);mx.fill();mx.stroke();
 mx.fillStyle=fg;mx.font=`800 ${Math.round((t=='H'?17:19)*s)}px system-ui,-apple-system,"Segoe UI",Roboto,sans-serif`;mx.textAlign='center';mx.textBaseline='middle';mx.fillText(lab,x,y+1);mx.textAlign='left';mx.textBaseline='alphabetic'}
function ceDraw(){
 mx.fillStyle='#d4e9ee';mx.fillRect(0,0,MW,MH);
 // water seeping down
 mx.strokeStyle='rgba(70,130,170,.28)';mx.lineWidth=3;for(let i=0;i<22;i++){const x=(i*47+13)%1000,y=((i*83+mt*1.1)%680)-60;mx.beginPath();mx.moveTo(x,y);mx.lineTo(x,y+26);mx.stroke()}
 CEP.forEach((P,k)=>{
  // drain arrow at the bottom
  mx.fillStyle=k?'rgba(178,58,46,.22)':'rgba(70,130,170,.18)';const ax=P.px,ay=540;mx.beginPath();mx.moveTo(ax-34,ay);mx.lineTo(ax+34,ay);mx.lineTo(ax+34,ay+24);mx.lineTo(ax+60,ay+24);mx.lineTo(ax,ay+60);mx.lineTo(ax-60,ay+24);mx.lineTo(ax-34,ay+24);mx.closePath();mx.fill();
  // particle: clay layers with humus
  const g=mx.createLinearGradient(0,P.py-55,0,P.py+55);g.addColorStop(0,'#9b6a3f');g.addColorStop(.5,'#7a4f2c');g.addColorStop(1,'#5b3a20');
  mx.fillStyle=g;mx.beginPath();mx.roundRect(P.px-185,P.py-55,370,110,46);mx.fill();
  mx.strokeStyle='rgba(255,230,190,.22)';mx.lineWidth=2;for(let j=-2;j<=2;j++){mx.beginPath();mx.moveTo(P.px-150,P.py+j*16);mx.lineTo(P.px+150,P.py+j*16);mx.stroke()}
  P.sites.forEach(s=>{mx.fillStyle='#16201f';mx.beginPath();mx.arc(s.x,s.y,10,0,7);mx.fill();mx.strokeStyle='#fff';mx.lineWidth=3;mx.beginPath();mx.moveTo(s.x-5,s.y);mx.lineTo(s.x+5,s.y);mx.stroke();
   {mx.strokeStyle='rgba(22,32,31,.5)';mx.lineWidth=2;mx.beginPath();mx.moveTo(s.x,s.y);mx.lineTo(s.ix,s.iy);mx.stroke();ceIon(s.t,s.ix,s.iy)}});
  // root along the top and one root hair
  mx.fillStyle='#8fbf6a';mx.fillRect(k*500,0,500,44);mx.strokeStyle='#5f8f43';mx.lineWidth=3;mx.beginPath();mx.moveTo(k*500,44);mx.lineTo(k*500+500,44);mx.stroke();
  mx.fillStyle='#eaf3cf';mx.strokeStyle='#6fa34e';mx.lineWidth=3;mx.beginPath();mx.moveTo(P.hx-15,40);mx.lineTo(P.hx-15,P.tip-15);mx.arc(P.hx,P.tip-15,15,Math.PI,0,true);mx.lineTo(P.hx+15,40);mx.fill();mx.stroke();
  if(!P.ok){mx.fillStyle='#5a3a22';mx.beginPath();mx.arc(P.hx,P.tip-13,13,0,Math.PI);mx.fill()}
  if(!k&&ceFl[0]>0){mx.strokeStyle=`rgba(255,210,63,${ceFl[0]/24})`;mx.lineWidth=5;mx.beginPath();mx.arc(P.hx,P.tip-15,30-ceFl[0]*.4,0,7);mx.stroke();ceFl[0]--}
  // pH tag
  mx.font='800 34px system-ui,-apple-system,"Segoe UI",Roboto,sans-serif';const tag=k?'pH 4.8':'pH 6.5',tw=mx.measureText(tag).width+28;
  const tx=k?835-tw:480-tw; // the right one stays clear of the reset button
  mx.fillStyle=k?'#b23a2e':'#2f7d4a';mx.beginPath();mx.roundRect(tx,58,tw,50,10);mx.fill();mx.fillStyle='#fff';mx.fillText(tag,tx+14,96);
 });
 mx.fillStyle='#16201f';mx.fillRect(497,0,6,MH);
 cef.forEach(c=>ceIon(c.t,c.x,c.y,.92));
 if(showLabels()){
  const L=CEP[0],R=CEP[1];
  mlabel(135,122,tt('Root hair gives H⁺, takes a nutrient'),L.hx+15,L.tip-40);
  mlabel(190,186,tt('Negative charge holds a nutrient'),L.sites[3].x,L.sites[3].y);
  mlabel(40,476,tt('Clay or humus particle'),L.px-120,L.py+20);
  mlabel(640,186,tt('Aluminium: harms root tips'),R.sites[1].ix,R.sites[1].iy-24);
  mlabel(600,476,tt('Nutrients wash away'),R.px,555);
 }
}

// ----- 3D builders for the extra scenes -----
function build3x(g){
 const DS=THREE.DoubleSide;
 if(mScene=='xs'){
  const tube=(r,c,o)=>{const m=new THREE.Mesh(new THREE.CylinderGeometry(r,r,18,48,1,true),M3(c,o,{side:DS}));g.add(m);return m};
  tube(8,'#eef3dc',.22);tube(3,'#cfe0a8',.45);tube(2.2,'#eef4dd',.25);
  const cg=new THREE.SphereGeometry(.8,12,10),cm=M3('#e6f0cf',.55);
  [-2,0,2].forEach(y=>[7,5.9,4.8,3.8].forEach(r=>{const n=Math.floor(2*Math.PI*r/1.75);for(let i=0;i<n;i++){const a=i/n*6.283+r;const s=new THREE.Mesh(cg,cm);s.position.set(Math.cos(a)*r,y,Math.sin(a)*r);g.add(s)}}));
  const bm=M3('#8a3b1f');for(let y=-8;y<=8;y+=2){const t=new THREE.Mesh(new THREE.TorusGeometry(3,.09,6,48),bm);t.rotation.x=Math.PI/2;t.position.y=y;g.add(t)}
  const xm=M3('#b0306a'),pm=M3('#7fbf5a'),XV=[];
  for(let i=0;i<4;i++){const a=i*Math.PI/2;g.add(rod3(V3(Math.cos(a)*1.3,-9,Math.sin(a)*1.3),V3(Math.cos(a)*1.3,9,Math.sin(a)*1.3),.5,xm));XV.push(a);
   const b=a+Math.PI/4;g.add(rod3(V3(Math.cos(b)*1.6,-9,Math.sin(b)*1.6),V3(Math.cos(b)*1.6,9,Math.sin(b)*1.6),.25,pm))}
  g.add(rod3(V3(0,-9,0),V3(0,9,0),.6,xm));
  T3.tick=()=>{
   if(drnd()<.12){const a=drnd()*6.283,y=-7+drnd()*14,t=['N','A','P','K','W'][Math.floor(drnd()*5)],xa=Math.round(a/(Math.PI/2))*Math.PI/2,P0=r=>V3(Math.cos(a)*r,y,Math.sin(a)*r);
    p3(t,[P0(12),P0(8.2),P0(5),P0(3.3),P0(2.6),V3(Math.cos(xa)*1.3,y,Math.sin(xa)*1.3),V3(Math.cos(xa)*1.3,9.5,Math.sin(xa)*1.3)],.08)}
   if(drnd()<.04){const b=(Math.floor(drnd()*4)+.5)*Math.PI/2,y=-6+drnd()*12,a=drnd()*6.283;p3('S',[V3(Math.cos(b)*1.6,9,Math.sin(b)*1.6),V3(Math.cos(b)*1.6,y,Math.sin(b)*1.6),V3(Math.cos(a)*5.5,y,Math.sin(a)*5.5)],.07)}};
 }else if(mScene=='tip'){
  const bm=M3('#e6efcf');const body=new THREE.Mesh(new THREE.CylinderGeometry(2.2,2.2,16,32),bm);body.rotation.z=Math.PI/2;body.position.x=-8;g.add(body);
  const prof=[];for(let i=0;i<=16;i++){const y=i/16*4;prof.push(new THREE.Vector2(2.2*Math.sqrt(Math.max(0,1-y/4))+.001,y))}
  const tip=new THREE.Mesh(new THREE.LatheGeometry(prof,32),bm);tip.rotation.z=-Math.PI/2;g.add(tip);
  const cprof=[];for(let i=0;i<=10;i++){const y=2+i/10*2.15;cprof.push(new THREE.Vector2(2.35*Math.sqrt(Math.max(0,1-y/4.15))+.001,y))}
  const cap=new THREE.Mesh(new THREE.LatheGeometry(cprof,32),M3('#e8d0a0'));cap.rotation.z=-Math.PI/2;g.add(cap);
  const muc=new THREE.Mesh(new THREE.SphereGeometry(3.4,32,20),M3('#9fd0f0',.16));muc.scale.set(1.5,1,1);muc.position.x=1.5;g.add(muc);
  const hm=M3('#eef3dc');for(let i=0;i<50;i++){const x=-16+drnd()*7,a=drnd()*6.283,l=1.5+drnd()*2;g.add(rod3(V3(x,Math.cos(a)*2.1,Math.sin(a)*2.1),V3(x,Math.cos(a)*(2.1+l),Math.sin(a)*(2.1+l)),.06,hm))}
  const kb=S.bact?.25+lv.bact:.08,bg=new THREE.CylinderGeometry(.09,.09,.45,6),bmt=M3('#3f9a4a'),dm=new THREE.Object3D(),n=Math.round(20+kb*120);
  const im=new THREE.InstancedMesh(bg,bmt,n);for(let i=0;i<n;i++){const x=-14+drnd()*16,a=drnd()*6.283,r=(x>0?2.2*Math.sqrt(Math.max(0,1-x/4)):2.2)+.15;dm.position.set(x,Math.cos(a)*r,Math.sin(a)*r);dm.rotation.set(drnd()*3,drnd()*3,drnd()*3);dm.updateMatrix();im.setMatrixAt(i,dm.matrix)}g.add(im);
  const PG2={bc:new THREE.SphereGeometry(.38,12,10)},bcm=M3('#f3e4b8');
  T3.tick=()=>{
   if(drnd()<.04){const m=new THREE.Mesh(PG2.bc,bcm),d=rdir();d.x=Math.abs(d.x)+.4;d.normalize();m.position.set(3.2,d.y*1.2,d.z*1.2);g.add(m);T3.parts.push({m,path:[m.position.clone().add(d.clone().multiplyScalar(5))],j:0,sp:.01})}
   if(drnd()<.12)p3('S',[V3(1+drnd()*2.5,(drnd()-.5)*2,(drnd()-.5)*2),V3(2+drnd()*4,(drnd()-.5)*7,(drnd()-.5)*7)],.03);
   if(drnd()<(S.path?.05:.006)){const d=rdir();const st=d.clone().multiplyScalar(16),killed=drnd()<Math.min(.9,kb*.8);
    p3('O',killed?[st,st.clone().lerp(V3(3,0,0),.6+drnd()*.25)]:[st,V3(3.2,(drnd()-.5)*1.5,(drnd()-.5)*1.5)],.07)}};
 }else if(mScene=='cec'){
  // two clay or humus particles: left in pH 6.5 soil, right in pH 4.8 soil (a drawing: ions are far too small to see)
  const TX={},tex=t=>{if(TX[t])return TX[t];const c=document.createElement('canvas');c.width=c.height=128;const x=c.getContext('2d',{willReadFrequently:true}),[lab,bg,fg]=CEI[t];
    x.fillStyle=bg;x.beginPath();x.arc(64,64,58,0,7);x.fill();x.lineWidth=t=='Al'?10:5;x.strokeStyle=t=='Al'?'#e0503c':'rgba(20,30,28,.6)';x.stroke();
    x.fillStyle=fg;x.font=`800 ${lab.length>3?36:44}px system-ui,-apple-system,"Segoe UI",Roboto,sans-serif`;x.textAlign='center';x.textBaseline='middle';x.fillText(lab,64,68);
    return TX[t]=new THREE.SpriteMaterial({map:new THREE.CanvasTexture(c)})};
  const R3=t=>t=='H'?1.25:t=='Al'?2:1.75,ion=(t,p)=>{const s=new THREE.Sprite(tex(t));s.scale.setScalar(R3(t));s.position.copy(p);g.add(s);return s};
  const tag=(txt,col,p)=>{const c=document.createElement('canvas');c.width=256;c.height=96;const x=c.getContext('2d',{willReadFrequently:true});x.fillStyle=col;x.beginPath();x.roundRect(4,4,248,88,18);x.fill();
    x.fillStyle='#fff';x.font='800 54px system-ui,-apple-system,"Segoe UI",Roboto,sans-serif';x.textAlign='center';x.textBaseline='middle';x.fillText(txt,128,52);
    const s=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(c)}));s.scale.set(4.6,1.72,1);s.position.copy(p);g.add(s)};
  const clay=M3('#7a4f2c'),clay2=M3('#9b6a3f'),siteM=M3('#16201f'),minus=M3('#ffffff'),hairM=M3('#e6f0cf'),burnt=M3('#5a3a22');
  const PP=[{cx:-8,ok:true,a:['Ca','Ca','K','Mg','Ca','NH4','Ca','Mg','Ca','K','Mg','Ca','NH4','Ca','H','Mg']},{cx:8,ok:false,a:['H','Al','H','Ca','Al','H','Al','H','Al','H','K','Al','H','Mg','Al','H']}];
  PP.forEach(P=>{
   [-.55,0,.55].forEach((y,i)=>{const b=new THREE.Mesh(new THREE.BoxGeometry(11,.5,7.2),i==1?clay2:clay);b.position.set(P.cx,y,0);g.add(b)});
   P.tip=V3(P.cx-3.4,4.4,0);
   g.add(rod3(V3(P.tip.x,12,0),P.tip,.6,hairM));const tp=new THREE.Mesh(new THREE.SphereGeometry(.6,16,12),P.ok?hairM:burnt);tp.position.copy(P.tip);g.add(tp);
   tag(P.ok?'pH 6.5':'pH 4.8',P.ok?'#2f7d4a':'#b23a2e',V3(P.cx+1.6,7.8,0));
   P.sites=P.a.map((t,i)=>{const top=i<8,k=i%8,x=P.cx-3.9+(k%4)*2.6,z=k<4?-1.8:1.8,y=top?.85:-.85,pos=V3(x,top?2.05:-2.05,z);
    const m=new THREE.Mesh(new THREE.SphereGeometry(.26,12,10),siteM);m.position.set(x,y,z);g.add(m);
    const mi=new THREE.Mesh(new THREE.BoxGeometry(.3,.07,.07),minus);mi.position.set(x,y+(top?.27:-.27),z);g.add(mi);
    g.add(rod3(V3(x,y,z),pos,.04,siteM));
    return{t,pos,busy:0,sp:ion(t,pos)}});
  });
  const setS=(s,t)=>{s.t=t;s.sp.material=tex(t);s.sp.scale.setScalar(R3(t));s.busy=0};
  const mv=(t,path,sp,end)=>{if(T3.parts.length>120)return;const m=ion(t,path[0]);T3.parts.push({t,m,path,j:1,sp,end})};
  const nut=()=>['Ca','Ca','Mg','K','NH4'][Math.floor(drnd()*5)];
  const down=(p,P)=>[p.clone(),V3(p.x+(p.x<P.cx?-1:1)*(6.3-Math.abs(p.x-P.cx)),p.y,p.z),V3(P.cx+(p.x<P.cx?-3:3),-9,p.z),V3(P.cx+(p.x<P.cx?-2.5:2.5),-15,p.z)];
  const pick=(P,f)=>{const s=P.sites.filter(s=>!s.busy&&f(s));return s.length?s[Math.floor(drnd()*s.length)]:null};
  T3.tick=()=>{
   const L=PP[0],R=PP[1];let s;
   // living side: the root gives H+ and takes the nutrient it frees; decaying organic matter tops the places back up
   if(drnd()<.03&&(s=pick(L,s=>s.t!='H'))){s.busy=1;mv('H',[L.tip.clone(),s.pos.clone()],.09,()=>{const o=s.t;setS(s,'H');mv(o,[s.pos.clone(),L.tip.clone()],.09)})}
   if(drnd()<.022&&(s=pick(L,s=>s.t=='H'))){s.busy=1;mv(nut(),[V3(L.cx+3+drnd()*2,12,(drnd()-.5)*4),s.pos.clone()],.08,()=>{const o=s.t;setS(s,nut());mv(o,down(s.pos,L),.07)})}
   // acid side: aluminium takes the places, the freed nutrients and new fertiliser fall through with the rain
   if(drnd()<.016&&(s=pick(R,s=>s.t!='H'&&s.t!='Al'))){s.busy=1;mv('Al',[V3(R.cx+6,s.pos.y,s.pos.z),s.pos.clone()],.07,()=>{const o=s.t;setS(s,'Al');mv(o,down(s.pos,R),.07)})}
   else if(drnd()<.01&&(s=pick(R,s=>s.t=='H'))){s.busy=1;mv(nut(),[V3(s.pos.x,12,s.pos.z),s.pos.clone()],.08,()=>{const o=s.t;setS(s,nut());mv(o,down(s.pos,R),.07)})}
   if(drnd()<.03){const x=R.cx-5+drnd()*10,z=(drnd()-.5)*5;mv(nut(),[V3(x,12,z),V3(x,3.4,z),V3(x<R.cx?R.cx-6.4:R.cx+6.4,0,z),V3(x<R.cx?R.cx-3:R.cx+3,-9,z),V3(x<R.cx?R.cx-2.5:R.cx+2.5,-15,z)],.08)}
   if(drnd()<.015)mv('H',[R.tip.clone(),down(R.tip,R)[1],V3(R.tip.x-2,-15,0)],.06);
  };
 }else{
  const sm=M3('#d9c08a',1,{flatShading:true});for(let i=0;i<8;i++){const m=new THREE.Mesh(new THREE.IcosahedronGeometry(1.3+drnd()*.8,0),sm);m.position.copy(rdir().multiplyScalar(1.5+drnd()*3.5));m.rotation.set(drnd()*3,drnd()*3,0);g.add(m)}
  const sg=new THREE.SphereGeometry(1,12,10),stm=M3('#b99c75');for(let i=0;i<40;i++){const m=new THREE.Mesh(sg,stm);m.scale.setScalar(.35+drnd()*.3);m.position.copy(rdir().multiplyScalar(2+drnd()*4));g.add(m)}
  const dm=new THREE.Object3D(),ci=new THREE.InstancedMesh(new THREE.BoxGeometry(.5,.07,.35),M3('#7a5b45'),160);
  for(let i=0;i<160;i++){dm.position.copy(rdir().multiplyScalar(1+Math.cbrt(drnd())*5));dm.rotation.set(drnd()*3,drnd()*3,drnd()*3);dm.updateMatrix();ci.setMatrixAt(i,dm.matrix)}g.add(ci);
  const om=M3('#3a2414',1,{flatShading:true});for(let i=0;i<8;i++){const m=new THREE.Mesh(new THREE.DodecahedronGeometry(.6,0),om);m.position.copy(rdir().multiplyScalar(2+drnd()*3.5));g.add(m)}
  const cr=1.6+wlF()*1.6,core=new THREE.Mesh(new THREE.SphereGeometry(cr,32,20),M3('#5096d2',.4));g.add(core);
  const film=new THREE.Mesh(new THREE.SphereGeometry(6.3,40,24),M3('#9ed0ea',.12,{side:DS}));g.add(film);
  const hm=M3('#faf4e1');for(let k=0;k<5;k++){const pts=[];const ax=rdir();for(let i=0;i<10;i++){const v=rdir();pts.push(v.multiplyScalar(6.2+Math.sin(i+k)*.4))}g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts,true),80,.09,6,true),hm))}
  const kb=S.bact?.4+lv.bact*.6:.25,nb=Math.round(40+kb*80),bi=new THREE.InstancedMesh(new THREE.CylinderGeometry(.08,.08,.4,6),M3('#3f9a4a'),nb);
  for(let i=0;i<nb;i++){dm.position.copy(rdir().multiplyScalar(1.5+drnd()*4.5));dm.rotation.set(drnd()*3,drnd()*3,drnd()*3);dm.updateMatrix();bi.setMatrixAt(i,dm.matrix)}g.add(bi);
  const amo=new THREE.Mesh(new THREE.SphereGeometry(.8,20,14),M3('#bea0dc',.9));g.add(amo);let at=0;
  T3.tick=()=>{
   at+=.005;amo.position.set(Math.cos(at)*4.6,Math.sin(at*1.3)*2,Math.sin(at)*4.6);amo.scale.set(1+Math.sin(at*20)*.15,1-Math.sin(at*20)*.1,1);
   const m=mtF();
   if(drnd()<.05*m*kb*2){const st=rdir().multiplyScalar(4+drnd()*2);p3('A',[st,st.clone().multiplyScalar(.95).add(rdir().multiplyScalar(.6))],.02,p=>{
     if(drnd()<phN()){p3('N',[p.m.position.clone(),V3(0,0,0).add(rdir().multiplyScalar(cr*.6))],.03,q=>{p3('gas',[q.m.position.clone(),q.m.position.clone().add(V3(0,12,0))],.05)})}})}
  };
 }
}

// ----- 3D (three.js loaded on first use) -----
let T3=null;
// one download shared by every request; a failed one may be tried again later
let load3P=null;
function load3(){if(window.THREE)return Promise.resolve();if(!load3P)load3P=new Promise((res,rej)=>{const s=document.createElement('script');s.src='vendor/three.min.js?v=r128';s.onload=res;s.onerror=rej;document.head.appendChild(s)}).catch(e=>{load3P=null;throw e});return load3P}
function init3(){
 const el=$('#m3'),R=new THREE.WebGLRenderer({antialias:true,alpha:true});
 R.setPixelRatio(Math.min(2,devicePixelRatio||1));el.appendChild(R.domElement);
 const sc3=new THREE.Scene(),cam=new THREE.PerspectiveCamera(40,MW/MH,.1,300);
 sc3.add(new THREE.HemisphereLight(0xffffff,0x443322,.85));const dl=new THREE.DirectionalLight(0xffffff,.9);dl.position.set(6,12,10);sc3.add(dl);
 T3={R,sc3,cam,g:null,rx:.35,ry:-.6,zoom:34,drag:null,parts:[],tick:()=>{}};
 const size=()=>{const w=el.clientWidth;if(!w)return;const h=w*MH/MW;R.setSize(w,h);cam.aspect=w/h;cam.updateProjectionMatrix()};
 const ro3=new ResizeObserver(size);ro3.observe(el);size();
 el.addEventListener('wheel',e=>{e.preventDefault();T3.zoom=cl(T3.zoom+e.deltaY*.02,14,60)},{passive:false});
}
const V3=(x,y,z)=>new THREE.Vector3(x,y,z);
const M3=(c,o=1,x={})=>new THREE.MeshStandardMaterial(Object.assign({color:c,transparent:o<1,opacity:o,roughness:.55,depthWrite:o>=1},x));
function rod3(a,b,r,m){const d=b.clone().sub(a),L=d.length(),me=new THREE.Mesh(new THREE.CylinderGeometry(r*.8,r,L,10),m);me.position.copy(a).add(b).multiplyScalar(.5);me.quaternion.setFromUnitVectors(V3(0,1,0),d.normalize());return me}
let PG=null,PM=null;
function pgeo(){if(PG)return;PG={P:new THREE.SphereGeometry(.3,12,8),N:new THREE.OctahedronGeometry(.36),K:new THREE.TetrahedronGeometry(.42),H:new THREE.SphereGeometry(.16,8,6),S:new THREE.BoxGeometry(.42,.42,.42),O:new THREE.SphereGeometry(.2,8,6),N2:new THREE.SphereGeometry(.22,10,8),A:new THREE.DodecahedronGeometry(.32),U:new THREE.CylinderGeometry(.32,.32,.24,6),gas:new THREE.SphereGeometry(.24,10,8)};PM={};for(const k in COL)PM[k]=M3(COL[k],1,{emissive:COL[k],emissiveIntensity:.25})}
function pmesh(t){const m=new THREE.Mesh(PG[t],PM[t]);if(t=='N2'){const b=new THREE.Mesh(PG.N2,PM.N2);b.position.x=.34;m.add(b)}T3.g.add(m);return m}
function p3(t,path,sp,end){if(T3.parts.length>220)return;const m=pmesh(t);m.position.copy(path[0]);T3.parts.push({t,m,path,j:1,sp,end})}
function step3(){
 for(let i=T3.parts.length-1;i>=0;i--){const p=T3.parts[i];
  if(p.free){p.free(p);continue}
  let v=p.sp;while(v>0&&p.j<p.path.length){const q=p.path[p.j],d=p.m.position.distanceTo(q);if(d<=v){p.m.position.copy(q);p.j++;v-=d}else{p.m.position.lerp(q,v/d);v=0}}
  p.m.rotation.x+=.03;p.m.rotation.y+=.02;
  if(p.j>=p.path.length){T3.g.remove(p.m);T3.parts.splice(i,1);if(p.end)p.end(p)}}
}
function rdir(){return V3(drnd()-.5,drnd()-.5,drnd()-.5).normalize()}
// the old 3D scene's shapes, colours and pictures are freed when a new one is built, so switching scenes doesn't pile up memory
function free3(g){g.traverse(o=>{if(o.geometry)o.geometry.dispose();const m=o.material;(Array.isArray(m)?m:m?[m]:[]).forEach(x=>{if(x.map)x.map.dispose();x.dispose()})})}
function build3(){
 pgeo();if(T3.g){T3.sc3.remove(T3.g);free3(T3.g)}T3.g=new THREE.Group();T3.sc3.add(T3.g);T3.parts=[];T3.zoom=mScene=='cec'?31:34;
 if(['xs','tip','agg','cec'].includes(mScene)){build3x(T3.g);return}
 const g=T3.g,DS=THREE.DoubleSide;
 if(mScene=='hair'){
  const wall=new THREE.Mesh(new THREE.CylinderGeometry(1.8,1.8,24,40,1,true),M3('#e8f0c8',.38,{side:DS}));wall.rotation.z=Math.PI/2;g.add(wall);
  const tip=new THREE.Mesh(new THREE.SphereGeometry(1.8,40,20,0,Math.PI*2,0,Math.PI/2),M3('#e8f0c8',.38,{side:DS}));tip.rotation.z=-Math.PI/2;tip.position.x=12;g.add(tip);
  const mem=new THREE.Mesh(new THREE.CylinderGeometry(1.45,1.45,23.6,32,1,true),M3('#6fb24f',.28,{side:DS}));mem.rotation.z=Math.PI/2;g.add(mem);
  const nu=new THREE.Mesh(new THREE.SphereGeometry(.85,20,14),M3('#b89fd0'));nu.position.x=10;g.add(nu);
  const TR3=[];for(let i=0;i<40;i++){const t=['H','K','N','P'][i%4],x=-10+drnd()*20,a=drnd()*6.28,n=V3(0,Math.cos(a),Math.sin(a)),pos=V3(x,0,0).add(n.clone().multiplyScalar(1.8));
   const b=new THREE.Mesh(new THREE.BoxGeometry(.5,.55,.5),M3(COL[t]));b.position.copy(pos);b.quaternion.setFromUnitVectors(V3(0,1,0),n);g.add(b);TR3.push({t,pos,n})}
  const blobs=[];for(let i=0;i<7;i++){const r=1.4+drnd()*1.2,a=i*.9+drnd()*.4,d=8+drnd()*3,c=V3(-10+i*3.4,Math.cos(a)*d,Math.sin(a)*d);
   const m=new THREE.Mesh(new THREE.IcosahedronGeometry(r,0),M3('#8a6a48',1,{flatShading:true}));m.position.copy(c);g.add(m);
   const w=new THREE.Mesh(new THREE.SphereGeometry(r*1.22,20,14),M3('#7fc4e8',.16));w.position.copy(c);g.add(w);blobs.push({c,r})}
  const into=(p,tr)=>{p.free=null;p.path=[tr.pos.clone(),V3(tr.pos.x,0,0).add(tr.n.clone().multiplyScalar(.9)),V3(-13,(drnd()-.5)*.8,(drnd()-.5)*.8)];p.j=0;p.sp=.07};
  const freeF=p=>{p.age++;const ps=p.m.position;ps.add(V3((drnd()-.5)*.12,(drnd()-.5)*.12,(drnd()-.5)*.12));
   const tgt=p.tr.pos.clone().add(p.tr.n.clone().multiplyScalar(.45)),d=ps.distanceTo(tgt);ps.lerp(tgt,Math.min(1,.045/d));
   if(d<.35)into(p,p.tr);if(p.age>2500){T3.g.remove(p.m);T3.parts.splice(T3.parts.indexOf(p),1)}};
  const pick=t=>{const o=TR3.filter(r=>ACC[r.t].includes(t));return o[Math.floor(drnd()*o.length)]};
  T3.tick=()=>{
   for(const t of ['N','P','K'])if(drnd()<.05*avail(t)){
    let st;if(t=='K'&&drnd()<.5){const b=blobs[Math.floor(drnd()*blobs.length)];st=b.c.clone().add(rdir().multiplyScalar(b.r))}else{const a=drnd()*6.28,d=4+drnd()*6;st=V3(-11+drnd()*22,Math.cos(a)*d,Math.sin(a)*d)}
    const m=pmesh(t);m.position.copy(st);T3.parts.push({t,m,age:0,tr:pick(t),free:freeF})}
   if(drnd()<.06){const tr=TR3.filter(r=>r.t=='H')[Math.floor(drnd()*10)];
    p3('H',[V3(tr.pos.x,0,0).add(tr.n.clone().multiplyScalar(1.1)),tr.pos.clone().add(tr.n.clone().multiplyScalar(2.5+drnd()*2))],.05,p=>{const m=pmesh('H');m.position.copy(p.m.position);T3.parts.push({t:'H',m,age:0,tr:pick('H'),free:freeF})})}
  };
 }else if(mScene=='arb'){
  const cell=new THREE.Mesh(new THREE.SphereGeometry(8,40,28),M3('#cfe6b0',.16,{side:DS}));cell.scale.set(1.35,1,1);g.add(cell);
  const wall=new THREE.Mesh(new THREE.SphereGeometry(8.25,18,10),new THREE.MeshBasicMaterial({color:'#c2b48a',wireframe:true,transparent:true,opacity:.09}));wall.scale.set(1.35,1,1);g.add(wall);
  const nu=new THREE.Mesh(new THREE.SphereGeometry(1.5,24,16),M3('#b89fd0'));nu.position.set(6.5,3.8,2);g.add(nu);
  const k=S.myco?lv.myco:0,fm=M3('#f6edd2',.25+.75*Math.min(1,k*1.4));
  g.add(rod3(V3(-24,0,0),V3(-10.8,0,0),.85,fm));
  const N3=[{p:V3(-10.8,0,0),par:-1},{p:V3(-7.5,0,0),par:0}];g.add(rod3(N3[0].p,N3[1].p,.8,fm));
  const inside=v=>(v.x/10.2)**2+(v.y/7.5)**2+(v.z/7.5)**2<1;
  (function br(i,dir,len,d){if(d>6)return;for(let c=0;c<2;c++){const nd=dir.clone().add(rdir().multiplyScalar(.95)).normalize();let e=N3[i].p.clone().add(nd.clone().multiplyScalar(len));let tries=0;while(!inside(e)&&tries++<6)e.lerp(N3[i].p,.4);
   N3.push({p:e,par:i});g.add(rod3(N3[i].p,e,Math.max(.09,.62*.72**d),fm));br(N3.length-1,nd,len*.76,d+1)}})(1,V3(1,0,0),4.6,1);
  const kids3=N3.map(()=>0);N3.forEach(n=>{if(n.par>=0)kids3[n.par]++});const tips=N3.map((n,i)=>i).filter(i=>!kids3[i]);
  const ch=i=>{const a=[];while(i>=0){a.push(N3[i].p.clone());i=N3[i].par}return [V3(-24,0,0)].concat(a.reverse())};
  const edge=()=>{const v=rdir();v.x=Math.abs(v.x)+.3;v.normalize();return V3(v.x*10,v.y*7.3,v.z*7.3)};
  T3.tick=()=>{const k=S.myco?lv.myco:0;
   if(drnd()<.12*k){const t=tips[Math.floor(drnd()*tips.length)];p3('P',ch(t).concat([N3[t].p.clone().add(rdir().multiplyScalar(1)),edge()]),.09)}
   if(drnd()<.03*k){const t=tips[Math.floor(drnd()*tips.length)];p3('K',ch(t).concat([edge()]),.09)}
   if(drnd()<.09*k){const t=tips[Math.floor(drnd()*tips.length)];p3('S',[edge(),N3[t].p.clone().add(rdir().multiplyScalar(.6))].concat(ch(t).reverse()),.09)}};
 }else{
  const RY=-10.4;
  const root=new THREE.Mesh(new THREE.CylinderGeometry(2.6,2.6,48,32),M3('#d9c9a5'));root.rotation.z=Math.PI/2;root.position.y=RY;g.add(root);
  const nod=new THREE.Mesh(new THREE.SphereGeometry(8,48,32),M3('#c98f7a',.2,{side:DS}));g.add(nod);
  const bar=new THREE.Mesh(new THREE.SphereGeometry(6.7,32,20),new THREE.MeshBasicMaterial({color:'#a04040',wireframe:true,transparent:true,opacity:.12}));g.add(bar);
  const k=S.rhiz?lv.rhiz:0,cells=[];
  for(let t=0;t<400&&cells.length<30;t++){const c=rdir().multiplyScalar(Math.cbrt(drnd())*5.4);if(cells.every(o=>o.c.distanceTo(c)>2.35))cells.push({c,inf:drnd()<.75})}
  cells.forEach(o=>{const m=new THREE.Mesh(new THREE.SphereGeometry(1.15,20,14),o.inf?M3('#e0708f',.25+.35*k):M3('#f7ecdc',.35));m.position.copy(o.c);g.add(m)});
  const inf=cells.filter(o=>o.inf),dm=new THREE.Object3D();
  const im=new THREE.InstancedMesh(new THREE.CylinderGeometry(.09,.09,.6,6),M3('#6d3f8f',.4+.6*k),inf.length*14);
  let n=0;inf.forEach(o=>{for(let j=0;j<14;j++){dm.position.copy(o.c).add(rdir().multiplyScalar(drnd()*.8));dm.rotation.set(drnd()*3,drnd()*3,drnd()*3);dm.updateMatrix();im.setMatrixAt(n++,dm.matrix)}});g.add(im);
  const strands=[0,1,2,3,4].map(i=>{const ph=i*1.256+.3,pts=[];for(let s=0;s<=14;s++){const th=Math.PI*(1-s/14*.8);pts.push(V3(Math.sin(th)*Math.cos(ph)*7.3,Math.cos(th)*7.3,Math.sin(th)*Math.sin(ph)*7.3))}
   pts.unshift(V3(0,RY+1.5,0));const cv3=new THREE.CatmullRomCurve3(pts);g.add(new THREE.Mesh(new THREE.TubeGeometry(cv3,48,.2,8),M3('#5a9a46')));return cv3.getPoints(30)});
  const out=[V3(0,RY,0),V3(-24,RY,0)];
  T3.tick=()=>{const k=S.rhiz?lv.rhiz:0;
   if(drnd()<.08*k){const d=rdir(),c=inf[Math.floor(drnd()*inf.length)];if(!c)return;p3('N2',[d.clone().multiplyScalar(15),d.clone().multiplyScalar(6.6),c.c.clone()],.08,p=>{
     let best=null,bd=1e9,bi=0,bs=null;strands.forEach(sp=>sp.forEach((q,i)=>{const dd=q.distanceTo(p.m.position);if(dd<bd){bd=dd;best=q;bi=i;bs=sp}}));
     const rest=[best.clone()].concat(bs.slice(0,bi).reverse()).concat(out);for(let x=0;x<2;x++)p3('A',[p.m.position.clone(),best.clone()],.09,()=>p3('U',rest.map(v=>v.clone()),.09))})}
   if(drnd()<.05*k){const sp=strands[Math.floor(drnd()*5)],i=5+Math.floor(drnd()*25),c=inf[Math.floor(drnd()*inf.length)];if(c)p3('S',[V3(24,RY,0),V3(0,RY,0)].concat(sp.slice(0,i+1)).concat([c.c.clone()]),.09)}
   if(drnd()<.04){const d=rdir();p3('O',[d.clone().multiplyScalar(15),d.clone().multiplyScalar(7+drnd()*.8)],.08)}};
 }
}
function run3(){
 if(!T3||!T3.g)return;
 if(!T3.drag&&!reduce)T3.ry+=.0025*vdt;
 T3.g.rotation.set(T3.rx,T3.ry,0);T3.cam.position.set(0,0,T3.zoom);T3.cam.lookAt(0,0,0);
 if(S.run)for(let i=0;i<vt;i++){T3.tick();step3()}
 T3.R.render(T3.sc3,T3.cam);
}
// req3 numbers each switch, so a download that ends after a newer switch changes nothing
let req3=0;
function set3(on){
 const id=++req3;m3on=on;$('#m3d').classList.toggle('on',on);$('#m3d').textContent=on?tt('2D view'):tt('3D view');
 $('#mcv').hidden=on;$('#m3').hidden=!on;$('#m3msg').textContent='';mzh();
 if(on){$('#m3msg').textContent=tt('Loading 3D…');load3().then(()=>{if(id!==req3)return;$('#m3msg').textContent='';if(!T3)init3();build3()}).catch(()=>{if(id!==req3)return;set3(false);$('#m3msg').textContent=tt('The 3D view could not load here, so the 2D view is shown.')})}
}
$('#m3d').onclick=()=>set3(!m3on);
// ---------- pinch-zoom and drag for the microscope drawings ----------
const MV={z:1,cx:MW/2,cy:MH/2};
function mvFix(){MV.z=cl(MV.z,1,4);const hw=MW/2/MV.z,hh=MH/2/MV.z;MV.cx=cl(MV.cx,hw,MW-hw);MV.cy=cl(MV.cy,hh,MH-hh);mcv.style.touchAction=MV.z>1.01?'none':'pan-y'}
function mvReset(){MV.z=1;MV.cx=MW/2;MV.cy=MH/2;mvFix()}
function mvZoom(f,x,y){const k=MW/mcv.clientWidth,sx=x*k-MW/2,sy=y*k-MH/2,wx=MV.cx+sx/MV.z,wy=MV.cy+sy/MV.z;MV.z=cl(MV.z*f,1,4);MV.cx=wx-sx/MV.z;MV.cy=wy-sy/MV.z;mvFix()}
function gest(el,h){ // one finger moves, two fingers pinch; positions are in CSS px inside el
 const pt=new Map();let last=null;
 const st=()=>{const a=[...pt.values()],r=el.getBoundingClientRect(),m={x:a[0].x-r.left,y:a[0].y-r.top,d:0,n:a.length};
  if(a.length>1){m.x=(a[0].x+a[1].x)/2-r.left;m.y=(a[0].y+a[1].y)/2-r.top;m.d=Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y)}return m};
 el.addEventListener('pointerdown',e=>{if(e.button>0)return;pt.set(e.pointerId,{x:e.clientX,y:e.clientY});try{el.setPointerCapture(e.pointerId)}catch(_){}last=st();if(h.down)h.down()});
 el.addEventListener('pointermove',e=>{if(!pt.has(e.pointerId))return;pt.set(e.pointerId,{x:e.clientX,y:e.clientY});const m=st();
  if(last&&m.n==last.n){if(m.n>1&&last.d>0)h.zoom(m.d/last.d,m.x,m.y);h.move(m.x-last.x,m.y-last.y,m.n)}last=m});
 const up=e=>{if(!pt.delete(e.pointerId))return;last=pt.size?st():null;if(!pt.size&&h.up)h.up()};
 el.addEventListener('pointerup',up);el.addEventListener('pointercancel',up);
 el.addEventListener('gesturestart',e=>e.preventDefault());
}
gest(mcv,{zoom:mvZoom,move:(dx,dy)=>{if(MV.z<=1.01)return;const k=MW/mcv.clientWidth;MV.cx-=dx*k/MV.z;MV.cy-=dy*k/MV.z;mvFix()}});
mcv.addEventListener('wheel',e=>{if(!e.ctrlKey&&MV.z<=1.01)return;e.preventDefault();const r=mcv.getBoundingClientRect();mvZoom(Math.exp(-e.deltaY*.0025),e.clientX-r.left,e.clientY-r.top)},{passive:false});
mcv.addEventListener('dblclick',e=>{const r=mcv.getBoundingClientRect();if(MV.z>3.9)mvReset();else mvZoom(2,e.clientX-r.left,e.clientY-r.top)});
gest($('#m3'),{down:()=>{if(T3)T3.drag=1},up:()=>{if(T3)T3.drag=null},
 zoom:f=>{if(T3)T3.zoom=cl(T3.zoom/f,14,60)},
 move:(dx,dy,n)=>{if(!T3||n>1)return;T3.ry+=dx*.008;T3.rx=cl(T3.rx+dy*.008,-1.4,1.4)}});
$('#mreset').onclick=()=>{if(m3on){if(T3){T3.rx=.35;T3.ry=-.6;T3.zoom=mScene=='cec'?31:34}}else mvReset()};
const mzh=()=>{$('#mzh').textContent=m3on?tt('Drag to rotate, pinch or scroll to zoom.'):tt('Pinch or double-tap to zoom in, then drag to look around.')};
mvFix();mzh();
mtext();mresize();
