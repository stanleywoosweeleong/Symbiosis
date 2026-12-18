/* js/controls.js: the interface. Soil partner switches and cards, the picture key, scenarios and the thumb wheel,
   sections and dialogs, fertiliser and the other controls that change S, the result panel, light and trend charts,
   and the quiz. */
// ---------- panel ----------
const PARTNERS=[
 {k:'myco',name:tt('Mycorrhizal fungi'),gives:tt('Phosphorus, water, some potassium'),gets:tt('Carbon: sugars and fats'),
  txt:tt('Fungal threads one fiftieth the width of a root extend the root system many times over, reaching phosphate trapped beyond the depletion zone.'),hk:'hypha'},
 {k:'rhiz',name:tt('Rhizobia'),gives:tt('Nitrogen fixed from air'),gets:tt('Carbon, mainly as malate, and a protected home'),
  txt:tt('Inside legume nodules these bacteria fix atmospheric nitrogen. It is expensive for the plant, so nodules shrink when soil nitrate is plentiful.'),hk:'nodule'},
 {k:'bact',name:tt('Soil bacteria'),gives:tt('Nitrogen and phosphorus from decay'),gets:tt('Root exudates'),
  txt:tt('Decomposers feeding on root exudates and organic matter release mineral nutrients. More organic matter means a bigger, busier microbial kitchen. Potassium needs no microbes: rain washes it out of dead leaves within days.'),hk:'bact'},
 {k:null,name:tt('The root itself'),gives:tt('Uptake, anchorage'),gets:tt('Sugar for growth'),
  txt:tt('Root tips and root hairs absorb water and mobile nitrate well, but empty the soil around them quickly for slow phosphate.'),hk:'root'}
];
$('#partnerTog').innerHTML=PARTNERS.filter(p=>p.k).map(p=>`<button id="t-${p.k}" aria-pressed="true"><span>${p.name}</span><small></small></button>`).join('');
$('#cards').innerHTML=PARTNERS.map(p=>`<article><h3>${p.name}</h3><dl class="trade"><dt>${tt('Gives')}</dt><dd>${p.gives}</dd><dt>${tt('Gets')}</dt><dd>${p.gets}</dd></dl><p>${p.txt}</p><button data-hl="${p.hk}">${tt('Show in the scene')}</button></article>`).join('');
document.querySelectorAll('[data-hl]').forEach(b=>b.onclick=()=>{show(b.dataset.hl);cv.scrollIntoView({behavior:reduce?'auto':'smooth',block:'center'})});
const PNAME={myco:()=>tt('Fungal hyphae'),rhiz:()=>tt('Rhizobia nodule'),bact:()=>tt('Bacteria'),path:()=>tt('Root rot spores')};
const PCOL={myco:'#c8e8ff',rhiz:'#f07a9a',bact:'#b8f57a',path:'#c9b3f5'};
// switching a partner on adds a little inoculum (spores, rhizobia, the pathogen's first infection); from then on it grows only on the sugar it is paid
function partnerSwitch(k){if(k=='rhiz'&&S.crop!='legume')return;S[k]=!S[k];if(S[k])lv[k]=Math.max(lv[k],k=='path'?.3:.2);rebuild();pops=pops.filter(o=>!o.name);if(!reduce)pops.push({burst:1,c:S[k]?PCOL[k]:'#6e5440',life:40},{txt:PNAME[k](),name:1,off:!S[k],c:S[k]?PCOL[k]:'#e9dcc6',life:110});syncUI()}
PARTNERS.filter(p=>p.k).forEach(p=>$('#t-'+p.k).onclick=()=>partnerSwitch(p.k));
$('#partnerTog').insertAdjacentHTML('beforeend','<button id="t-path" class="bad" aria-pressed="false"><span>'+tt('Root rot pathogen')+'</span><small></small></button>');
$('#t-path').onclick=()=>partnerSwitch('path');
/* picking a crop replants in the same scenario, like Replant: a legume gets the scenario's rhizobia back */
CROPS.forEach(k=>$('#cr-'+k).onclick=()=>{if(S.crop==k)return;keepRun();misStop();S.crop=k;try{localStorage.setItem('rsl-crop',k)}catch(e){}
 const p=curScen==null?{}:PRESETS[curScen][1];S.rhiz=p.rhiz??SDEF.rhiz;cropRule();startSoil(p);
 pops=pops.filter(o=>!o.name);if(!reduce)pops.push({txt:cropLabel(),name:1,c:'#e9f5d0',life:110});runStart();syncUI();renderRuns()});
/* Colour key for the particles in the scene: same shapes and colours as the drawing, on a soil-coloured tile */
{const g={W:c=>`<path d="M0-4.6 3.2 1A3.2 3.2 0 1 1-3.2 1z" fill="${c}"/>`,N:c=>`<path d="M0-4.6 4.6 0 0 4.6-4.6 0z" fill="${c}"/>`,A:c=>`<rect x="-3.9" y="-3.9" width="7.8" height="7.8" rx="2" fill="${c}"/>`,
  P:c=>`<circle r="3.8" fill="${c}"/>`,K:c=>`<path d="M0-4.6 4.6 3.4-4.6 3.4z" fill="${c}"/>`,S:c=>`<rect x="-3.2" y="-3.2" width="6.4" height="6.4" fill="${c}"/>`};
 const K=[['W','#3fb6f2',tt('Water')],['N','#b57cff',tt('Nitrate')],['A','#22b8a0',tt('Ammonium')],['P','#ff8a1f',tt('Phosphate')],['K','#ff4d6d',tt('Potassium')],['S','#ffd23f',tt('Sugar')]];
 $('#pkey').innerHTML=K.map(([t,c,n])=>`<li><svg viewBox="-6 -6 12 12" aria-hidden="true"><rect x="-6" y="-6" width="12" height="12" rx="2.5" fill="#3b2a1d"/>${g[t](c)}</svg><span>${n}</span></li>`).join('');}
/* Picture key for the living things in the scene, drawn like the scene itself; it lists only what is there now,
   so a farmer can tell a fungal thread from a root without turning the labels on */
const OKG={
 root:'<path d="M-5 -2C-1 -1 1 1 5 3" stroke="#8a6a48" stroke-width="2.6" fill="none" stroke-linecap="round"/><path d="M-5 -2.3C-1 -1.3 1 .7 5 2.7" stroke="#f1dfc0" stroke-width="1" fill="none" stroke-linecap="round"/>',
 myco:'<path d="M-5 4C-5 1-3 2-2 0S0-3 1-2 3 0 5-4" stroke="#1b120a" stroke-opacity=".5" stroke-width="1.5" fill="none"/><path d="M-5 4C-5 1-3 2-2 0S0-3 1-2 3 0 5-4" stroke="#d6eeff" stroke-width=".8" fill="none"/><circle cx="5" cy="-4" r=".9" fill="#f4faff"/>',
 rhiz:'<path d="M-6 3H6" stroke="#8a6a48" stroke-width="2"/><circle cy="0.6" r="2.9" fill="#b98a62" stroke="#28140a" stroke-opacity=".6" stroke-width=".5"/><circle cy="0.6" r="1.85" fill="#e0506e"/>',
 bact:'<g fill="#b8f57a" stroke="#1d3b10" stroke-width=".5"><ellipse cx="-2" cy="-1.5" rx="2.6" ry="1.2" transform="rotate(-25 -2 -1.5)"/><ellipse cx="2.2" cy="2" rx="2.6" ry="1.2" transform="rotate(20 2.2 2)"/></g>',
 path:'<path d="M-.5 0Q-3 2-5 0M-.5 0Q-3-2-5-1" stroke="#e7dcff" stroke-width=".6" fill="none"/><ellipse cx="1.5" rx="2.6" ry="1.7" fill="#c9b3f5" stroke="#2a1640" stroke-width=".5"/>',
 lockP:c=>`<circle r="4.2" fill="${c}"/><circle r="2.3" fill="#c2763a"/>`,
 burn:'<path d="M-5-3C-2-2 0 0 2 2" stroke="#8a6a48" stroke-width="2.4" fill="none" stroke-linecap="round"/><circle cx="2.6" cy="2.6" r="2.6" fill="#c9772f"/><circle cx="2.6" cy="2.6" r="1.4" fill="#5c3010"/>',
 leach:'<path d="M0-6V1" stroke="#b57cff" stroke-opacity=".6" stroke-width="1.8" stroke-linecap="round"/><path d="M0 0L3 3 0 6-3 3Z" fill="#b57cff"/>',
 aph:'<path d="M-1 6V-6" stroke="#3c7a2a" stroke-width="2"/><g fill="#a6d64e" stroke="#24360c" stroke-width=".5"><ellipse cx="1.6" cy="-3" rx="2" ry="1.4"/><ellipse cx="-3.4" cy="0" rx="2" ry="1.4"/><ellipse cx="1.8" cy="2.4" rx="2" ry="1.4"/></g>',
 al:'<path d="M-5-3C-2-2 0 0 2 2" stroke="#8a6a48" stroke-width="2.4" fill="none" stroke-linecap="round"/><circle cx="2.6" cy="2.6" r="2" fill="#3c1808"/>',
 pond:'<rect x="-6" y="1" width="12" height="5" fill="#6b4a31"/><rect x="-6" y="-3" width="12" height="4" fill="#4a8ccf"/><path d="M-5.5-3C-4-4.2-2.5-1.8-1-3S2-4.2 3.5-3 5-2.4 5.5-3" stroke="#d7eeff" stroke-width=".9" fill="none"/>',
 air:'<rect x="-6" y="-1" width="12" height="7" fill="#4a7fb5" opacity=".7"/><path d="M-4-5C-2-2-1 1 0 5" stroke="#3a4a52" stroke-width="2.6" fill="none" stroke-linecap="round"/><path d="M-4-5C-2-2-1 1 0 5" stroke="#9fb4bd" stroke-width="1.1" fill="none" stroke-linecap="round"/>',
 anox:'<rect x="-6" y="0" width="12" height="6" fill="#4a7fb5" opacity=".7"/><path d="M-4-5C-2-2-1 1 0 5" stroke="#8a6a48" stroke-width="2.4" fill="none" stroke-linecap="round"/><path d="M-1.2 1C-.6 3-.2 4 0 5" stroke="#26261f" stroke-width="2.6" fill="none" stroke-linecap="round"/>'};
let okeyK='',okeyW='';
// fixes the height of the name strip to the longest scenario name in this language, text size and width,
// so the page below the picture never jumps
function okeyFit(){
 const b=$('#scur'),sn=$('#sname'),w=b.clientWidth+'|'+document.documentElement.className;if(!b.clientWidth||w==okeyW)return;okeyW=w;
 const was=sn.textContent;b.style.minHeight='';let h=0;SORD.forEach(i=>{sn.textContent=PRESETS[i][0];h=Math.max(h,b.offsetHeight)});sn.textContent=was;b.style.minHeight=h+'px'}
