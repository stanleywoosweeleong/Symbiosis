/* js/app.js: challenges, recent runs compared side by side, sources, the frame loop that drives engine.js and
   scene.js, then language, text size, sharing, install and offline updates. Loaded last. */
// ---------- challenges ----------
const lostN=()=>routes.leach+routes.gas;
// the settings that are not microbes: the root rot challenge holds them where they were when it started
const ENV=['sun','rain','om','ph','temp','tex','plant','dn'];
const MIS=[
 {id:'grow',t:tt('Grow without fertiliser'),d:tt('Start in Living soil and grow the plant to size 90 without adding any fertiliser. Let the microbes do the work.'),s:0,
  ok:m=>P.bio>=90&&!S.fertUsed,fail:m=>S.fertUsed?tt('Fertiliser was added. Start again and rely on the partners.'):null},
 {id:'iron',t:tt('Cure the yellow tips'),d:tt('Start in Over-limed soil. The young leaves will yellow. Stop liming and bring the soil pH back down until iron is back above 70%.'),s:10,
  ok:m=>tick-m.t0>DAYL&&P.fe>.7&&S.ph<7.2},
 {id:'rot',t:tt('Beat root rot'),d:tt('Start in Root rot. Without switching the pathogen off, push it below 20% using only friendly microbes. Leave the weather and the soil as they are.'),s:12,
  ok:m=>S.path&&tick-m.t0>DAYL&&lv.path<.2,fail:m=>!S.path?tt('The pathogen was switched off. Start again and keep it present.'):ENV.some(k=>S[k]!==m.env[k])?tt('The weather or the soil was changed, and only the microbes may change here. Press Start to try again.'):fertN!==m.f0?tt('Fertiliser was added, and only the microbes may change here. Press Start to try again.'):null},
 {id:'shade',t:tt('Forest floor survivor'),d:tt('Set the light to 50 µmol or less and keep the plant gaining sugar for three whole days. The day–night cycle is off for this one, because no plant gains sugar at night.'),s:null,steady:1,
  ok:m=>m.good>=3*DAYL},
 {id:'leak',t:tt('Plug the nitrogen leak'),d:tt('Start in Waterlogged clay with a new seedling: heavy rain is filling the clay\'s pores, and once they are full nitrogen escapes as gas. Change the conditions so that less than 5 parcels of nitrogen are lost over the next four days.'),s:11,fresh:1,
  ok:m=>tick-m.t0>=4*DAYL&&lostN()-m.l0<5,fail:m=>tick-m.t0>=4*DAYL&&lostN()-m.l0>=5?tt('{a} parcels lost in four days. Press Start to try again.',{a:lostN()-m.l0}):null},
 {id:'night',t:tt('Survive the night'),d:tt('Start in Dusk with the day–night cycle on, and end a whole day, midnight to midnight, with a bigger plant than you started with.'),s:7,
  ok:m=>m.won}
];
let act=null,done={};
// saved progress is only trusted if it is a plain list of finished challenges
try{const d=JSON.parse(localStorage.getItem('rsl-mis')||'{}');if(d&&typeof d=='object'&&!Array.isArray(d))MIS.forEach(m=>{if(d[m.id]===1)done[m.id]=1})}catch(e){}
function renderMis(){
 $('#mis').innerHTML=MIS.map(m=>`<article class="${done[m.id]?'done':''}"><h3></h3><p></p><span class="st"></span><button data-mi="${m.id}"></button></article>`).join('');
 $('#mis').querySelectorAll('article').forEach((a,i)=>{const m=MIS[i];a.querySelector('h3').textContent=m.t;a.querySelector('p').textContent=m.d;
  a.querySelector('.st').textContent=done[m.id]?tt('Completed'):act&&act.id==m.id?tt('In progress'):'';
  const b=a.querySelector('button');b.textContent=act&&act.id==m.id?tt('Restart'):tt('Start');b.onclick=()=>startMis(m)});
}
function startMis(m){
 act=null;if(m.s!=null)preset(m.s);
 // the nitrogen leak challenge starts with a new seedling and the clock stopped, before the rain has filled the pores:
 // soaked clay drains over days, so starting it soaked would leave nothing the player could change in time
 if(m.fresh){ff=0;startSoil(Object.assign({},PRESETS[m.s][1],{wet:false}))}
 // finish the scenario's quick first days before the challenge starts counting, so it starts from the same state
 // with or without motion and nothing is lost before the player can act
 if(ff>0){while(ff>0){step();ff--}rebuild()}
 act={id:m.id,m,t0:tick,env:Object.fromEntries(ENV.map(k=>[k,S[k]])),f0:fertN,l0:lostN(),good:0,dayN:dayNum(),bio0:P.bio,won:false,full:false};
 if(m.id=='night'&&!S.dn){S.dn=true;syncUI()}
 if(m.steady&&S.dn){S.dn=false;syncUI()}
 if(m.fresh){S.run=false;syncUI()}else if(!S.run){S.run=true;syncUI()}
 banner(tt('Challenge started: ')+m.t+(m.fresh?' '+tt('The plant is replanted and the clock waits: change the conditions, then press Play.'):''));renderMis();cv.scrollIntoView({behavior:reduce?'auto':'smooth',block:'center'});
}
function banner(t){const b=$('#mbanner');b.hidden=!t;b.textContent=t||''}
// a challenge counts only for the run it started: picking another scenario or replanting ends it
function misStop(){if(!act)return;if(act.res){mission();return}act=null;banner(tt('Challenge stopped: the scenario was changed or the plant replanted. Press Start to try again.'));renderMis()}
// the streak and the day–night rule are checked on every step of the simulation, not only when the screen updates
function misTick(){const m=act.m;if(act.res)return;
 if(P.dead){act.res=P.deadBy=='roots'?tt('The plant\'s roots drowned and it died. Press Start to try again.'):tt('The plant starved and died. Press Start to try again.');return}
 if(m.id=='shade'){if(ppfdPeak()<=50&&P.net>0)act.good++;else act.good=0}
 if(m.id=='night'){if(!S.dn)act.full=false;const d=dayNum();if(d!=act.dayN){if(act.full&&P.bio>act.bio0&&d==act.dayN+1)act.won=true;act.full=S.dn;act.dayN=d;act.bio0=P.bio}}
 // the outcome is decided on this very step; the banner only reports it, even at top speed. A broken rule counts first,
 // so a win and a broken rule on the same step is a loss
 const fl=m.fail&&m.fail(act);if(fl)act.res=fl;else if(m.ok(act))act.res=1;
}
function mission(){
 if(!act)return;const m=act.m;
 if(act.res===1){done[m.id]=1;try{localStorage.setItem('rsl-mis',JSON.stringify(done))}catch(e){}banner(tt('Challenge complete: {a}. Well done!',{a:m.t}));act=null;renderMis();return}
 if(act.res){banner(act.res);act=null;renderMis();return}
 if(m.fresh&&tick==act.t0){banner(tt('Challenge started: ')+m.t+' '+tt('The plant is replanted and the clock waits: change the conditions, then press Play.'));return}
 const prog=m.id=='shade'?' '+tt('Sugar gain streak: {a} of 3 days.',{a:(act.good/DAYL).toFixed(1)}):m.id=='leak'?' '+tt('Lost so far: {a}, day {b} of 4.',{a:lostN()-act.l0,b:Math.min(4,((tick-act.t0)/DAYL)).toFixed(1)}):'';
 banner(tt('Challenge: {a}.',{a:m.t})+prog);
}
renderMis();