addEventListener('resize',okeyFit);addEventListener('load',okeyFit);if(document.fonts)document.fonts.ready.then(()=>{okeyW='';okeyFit()});
let wkeyK='';
function okey(){
 /* the key lists every living thing that can appear, so it never changes size */
 const ico=k=>`<svg viewBox="-6 -6 12 12" aria-hidden="true"><rect x="-6" y="-6" width="12" height="12" rx="2.5" fill="#3b2a1d"/>${k=='lockP'?OKG.lockP(S.ph<6.5?'#6b2410':'#efe6cf'):OKG[k]}</svg>`;
 if(okeyK!=LANG){okeyK=LANG;const ul=$('#okey');ul.setAttribute('aria-label',tt('What you see in the soil'));
  // each entry also works like tapping that thing in the picture, by touch or keyboard (Tab, then Enter)
  ul.innerHTML=[['root','Root','root'],['myco','Fungal hyphae','hypha'],['rhiz','Rhizobia nodule','nodule'],['bact','Bacteria, enlarged','bact'],['path','Root rot spores, enlarged','path']].map(([k,n,i])=>`<li><button type="button" class="kbtn" data-show="${i}">${ico(k)}<span>${tt(n)}</span></button></li>`).join('');
  ul.querySelectorAll('[data-show]').forEach(b=>{b.onclick=()=>show(b.dataset.show)})}
 const it=[];
 if(lv.anox>.15)it.push(['anox',tt('Roots dying for lack of air')]);
 if(visN.some(i=>rootSt(i)==1))it.push(['air',tt('Roots in water-filled soil, short of air: they take up little')]);
 if(pondW>=3)it.push(['pond',tt('Water standing on the surface')]);
 if(phAv().P<.65)it.push(['lockP',tt('Phosphate locked in the soil')]);
 if(S.ph<5.1)it.push(['al',tt('Root tips hurt by aluminium')]);
 if(burnF()>.25)it.push(['burn',tt('Root tips burnt by too much fertiliser')]);
 if(deepN>5)it.push(['leach',tt('Nitrogen washing down past the roots')]);
 if(soilN>90)it.push(['aph',tt('Aphids on soft, lush shoots')]);
 const key=it.map(a=>a[0]).join()+(S.ph<6.5)+LANG;if(key==wkeyK)return;wkeyK=key;
 $('#wkey').innerHTML=it.slice(0,2).map(([k,n])=>`<li>${ico(k)}<span>${n}</span></li>`).join('');
}
/* On a Malaysian farm: which crops have which partner, what hurts or helps the fungi, a nodule check by eye */
{const ul=a=>'<ul>'+a.map(s=>`<li>${s}</li>`).join('')+'</ul>';
 const nod=(inner,ok)=>`<svg viewBox="0 0 120 96" aria-hidden="true"><path d="M8 82h104" stroke="#8a6a48" stroke-width="7" stroke-linecap="round"/><ellipse cx="60" cy="48" rx="42" ry="33" fill="#9b6b4c"/><ellipse cx="60" cy="48" rx="33" ry="25" fill="${inner}"/>`+
  (ok?'<circle cx="100" cy="16" r="13" fill="#2e8b3a"/><path d="M93 16l5 5 9-10" stroke="#fff" stroke-width="3.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>':'<circle cx="100" cy="16" r="13" fill="#c0392b"/><path d="M94 10l12 12M106 10l-12 12" stroke="#fff" stroke-width="3.5" stroke-linecap="round"/>')+'</svg>';
 $('#farmh').textContent=tt('On a Malaysian farm');
 $('#farm').innerHTML=
  `<article><h3>${tt('Which crops have which partner')}</h3>`+ul([tt('Durian, oil palm, rubber, banana, chilli and most fruit trees: mycorrhizal fungi, but no nodules.'),tt('Groundnut, long bean, soybean and the legume cover crops grown under young oil palm and rubber: rhizobia nodules as well as the fungi.'),tt('Every crop lives with soil bacteria, and organic matter feeds them.')])+'</article>'+
  `<article><h3>${tt('What hurts and what helps the fungi')}</h3><h4>${tt('Hurts')}</h4>`+ul([tt('Heavy phosphate fertiliser: the plant pays the fungus less.'),tt('Deep or repeated hoeing and tilling, which tears the fungal threads.'),tt('Bare ground with no living roots for months.'),tt('Spraying herbicide again and again, and some fungicides.')])+
  `<h4>${tt('Helps')}</h4>`+ul([tt('Living roots in the soil all year round.'),tt('Mulch from prunings and cut grass.'),tt('Cutting grass instead of spraying it, where labour allows.'),tt('Moderate amounts of phosphate fertiliser.')])+'</article>'+
  `<article><h3>${tt('Check nodules without a microscope')}</h3><p>${tt('Dig up a groundnut or long bean plant when it starts to flower, wash the roots gently and cut a nodule in half.')}</p>`+
  `<div class="nodfig"><figure>${nod('#e0587a',1)}<figcaption>${tt('Pink or red inside: fixing nitrogen')}</figcaption></figure><figure>${nod('#e4e8cf',0)}<figcaption>${tt('White, grey or green inside: not working')}</figcaption></figure></div>`+
  `<p>${tt('The pink colour is leghaemoglobin, which keeps oxygen low so the bacteria can fix nitrogen.')}</p></article>`;}

const PRESETS=[
 [tt('Living soil'),{myco:true,rhiz:true,bact:true,sun:.8,rain:.45,om:.65}],
 [tt('Soil without partners'),{myco:false,rhiz:false,bact:false,sun:.8,rain:.45,om:.2}],
 [tt('Drought'),{myco:true,rhiz:true,bact:true,sun:.95,rain:.03,om:.5,dry:true}],
 [tt('Heavy fertiliser'),{myco:true,rhiz:true,bact:true,sun:.8,rain:.45,om:.4,fert:true}],
 [tt('Shade'),{myco:true,rhiz:true,bact:true,sun:.2,rain:.45,om:.65}],
 [tt('Low potassium'),{myco:true,rhiz:true,bact:true,sun:.8,rain:.7,om:.15,lowK:true,tex:'sand'}],
 [tt('Downpour'),{myco:true,rhiz:true,bact:true,sun:.7,rain:1,om:.65}],
 [tt('Dusk'),{myco:true,rhiz:true,bact:true,sun:.1,rain:.3,om:.65}],
 [tt('Forest floor'),{myco:true,rhiz:true,bact:true,sun:.2,rain:.5,om:.85,plant:'shade'}],
 [tt('Acid soil (pH 4.8)'),{myco:true,rhiz:true,bact:true,sun:.8,rain:.5,om:.5,ph:4.8}],
 [tt('Over-limed soil (pH 8.2)'),{myco:true,rhiz:true,bact:true,sun:.8,rain:.4,om:.5,ph:8.2}],
 [tt('Waterlogged clay'),{myco:true,rhiz:true,bact:true,sun:.7,rain:.95,om:.65,tex:'clay',wet:true}],
 [tt('Root rot'),{myco:false,rhiz:true,bact:false,sun:.8,rain:.55,om:.65,path:true}],
 [tt('Highland farm (15 °C)'),{myco:true,rhiz:true,bact:true,sun:.7,rain:.6,om:.65,temp:15}],
 [tt('Heatwave (35 °C)'),{myco:true,rhiz:true,bact:true,sun:.95,rain:.3,om:.65,temp:35}],
 [tt('Day and night'),{myco:true,rhiz:true,bact:true,sun:.8,rain:.45,om:.65,dn:true}]
];
/* Scenario wheel: a thumb wheel beside the picture on its right, numbered 1 to 16 in the list's grouped order, with
   the scenario's name right below it. Slide it up for the next scenario, down for the one before; a flick runs on,
   and it always comes to rest on one number. Tapping the lower or upper half steps one; arrow keys and screen
   readers work it as a slider. The scenario changes once the wheel comes to rest. Tapping the name opens the
   grouped list of all 16, each with a line saying what it shows. A pick from the list is a browser-history step,
   so Back returns to the previous scenario (and closes the list first when it is open); the wheel replaces the
   current step instead, so Back doesn't walk through every number it rolled past. */
const SGROUPS=[
 [tt('Partners and feeding'),[[0,tt('Everyone trading: the baseline')],[1,tt('No fungi, rhizobia or helpful bacteria; few other microbes')],[3,tt('Fertiliser pours in; partners get lazy')],[5,tt('Sandy soil, little potassium')],[12,tt('Pathogen attacks; no protective microbes')]]],
 [tt('Light and time'),[[4,tt('Too little light for a sun plant')],[7,tt('Near the compensation point')],[8,tt('Shade plant on a rich, dim floor')],[15,tt('Watch sugar stop at night')]]],
 [tt('Water and weather'),[[2,tt('Fungi fetch water from far away')],[6,tt('Nitrate washes out')],[11,tt('No air for roots; N lost as gas')],[13,tt('Cool like Cameron Highlands: microbes slow down')],[14,tt('Respiration eats the sugar')]]],
 [tt('Soil chemistry'),[[9,tt('Like most Malaysian soils: aluminium harm, phosphate locked up')],[10,tt('Iron locked up: yellow young leaves')]]]
];
const SORD=SGROUPS.flatMap(g=>g[1].map(x=>x[0]));
const qa=s=>[...document.querySelectorAll(s)];
let curScen=0,openDlg=null,dlgBack=null; // the app opens on Living soil (the defaults in S)
const WH={el:$('#swheel'),drum:$('#swdrum'),pos:0,to:null,raf:0,drag:null,shown:-1,acc:0},WMAX=SORD.length-1,WA=26*Math.PI/180; // WA: angle between numbers on the drum
WH.drum.innerHTML=SORD.map((_,k)=>`<span>${k+1}</span>`).join('');WH.el.setAttribute('aria-valuemax',SORD.length);
const whNums=[...WH.drum.children],whK=p=>Math.max(0,Math.min(WMAX,Math.round(p)));
function whR(){return Math.max(18,WH.drum.clientHeight/2-4)} // drum radius in px
/* the wheel's steel: a machined camera dial seen edge-on. Lathe lines run round the drum, so they stay put while it
   turns; the knurled teeth down both edges sit on the same drum as the numbers and move with them (at the middle line
   they keep pace with the finger). Lighting comes from just above, so the top and bottom of the drum fall into shade. */
const WK={c:$('#swknurl'),w:0,h:0,dpr:0,lathe:null};
function whLathe(w,h,d){const o=document.createElement('canvas');o.width=w*d;o.height=h*d;const g=o.getContext('2d');if(!g)return null;
 g.scale(d,d);let sd=7;const rnd=()=>(sd=(sd*16807)%2147483647)/2147483647;
 for(let x=0;x<w;x+=.5){const v=rnd();g.fillStyle=v<.5?`rgba(255,255,255,${(.04+.09*v).toFixed(3)})`:`rgba(40,44,48,${(.03+.07*(v-.5)).toFixed(3)})`;g.fillRect(x,0,.5,h)}
 return o}
function whMetal(){
 const c=WK.c;if(!c)return;const w=c.clientWidth,h=c.clientHeight,d=Math.min(3,devicePixelRatio||1);if(!w||!h)return;
 if(w!==WK.w||h!==WK.h||d!==WK.dpr){WK.w=w;WK.h=h;WK.dpr=d;c.width=Math.round(w*d);c.height=Math.round(h*d);WK.lathe=whLathe(w,h,d)}
 const g=c.getContext('2d');if(!g)return;g.setTransform(d,0,0,d,0,0);g.clearRect(0,0,w,h);
 const Rw=h/2,ph=WH.pos*WA*whR()/Rw; // the drum's turn, so its surface moves with the numbers at the middle line
 const sh=g.createLinearGradient(0,0,0,h); // a steel cylinder lit from just above the middle
 [[0,'#5e656c'],[.12,'#9aa1a8'],[.34,'#e7eaed'],[.44,'#f6f7f8'],[.56,'#eceff1'],[.78,'#b4bac0'],[.92,'#7e858c'],[1,'#525960']].forEach(([o,k])=>sh.addColorStop(o,k));
 g.fillStyle=sh;g.fillRect(0,0,w,h);if(WK.lathe)g.drawImage(WK.lathe,0,0,w,h);
 const cw=Math.max(6,Math.round(w*.16)),st=WA/5; // collar width; five teeth to each number
 for(let j=Math.floor((ph-Math.PI/2)/st)-1;j<=Math.ceil((ph+Math.PI/2)/st)+1;j++){
  const a=j*st-ph,a0=Math.max(-Math.PI/2,a-st/2),a1=Math.min(Math.PI/2,a+st/2);if(a1<=a0)continue;
  const y0=Rw+Rw*Math.sin(a0),y1=Rw+Rw*Math.sin(a1),lit=Math.max(0,Math.cos(a-.12));
  const v=f=>{const q=Math.round(f);return `rgb(${q},${q+3},${q+6})`},hi=60+190*Math.pow(lit,1.3),lo=22+60*lit;
  const gr=g.createLinearGradient(0,y0,0,y1); // one ridge: lit upper flank, bright crest, shaded lower flank
  gr.addColorStop(0,v(lo*1.2));gr.addColorStop(.38,v(hi));gr.addColorStop(.5,v(hi*.86));gr.addColorStop(1,v(lo*.7));
  g.fillStyle=gr;g.fillRect(0,y0,cw,y1-y0+.4);g.fillRect(w-cw,y0,cw,y1-y0+.4);
  g.fillStyle=`rgba(12,14,16,${(.35+.4*lit).toFixed(2)})`;g.fillRect(0,y1-.6,cw,.8);g.fillRect(w-cw,y1-.6,cw,.8)} // the cut between teeth
 [[0,cw,0],[w-cw,cw,1]].forEach(([x,ww,r])=>{const e=g.createLinearGradient(x,0,x+ww,0); // the collar curves away at its outer edge
  e.addColorStop(r?1:0,'rgba(10,12,14,.42)');e.addColorStop(.55,'rgba(10,12,14,0)');e.addColorStop(r?0:1,'rgba(255,255,255,.1)');g.fillStyle=e;g.fillRect(x,0,ww,h)});
 g.fillStyle='rgba(20,22,25,.55)';g.fillRect(cw,0,1,h);g.fillRect(w-cw-1,0,1,h); // the machined step between teeth and face
 g.fillStyle='rgba(255,255,255,.5)';g.fillRect(cw+1,0,1,h);g.fillRect(w-cw-2,0,1,h);
}
function whDraw(){
 whMetal();
 const h=WH.drum.clientHeight,R=whR(),k=whK(WH.pos);
 whNums.forEach((s,j)=>{const a=(j-WH.pos)*WA;if(Math.abs(a)>1.4){s.style.visibility='hidden';return}
  const c=Math.cos(a);s.style.visibility='';s.classList.toggle('on',j==k);
  s.style.transform=`translateY(${(h/2+R*Math.sin(a)).toFixed(1)}px) translateY(-50%) scaleY(${c.toFixed(3)})`;s.style.opacity=(.25+.75*c*c).toFixed(3)});
 if(k!==WH.shown){if(WH.drag&&WH.shown>=0&&navigator.vibrate)try{navigator.vibrate(6)}catch(e){} // a small tick at each number while turning
  WH.shown=k;const n=PRESETS[SORD[k]][0];
  if(WH.drag||WH.to!=null)$('#sname').textContent=n; // the name follows the wheel while it turns
  WH.el.setAttribute('aria-valuenow',k+1);WH.el.setAttribute('aria-valuetext',n+', '+tt('Scenario {a} of {b}',{a:k+1,b:SORD.length}))}
}
function whStop(){cancelAnimationFrame(WH.raf);WH.raf=0;WH.to=null}
function whGo(k){ // roll to number k (0-based), then switch to that scenario
 k=whK(k);whStop();WH.to=k;
 if(reduce){WH.pos=k;whDone();return}
 const p0=WH.pos,t0=performance.now(),dur=Math.min(650,160+Math.abs(k-p0)*45);
 const step=t=>{const f=Math.min(1,(t-t0)/dur),e=1-Math.pow(1-f,3);WH.pos=p0+(k-p0)*e;whDraw();
  if(f<1)WH.raf=requestAnimationFrame(step);else{WH.raf=0;whDone()}};
 WH.raf=requestAnimationFrame(step);
}
function whDone(){const k=WH.to;WH.to=null;WH.pos=k;const i=SORD[k];
 if(i!==curScen){history.replaceState(Object.assign({},history.state,{scen:i,dlg:null}),'');preset(i)}else scenBar()}
function whStep(d){whGo((WH.to!=null?WH.to:whK(WH.pos))+d)}
WH.el.addEventListener('pointerdown',e=>{if(e.button>0)return;whStop();const t=performance.now();
 WH.drag={id:e.pointerId,y:e.clientY,p:WH.pos,moved:false,v:0,ly:e.clientY,lt:t};
 try{WH.el.setPointerCapture(e.pointerId)}catch(err){}WH.el.classList.add('grab');e.preventDefault()}); // no focus ring after a finger or mouse turn
WH.el.addEventListener('pointermove',e=>{const d=WH.drag;if(!d||e.pointerId!==d.id)return;
 const dy=e.clientY-d.y;if(Math.abs(dy)>6)d.moved=true;if(!d.moved)return;
 let p=d.p-dy/(whR()*WA); // sliding up brings the next numbers to the middle
 if(p<0)p/=3;else if(p>WMAX)p=WMAX+(p-WMAX)/3; // a soft stop past 1 and 16
 const t=performance.now(),dt=t-d.lt;if(dt>0){d.v=.7*(-(e.clientY-d.ly)/(whR()*WA)/dt)+.3*d.v;d.ly=e.clientY;d.lt=t}
 WH.pos=p;whDraw()});
function whUp(e,cancel){const d=WH.drag;if(!d||e.pointerId!==d.id)return;WH.drag=null;WH.el.classList.remove('grab');
 if(!d.moved&&!cancel){const r=WH.el.getBoundingClientRect();whStep(e.clientY<r.top+r.height/2?-1:1);return}
 const v=performance.now()-d.lt>90?0:d.v;whGo(Math.round(WH.pos+v*170))} // a flick carries on a little
WH.el.addEventListener('pointerup',e=>whUp(e,false));WH.el.addEventListener('pointercancel',e=>whUp(e,true));
WH.el.addEventListener('touchmove',e=>e.preventDefault(),{passive:false}); // turning the wheel never scrolls the page
WH.el.addEventListener('wheel',e=>{e.preventDefault();WH.acc+=e.deltaY;if(Math.abs(WH.acc)>=40){whStep(Math.sign(WH.acc));WH.acc=0}},{passive:false});
WH.el.addEventListener('keydown',e=>{const k={ArrowUp:1,ArrowRight:1,PageUp:3,ArrowDown:-1,ArrowLeft:-1,PageDown:-3}[e.key];
 if(k){e.preventDefault();e.stopPropagation();whStep(k)}else if(e.key=='Home'||e.key=='End'){e.preventDefault();e.stopPropagation();whGo(e.key=='Home'?0:WMAX)}});
new ResizeObserver(()=>whDraw()).observe(WH.el);
function scenBar(){
 const k=SORD.indexOf(curScen);if(k>=0&&!WH.drag&&WH.to==null)WH.pos=k;WH.shown=-1;whDraw();
 $('#sname').textContent=curScen==null?tt('Choose a scenario'):PRESETS[curScen][0];
 $('#scur').setAttribute('aria-label',tt('Scenario: {a}. Change scenario',{a:$('#sname').textContent}));
 qa('#slist button').forEach(b=>b.setAttribute('aria-current',+b.dataset.i===curScen));
}
{let n=0;$('#slist').innerHTML=SGROUPS.map(g=>`<li><h3>${g[0]}</h3><ul class="slist">${g[1].map(([i,d])=>`<li><button type="button" data-i="${i}"><span class="n">${++n}</span><span><b>${PRESETS[i][0]}</b><small>${d}</small></span></button></li>`).join('')}</ul></li>`).join('')}
history.replaceState(Object.assign({},history.state,{scen:0,dlg:null}),'');scenBar();
const pageParts=()=>qa('body>header,body>main,body>section,body>footer,body>nav');
function openD(d){
 history.pushState(Object.assign({},history.state,{dlg:d.id}),'');
 dlgBack=document.activeElement;openDlg=d;d.hidden=false;pageParts().forEach(e=>e.inert=true);
 const c=d.querySelector('[aria-current=true],[aria-pressed=true]');setTimeout(()=>{(c||d.querySelector('.sheet-x')).focus();if(c)c.scrollIntoView({block:'center'})},30);
}
function hideDlg(){if(!openDlg)return;openDlg.hidden=true;openDlg=null;pageParts().forEach(e=>e.inert=false);if(dlgBack)dlgBack.focus({preventScroll:true})}
function closeDlg(){if(!openDlg)return;if(history.state&&history.state.dlg)history.back();else hideDlg()}
addEventListener('popstate',e=>{
 const st=e.state;if(!st||!('scen' in st))return; // in-page links (#quiz and so on) are left alone
 if(openDlg&&!st.dlg){hideDlg();if(st.scen===curScen)return}
 if(st.dlg)return; // Forward into a closed list: ignore
 if(st.scen!==curScen){if(st.scen==null){curScen=null;scenBar()}else preset(st.scen)}
});
/* a pick in the list takes over the list's history entry, so Back goes to the scenario before */
$('#slist').onclick=e=>{const b=e.target.closest('button[data-i]');if(!b)return;const i=+b.dataset.i;
 whStop();hideDlg();if(i===curScen){history.back();return}history.replaceState({scen:i,dlg:null},'');preset(i)};
$('#scur').onclick=()=>openD($('#scenDlg'));
$('#themeBtn').onclick=()=>openD($('#themeDlg'));
/* Sections: tabs in the top bar on wide screens, a list behind the Sections button on phones (Quiz lives here).
   Each jump is a history step, so Back returns to where you were; picking from the list takes over the
   list's own history entry, so one Back closes nothing twice. */
const SECS=[['sim',tt('Simulation'),tt('Grow the plant; change partners, soil and weather')],['micro',tt('Microscope'),tt('Six scenes in 2D and 3D, with real microscopy guides')],
 ['challenges',tt('Challenges'),tt('Six missions to solve')],['quiz',tt('Quiz'),tt('24 questions on nutrient cycling')],
 ['partners',tt('Partners'),tt('Who gives what, and what each one gets')],['sources',tt('Sources'),tt('The science behind the app')],
 ['share',TL('分享','Share','Kongsi'),TL('二维码、WhatsApp 和安装','QR code, WhatsApp and install','Kod QR, WhatsApp dan pasang')]];