// ---------- recent runs, compared side by side ----------
/* Nothing to press: when a scenario is changed or the plant is replanted, the run that was showing is kept with a
   small picture of the scene, its size and what held it back. The last three sit beside the run now playing. A run
   counts only after it has been on screen for two seconds, so spinning the wheel past scenarios keeps nothing. */
const RUNK='rsl-runs',RUNX={sun:'Sunlight',rain:'Rainfall',om:'Organic matter',ph:'Soil pH',temp:'Temperature',tex:0,plant:0,myco:'Mycorrhizal fungi',rhiz:'Rhizobia',bact:'Soil bacteria',path:'Root rot',dn:0};
try{localStorage.removeItem('rsl-log')}catch(e){}
// saved runs are checked field by field, so a damaged or old copy is dropped instead of breaking the page
const runOK=x=>x&&typeof x=='object'&&typeof x.b=='number'&&x.b>=0&&x.b<=100&&Number.isInteger(x.s)&&x.s>=-1&&x.s<16&&
 typeof x.img=='string'&&/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(x.img)&&(x.d==null||Number.isInteger(x.d)&&x.d>0)&&
 (x.l=='full'||x.l=='dead'||LIMS.includes(x.l))&&
 Array.isArray(x.c)&&x.c.every(e=>Array.isArray(e)&&e.length==2&&(e[0]=='fert'||Object.prototype.hasOwnProperty.call(RUNX,e[0]))&&['number','string','boolean'].includes(typeof e[1]))&&
 (x.z==null||Array.isArray(x.z)&&x.z.length<=60&&x.z.every(v=>v==null||typeof v=='number'))&&(x.cr==null||CROPS.includes(x.cr));
var runs=[];try{const r=JSON.parse(localStorage.getItem('rsl-runs')||'[]');if(Array.isArray(r))runs=r.filter(runOK).slice(0,3)}catch(e){}
var runS0=null,runAt=Date.now(),runFert=new Set(),limKey='light',fullWell=false;
function runStart(){runS0={};Object.keys(RUNX).forEach(k=>runS0[k]=S[k]);runAt=Date.now();runFert=new Set()}
/* what this run differs in from its scenario's own settings (or from the defaults, for your own settings), plus any fertiliser
   added during the run. It compares with the scenario itself, not with the start of the run, so a changed scenario stays
   "changed" after Replant, and picking a scenario never reads as changed. */
function runCh(){const i=curScen,e=Object.assign({},SDEF,i==null||i<0||!PRESETS[i]?{}:PRESETS[i][1]);if(S.crop!='legume')e.rhiz=false;
 const c=[];Object.keys(RUNX).forEach(k=>{const a=S[k],x=e[k];if(typeof a=='number'&&typeof x=='number'?Math.abs(a-x)>1e-6:a!==x)c.push([k,a])});
 if(runFert.size)c.push(['fert',[...runFert].sort().join(' ')]);return c}
function chText(c){const t=c.slice(0,2).map(([k,v])=>k=='fert'?tt('Fertiliser added: {a}',{a:v}):k=='sun'||k=='rain'||k=='om'?tt(RUNX[k])+' '+Math.round(v*100)+'%':k=='ph'?tt(RUNX[k])+' '+(+v).toFixed(1):k=='temp'?tt(RUNX[k])+' '+v+' °C':
  k=='tex'?tt(v=='sand'?'Sand':v=='clay'?'Clay':'Loam'):k=='plant'?tt(v=='shade'?'Shade plant':'Sun plant'):k=='dn'?tt(v?'Day–night cycle: on':'Day–night cycle: off'):tt(RUNX[k])+(LANG=='zh'?'：':': ')+tt(v?'On':'Off'));
 return t.join(LANG=='zh'?'，':', ')+(c.length>2?(LANG=='zh'?'，':', ')+tt('and {a} more',{a:c.length-2}):'')}
/* a run is named by its scenario; once its settings were changed it is that scenario changed, without the pH or
   temperature in brackets that it no longer has (the changes are listed under the name). Fertiliser added is not a setting.
   A crop other than the legume is added to the name. */
const runName=(i,ch,cr)=>{let n=i==null||i<0||!PRESETS[i]?tt('Your own settings'):ch&&ch.some(([k])=>k!='fert')?tt('{a}, changed',{a:PRESETS[i][0].replace(/\s*[（(][^（()）]*[)）]\s*$/,'')}):PRESETS[i][0];
 return cr&&cr!='legume'?n+(LANG=='zh'?' · ':' · ')+tt(CROPN[cr]):n};
const limText=l=>l=='full'?tt('Fully grown'):l=='none'?tt('Growing as fast as it can'):l=='dead'?tt('The plant died'):tt('Limited by {a}',{a:tt(l)});
// a canvas of no size cannot be copied (the browser throws), so the thumbnail waits until the picture has a size again
function thumb(c){if(!cv.width||!cv.height)return;const g=c.getContext('2d',{willReadFrequently:true});if(g)g.drawImage(cv,0,0,cv.width,cv.height,0,0,c.width,c.height)}
/* size at each whole day since planting (from the trend history: 8 points a day), so runs of different ages can be
   compared at the same age: an older run has simply had longer to grow */
const ageNow=()=>Math.floor(tick/DAYL);
function sizesByDay(){return days.slice(0,Math.min(60,ageNow()))}
function keepRun(){
 if(ff>0||!runS0||Date.now()-runAt<2000)return;
 const c=document.createElement('canvas');c.width=240;c.height=182;let img='';try{thumb(c);img=c.toDataURL('image/jpeg',.72)}catch(e){return}
 const r={s:curScen==null?-1:curScen,c:runCh(),b:Math.round(P.bio),d:dayNum(),l:P.dead?'dead':fullWell?'full':limKey,img,z:sizesByDay(),cr:S.crop};
 const o=runs[0];if(o&&o.s==r.s&&(o.cr||'legume')==r.cr&&JSON.stringify(o.c)==JSON.stringify(r.c)&&Math.abs(o.b-r.b)<1)runs.shift();
 runs.unshift(r);runs=runs.slice(0,3);try{localStorage.setItem(RUNK,JSON.stringify(runs))}catch(e){}
 renderRuns();
}
const CARD=`<li><div class="pic"></div><div class="rt"><b class="rsz"><span class="rb"></span><small translate="no">/ 100</small></b><i class="gbar" aria-hidden="true"><i></i></i>`+
 `<span class="rbest" hidden></span><span class="rcmp" hidden></span><span class="rn"></span><span class="rc" hidden></span><span class="rd"></span><span class="rl"></span></div></li>`;
function card(now,r){const t=document.createElement('template');t.innerHTML=CARD;const li=t.content.firstChild,q=k=>li.querySelector(k),pic=q('.pic');
 if(now){li.id='rnow';const c=document.createElement('canvas');c.width=240;c.height=182;c.setAttribute('aria-hidden','true');pic.append(c);
  const tag=document.createElement('span');tag.className='tag';tag.textContent=tt('Now');pic.append(tag)}
 else{const im=new Image();im.alt='';im.src=r.img;pic.append(im);q('.rb').textContent=r.b;q('.gbar i').style.width=r.b+'%';
  q('.rn').textContent=runName(r.s,r.c,r.cr);const ch=chText(r.c);q('.rc').textContent=ch;q('.rc').hidden=!ch;
  q('.rd').textContent=r.d?tt('Day {a}',{a:r.d}):'';q('.rl').textContent=limText(r.l)}
 return li}
function renderRuns(){$('#rhint').hidden=runs.length>0;$('#runl').replaceChildren(card(1),...runs.map(r=>card(0,r)));nowRun()}
function nowRun(){const li=$('#rnow');if(!li||!P)return;const b=Math.round(P.bio),ch=runS0?chText(runCh()):'';
 li.querySelector('.rb').textContent=b;li.querySelector('.gbar i').style.width=cl(P.bio/100)*100+'%';
 li.querySelector('.rn').textContent=runName(curScen,runS0?runCh():[],S.crop);li.querySelector('.rd').textContent=tt('Day {a}',{a:dayNum()});const rc=li.querySelector('.rc');rc.textContent=ch;rc.hidden=!ch;
 li.querySelector('.rl').textContent=limText(P.dead?'dead':fullWell?'full':limKey);thumb(li.querySelector('canvas'));
 // the run that was biggest at the same age gets a green frame: the youngest run's age, so older runs get no head start
 // (a run saved before sizes were kept, or kept before it was a day old, sits out of the comparison)
 const zs=[sizesByDay()].concat(runs.map(r=>r.z&&r.z.length?r.z:null)),A=Math.min(...zs.filter(Boolean).map(z=>z.length)),lis=[...$('#runl').children];
 const at=zs.map(z=>z&&A>0?z[A-1]:null),top=Math.max(...at.filter(v=>v!=null)),n=at.filter(v=>v!=null).length;
 // each card in the comparison says its own size at that age, so the frame can be checked against the numbers
 lis.forEach((x,j)=>{const cmp=runs.length>0&&n>1&&at[j]!=null,on=cmp&&at[j]==top,e=x.querySelector('.rbest'),c=x.querySelector('.rcmp'),v=cmp?Math.round(at[j]):0;
  x.classList.toggle('best',on);e.hidden=!on;c.hidden=!cmp||on;
  if(on)e.textContent=A==1?tt('Biggest after 1 day: {b}',{b:v}):tt('Biggest after {a} days: {b}',{a:A,b:v});
  else if(cmp)c.textContent=A==1?tt('After 1 day: {b}',{b:v}):tt('After {a} days: {b}',{a:A,b:v})})}
runStart();
addEventListener('pagehide',keepRun);
addEventListener('pagehide',()=>{if(act&&act.res)mission()});