$('#tabs').innerHTML=SECS.filter(s=>s[0]!='share').map(([id,n])=>`<a href="#${id}" data-sec="${id}">${n}</a>`).join('');
$('#menuList').innerHTML=SECS.map(([id,n,d],i)=>`<li><button type="button" data-sec="${id}"><span class="n">${i+1}</span><span><b>${n}</b><small>${d}</small></span></button></li>`).join('');
function goSec(id,fromList){
 const el=document.getElementById(id);if(!el)return;
 if(fromList){hideDlg();history.replaceState(Object.assign({},history.state,{dlg:null}),'','#'+id)}
 else history.pushState(Object.assign({},history.state,{dlg:null}),'','#'+id);
 navTo=id;navY=null;markSec(id);armSettle(); // the bar shows the target at once and holds it while the page scrolls there
 el.scrollIntoView({behavior:reduce?'auto':'smooth'});
}
new ResizeObserver(()=>{const hd=$('header');document.documentElement.style.setProperty('--hdr',(getComputedStyle(hd).position=='sticky'?hd.offsetHeight:0)+'px')}).observe($('header'));
$('#bcur').onclick=()=>openD($('#menuDlg'));
const NAVS=SECS.map(s=>s[0]);let curSec='sim';
$('#bprev').onclick=()=>{const k=NAVS.indexOf(curSec);if(k>0&&tapOk())goSec(NAVS[k-1])};
$('#bnext').onclick=()=>{const k=NAVS.indexOf(curSec);if(k<NAVS.length-1&&tapOk())goSec(NAVS[k+1])};
function secBar(){const k=NAVS.indexOf(curSec),s=SECS.find(x=>x[0]==curSec);
 $('#bname').textContent=s[1];$('#bnum').textContent=tt('Section {a} of {b}',{a:k+1,b:NAVS.length});$('#bcur').setAttribute('aria-label',tt('Sections: ')+s[1]);
 $('#bprog').style.width=k/(NAVS.length-1)*100+'%';$('#bprev').disabled=k==0;$('#bnext').disabled=k==NAVS.length-1}
$('#menuX').onclick=closeDlg;$('#menuDlg').onclick=e=>{if(e.target.id=='menuDlg')closeDlg()};
$('#menuList').onclick=e=>{const b=e.target.closest('[data-sec]');if(b)goSec(b.dataset.sec,true)};
document.addEventListener('click',e=>{const a=e.target.closest('a[href^="#"]');if(!a||e.defaultPrevented)return;const id=a.getAttribute('href').slice(1);
 if(id=='top'){e.preventDefault();history.pushState(Object.assign({},history.state,{dlg:null}),'','#top');scrollTo({top:0,behavior:reduce?'auto':'smooth'});return}
 if(document.getElementById(id)){e.preventDefault();goSec(id)}});
/* The section you are reading is shown in the bottom bar, the tabs and the list. It is the last section whose
   top has passed a line 30% down the visible page (between the header, when pinned, and the bottom bar). At the
   very end of the page the last section whose heading is in view wins, so short final sections still count.
   After a jump the bar holds the target until the reader scrolls by themselves. */
let navTo=null,navY=null,navT=0;
function markSec(cur){curSec=cur;secBar();
 document.querySelectorAll('#menuList [data-sec]').forEach(b=>b.setAttribute('aria-current',b.dataset.sec==cur));
 document.querySelectorAll('#tabs [data-sec]').forEach(b=>b.setAttribute('aria-current',b.dataset.sec==cur))}
function readSec(){
 const hd=$('header'),bn=$('#bnav');
 const top=getComputedStyle(hd).position=='sticky'?hd.getBoundingClientRect().bottom:0;
 const bot=getComputedStyle(bn).display=='none'?innerHeight:bn.getBoundingClientRect().top;
 const ref=top+(bot-top)*.3,end=innerHeight+scrollY>=document.documentElement.scrollHeight-4;
 let cur=NAVS[0];
 NAVS.forEach(id=>{const t=document.getElementById(id).getBoundingClientRect().top;if(t<=ref||(end&&t<bot-60))cur=id});
 return cur}
function armSettle(){clearTimeout(navT);navT=setTimeout(()=>{if(navTo)navY=scrollY},250)}
function syncSec(){
 if(navTo){if(navY==null){armSettle();return}if(Math.abs(scrollY-navY)<32)return;navTo=null}
 const cur=readSec();if(cur!=curSec)markSec(cur)}
function freeSec(){if(navTo){navTo=null;syncSec()}} // the reader took over the scrolling
{let raf=0;addEventListener('scroll',()=>{if(!raf)raf=requestAnimationFrame(()=>{raf=0;syncSec()})},{passive:true})}
addEventListener('wheel',freeSec,{passive:true});addEventListener('touchmove',freeSec,{passive:true});
addEventListener('keydown',e=>{if(/^(Arrow|Page|Home|End| )/.test(e.key)&&!openDlg)freeSec()});
addEventListener('popstate',()=>{navTo=null;setTimeout(syncSec,60)}); // Back and Forward restore a scroll position
addEventListener('resize',()=>{if(!navTo)syncSec()});addEventListener('load',()=>{if(!navTo)syncSec()});
markSec(readSec());
$('#themeX').onclick=closeDlg;$('#themeDlg').onclick=e=>{if(e.target.id=='themeDlg')closeDlg()};
$('#themes').addEventListener('click',e=>{const b=e.target.closest('[data-th]');if(!b)return;themePick=b.dataset.th;
 try{localStorage.setItem('rsl-theme',themePick)}catch(err){} // a phone that refuses to save still switches for this visit
 applyTheme();closeDlg()});
$('#scenX').onclick=closeDlg;$('#scenDlg').onclick=e=>{if(e.target.id=='scenDlg')closeDlg()};
addEventListener('keydown',e=>{if(e.key=='Escape')closeDlg()});
let tapAt=0;const tapOk=()=>{const t=Date.now();if(t-tapAt<400)return false;tapAt=t;return true}; // a quick double tap moves one section
/* Every scenario starts from the same full set of settings, so nothing (such as the shade plant of Forest floor)
   carries over into the next one, and from the same random seed, so the same scenario always grows the same way. */
const SDEF={ph:6.5,temp:20,tex:'loam',dn:false,path:false,plant:'sun',myco:true,rhiz:true,bact:true,sun:.8,rain:.45,om:.65};
function preset(i){
 keepRun();misStop();
 const p=PRESETS[i][1];Object.assign(S,SDEF,p);delete S.fert;delete S.lowK;delete S.dry;delete S.wet;cropRule();startSoil(p);
 // run the first day at once, then fast-forward two more days in a blink, so each scenario opens with its
 // own look already grown in (a starved plant small, a thirsty one wilting) instead of after days of waiting
 for(let k=0;k<DAYL;k++)step();rebuild();ff=DAYL*2;if(reduce){while(ff>0){step();ff--}rebuild()}
 curScen=i;scenBar();runStart();syncUI();
}
/* A new seedling in the scenario's own starting soil: picking a scenario and pressing Replant both start here,
   so Drought keeps its dry topsoil, Low potassium its poor soil and Heavy fertiliser its extra fertiliser. */
function startSoil(p){
 seed=SEED;reset();
 if(p.fert){fert('N',45,1);fert('A',45,1);fert('P',60,1);fert('K',50,1)}
 if(p.lowK){parts=parts.filter(q=>q.t!='K'||rnd()<.25);P.K=.6}
 // a drought starts after weeks without rain: the topsoil is already dry and the plant's own water is low
 if(p.dry){ // a dry spell: the topsoil is dried out, and only the subsoil still holds some water, between the wilting point and
  // field capacity, that deeper roots and fungal threads can still draw on until the plant uses it up
  parts=parts.filter(q=>q.t!='W'||q.y>G+110);const tx=TX(),want=Math.round(tx.pore*(tx.wp+.55*(tx.fc-tx.wp))*(H-G-110)/(H-G));
  let n=soilCount('W');for(let k=parts.length-1;k>=0&&n>want;k--)if(parts[k].t=='W'){parts.splice(k,1);n--}
  for(;n<want;n++)addP('W',20+rnd()*960,G+112+rnd()*(H-G-124));P.Wt=6}
 // a waterlogged field is already soaked when the seedling goes in: nearly every pore holds water
 if(p.wet){const n=Math.round(TX().pore*.95)-soilCount('W');for(let i=0;i<n;i++)addP('W',20+rnd()*960,G+8+rnd()*(H-G-20))}
 S.fertUsed=!!p.fert;fitBands();
}
/* Fertiliser is spread over the root zone, as farmers do around a plant. From the buttons the granules fall
   onto the soil and dissolve into it, with a big +N, +P or +K. A button adds all it says or, past FMAX, nothing, and says so. */
const FC={N:'#b57cff',A:'#22b8a0',P:'#ff8a1f',K:'#ff4d6d'};
// where each granule lands, and when, comes from the simulation's own seeded random numbers, the same with or without motion
// fertiliser is a choice, so it has a limit: the soil holds at most FMAX parcels of nutrients (dissolved or still falling);
// a button that would pass it adds nothing and says so. Water does not count, so rain is never held back by fertiliser.
const FMAX=1000;let fullAt=0,fertN=0;
const soilNut=()=>{let c=pend.length;for(const p of parts)if(!p.s&&p.t!='W'&&p.t!='S')c++;return c};
// While the clock runs, granules fall through the simulation and land a moment later (pend). While it is paused the
// simulation cannot carry them down, so they enter the soil at once and only their picture falls (drops): every tap
// changes the soil and the nutrient bars straight away, paused or not.
function fert(t,n,now){S.fertUsed=true;const held=!now&&!S.run&&ff<=0;
 for(let i=0;i<n;i++){const x=150+rnd()*680,y=G+4+rnd()*60;
  if(now||held){const p={t,x,y,s:0};parts.push(p);if(held&&!reduce)drops.push({p,at:performance.now()+i*20})}
  else pend.push({t,x,y,at:tick+30+Math.floor(rnd()*40)})}}
function spread(k,list){if(soilNut()+list.reduce((a,[,n])=>a+n,0)>FMAX){fullAt=Date.now();fertPop(tt('Soil full'),'#c0453f');msgT=null;panel();return false}
 list.forEach(([t,n])=>fert(t,n));fertN++;fertPop('+'+k,FC[k]);runFert.add(k);panel();return true}