// ---------- sources ----------
const SRC=[
 ['Smith SE, Read DJ (2008) Mycorrhizal Symbiosis, 3rd edn. Academic Press.',tt('Mycorrhizal fungi, arbuscules, phosphate and water uptake, the carbon trade (sugars and fats), and suppression of fungi at high phosphate.')],
 ['Brundrett MC, Tedersoo L (2018) Evolutionary history of mycorrhizal symbioses and global host plant diversity. New Phytologist 220: 1108–1115.',tt('About 70% of land plant species host arbuscular mycorrhizal fungi.')],
 ['Jiang Y et al. (2017) Plants transfer lipids to sustain colonization by mutualistic mycorrhizal and parasitic fungi. Science 356: 1172–1175.',tt('The plant pays its fungus in fats as well as sugar.')],
 ['Luginbuehl LH et al. (2017) Fatty acids in arbuscular mycorrhizal fungi are synthesized by the host plant. Science 356: 1175–1178.',tt('Mycorrhizal fungi cannot make their own fatty acids, so the plant supplies them.')],
 ['Udvardi M, Poole PS (2013) Transport and metabolism in legume–rhizobia symbioses. Annual Review of Plant Biology 64: 781–805.',tt('Rhizobia in nodules are paid mainly in organic acids such as malate, made from sugar the plant sends down.')],
 ['Taiz L, Zeiger E, Møller IM, Murphy A (2015) Plant Physiology and Development, 6th edn. Sinauer.',tt('Light response curves, compensation points, sun and shade plants, root anatomy, the Casparian strip and ion transport across membranes.')],
 ['Lambers H, Chapin FS, Pons TL (2008) Plant Physiological Ecology, 2nd edn. Springer.',tt('Light compensation points of crops and shade plants, photoinhibition, carbon spent on roots and exudates.')],
 ['Atkin OK, Tjoelker MG (2003) Thermal acclimation and the dynamic response of plant respiration to temperature. Trends in Plant Science 8: 343–351.',tt('Respiration roughly doubling per 10 °C (Q10 about 2).')],
 ['Marschner P, ed. (2012) Marschner\'s Mineral Nutrition of Higher Plants, 3rd edn. Academic Press.',tt('Roles and deficiency symptoms of N, P, K, Mg and Fe; pH and nutrient availability; aluminium toxicity.')],
 ['Weil RR, Brady NC (2017) The Nature and Properties of Soils, 15th edn. Pearson.',tt('Soil texture, aggregates, pH, field capacity and wilting point, drainage, ponding and runoff, leaching, nitrification, denitrification and ammonia volatilisation.')],
 ['Oldroyd GED, Murray JD, Poole PS, Downie JA (2011) The rules of engagement in the legume–rhizobial symbiosis. Annual Review of Genetics 45: 119–144.',tt('Rhizobia, nodule formation and nitrogen fixation.')],
 ['Streeter J (1988) Inhibition of legume nodule formation and N2 fixation by nitrate. CRC Critical Reviews in Plant Sciences 7: 1–23.',tt('Plants cut back on nodules when soil nitrate is plentiful.')],
 ['Appleby CA (1984) Leghemoglobin and Rhizobium respiration. Annual Review of Plant Physiology 35: 443–478.',tt('Leghaemoglobin, the pink oxygen-holding protein in active nodules.')],
 ['Bais HP, Weir TL, Perry LG, Gilroy S, Vivanco JM (2006) The role of root exudates in rhizosphere interactions with plants and other organisms. Annual Review of Plant Biology 57: 233–266.',tt('Root exudates feeding the rhizosphere.')],
 ['Hawes MC, Gunawardena U, Miyasaka S, Zhao X (2000) The role of root border cells in plant defense. Trends in Plant Science 5: 128–133.',tt('Root cap, border cells and mucilage.')],
 ['Mendes R, Garbeva P, Raaijmakers JM (2013) The rhizosphere microbiome. FEMS Microbiology Reviews 37: 634–663.',tt('Protective and pathogenic microbes around roots.')],
 ['Pieterse CMJ et al. (2014) Induced systemic resistance by beneficial microbes. Annual Review of Phytopathology 52: 347–375.',tt('Microbes priming plant defences against root rot.')],
 ['Clarholm M (1985) Interactions of bacteria, protozoa and plants leading to mineralization of soil nitrogen. Soil Biology and Biochemistry 17: 181–187.',tt('The microbial loop: amoebae grazing bacteria release ammonium.')],
 ['Sexstone AJ, Revsbech NP, Parkin TB, Tiedje JM (1985) Direct measurement of oxygen profiles and denitrification rates in soil aggregates. Soil Science Society of America Journal 49: 645–651.',tt('Oxygen-free centres of soil crumbs where denitrification happens.')],
 ['Simard SW et al. (1997) Net transfer of carbon between ectomycorrhizal tree species in the field. Nature 388: 579–582.',tt('Carbon moving between plants through shared fungal networks.')],
 ['Karst J, Jones MD, Hoeksema JD (2023) Positive citation bias and overinterpreted results lead to misinformation on common mycorrhizal networks in forests. Nature Ecology & Evolution 7: 501–511.',tt('Why the importance of shared networks in real forests is still debated.')],
 ['Phillips JM, Hayman DS (1970) Improved procedures for clearing roots and staining parasitic and vesicular-arbuscular mycorrhizal fungi for rapid assessment of infection. Transactions of the British Mycological Society 55: 158–161.',tt('Clearing roots in hot KOH before staining.')],
 ['Vierheilig H, Coughlan AP, Wyss U, Piché Y (1998) Ink and vinegar, a simple staining technique for arbuscular-mycorrhizal fungi. Applied and Environmental Microbiology 64: 5004–5007.',tt('The ink-and-vinegar stain in the arbuscule guide.')],
 ['O\'Brien TP, Feder N, McCully ME (1964) Polychromatic staining of plant cell walls by toluidine blue O. Protoplasma 59: 368–373.',tt('Toluidine blue for root cross-sections.')],
 ['Cholodny N (1930) Über eine neue Methode zur Untersuchung der Bodenmikroflora. Archiv für Mikrobiologie 1: 620–652.',tt('The buried-slide method for soil fungi.')],
 ['Ono Y, Fukasawa M, Sueyoshi K et al. (2021) Application of nitrate, ammonium, or urea changes the concentrations of ureides, urea, amino acids and other metabolites in xylem sap and in the organs of soybean plants (Glycine max (L.) Merr.). International Journal of Molecular Sciences 22: 4573.',tt('Nodules send their nitrogen up the xylem as ureides and amino acids, not as nitrate.')],
 ['Lindemann WC, Glover CR (2003) Nitrogen Fixation by Legumes. Guide A-129, New Mexico State University Cooperative Extension Service.',tt('Among crops, these nodules form on legumes; high soil nitrate reduces fixation; the pink-inside nodule check.')],
 ['Drenth A, Guest DI, eds (2004) Diversity and Management of Phytophthora in Southeast Asia. ACIAR Monograph 114. Australian Centre for International Agricultural Research, Canberra.',tt('Phytophthora palmivora as the cause of durian root rot and patch canker; water moulds and their swimming spores.')],
 ['Schlüter S, Henjes S, Zawallich J et al. (2018) Denitrification in soil aggregate analogues: effect of aggregate size and oxygen diffusion. Frontiers in Environmental Science 6: 17.',tt('Oxygen-free cores form in wet soil and larger crumbs, not in dry soil.')],
 ['FAO (2004) Fertilizer Use by Crop in Malaysia. Food and Agriculture Organization of the United Nations, Rome.',tt('Most Malaysian soils are acid, highly weathered Ultisols and Oxisols that hold phosphate tightly and are limed.')],
 ['Kirkman ER, Hilton S, Sethuraman G et al. (2022) Diversity and ecological guild analysis of the oil palm fungal microbiome across root, rhizosphere, and soil compartments. Frontiers in Microbiology 13: 792928.',tt('Oil palm roots in Malaysian plantations carry mycorrhizal fungi.')],
 ['Nelson J, Noweg GT, Jusoh I (2022) Potential of Trichoderma and AMF mixture with different types of fertiliser for Durio zibethinus Murray (durian) and Artocarpus heterophyllus Lam. (jackfruit) growth. Borneo Journal of Resource Science and Technology 12: 73–80.',tt('Durian seedlings respond to mycorrhizal fungi.')],
 ['Wilkes TI (2021) Arbuscular mycorrhizal fungi in agriculture. Encyclopedia 1: 1132–1154.',tt('Farm practices that hurt or help mycorrhizal fungi: phosphate, tillage, bare ground, herbicides and fungicides.')],
 ['University of Wisconsin–Madison Nutrient and Pest Management Program (2024) The potassium cycle.',tt('Potassium washes out of crop residues without microbes.')],
 ['Baermann G (1917) Eine einfache Methode zur Auffindung von Ankylostomum (Nematoden) Larven in Erdproben. Geneeskundig Tijdschrift voor Nederlandsch-Indië 57: 131–137.',tt('The Baermann funnel for extracting nematodes from soil.')],
 ['Tanji KK, Kielen NC (2002) Agricultural Drainage Water Management in Arid and Semi-arid Areas. FAO Irrigation and Drainage Paper 61, Annex 1 (crop salt tolerance after Maas and Grattan 1999). Food and Agriculture Organization of the United Nations, Rome.',tt('Chilli (pepper) loses growth at much lower soil salt than cowpea, a legume.')],
 ['Gong X, Xu Y, Li H, Chen X, Song Z (2022) Antioxidant activation, cell wall reinforcement, and reactive oxygen species regulation promote resistance to waterlogging stress in hot pepper (Capsicum annuum L.). BMC Plant Biology 22: 1–18.',tt('Chilli tolerates waterlogging poorly: flooding often kills the plants.')],
 ['Orwa C, Mutua A, Kindt R, Jamnadass R, Anthony S (2009) Durio zibethinus. Agroforestree Database: a tree reference and selection guide, version 4.0. World Agroforestry Centre, Kenya.',tt('Durian grows slowly with a long juvenile phase, needs deep well-drained soil, and Phytophthora root rot can quickly kill trees in poorly drained soil.')],
 ['Nuanlaong S, Wuthisuthimathavee S, Suraninpong P (2021) Lysigenous aerenchyma formation: responsiveness to waterlogging in oil palm roots. Biologia Plantarum 65: 167–176.',tt('Oil palm roots form air channels (aerenchyma) when waterlogged.')],
 ['Kamarul Zaman MA, Kua JM, Jemuladin@Jamaludin MA et al. (2026) Differential physiological and biochemical responses in oil palm seedlings exposed to single and combined flooding–salinity stress. BioResources 21(3): 5931–5953.',tt('Flooded oil palm seedlings grow new roots.')],
 ['Corley RHV, Tinker PB (2016) The Oil Palm, 5th edn. Wiley-Blackwell, Chichester.',tt('Oil palm takes up more potassium than any other nutrient.')],
 ['Linn DM, Doran JW (1984) Effect of water-filled pore space on carbon dioxide and nitrous oxide production in tilled and nontilled soils. Soil Science Society of America Journal 48: 1267–1272.',tt('Roots and soil microbes run short of air once about 60% of the pores are full of water, and decomposers slow down as the soil dries below that.')],
 ['Allen MF (2007) Mycorrhizal fungi: highways for water and nutrients in arid soils. Vadose Zone Journal 6: 291–297.',tt('Fungal threads reach into pores too fine for roots, so they still bring water from soil a little drier than roots can draw on.')],
 ['Ritchie JT (1998) Soil water balance and plant water stress. In: Tsuji GY, Hoogenboom G, Thornton PK (eds) Understanding Options for Agricultural Production. Kluwer, Dordrecht, pp 41–54.',tt('Rain fills the soil from the top down, layer by layer, and water drains out of a layer only once it holds more than field capacity.')],
 ['Barber SA (1995) Soil Nutrient Bioavailability: A Mechanistic Approach, 2nd edn. Wiley, New York.',tt('Dissolved nutrients reach roots only through soil water, and they move more and more slowly as the soil dries.')],
 ['Tournaire-Roux C, Sutka M, Javot H et al. (2003) Cytosolic pH regulates root water transport during anoxic stress through gating of aquaporins. Nature 425: 393–397.',tt('Roots without air close their water channels, so a flooded plant takes up less water and can wilt in wet soil.')],
 ['Serraj R, Sinclair TR, Purcell LC (1999) Symbiotic N2 fixation response to drought. Journal of Experimental Botany 50: 143–155.',tt('Nodules fix less nitrogen as soon as the plant runs short of water.')]
];
$('#src').innerHTML=SRC.map(()=>'<li><b></b><span></span></li>').join('');
$('#src').querySelectorAll('li').forEach((li,i)=>{li.querySelector('b').textContent=SRC[i][0];li.querySelector('span').textContent=tt('Used for: ')+SRC[i][1]});