function fertPop(txt,c){pops.push({txt,x:CX+130,y:G-30,c,life:90})}
$('#fertN').onclick=()=>spread('N',[['N',20],['A',20]]);
$('#fertP').onclick=()=>spread('P',[['P',30]]);
$('#fertK').onclick=()=>spread('K',[['K',30]]);
['sun','rain','om'].forEach(k=>$('#'+k).oninput=e=>{S[k]=e.target.value/100;if(k=='om')omF=1;syncUI()});
$('#play').onclick=()=>{S.run=!S.run;syncUI()};
$('#speed').onclick=()=>{S.speed=S.speed==1?3:S.speed==3?6:1;syncUI()};
$('#reset').onclick=()=>{keepRun();misStop();startSoil(curScen==null?{}:PRESETS[curScen][1]);runStart();syncUI();renderRuns()};
$('#labels').onclick=()=>{S.labels=!S.labels;syncUI()};
['sun','shade'].forEach(k=>$('#pl-'+k).onclick=()=>{S.plant=k;syncUI()});
['sand','loam','clay'].forEach(k=>$('#tx-'+k).onclick=()=>{S.tex=k;fitPores();syncUI()});
$('#ph').oninput=e=>{S.ph=e.target.value/10;syncUI()};
$('#temp').oninput=e=>{S.temp=+e.target.value;syncUI()};
$('#dn').onclick=()=>{S.dn=!S.dn;syncUI()};
function syncUI(){
 okey();
 ['sun','shade'].forEach(k=>{const b=$('#pl-'+k);b.classList.toggle('on',S.plant==k);b.setAttribute('aria-pressed',S.plant==k)});
 ['sand','loam','clay'].forEach(k=>{const b=$('#tx-'+k);b.classList.toggle('on',S.tex==k);b.setAttribute('aria-pressed',S.tex==k)});
 $('#ph').value=Math.round(S.ph*10);$('#phO').textContent=S.ph.toFixed(1);$('#temp').value=S.temp;$('#tempO').textContent=S.temp+' °C';
 $('#dn').textContent=(S.dn?tt('Day–night cycle: on'):tt('Day–night cycle: off'));$('#dn').classList.toggle('on',S.dn);$('#dn').setAttribute('aria-pressed',S.dn);
 {const b=$('#t-path');b.classList.toggle('on',S.path);b.setAttribute('aria-pressed',S.path);b.querySelector('small').textContent=S.path?tt('Present'):tt('Absent')}
 ['sun','rain','om'].forEach(k=>{$('#'+k).value=Math.round(S[k]*100);$('#'+k+'O').textContent=Math.round(S[k]*100)+'%'});
 $('#sunO').textContent=Math.round(ppfdPeak()).toLocaleString('en-US');
 lcurve();
 PARTNERS.filter(p=>p.k).forEach(p=>{const b=$('#t-'+p.k);b.classList.toggle('on',S[p.k]);b.setAttribute('aria-pressed',S[p.k]);b.querySelector('small').textContent=S[p.k]?tt('On'):tt('Off')});
 // nodules belong to legumes only: for other crops the rhizobia switch rests, saying why
 {const b=$('#t-rhiz'),no=S.crop!='legume';b.disabled=no;if(no)b.querySelector('small').textContent=tt('Legumes only')}
 CROPS.forEach(k=>{const b=$('#cr-'+k);b.classList.toggle('on',S.crop==k);b.setAttribute('aria-pressed',S.crop==k)});
 {const e=$('#cropNote');if(e){const NT={legume:tt('Legume: its root nodules fix nitrogen from the air, and it copes with salt far better than chilli.'),durian:tt('Durian: a slow-growing tree. Its roots die in waterlogged soil and Phytophthora root rot takes hold fast, so it needs well-drained soil.'),palm:tt('Oil palm: needs much more potassium than the others, and grows air-channel roots, so it copes with waterlogging better.'),chilli:tt('Chilli: grows fast, but salt from fertiliser burns its roots sooner, and short flooding can kill it.')};
  if(!e.children.length)e.innerHTML=CROPS.map(c=>`<span data-c="${c}"></span>`).join('');
  e.querySelectorAll('span').forEach(x=>{x.textContent=NT[x.dataset.c];x.classList.toggle('on',x.dataset.c==S.crop)})}}
 {const e=$('#insp0');if(e)e.textContent=S.crop=='legume'?tt('The plant is a legume such as long bean, which is why its roots carry nodules. Roots, fungal threads, nodules, bacteria, nutrient particles, leaves or the sun: each one tells you its role in the exchange.'):
  tt('Durian, oil palm and chilli live with mycorrhizal fungi and soil bacteria but grow no root nodules: only legumes do. Each crop also grows at its own pace and copes differently with salt and wet soil, as the note under the crop buttons says. Tap roots, fungal threads, bacteria, nutrient particles, leaves or the sun: each one tells you its role in the exchange.')}
 // a scenario whose settings were changed is not that scenario any more: its name says so and drops the number it no longer has
 if(curScen!=null&&runS0)$('#sname').textContent=runName(curScen,runCh());
 $('#play').textContent=S.run?tt('Pause'):tt('Play');$('#play').classList.toggle('on',S.run);
 $('#speed').textContent=tt('Speed {a}×',{a:S.speed});
 $('#labels').textContent=S.labels?tt('Labels on'):tt('Labels off');$('#labels').classList.toggle('on',S.labels);
 rangeFill();
}
/* the filled part of each slider track (WebKit has no built-in fill) */
function rangeFill(){document.querySelectorAll('input[type=range]').forEach(r=>r.style.setProperty('--p',(r.value-r.min)/(r.max-r.min)*100+'%'))}
document.addEventListener('input',e=>{if(e.target.type=='range')rangeFill()});