// ---------- loop ----------
/* When the phone switches to another app, the page can be laid out at no size for a moment. The picture then keeps
   its last size rather than shrinking to nothing, and the size is checked again on return. */
function resize(){const w=cv.clientWidth;if(!w)return;const dpr=Math.min(2,devicePixelRatio||1);cv.width=Math.round(w*dpr);cv.height=Math.round(w*H/W*dpr);sc=cv.width/W;vk=w?Math.max(1,Math.min(2.4,W/w*.55)):1;px=w?Math.max(1,Math.min(3,W/w)):1;dirty=true}
const ro=new ResizeObserver(resize);ro.observe(cv);
/* Time, not the screen's refresh rate, sets the pace: 1× is 60 steps a second (a day in 8 seconds) on every phone,
   whether its screen redraws 60, 90 or 120 times a second. vt counts the 60ths of a second since the last frame,
   for the microscope and 3D animations; after a pause in a hidden tab the clock does not try to catch up. */
let last=0,lastT=0,acc=0,vacc=0,vt=1,vdt=1,lastD=0,dirty=true;
['pointerdown','pointermove','pointerup','keydown','input','change','click','wheel'].forEach(e=>addEventListener(e,()=>{dirty=true},{capture:true,passive:true}));
/* One error in a frame must never stop the app: the next frame is always asked for first, so the clock, the
   picture and the panels carry on. Coming back to the app restarts the frames and checks the picture's size. */
let rafId=0,loopErr=false;
const safe=f=>{try{f()}catch(e){if(!loopErr){loopErr=true;console.warn('Root symbiosis lab: one part of a frame failed and was skipped',e)}}};
function loop(now){rafId=requestAnimationFrame(loop);safe(()=>frame(now))}
function wake(){if(document.visibilityState==='hidden')return;lastT=0;resize();dirty=true;cancelAnimationFrame(rafId);rafId=requestAnimationFrame(loop)}
addEventListener('pageshow',wake);document.addEventListener('visibilitychange',wake);
function frame(now){
 const dt=lastT?Math.min(100,Math.max(0,now-lastT)):1000/60;lastT=now;
 vdt=dt*.06;vacc+=vdt;vt=Math.min(3,Math.floor(vacc));vacc-=Math.floor(vacc);
 if(ff>0){const n=Math.min(ff,96);for(let i=0;i<n;i++)step();ff-=n;acc=0}
 else if(S.run){acc+=dt*.06*S.speed;const n=Math.min(24,Math.floor(acc));for(let i=0;i<n;i++)step();acc=Math.min(acc-n,6)}
 else acc=0;
 // while paused, the scene is redrawn only after a tap, key or setting change, while something still fades or falls, or twice a second
 const busy=S.run||ff>0||dirty||pops.length||drops.length||['myco','rhiz','bact','path'].some(k=>Math.abs(vf[k]-(S[k]?1:0))>.002);
 // each part on its own, so a failure in one (the run card's thumbnail, say) never freezes the picture or the panels
 if(busy||now-lastD>500){lastD=now;dirty=false;safe(draw);if(mVis&&!m3on)safe(mdraw)}
 if(mVis&&m3on)safe(run3);
 if(now-last>250){last=now;safe(panel);safe(mlive);if(typeof nowRun=='function')safe(nowRun)}
}
reset();syncUI();resize();rafId=requestAnimationFrame(loop);
// the app opens on Living soil grown in like every other scenario, so the first run compares fairly
preset(0);renderRuns();

// ---------- language, text size, sharing, install, offline ----------
const APPURL='https://stanleywoosweeleong.github.io/Symbiosis/';
const TITLE={zh:['根系共生实验室','根系共生'],en:['Root symbiosis lab','Root symbiosis','Root lab'],ms:['Makmal Simbiosis Akar','Simbiosis Akar','Simbiosis']};
document.title=TITLE[LANG][0];
$('#brand h1').innerHTML='<span class="tl"></span><span class="ts"></span>';
$('#brand .tl').textContent=TITLE[LANG][0];$('#brand .ts').textContent=TITLE[LANG][1];
// header title: measured, so it never ends in "..." at any screen width, zoom or Aa size
function fitTitle(){const h=$('#brand h1'),ts=$('#brand .ts'),f=TITLE[LANG];h.classList.remove('short');for(let i=1;i<f.length&&h.scrollWidth>h.clientWidth;i++){ts.textContent=f[i];h.classList.add('short')}}
addEventListener('resize',()=>{fitTitle();requestAnimationFrame(fitTitle);setTimeout(fitTitle,150)});if(window.ResizeObserver)new ResizeObserver(()=>fitTitle()).observe($('.topbar'));if(document.fonts&&document.fonts.ready)document.fonts.ready.then(fitTitle);
$('#langbtn').textContent=LSHORT[LANG];
$('#langbtn').setAttribute('aria-label',TL('语言：中文','Language: English','Bahasa: Malay'));
function showLangPick(on){$('#langpick').hidden=!on;pageParts().forEach(e=>e.inert=on)}
function setLang(l){
 if(LANGS.indexOf(l)<0)return;
 let kept=true;try{localStorage.setItem('rsl-lang',l)}catch(e){kept=false}
 if(l!=LANG&&kept)location.reload();else showLangPick(false);
}
$('#langbtn').onclick=()=>setLang(LANGS[(LANGS.indexOf(LANG)+1)%LANGS.length]);
$('#langpick').onclick=e=>{const b=e.target.closest('[data-lang]');if(b)setLang(b.dataset.lang)};
if(FIRST_LAUNCH){showLangPick(true);$('#langpick').focus()}