/* theme: Auto follows the device until the reader picks Light or Dark; the pick is remembered */
const TH_ICO={auto:'<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 3.5a8.5 8.5 0 0 1 0 17z" fill="currentColor"/></svg>',
 light:'<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4.5" fill="currentColor"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
 dark:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z" fill="currentColor"/></svg>'};
const TH_NAME={auto:tt('Auto'),light:tt('Light'),dark:tt('Dark')};
let themePick=document.documentElement.dataset.pick||'auto';
const darkMQ=matchMedia('(prefers-color-scheme: dark)');
function applyTheme(){
 const dark=themePick=='dark'||(themePick=='auto'&&darkMQ.matches),R=document.documentElement;
 R.dataset.theme=dark?'dark':'light';R.dataset.pick=themePick;
 document.querySelector('meta[name=theme-color]').content=dark?'#1a110b':'#fbf8f2';
 $('#themeIco').innerHTML=TH_ICO[themePick];$('#themeLbl').textContent=TH_NAME[themePick];
 $('#themeBtn').setAttribute('aria-label',tt('Theme: ')+TH_NAME[themePick]);
 document.querySelectorAll('#themes button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.th==themePick));
}
darkMQ.addEventListener('change',applyTheme);
applyTheme();
const row=(c,name,v,max,txt)=>`<div class="row"><span><span class="dot" style="background:${c}"></span>${name}</span><i><span style="width:${cl(v/max)*100}%;background:${c}"></span></i><em>${txt}</em></div>`;
function panel(){
 const f=suff();
 $('#day').textContent=tt('Day {a}',{a:dayNum()})+(S.dn?', '+String(Math.floor(hour())).padStart(2,'0')+':00':'');
 mission();okey();
 $('#bio').textContent=Math.round(P.bio);
 lcurve();
 const LV=limits(),lim0=LV.slice().sort((a,b)=>a[1]-b[1])[0],lim=lim0[1]>=.98?['none',1]:lim0,lvOf=k=>{const e=LV.find(e=>e[0]==k);return e?e[1]:1};
 /* a plant at full size can still come under stress (pale leaves, thirst, wet or salty soil, damaged roots): health is
    checked before size, so "fully grown" is said only of a full-size plant that is also well */
 const hurt=['iron','magnesium','water','root damage','waterlogging','fertiliser burn','acid soil'],
  stressed=P.bio>=99.5&&(P.cap<99.5||LV.some(e=>hurt.includes(e[0])&&e[1]<.85)),
  worst=stressed?LV.filter(e=>hurt.includes(e[0])).sort((a,b)=>a[1]-b[1])[0][0]:lim[0],
  limName=k=>k=='sugar shortage'?tt('sugar shortage ({a})',{a:tt(SWHY[sugarWhy()])}):tt(k);
 fullWell=P.bio>=99.5&&!stressed;
 $('#limit').textContent=P.dead?tt('nothing: the plant has died'):fullWell?tt('nothing: fully grown'):stressed?limName(worst):lim[0]=='none'?tt('nothing: growing as fast as it can'):limName(lim[0]);limKey=P.dead?'dead':stressed?worst:lim[0];
 // the plant's needs; the one that holds it back now is marked, and it is the same one the line above names
 // every bar above the dashed line is a term of the one growth sum (growthCalc, averaged as limA), so the shortest bar is the one
 // the line above names, like the shortest plank of a barrel. The sugar bar is named by what keeps the store low, light or
 // temperature. Pale leaves: the paler element is the one the sum uses; the other shows the leaf term it would set, never less.
 const lf=x=>.2+.8*x,sh=k=>limA[k]==null?1:limA[k],feMg=lvOf(P.fe<=P.mg?'iron':'magnesium'),sk=LV[0][0];
 const full=fullWell||P.dead,ND=[['#e8a317',sk==lim[0]?tt('Sugar for growth: {a}',{a:tt(SWHY[sugarWhy()])}):tt('Sugar for growth'),sk,LV[0][1]],
  ['var(--cW)',tt('Water'),'water',sh('water')],['var(--cN)',tt('Nitrogen'),'nitrogen',sh('nitrogen')],['var(--cP)',tt('Phosphorus'),'phosphorus',sh('phosphorus')],['var(--cK)',tt('Potassium'),'potassium',sh('potassium')],
  ['#c0652b',tt('Iron'),'iron',P.fe<=P.mg?feMg:Math.max(feMg,lf(P.fe))],['#5fbf7a',tt('Magnesium'),'magnesium',P.mg<P.fe?feMg:Math.max(feMg,lf(P.mg))]];
 // the harms show as bars only while they act, so a healthy soil keeps the list short; root damage stays while any is left,
 // even after the pathogen is switched off, because damaged roots take time to regrow
 for(const[c,n,k]of[['#8b5a3c',tt('Healthy roots'),'root damage'],['#4a7fb5',tt('Air around the roots'),'waterlogging'],['#b05a7a',tt('Roots free of salt burn'),'fertiliser burn'],['#9c8a2a',tt('Roots free of acid harm'),'acid soil']]){
  const v=lvOf(k);if(v<.9||k==lim[0]||k=='root damage'&&(S.path||v<.995))ND.push([c,n,k,v])}
 $('#stores').innerHTML=ND.map(([c,n,k,v])=>row(c,n,v,1,Math.round(v*100)+'%').replace('class="row"',!full&&k==(stressed?worst:lim[0])?'class="row low"':'class="row"')).join('');
 // below the line: what the leaves have to work with (light and warmth), then the sugar store they fill.
 // These are not growth limits by themselves: stored sugar keeps growth going while light is low.
 // Growth can spend only the sugar beyond the partners' budget (P.alloc), so the notes about growth go by that part.
 $('#sugarR').innerHTML=`<p class="cap">${tt('Light and warmth for the leaves')}</p>`+row('#e8a317',tt('Light for sugar'),lightF(),1,Math.round(lightF()*100)+'%')+row('#d9822b',tt('Right temperature'),tempF(),1,Math.round(tempF()*100)+'%')+
  row('var(--cS)',tt('Sugar in store'),P.C,12,Math.round(P.C/12*100)+'%')+
  (P.net>0&&P.C-P.alloc<.6?`<p class="snote">${P.alloc>.3?tt('This sugar is set aside for the partners; the plant turns the rest straight into growth.'):tt('Empty because the plant turns new sugar straight into growth.')}</p>`:P.net<=0?`<p class="snote">${P.C>.1?tt('No new sugar now, so the plant lives on this store.'):tt('No sugar left, so the plant burns its own body and shrinks.')}</p>`:
   lightF()<.5&&P.C-P.alloc>2?`<p class="snote">${tt('Light is low, but stored sugar keeps the plant growing for now.')}</p>`:'');
 // the soil now, beside the rain and pH that set it: how full of water the pores are, and how salty the soil water is (relative, no units)
 {const wp=wfps(),sf=saltF();
  $('#soilnow').innerHTML=row(wp>.65?'#c0453f':'var(--cW)',tt('Pores full of water'),wp,1,Math.round(wp*100)+'%')+
   row(sf>=.3?'#c0453f':'#b05a7a',tt('Relative soil salt stress'),Math.max(sf,.03),1,sf<.05?tt('Low'):sf<.3?tt('Raised'):sf<.7?tt('High'):tt('Very high'))+
   (pondW>=3?row('#3f7fbf',tt('Water standing on the surface'),pondW,PONDMAX,pondW>=PONDMAX*.9?tt('Running off'):tt('Ponding')):'')+
   (wp>.65?`<p class="snote">${tt('Over about 65% of the pores are full of water, so roots and fungi run short of air.')}</p>`:'')}
 // what makes the size number move: compare with a day ago (the history keeps 8 points a day)
 $('#gfill').style.width=cl(P.bio/100)*100+'%';
 {const hh=hist.length>8?hist[hist.length-9]:hist.length?hist[0]:null,h0=hh?hh[0]:P.bio,d=P.bio-h0,since=hist.length>8?'yesterday':'the start';
  // why it shrank, from what the step itself recorded: body burned for sugar (Cburn) or leaves shed by a drowned root system (Cshed)
  const shedWhy=hh?routes.Cshed-hh[5]>routes.Cburn-hh[4]:routes.Cshed>routes.Cburn;
  $("#btrend").textContent=P.dead?(P.deadBy=='roots'?tt('The plant has died: its roots drowned in soil without air. Press Replant to start again.'):tt('The plant has died: with no sugar left it burned its own body. Press Replant to start again.')):P.cap<99.5&&P.bio>P.cap+1?tt('Size {a}, but it cannot grow more: leaves pale from too little iron or magnesium can now support only {b}.',{a:Math.round(P.bio),b:Math.round(P.cap)}):P.bio>=P.cap-.5&&P.cap<99.5?tt('Stuck at {a}: leaves pale from too little iron or magnesium cannot grow bigger.',{a:Math.round(P.cap)}):
   stressed?tt('Full size, but under stress now: {a}.',{a:limName(worst)}):P.bio>=99.5?tt('Fully grown: 100 is the biggest it gets.'):
   d>=.5?tt(since=='yesterday'?'Grew {a} since yesterday. It grows while it makes spare sugar and has the nutrients.':'Grew {a} since the start. It grows while it makes spare sugar and has the nutrients.',{a:d.toFixed(1)}):
   d<=-.5?(shedWhy?tt(since=='yesterday'?'Shrank {a} since yesterday: most of its roots died in soil without air, so it shed leaves it could no longer keep watered.':'Shrank {a} since the start: most of its roots died in soil without air, so it shed leaves it could no longer keep watered.',{a:(-d).toFixed(1)}):
    tt(since=='yesterday'?'Shrank {a} since yesterday: it burned more sugar than it made.':'Shrank {a} since the start: it burned more sugar than it made.',{a:(-d).toFixed(1)})):
   d<=-.05?(shedWhy?tt('Slowly shrinking: its damaged roots cannot keep all its leaves watered, so it sheds some.'):tt('Slowly shrinking: it burns a little more sugar than it makes.')):
   P.net<0&&P.C<.1?tt('Slowly shrinking: it burns a little more sugar than it makes.'):
   P.C>=11&&lim[0]!='none'?tt('Not growing: sugar piles up unused, held back by {a}.',{a:tt(lim[0])}):
   tt('About the same as yesterday: it makes just enough sugar to keep going.')}
 const tot=Math.max(1,routes.Nsoil+routes.Nfix+routes.Nfun,routes.Proot+routes.Pfun,routes.Kroot+routes.Kfun,routes.Wroot+routes.Wfun);
 $('#routes').innerHTML=
  row('var(--cN)',tt('N via roots'),routes.Nsoil,tot,routes.Nsoil)+
  row('var(--cN)',tt('N from rhizobia'),routes.Nfix,tot,routes.Nfix)+
  row('var(--cN)',tt('N via fungi'),routes.Nfun,tot,routes.Nfun)+
  row('var(--cP)',tt('P via roots'),routes.Proot,tot,routes.Proot)+
  row('var(--cP)',tt('P via fungi'),routes.Pfun,tot,routes.Pfun)+
  row('var(--cK)',tt('K via roots'),routes.Kroot,tot,routes.Kroot)+
  row('var(--cK)',tt('K via fungi'),routes.Kfun,tot,routes.Kfun)+
  row('var(--cW)',tt('Water via roots'),routes.Wroot,tot,routes.Wroot)+
  row('var(--cW)',tt('Water via fungi'),routes.Wfun,tot,routes.Wfun)+
  row('#22b8a0',tt('Ammonium turned to nitrate'),routes.nitr,tot,routes.nitr)+
  row('#c9a27e',tt('N washed away'),routes.leach,tot,routes.leach)+
  row('#d58a9a',tt('K washed away'),routes.kleach,tot,routes.kleach)+
  row('#c98a4a',tt('P locked onto soil minerals'),routes.pfix,tot,routes.pfix)+
  row('#e0a060',tt('Locked P set free again'),routes.prel,tot,routes.prel)+
  row('#9aa7ad',tt('N lost to air as gas'),routes.gas,tot,routes.gas)+
  row('#7a5230',tt('Organic matter left'),omF,1,Math.round(omF*100)+'%');
 // message
 let m;
 const I=ppfd();
 const IC=Math.round(compI(PL(),leafQ())||2000),wl=wlF();
 if(P.dead)m=P.deadBy=='roots'?tt('Day after day without air in soaked soil killed its roots. With no living roots to take up water and nutrients, the plant died.'):tt('Respiration went on burning sugar after the store was empty, until nothing of the plant was left to burn.');
 else if(Date.now()-fullAt<6000)m=tt('The soil already holds all the fertiliser it can. Let the plant use some first: more would only burn the roots with salt.');
 else if(S.dn&&dayF()==0)m=tt('Night: no light, so photosynthesis stops while respiration carries on. The plant lives on sugar stored during the day.');
 else if(S.ph<5)m=tt('Very acid soil: aluminium dissolves and injures root tips, phosphate is locked up by iron and aluminium, and rhizobia struggle to form nodules. Most Malaysian soils are acid like this; farmers raise the pH slowly with ground magnesium limestone (GML).');
 else if(S.ph>7.8)m=tt('Alkaline soil: iron and phosphate are locked up, so the youngest leaves yellow between green veins, and ammonium escapes as ammonia gas.');
 else if(wl>.4)m=tt('Waterlogged soil: water fills the pores, roots and fungi run short of oxygen, and denitrifying bacteria turn nitrate into gas that escapes.');
 else if(P.rv<.6)m=tt('Many roots died while the soil was waterlogged. They grow back slowly once it drains, but a root system more than 60% dead cannot recover.');
 else if(S.path&&lv.path>.3)m=(S.bact||S.myco)?(rotT()<lv.path-.02?tt('Root rot is attacking, but protective microbes are building up: watch the lesions shrink.'):tt('Root rot is holding on: the protective microbes here are not enough to push it back.')):tt('Root rot is spreading: brown lesions on the roots cut uptake. Switch on soil bacteria and fungi to fight back.');
 else if(S.temp>=32)m=tt('Heat: respiration roughly doubles every 10 °C, so the compensation point climbs and less sugar is left over.');
 else if(S.temp<=10)m=tt('Cold soil: microbes slow right down, so little nitrogen is released from organic matter.');
 else if(S.temp<=17)m=tt('Cool highland soil: microbes work more slowly, so less nitrogen is released from organic matter.');
 else if(P.mg<.6)m=tt('Magnesium is short: older leaves yellow between green veins, because magnesium sits at the heart of chlorophyll and moves to new leaves.');
 else if(P.net<0){const why=lossWhy(I);m=why=='dim'?tt('Below the light compensation point (about {a} µmol): respiration burns more sugar than the leaves make, so the plant eats into its reserves and shrinks.',{a:IC}):
  why=='bright'?tt('Too much light for this plant: strong light damages its photosynthesis machinery (photoinhibition), so respiration now outpaces the sugar the leaves make.'):
  why=='temp'?tt('At this temperature respiration burns more sugar than any light lets this plant make, so it eats into its reserves.'):
  why=='pale'?tt('The leaves are pale from too little iron or magnesium: with less chlorophyll they make less sugar than respiration burns.'):
  tt('Light is above the compensation point, but the thirsty plant has closed its leaf pores, so respiration still outpaces photosynthesis.')}
 else if(S.plant=='shade'&&I>1000)m=tt('Too bright for a shade plant: strong light damages its photosynthesis machinery (photoinhibition), so it makes far less sugar than a sun plant would here.');
 else if(S.plant=='shade'&&I<250)m=tt('Dim light suits a shade plant: it respires so little that even forest-floor light leaves a sugar surplus.');
 else if(I<250)m=tt('Dim light: the plant only just clears its own respiration, has little sugar to pay its partners, and they fade.');
 else if(f.w<.35)m=S.myco?tt('The plant is thirsty. Fungal threads still pull water from soil pores the roots cannot reach.'):tt('The plant is thirsty and wilting. Without fungal threads it reaches only the water right beside its roots.');
 else if(soilN>90&&S.rhiz)m=tt('Lots of nitrate and ammonium in the soil, so the plant pays less for nodules: why fix nitrogen when it is free?');
 else if(soilP>60&&S.myco&&lv.myco<.5)m=tt('Phosphorus is easy to get, so the plant cuts back on its fungal partner.');
 else if(!S.myco&&!S.bact&&!S.rhiz)m=tt('No partners: the root works alone. Watch phosphorus run out around the roots while plenty sits just out of reach.');
 else if(lim[0]=='fertiliser burn')m=tt('Too much fertiliser: salt in the soil water pulls water out of the root tips and burns them, and drier soil makes the salt stronger. The plant grows slowly though nutrients are plentiful.');
 else if(lim[0]=='phosphorus')m=tt('Phosphorus is the bottleneck. It hardly moves in soil, so only what touches a root or a hypha counts.');
 else if(lim[0]=='potassium')m=tt('Potassium is short. Older leaves scorch brown at the edges and the plant leaks water through pores it cannot close properly.');
 else if(lim[0]=='nitrogen')m=tt('Nitrogen is short. Lower leaves turn yellow as the plant moves nitrogen to new growth.');
 else m=tt('Partners are fed {a}% of the sugar made so far, and they keep the nutrients coming.',{a:Math.round(routes.Cpaid/Math.max(.01,routes.Cgross)*100)});
 if(m!==msgT){$('#msg').textContent=m;msgT=m}
 trend();
}
let lkeyH='',sinkTill=0;
function lcurve(){
 const c=$('#lrc'),w=c.clientWidth,h=c.clientHeight,dpr=devicePixelRatio||1;if(!w)return;
 if(c.width!=Math.round(w*dpr)){c.width=Math.round(w*dpr);c.height=Math.round(h*dpr)}
 const x=c.getContext('2d');x.setTransform(dpr,0,0,dpr,0,0);x.clearRect(0,0,w,h);
 const ink=getComputedStyle(document.body).color,L=8,Rr=w-8,T=8,B=h-48;
 const pl=PL(),ot=PLANTS[S.plant=='shade'?'sun':'shade'],wNow=psW(),q0=leafQ(),dry=P?suff().w<.9:false,ICr=compI(pl,wNow),IC=ICr??2000,ICw=compI(pl,q0),ICg=compI(pl,1),LZ=lossZones(pl,wNow),allLoss=LZ.length==1&&LZ[0][0]==0&&LZ[0][1]>=2000;
 const mxN=Math.max(maxNet(pl),maxNet(ot),1e-4),mnN=-Math.max(RDf(pl),RDf(ot)),X=I=>L+Math.sqrt(I/2000)*(Rr-L),Y=v=>T+(mxN-v)/(mxN-mnN)*(B-T);
 x.font='600 15px system-ui,-apple-system,"Segoe UI",Roboto,"Noto Sans","PingFang SC","Microsoft YaHei",sans-serif';x.lineWidth=1;
 x.fillStyle='rgba(192,69,63,.14)';LZ.forEach(([a,b])=>x.fillRect(X(a),Y(0),X(b)-X(a),B-Y(0)));
 x.strokeStyle=ink;x.globalAlpha=.35;x.beginPath();x.moveTo(L,Y(0));x.lineTo(Rr,Y(0));x.stroke();x.globalAlpha=1;
 x.fillStyle=ink;[0,50,200,500,1000,2000].forEach(I=>{const px=X(I);x.textAlign=I==0?'left':I==2000?'right':'center';x.fillText(I.toLocaleString(),px,h-27)});
 x.textAlign='left';x.globalAlpha=.75;x.fillText(tt('Light, µmol/m²/s'),L,h-5);x.globalAlpha=1;
 const crv=(p,wf=1)=>{x.beginPath();for(let i=0;i<=80;i++){const I=2000*(i/80)**2,px=X(I),py=Y(Math.max(mnN,netPS(I,wf,p)));i?x.lineTo(px,py):x.moveTo(px,py)}x.stroke()};
 // the other kind of plant in the same soil and heat, so the two are compared fairly
 x.setLineDash([3,4]);x.strokeStyle=ink;x.globalAlpha=.45;x.lineWidth=1.5;crv(ot,wNow);x.setLineDash([]);x.globalAlpha=1;
 if(dry){x.setLineDash([2,5]);x.strokeStyle='#3f8f3a';x.globalAlpha=.6;x.lineWidth=2;crv(pl,q0);x.setLineDash([]);x.globalAlpha=1;
  }
 x.strokeStyle='#3f8f3a';x.lineWidth=2.5;crv(pl,wNow);
 // a dashed red line at every compensation point, where the curve crosses from loss to gain or back
 if(!allLoss){x.setLineDash([4,4]);x.strokeStyle='#c0453f';x.lineWidth=1.5;LZ.flat().filter(I=>I>0&&I<2000).forEach(I=>{x.beginPath();x.moveTo(X(I),T);x.lineTo(X(I),B);x.stroke()});x.setLineDash([])}
 // key: one line for each thing drawn now; a line that does not apply is left out, so the card has no empty gaps.
 // The "store is full" line can come and go from one moment to the next, so once shown it stays for at least 4 s.
 const sv=d=>`<svg viewBox="0 0 30 12" aria-hidden="true">${d}</svg>`,me=S.plant=='shade'?tt('Shade plant'):tt('Sun plant'),other=S.plant=='shade'?tt('Sun plant'):tt('Shade plant');
 const I0=ppfd(),pot=netPS(I0,psW()),act0=P&&!P.dead?P.net/(.5+P.bio/18):pot,sink0=!!P&&!P.dead&&P.C>=11.99&&pot>0&&act0<pot*.9,nowMs=Date.now();if(sink0)sinkTill=nowMs+4000;const sink=sink0||!!P&&!P.dead&&nowMs<sinkTill;
 const kk=[[sv('<path d="M1 6H29" stroke="#3f8f3a" stroke-width="3"/>'),tt('{a}: the most it can make at each light level',{a:me}),1],[sv('<path d="M1 6H29" stroke="#3f8f3a" stroke-width="2.4" stroke-dasharray="2 4" opacity=".7"/>'),tt('{a}, with enough water',{a:me}),dry],
  [sv('<path d="M1 6H29" stroke="currentColor" stroke-width="1.8" stroke-dasharray="3 4" opacity=".5"/>'),other,1],
  [sv('<rect x="1" y="1" width="28" height="10" rx="2" fill="rgba(192,69,63,.22)"/><path d="M15 0V12" stroke="#c0453f" stroke-width="1.8" stroke-dasharray="3 3"/>'),!allLoss?lossKey(LZ):ICw!=null?tt('No net gain in any light: the soil is too dry'):ICg!=null?tt('No net gain in any light: the leaves are too pale'):tt('No net gain in any light: too hot for this plant'),1],
  [sv('<circle cx="15" cy="6" r="4.2" fill="none" stroke="#ff8a1f" stroke-width="2.4"/>'),tt('Sugar made now: the store is full, so the leaves slow down'),sink],
  [sv('<path d="M11 2l8 8M19 2l-8 8" stroke="#6d6a5c" stroke-width="2.6" stroke-linecap="round"/>'),tt('Sugar made now: none, the plant has died'),!!P&&P.dead]];
 const kh=kk.map(([g,t,on])=>`<li${on?'':' class="off"'}>${g}<span>${t}</span></li>`).join('');if(kh!==lkeyH){$('#lkey').innerHTML=kh;lkeyH=kh}
 const I=ppfd(),v=netPS(I,psW()),pale=leafQ()<.9;
 $('#ppfd').textContent=tt('{a} µmol photons/m²/s (full sun about 2,000, a cloudy day 300 to 600, under a closed tree canopy 20 to 50): {b}.',{a:Math.round(I).toLocaleString('en-US'),b:v<0?tt('net loss, respiration exceeds photosynthesis'):I<250?tt('small net gain'):tt('net sugar gain')})+(dry?' '+tt('Dry soil: the leaf pores close, so the whole curve drops.'):'')+(pale?' '+tt('Pale leaves: short of iron or magnesium, they hold less chlorophyll, so the whole curve drops.'):'')+(sink0?' '+tt('The sugar store is full, so the leaves make only {a}% of this now.',{a:Math.max(0,Math.round(act0/pot*100))}):'')+(P&&P.dead?' '+tt('The plant has died, so its leaves make no sugar now: the curves show what a living plant would make.'):'');
 // a dead plant makes nothing: the curves stay as a reference for a living plant, and a grey cross on the zero line marks
 // the sugar really made now
 if(P&&P.dead){const cx=X(I),cy=Y(0);x.strokeStyle='#fff';x.lineWidth=5;x.lineCap='round';x.beginPath();x.moveTo(cx-6,cy-6);x.lineTo(cx+6,cy+6);x.moveTo(cx+6,cy-6);x.lineTo(cx-6,cy+6);x.stroke();
  x.strokeStyle='#6d6a5c';x.lineWidth=3;x.stroke();x.lineCap='butt'}
 else{x.fillStyle=v<0?'#c0453f':'#ff8a1f';x.strokeStyle='#fff';x.lineWidth=2;x.beginPath();x.arc(X(I),Y(Math.max(mnN,v)),6.5,0,7);x.fill();x.stroke()}
 // a full sugar store holds the leaves back (sink limitation): a hollow ring marks the sugar really made now, below the curve
 if(sink){x.strokeStyle='#ff8a1f';x.lineWidth=3;x.beginPath();x.arc(X(I),Y(Math.max(mnN,act0)),6.5,0,7);x.stroke()}
}
const TLINES=[[0,100,'#3f8f3a',tt('Plant size')],[1,160,'#b57cff',tt('Soil N')],[2,160,'#ff8a1f',tt('Soil P')],[3,160,'#ff4d6d',tt('Soil K')]];
$('#tkey').innerHTML=TLINES.map(([,,col,name],i)=>`<li><i style="background:${col}"></i>${name}<b id="tk${i}">–</b></li>`).join('');
function trend(){
 const c=$('#trend'),w=c.clientWidth,h=c.clientHeight,dpr=devicePixelRatio||1;if(!w)return;
 if(c.width!=Math.round(w*dpr)){c.width=Math.round(w*dpr);c.height=Math.round(h*dpr)}
 const x=c.getContext('2d');x.setTransform(dpr,0,0,dpr,0,0);x.clearRect(0,0,w,h);
 const ink=getComputedStyle(document.body).color,last=hist[hist.length-1];
 TLINES.forEach(([k],i)=>{$('#tk'+i).textContent=last?Math.round(last[k]):'–'});
 x.font='600 15px system-ui,-apple-system,"Segoe UI",Roboto,"Noto Sans","PingFang SC","Microsoft YaHei",sans-serif';x.fillStyle=ink;
 if(hist.length<2){x.globalAlpha=.75;x.fillText(tt('The trend appears after a few days'),0,h/2);x.globalAlpha=1;return}
 const T=6,B=h-6,n=Math.max(30,hist.length);
 x.strokeStyle=ink;x.globalAlpha=.25;x.lineWidth=1;x.beginPath();x.moveTo(0,B+.5);x.lineTo(w,B+.5);x.moveTo(0,T+.5);x.lineTo(w,T+.5);x.stroke();x.globalAlpha=1;
 TLINES.forEach(([k,mx,col])=>{x.strokeStyle=col;x.lineWidth=2.5;x.lineJoin='round';x.beginPath();
  hist.forEach((v,i)=>{const px=i/(n-1)*w,py=B-cl(v[k]/mx)*(B-T);i?x.lineTo(px,py):x.moveTo(px,py)});x.stroke()});
}

// ---------- quiz ----------
const QZ=[
 {q:tt('Which nutrient barely moves through soil, so a root can only reach what lies a millimetre or two away?'),o:[tt('Nitrate'),tt('Phosphate'),tt('Potassium'),tt('Water')],a:1,
  w:tt('Phosphate binds tightly to soil particles. Roots empty a thin zone around themselves and must grow, or borrow fungal threads, to reach more.'),d:1},
 {q:tt('What does the plant pay its soil partners with?'),o:[tt('Nitrogen'),tt('Water'),tt('Carbon from photosynthesis (sugars and fats)'),tt('Potassium')],a:2,
  w:tt('Carbon is the plant\'s currency. Up to a fifth of the carbon it takes in leaves through the roots: sugars and fats to fungi, organic acids such as malate to rhizobia, and root leakage to bacteria.'),d:0},
 {q:tt('Rhizobia in root nodules turn which gas into ammonium the plant can use?'),o:[tt('Carbon dioxide'),tt('Oxygen'),tt('Nitrogen gas (N₂)'),tt('Methane')],a:2,
  w:tt('Air is almost four fifths nitrogen gas, but plants cannot use it. Rhizobia break its triple bond with the enzyme nitrogenase, at a high sugar cost.'),d:0},
 {q:tt('A farmer spreads a lot of nitrogen fertiliser on a bean field. What happens to the nodules?'),o:[tt('They grow bigger'),tt('The plant forms fewer of them'),tt('Nothing changes'),tt('They start fixing phosphorus')],a:1,
  w:tt('Fixing nitrogen is expensive. When nitrate is free in the soil, the plant pays less for nodules and fixes less.'),d:3},
 {q:tt('Heavy rain falls on bare soil. Which nutrient is lost below the roots fastest?'),o:[tt('Phosphate'),tt('Nitrate'),tt('Potassium'),tt('Organic matter')],a:1,
  w:tt('Nitrate carries a negative charge, like most soil particles, so nothing holds it and water carries it down. Watch the "N washed away" bar climb.'),d:6},
 {q:tt('Why can\'t a plant use the nitrogen in fallen leaves straight away?'),o:[tt('It is in organic form; microbes must mineralise it first'),tt('Leaves contain no nitrogen'),tt('Roots cannot touch leaves'),tt('Only fungi can use it')],a:0,
  w:tt('Decomposers break proteins and other organic compounds down to ammonium, nitrate and phosphate ions, which roots absorb. That is mineralisation.'),d:1},
 {q:tt('Lower, older leaves turn pale yellow while new leaves stay green. Which shortage is likely?'),o:[tt('Phosphorus'),tt('Water'),tt('Nitrogen'),tt('Light')],a:2,
  w:tt('Nitrogen is mobile inside the plant, so it is moved from old leaves to new growth, and old leaves yellow first.'),d:1},
 {q:tt('Older leaves get brown, scorched edges. Which nutrient is short?'),o:[tt('Potassium'),tt('Nitrogen'),tt('Sugar'),tt('Phosphorus')],a:0,
  w:tt('Potassium shortage scorches leaf margins, starting on older leaves, because the plant moves its scarce potassium to young tissue.'),d:5},
 {q:tt('What is potassium\'s main job in the plant?'),o:[tt('Building chlorophyll'),tt('Opening and closing leaf pores and running enzymes'),tt('Fixing nitrogen'),tt('Making roots grow down')],a:1,
  w:tt('Guard cells pump potassium in and out to open and close stomata. Short of potassium, the plant controls its water poorly.'),d:5},
 {q:tt('Where does most of the plant-available potassium in soil come from?'),o:[tt('Nitrogen fixation'),tt('Rain'),tt('Weathering minerals and clay surfaces'),tt('Sunlight')],a:2,
  w:tt('Potassium sits in minerals such as feldspar and mica, and loosely on clay and humus. It is released slowly and held moderately well, between nitrate and phosphate in mobility.'),d:5},
 {q:tt('A plant grows in deep shade. What happens to its mycorrhizal fungus?'),o:[tt('It grows faster'),tt('It shrinks, because the plant has less sugar to pay it'),tt('It starts photosynthesising'),tt('Nothing changes')],a:1,
  w:tt('Less light means less sugar. The plant cuts its payments and the fungal network shrinks.'),d:4},
 {q:tt('What happens at the light compensation point?'),o:[tt('Photosynthesis stops completely'),tt('Sugar made by photosynthesis exactly matches sugar burned by respiration'),tt('The plant grows at its fastest'),tt('The leaves close their pores')],a:1,
  w:tt('Photosynthesis is still running; it just only covers respiration. Below about 10–40 µmol photons/m²/s for most crops (under 10 for shade plants) the plant runs at a loss; above it there is sugar for growth and for partners.'),d:7},
 {q:tt('Why can a shade plant keep growing on a dim forest floor where a crop plant starves?'),o:[tt('It photosynthesises faster in full sun'),tt('It burns less sugar in respiration, so its compensation point is lower'),tt('It does not need sugar to grow'),tt('It stops respiring altogether')],a:1,
  w:tt('Shade plants run a lean metabolism, with thin, broad leaves and low respiration, so they break even below about 10 µmol instead of 10–40. The trade-off: in full sun they saturate early and strong light damages them. Switch between Sun plant and Shade plant to compare the two curves.'),d:8},
 {q:tt('At which soil pH is phosphate easiest for roots to get?'),o:['4.5',tt('About 6 to 7'),'8.5',tt('pH makes no difference')],a:1,
  w:tt('In acid soil phosphate binds to iron and aluminium; in alkaline soil it binds to calcium. It is most available between about 6 and 7.'),d:9},
 {q:tt('Which microbes turn ammonium into nitrate?'),o:[tt('Rhizobia'),tt('Nitrifying bacteria'),tt('Mycorrhizal fungi'),tt('Denitrifying bacteria')],a:1,
  w:tt('Nitrifying bacteria and archaea oxidise ammonium to nitrite and then nitrate for energy. They need oxygen and slow down in cold or acid soil. Watch the "ammonium turned to nitrate" bar.'),d:0},
 {q:tt('A field stays waterlogged for a week. Where does much of its nitrate go?'),o:[tt('Into the plant faster'),tt('Into the air as nitrogen gases'),tt('It turns into phosphate'),tt('Nowhere: it is stored safely')],a:1,
  w:tt('With the pores full of water, oxygen runs out and denitrifying bacteria breathe nitrate instead, releasing nitrogen gas and nitrous oxide, a strong greenhouse gas.'),d:11},
 {q:tt('In over-limed, alkaline soil the youngest leaves turn yellow but their veins stay green. What is short?'),o:[tt('Iron'),tt('Nitrogen'),tt('Water'),tt('Potassium')],a:0,
  w:tt('Iron is locked up at high pH, and the plant cannot move iron out of old leaves, so new leaves show it first. Nitrogen shortage yellows the old leaves instead.'),d:10},
 {q:tt('Older leaves turn yellow between green veins. Which nutrient is the likeliest cause?'),o:[tt('Magnesium'),tt('Iron'),tt('Phosphorus'),tt('Sugar')],a:0,
  w:tt('Magnesium sits at the centre of chlorophyll and moves within the plant, so old leaves are stripped first. Acid or sandy soils and heavy potassium dressings make it worse.'),d:5},
 {q:tt('What happens to the light compensation point on a hot day?'),o:[tt('It falls'),tt('It rises, because respiration speeds up more than photosynthesis'),tt('It disappears'),tt('It stays the same')],a:1,
  w:tt('Respiration roughly doubles for every 10 °C, while photosynthesis has an optimum. The plant needs more light just to break even. Watch the dashed line move on the light chart.'),d:14},
 {q:tt('How do beneficial soil bacteria protect roots from root rot?'),o:[tt('They eat the roots first'),tt('They compete for space and food, make antibiotics and prime plant defences'),tt('They raise the soil temperature'),tt('They block sunlight')],a:1,
  w:tt('Root-colonising bacteria such as Pseudomonas and Bacillus crowd out pathogens, make antibiotics and trigger induced systemic resistance in the plant.'),d:12},
 {q:tt('What does the Casparian strip in the root endodermis do?'),o:[tt('Stores sugar'),tt('Forces water and ions through a living membrane before they reach the xylem'),tt('Fixes nitrogen'),tt('Anchors the root')],a:1,
  w:tt('This waxy band seals the walls between endodermis cells, so nothing slips into the plant\'s plumbing without passing a membrane that can choose what enters.'),m:'xs'},
 {q:tt('Amoebae in soil eat bacteria. How does that help plants?'),o:[tt('It does not'),tt('Bacteria hold more nitrogen than the amoebae need, so the surplus is released as ammonium'),tt('Amoebae photosynthesise'),tt('Amoebae fix nitrogen')],a:1,
  w:tt('This is the microbial loop: grazers release the nitrogen locked in bacterial bodies, close to the roots that need it.'),m:'agg'},
 {q:tt('Why do root tips shed border cells and slime?'),o:[tt('To ease the way through soil and decoy pathogens'),tt('To store nitrogen'),tt('To photosynthesise'),tt('To attract earthworms')],a:0,
  w:tt('Mucilage lubricates the tip and holds water; detached border cells trap and distract pathogens and feed helpful microbes.'),m:'tip'},
 {q:tt('In a drought, how do mycorrhizal fungi help most?'),o:[tt('They make rain'),tt('Their fine threads reach water in pores too small for roots'),tt('They close the leaf pores'),tt('They fix water from the air')],a:1,
  w:tt('Hyphae are a few thousandths of a millimetre wide and explore far more soil per gram than roots, including water held in tiny pores.'),d:2}
];
let qi=0,qorder=[],qres=[];
function qstart(){$('#qlede').textContent=tt('{a} questions on how light and nutrients move between soil, microbes and plant. After each answer, play the scenario in the simulation and see the answer happen.',{a:QZ.length});qorder=QZ.map((_,i)=>i).sort(()=>Math.random()-.5);qi=0;qres=[];qrender()}
function qrender(){
 const done=qi>=qorder.length;
 $('#qsteps').innerHTML=qorder.map((_,i)=>`<i class="${qres[i]===true?'ok':qres[i]===false?'no':i==qi?'cur':''}"></i>`).join('');
 $('#qs').textContent=qres.filter(Boolean).length;
 $('#qsl').textContent=done?tt('out of {a}',{a:qorder.length}):tt('correct so far');
 let best=0;try{best=+localStorage.getItem('rsl-best')||0}catch(e){}
 $('#qbest').textContent=best?tt('Best score: {a} of {b}',{a:best,b:QZ.length}):'';
 $('#why').textContent='';$('#qdemo').hidden=true;$('#qnext').hidden=true;
 if(done){
  const n=qres.filter(Boolean).length;
  try{if(n>best)localStorage.setItem('rsl-best',n)}catch(e){}
  $('#qn').textContent=tt('Quiz complete');
  $('#qq').textContent=n==QZ.length?tt('A perfect score. You know your soil economy.'):n>=Math.ceil(QZ.length*2/3)?tt('Strong work. Replay any scenario above to revisit the ones you missed.'):tt('Try the presets above, then take the quiz again.');
  $('#qo').innerHTML='';return;
 }
 const Q=QZ[qorder[qi]];
 $('#qn').textContent=tt('Question {a} of {b}',{a:qi+1,b:qorder.length});
 $('#qq').textContent=Q.q;
 $('#qo').innerHTML=Q.o.map((o,i)=>`<button data-o="${i}"></button>`).join('');
 $('#qo').querySelectorAll('button').forEach((b,i)=>{b.textContent=Q.o[i];b.onclick=()=>qanswer(i)});
}
function qanswer(i){
 const Q=QZ[qorder[qi]],ok=i==Q.a;qres[qi]=ok;
 $('#qo').querySelectorAll('button').forEach((b,j)=>{b.disabled=true;if(j==Q.a)b.classList.add('ok');else if(j==i)b.classList.add('no')});
 $('#why').textContent=(ok?tt('Correct. '):tt('Not quite. '))+Q.w;
 $('#qdemo').hidden=false;$('#qdemo').textContent=Q.m?tt('Show me under the microscope'):tt('Show me: ')+PRESETS[Q.d][0];
 $('#qnext').hidden=false;$('#qnext').textContent=qi==qorder.length-1?tt('See my score'):tt('Next question');
 $('#qs').textContent=qres.filter(Boolean).length;
 $('#qsteps').children[qi].className=ok?'ok':'no';
 $('#qnext').focus({preventScroll:true});
}
$('#qnext').onclick=()=>{qi++;qrender();($('#qo button')||$('#qrestart')).focus({preventScroll:true})};
$('#qrestart').onclick=qstart;
$('#qdemo').onclick=()=>{const Q=QZ[qorder[qi]];if(Q.m)return openMicro(Q.m);preset(Q.d);if(!S.run){S.run=true;syncUI()}S.speed=3;syncUI();cv.scrollIntoView({behavior:reduce?'auto':'smooth',block:'center'})};
qstart();