// text size: Aa steps through three sizes; the pick is remembered
const FS=['','fs1','fs2'];let fsNow=0;try{fsNow=+localStorage.getItem('rsl-fs')||0}catch(e){}if(!(fsNow>=0&&fsNow<=2))fsNow=0;
function applyFs(){document.documentElement.classList.remove('fs1','fs2');if(FS[fsNow])document.documentElement.classList.add(FS[fsNow])}
applyFs();fitTitle();
$('#fsbtn').setAttribute('aria-label',TL('文字大小','Text size','Saiz teks'));
$('#fsbtn').onclick=()=>{fsNow=(fsNow+1)%3;try{localStorage.setItem('rsl-fs',String(fsNow))}catch(e){}applyFs();resize();fitTitle();okeyFit()};

// share box: QR code, WhatsApp, copy link, Woo Brothers
const shareDefault=()=>TL('根系共生实验室：看植物怎样用糖和土里的真菌、细菌交换水和养分。有模拟、显微镜、挑战和测验，离线也能用。',
 'Root symbiosis lab: watch a plant trade sugar with soil fungi and bacteria for water and nutrients. Simulation, microscope, challenges and quiz. Works offline.',
 'Makmal Simbiosis Akar: lihat tumbuhan menukar gula dengan kulat dan bakteria tanah untuk air dan nutrien. Ada simulasi, mikroskop, cabaran dan kuiz. Boleh digunakan tanpa internet.')+'\n'+APPURL;
$('#shareH').textContent=TL('分享','Share','Kongsi');
$('#shareP').textContent=TL('扫码打开，或用 WhatsApp 分享。可以先改下面的文字。','Scan to open, or share on WhatsApp. You can edit the text below first.','Imbas untuk buka, atau kongsi di WhatsApp. Anda boleh ubah teks di bawah dahulu.');
$('#shareL').textContent=TL('要发的文字','Message to send','Mesej untuk dihantar');
$('#shareTxt').value=shareDefault();
const waHref=()=>'https://wa.me/?text='+encodeURIComponent($('#shareTxt').value);
$('#shareWa').textContent=TL('分享到 WhatsApp','Share on WhatsApp','Kongsi di WhatsApp');$('#shareWa').href=waHref();
$('#shareTxt').addEventListener('input',()=>{$('#shareWa').href=waHref()});
$('#shareCopy').textContent=TL('复制链接','Copy link','Salin pautan');
function sayShare(m,err){const p=$('#shareStatus');p.className=err?'err':'';p.textContent=m}
// highlight follows the tap: the tapped button fills, the other goes back to an outline
let shareT=0;
function shareHL(b){document.querySelectorAll('.shbtns>.hl').forEach(e=>e.classList.remove('hl'));b.classList.add('hl')}
function copyLabel(){$('#shareCopy').textContent=TL('复制链接','Copy link','Salin pautan')}
function copiedOK(){const b=$('#shareCopy');shareHL(b);b.textContent='✓ '+TL('已复制','Copied','Disalin');clearTimeout(shareT);shareT=setTimeout(copyLabel,3000)}
$('#shareWa').addEventListener('click',()=>{shareHL($('#shareWa'));clearTimeout(shareT);copyLabel();sayShare(TL('正在打开 WhatsApp','Opening WhatsApp','Membuka WhatsApp'))});
$('#shareCopy').onclick=()=>{
 const ok=TL('链接已复制','Link copied','Pautan disalin'),no=TL('无法自动复制。请长按上面框里的链接手动复制。','Couldn’t copy automatically. Press and hold the link in the box above to copy it.','Tidak dapat menyalin secara automatik. Tekan lama pautan dalam kotak di atas untuk menyalinnya.');
 const fb=()=>{const t=$('#shareTxt'),k=t.value.indexOf(APPURL);t.focus();if(k>=0)t.setSelectionRange(k,k+APPURL.length);else t.select();let d=false;try{d=document.execCommand('copy')}catch(e){}sayShare(d?ok:no,!d);if(d)copiedOK();else shareHL($('#shareCopy'))};
 try{navigator.clipboard.writeText(APPURL).then(()=>{sayShare(ok);copiedOK()},fb)}catch(e){fb()}
};
$('#wbmore').textContent=TL('更多软件：','More apps: ','Lagi aplikasi: ');

// install: the browser's own prompt where there is one, otherwise the steps for this phone
const isStandalone=()=>(window.matchMedia&&matchMedia('(display-mode: standalone)').matches)||navigator.standalone===true;
function instSteps(){
 const ua=navigator.userAgent,iOS=/iPhone|iPad|iPod/.test(ua)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
 const android=/Android/.test(ua),firefox=/Firefox|FxiOS/.test(ua),samsung=/SamsungBrowser/.test(ua),edge=/Edg\//.test(ua);
 const chrome=/Chrome|CriOS/.test(ua)&&!edge&&!samsung,macSafari=!iOS&&/Macintosh/.test(ua)&&/Safari/.test(ua)&&!chrome&&!edge&&!firefox;
 const opens=TL('之后从主屏幕打开本软件，没有网络也能用。',' The app opens from your home screen and works offline.',' Aplikasi dibuka dari skrin utama dan boleh digunakan tanpa internet.');
 if(iOS)return{t:TL('在 iPhone 或 iPad 上安装','Install on iPhone or iPad','Pasang pada iPhone atau iPad'),
  l:[[TL('点按“分享”','Tap Share','Ketik Kongsi'),TL('（带箭头的方框），在浏览器工具栏。',' (the square with an arrow) in the browser toolbar.',' (petak dengan anak panah) di bar alat pelayar.')],
     [TL('往下滑，点按“添加到主屏幕”。','Scroll and tap Add to Home Screen.','Tatal dan ketik Tambah ke Skrin Utama.'),''],
     [TL('点按“添加”。','Tap Add.','Ketik Tambah.'),opens]],
  n:firefox?TL('在 Firefox 里，“分享”在菜单 (☰) 里。','In Firefox, Share is in the menu (☰).','Dalam Firefox, Kongsi ada dalam menu (☰).'):TL('Safari 可以装；iOS 16.4 或更新版本的 Chrome 和 Edge 也可以。','Works in Safari, and in Chrome and Edge on iOS 16.4 or later.','Boleh dalam Safari, dan dalam Chrome serta Edge pada iOS 16.4 atau lebih baharu.')};
 if(android&&firefox)return{t:TL('在 Android 上安装','Install on Android','Pasang pada Android'),
  l:[[TL('点按菜单','Tap the menu','Ketik menu'),' (⋮).'],[TL('点按“安装”','Tap Install','Ketik Pasang'),TL('或“添加到主屏幕”。',' or Add to Home screen.',' atau Tambah ke Skrin utama.')]]};
 if(android)return{t:TL('在 Android 上安装','Install on Android','Pasang pada Android'),
  l:[[TL('点按菜单','Tap the menu','Ketik menu'),samsung?TL(' (☰)，在底部。',' (☰) at the bottom.',' (☰) di bahagian bawah.'):TL(' (⋮)，在右上角。',' (⋮) at the top right.',' (⋮) di penjuru kanan atas.')],
     samsung?[TL('点按“添加页面到”，再选“主屏幕”。','Tap Add page to, then Home screen.','Ketik Tambah halaman ke, kemudian Skrin utama.'),'']:[TL('点按“安装应用”','Tap Install app','Ketik Pasang apl'),TL('或“添加到主屏幕”。',' or Add to Home screen.',' atau Tambah ke Skrin utama.')],
     [TL('点按“安装”确认。','Confirm with Install.','Sahkan dengan Pasang.'),opens]]};
 if(macSafari)return{t:TL('在 Mac 上安装','Install on a Mac','Pasang pada Mac'),
  l:[[TL('在菜单栏选“文件”','In the menu bar, choose File','Di bar menu, pilih Fail'),TL(' › “添加到程序坞”（Safari 17 或更新版本）。',' › Add to Dock (Safari 17 or later).',' › Tambah ke Dock (Safari 17 atau lebih baharu).')],[TL('点按“添加”。','Click Add.','Klik Tambah.'),'']]};
 if(firefox)return{t:TL('安装本软件','Install this app','Pasang aplikasi ini'),
  l:[[TL('电脑上的 Firefox 不能安装网页软件。','Firefox on a computer can’t install web apps.','Firefox pada komputer tidak boleh memasang aplikasi web.'),TL('请用 Chrome 或 Edge 打开本页来安装。',' Open this page in Chrome or Edge to install it.',' Buka halaman ini dalam Chrome atau Edge untuk memasangnya.')]]};
 return{t:TL('在这台电脑上安装','Install on this computer','Pasang pada komputer ini'),
  l:[[TL('点地址栏右边的安装图标','Click the install icon','Klik ikon pasang'),TL('（带向下箭头的屏幕）。',' at the right end of the address bar (a screen with a down arrow).',' di hujung kanan bar alamat (skrin dengan anak panah ke bawah).')],
     [TL('点按“安装”。','Click Install.','Klik Pasang.'),'']]};
}
function instSheet(){const st=instSteps();$('#insth').textContent=st.t;
 $('#instol').innerHTML=st.l.map(()=>'<li><b></b><span></span></li>').join('');
 $('#instol').querySelectorAll('li').forEach((li,i)=>{li.querySelector('b').textContent=st.l[i][0];li.querySelector('span').textContent=st.l[i][1]});
 $('#instn').textContent=st.n||'';$('#instn').hidden=!st.n;openD($('#instDlg'))}
$('#instX').onclick=closeDlg;$('#instDlg').onclick=e=>{if(e.target.id=='instDlg')closeDlg()};
{let instEvt=null;const b=$('#instbtn');b.textContent=TL('安装本软件','Install this app','Pasang aplikasi ini');b.hidden=isStandalone();
 addEventListener('beforeinstallprompt',e=>{e.preventDefault();instEvt=e});
 addEventListener('appinstalled',()=>{b.hidden=true});
 b.onclick=()=>{if(instEvt){const ev=instEvt;instEvt=null;ev.prompt();ev.userChoice.then(c=>{if(c.outcome==='accepted')b.hidden=true}).catch(()=>{});return}instSheet()}}

// offline: sw.js keeps the app; a changed index.html shows the "new version" toast
$('#toastmsg').textContent=TL('新版本已准备好。','A new version is ready.','Versi baharu sudah sedia.');
$('#toastgo').textContent=TL('刷新','Refresh','Muat semula');
$('#toastx').setAttribute('aria-label',TL('关闭','Close','Tutup'));
$('#toastgo').onclick=()=>location.reload();$('#toastx').onclick=()=>{$('#toast').hidden=true};
if('serviceWorker' in navigator&&location.protocol!=='file:'){
 let lastAsk=0;
 const ask=force=>{if(navigator.onLine===false)return;const now=Date.now();if(force!==true&&now-lastAsk<600000)return;lastAsk=now;
  navigator.serviceWorker.ready.then(reg=>{if(reg.active)reg.active.postMessage('check')}).catch(()=>{})};
 navigator.serviceWorker.addEventListener('message',e=>{if(e.data==='updated')$('#toast').hidden=false});
 const reg=()=>navigator.serviceWorker.register('./sw.js').then(()=>ask(true)).catch(()=>{});
 if(document.readyState==='complete')reg();else addEventListener('load',reg);
 document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')ask()});
 addEventListener('online',()=>ask(true));
}
