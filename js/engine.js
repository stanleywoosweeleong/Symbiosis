/* js/engine.js: the simulation model. State, the seeded random numbers, the root tree, the simulation step and the soil
   water, with every rule the model keeps (listed below). It changes no page element except the language pass at the top;
   the drawing (scene.js, microscope.js) only reads the model. Loaded after i18n.js; see i18n.js for the load order. */
/* ===== How the scripts are laid out =====
   Search for "// ---------- <name>" to jump to a part (file in brackets):
   info texts · seeded random · root tree · state · simulation step · soil water fitting (engine.js) ·
   drawing · click to inspect (scene.js) · panel · quiz (controls.js) · microscope · pinch-zoom (microscope.js) ·
   challenges · recent runs · sources · loop · language, text size, sharing, install, offline (app.js).
   The model is state + simulation step; everything after it only reads the model, apart from the controls that change S.

   Rules the model keeps (tests/model.test.js checks each one):
   1. Results come only from the seeded rnd(); drawing, motion settings and screen speed never change them.
   2. A plant store never passes CAP: parcels already on their way up count against the room left.
   3. One photosynthesis sum (grossPS, netPS, psW) feeds the plant, the light chart, the bars and the compensation point.
   4. Growth never passes P.cap, and sugar and nutrients are paid only for what is grown.
   5. Rain and decay are never limited; only fertiliser has a limit (FMAX), and a refusal is shown, never silent.
   6. One growth function, growthCalc(), sets each step's growth and the shares that limits(), the limit line and the bars show.
   7. A challenge is judged inside step(), a broken rule before a win, and a win is saved even if the run then stops.
   8. A starved plant dies at size 2 and step() then does nothing until Replant.
   9. Every unit of sugar is accounted for: store change = made - respired - paid - grown + body burned (routes.C*);
      partners are paid only from a budget of a fifth of the sugar made (P.alloc), which growth cannot spend, and sugar
      the full store cannot hold is dropped before P.net is reported.
  10. Organic matter is a reserve (omF) that each nutrient parcel set free uses up; the organic matter slider refills it.
  11. Fertiliser burn follows salt per unit of soil water (saltC), so the same fertiliser burns more in dry soil.
  12. Phosphate left free in the soil is slowly fixed onto soil minerals (faster in acid or alkaline soil and in clay),
      so long runs stay bounded the way real soil does, and locked phosphate is slowly set free again (pFix, routes.prel).
      Each drawn particle is one parcel of the model, not decoration.
  13. Soil water is a store (soilW) that rain fills and drainage, evaporation and the plant empty. It never passes the
      pores (TX().pore): rain that finds them full stands on the surface (pondW), soaks in as room opens, and the rest runs
      off (routes.runoff). Rain fills the layers from the top down (rainIn); a layer drains only above field capacity
      (dvAt), and only draining water carries nitrate and potassium below the roots; in dry soil nutrients barely move and
      decomposers slow down. The topsoil dries by day only. Roots and fungal threads draw water only above the wilting
      point of their own soil layer (wBand, wAv), and dissolved nutrients reach them only through water films (wNu).
      Each of the NB soil layers holds at most its own share of the pores (pore/NB): water cannot move into a full layer,
      and fitBands() moves any excess to the nearest layer with room, or onto the surface. The nitrogen cycle, decomposers
      and nutrient movement all follow the moisture of their own layer (wLocal, wetAt, wlAt, mwAt), not the profile's.
      Waterlogging follows full pores where the roots are (wlR), so it lasts after rain until the soil drains. A new
      soil type keeps only the water its pores hold (fitPores). Every parcel of rain is counted: in the soil, on the
      surface, taken up, drained, run off or evaporated (routes.rain, routes.evap).
  14. Roots left without air die back (P.rv, the share of root pieces alive, exactly: rootCut). They regrow slowly once the soil drains, but a plant whose roots all drown
      dies (P.deadBy 'roots'), sooner in crops hurt more by wet soil. A starved plant dies with P.deadBy 'sugar'.
      The deepest roots die first (rootU). Every root piece has one state, rootSt(): dead, alive but short of air in a
      saturated layer, or working; uptake, nodules and the drawing all read that same state, and root rot and
      waterlogging damage follow full pores where the living roots are (wlR). Nodules fix
      nitrogen only on living roots, and little when short of air. Only living roots absorb (rootAlive), and what roots and fungal threads gather must cross living root cells, up to
      a capacity set by living, aerated root length (upCap). Shed tissue (routes.Cshed) and the sugar left at death
      (routes.Cdead) stay in the carbon account, and the size line says whether shrinking came from shedding or burning.
  15. An empty sugar store is one limit, 'sugar shortage'; its cause (water, pale leaves, light, heat, cold, night, or
      sugar spent on growth and partners) is worked out separately by sugarWhy(), from the same sums as growth.
  16. A full-size plant is called fully grown only while nothing hurts it; new stress on a full plant is named.
  17. Only legumes grow nodules. Each crop's other traits (CT(): pace, potassium use, salt and waterlogging sensitivity,
      root rot) are relative multipliers on the legume, set only where a published source gives the direction. */
trDom(document.body);
const $=s=>document.querySelector(s);
const W=1000,H=760,G=268,CX=470;
const cv=$('#scene'),ctx=cv.getContext('2d');
let sc=1,vk=1,px=1; // vk: how much to enlarge moving nutrients so they read on a small screen; px: scene units per screen pixel, so fungi, bacteria, nodules and spores keep a readable size on a phone
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------- info texts ----------
const INFO={
 root:[tt('Root'),tt('Roots take up water and dissolved nutrients mostly near their tips, through fine root hairs. Each uptake empties the soil right around the root, a depletion zone, especially for slow-moving phosphorus.')],
 hypha:[tt('Mycorrhizal fungus'),tt('Arbuscular mycorrhizal threads (hyphae) grow out of the root into soil the root cannot reach. They are far thinner than roots and gather phosphorus and water, trading them for sugar and fats inside root cells. About 70% of land plant species host this kind of fungus.')],
 nodule:[tt('Root nodule with rhizobia'),tt('Rhizobia bacteria live inside these swellings on legume roots. With the enzyme nitrogenase they turn nitrogen gas from soil air into ammonium for the plant, which pays in carbon, mainly as organic acids such as malate. Nearly all crops that grow these nodules are legumes, such as groundnut, long bean, soybean and legume cover crops; durian, oil palm, rubber and chilli do not. With plenty of nitrate in the soil, the plant forms fewer nodules and fixes less.')],
 bact:[tt('Rhizosphere bacteria'),tt('Bacteria crowd around roots, fed by sugars, amino acids and organic acids the root leaks (exudates). As they decompose organic matter they release mineral nitrogen and phosphorus the plant can absorb. Some also dissolve locked-up phosphate.')],
 om:[tt('Organic matter'),tt('Dead leaves, roots and old microbes. Plants cannot use it directly: decomposers must break it down first (mineralisation) to release nitrate, ammonium and phosphate. As they do, they use it up, so it lasts only if mulch, compost or crop residues keep adding more.')],
 N:[tt('Nitrate'),tt('Nitrate dissolves in water and moves freely, so roots can reach it, but rain also washes it below the roots (leaching). Plants need it for proteins and chlorophyll; without it older leaves turn yellow first.')],
 P:[tt('Phosphorus'),tt('Phosphate binds tightly to soil particles and barely moves. A root can only reach what lies a millimetre or two away, which is why fungal threads matter so much. Shortage gives dark, purplish leaves, starting with the older, lower leaves.')],
 K:[tt('Potassium'),tt('Potassium ions cling loosely to clay and humus and are released slowly as minerals weather. Plants use potassium to open and close the pores on their leaves and to run enzymes. Without it, older leaves get brown, scorched edges and the plant loses water faster.')],
 W:[tt('Water'),tt('Water carries nutrients to the root and keeps the leaves open for photosynthesis. Most of what the plant absorbs leaves again through its leaves (transpiration).')],
 S:[tt('Sugar'),tt('Made in the leaves by photosynthesis and sent down the phloem as sucrose. Part feeds root growth; part pays the partners in carbon: sugars and fats to fungi, organic acids such as malate to rhizobia, and root leakage to bacteria.')],
 leaf:[tt('Leaves'),tt('Leaves capture sunlight and turn carbon dioxide and water into sugar. Their colour shows the plant\'s nutrition: pale yellow lower leaves mean nitrogen shortage, purple tints on lower leaves mean phosphorus shortage, drooping means thirst.')],
 A:[tt('Ammonium'),tt('Decomposers release nitrogen as ammonium. Its positive charge makes it cling to clay, so it washes out less than nitrate. Nitrifying bacteria turn it into nitrate; in alkaline soil some escapes as ammonia gas.')],
 path:[tt('Root rot'),tt('Water moulds such as Phytophthora and Pythium swim through wet soil as spores, attack root tips and leave brown lesions that stop uptake. In Malaysia, Phytophthora palmivora causes durian root rot and patch canker. Protective bacteria compete with them and make antibiotics, and mycorrhizal fungi prime the plant\'s defences (induced resistance).')],
 cmn:[tt('Shared fungal network'),tt('One fungus can colonise neighbouring plants and link their roots. Experiments show carbon and nutrients can move between plants this way, for example toward shaded seedlings, but how much this matters in real forests is still debated.')],
 sun:[tt('Sunlight'),tt('Light powers photosynthesis, the only income in this economy. Less light means less sugar, so the plant can afford fewer partners.')]
};

// ---------- seeded random ----------
// rnd drives the simulation only; drnd drives the microscope and 3D drawings, so watching them never changes a result
const SEED=11;let seed=SEED,dseed=7;const rnd=()=>(seed=seed*16807%2147483647)/2147483647,drnd=()=>(dseed=dseed*16807%2147483647)/2147483647;

// ---------- root tree ----------
const nodes=[{x:CX,y:G+2,p:-1,o:0,d:0}];
function grow(pi,ang,len,o,steps){
 let p=pi;
 for(let i=0;i<steps;i++){
  ang+=(rnd()-.5)*.45; ang+=(Math.PI/2-ang)*(o==0?.12:.035);
  const n=nodes[p],x=n.x+Math.cos(ang)*len,y=n.y+Math.sin(ang)*len;
  if(y>H-24||y<G+4||x<24||x>W-24)break;
  nodes.push({x,y,p,o,d:n.d+len});p=nodes.length-1;
  if(o<2&&i>0&&rnd()<(o==0?.5:.32)){const s=rnd()<.5?-1:1;grow(p,ang+s*(.8+rnd()*.7),len*.88,o+1,Math.floor(steps*(o==0?.75:.5)*(.5+rnd()*.7)))}
 }
}
grow(0,Math.PI/2,15,0,30);
grow(0,Math.PI/2-1.1,14,1,16);grow(0,Math.PI/2+1.1,14,1,16);
const maxD=Math.max(...nodes.map(n=>n.d));
nodes.forEach(n=>n.b=Math.min(1,n.d/maxD*.82+n.o*.06));
const kids=nodes.map(()=>0);nodes.forEach(n=>{if(n.p>=0)kids[n.p]++});

// hyphae
const HY=[];
for(let k=0;k<60;k++){
 let a;do{a=Math.floor(rnd()*nodes.length)}while(nodes[a].o<1&&rnd()<.85);
 const pts=[{x:nodes[a].x,y:nodes[a].y}];let ang=rnd()*Math.PI*2;
 for(let i=0;i<34;i++){ang+=(rnd()-.5)*.38;const q=pts[pts.length-1];let x=q.x+Math.cos(ang)*7,y=q.y+Math.sin(ang)*7;if(y<G+6||y>H-8||x<8||x>W-8){ang+=Math.PI;continue}pts.push({x,y})}
 HY.push({a,pts,b:nodes[a].b});
}
// nodules on upper lateral roots
const NOD=[];{const c=nodes.map((n,i)=>i).filter(i=>nodes[i].o>=1&&nodes[i].y<G+260);for(let k=0;k<18&&c.length;k++)NOD.push(c.splice(Math.floor(rnd()*c.length),1)[0])}
// bacteria
const BAC=[];for(let k=0;k<44;k++){const a=Math.floor(rnd()*nodes.length);BAC.push({a,ox:(rnd()-.5)*36,oy:(rnd()-.5)*36,r:rnd()*6.28,x:0,y:0})}
// organic matter flakes and pebbles
const OM=[];for(let k=0;k<90;k++)OM.push({x:20+rnd()*960,y:G+8+(rnd()**1.6)*230,r:rnd()*6.28,s:3+rnd()*5});
const LES=[];{const c=[];nodes.forEach((n,i)=>{if(n.o>=1)c.push(i)});for(let k=0;k<30&&c.length;k++)LES.push(c.splice(Math.floor(rnd()*c.length),1)[0])}
// root rot spreads from each lesion down to the root tips beyond it; ROT[i] is the first lesion that reaches root i
const LRK=nodes.map(()=>99);LES.forEach((i,k)=>LRK[i]=k);
const ROT=nodes.map((n,i)=>{let m=99;for(let j=i;j>=0;j=nodes[j].p)m=Math.min(m,LRK[j]);return m});
// swimming spores of the water mould, each heading for a lesion site
const ZOO=[...Array(40)].map((_,k)=>({a:LES[k%LES.length],dx:Math.sin(k*12.99)*150,dy:Math.cos(k*7.31)*110,ph:(k*.618)%1}));
const SX=905;let bridge=null;
const PEB=[];for(let k=0;k<70;k++)PEB.push({x:rnd()*W,y:G+20+rnd()*(H-G-20),rx:3+rnd()*9,ry:2+rnd()*6,r:rnd()*3});

// ---------- state ----------
const S={ph:6.5,temp:20,tex:'loam',dn:false,path:false,fertUsed:false,plant:'sun',myco:true,rhiz:true,bact:true,sun:.8,rain:.45,om:.65,speed:1,run:true,labels:innerWidth>640};
/* The crop. Only legumes grow root nodules with rhizobia; durian, oil palm and chilli live with mycorrhizal fungi and soil
   bacteria but grow no nodules. The pick is remembered and kept across scenarios.
   Each crop also differs where published work gives a clear direction, as a multiplier on the legume (1 = same as legume).
   These are relative settings for teaching, not measured rates:
   pace: how fast it can grow. Durian is a slow tree with a long juvenile phase (Orwa et al. 2009); oil palm seedlings grow
         slower than a legume; chilli is a fast annual.
   kd:   potassium used per unit of growth. Oil palm takes up more potassium than any other nutrient (Corley and Tinker 2016).
   ss:   sensitivity to salt. Pepper (chilli) loses yield from about 1.5 dS/m, cowpea only from about 4.9 dS/m
         (Maas and Grattan 1999, in FAO Irrigation and Drainage Paper 61). No such figures exist for durian or oil palm, so
         they keep the legume's value.
   ws:   sensitivity to waterlogged soil. Chilli dies after short flooding (Gong et al. 2022); durian roots fail in poorly
         drained soil (Orwa et al. 2009); oil palm roots form air channels (aerenchyma) when waterlogged
         (Nuanlaong et al. 2021) and flooded seedlings grow new roots (Kamarul Zaman et al. 2026).
   rot:  how fast Phytophthora root rot takes hold. Phytophthora palmivora can quickly kill durian in wet soil
         (Orwa et al. 2009; Drenth and Guest 2004). */
const CROPS=['legume','durian','palm','chilli'],CROPN={legume:'Legume',durian:'Durian',palm:'Oil palm',chilli:'Chilli'};
const cropLabel=()=>S.crop=='durian'?tt('A durian seedling'):S.crop=='palm'?tt('An oil palm seedling'):S.crop=='chilli'?tt('A chilli plant'):tt('A legume, such as long bean');
S.crop=(()=>{let c=null;try{c=localStorage.getItem('rsl-crop')}catch(e){}return CROPS.includes(c)?c:'legume'})();
function cropRule(){if(S.crop!='legume')S.rhiz=false}
const CTR={legume:{pace:1,kd:1,ss:1,ws:1,rot:1},durian:{pace:.5,kd:1,ss:1,ws:1.35,rot:1.3},palm:{pace:.7,kd:1.6,ss:1,ws:.75,rot:1},chilli:{pace:1.15,kd:1,ss:1.6,ws:1.4,rot:1}};
const CT=()=>CTR[S.crop]||CTR.legume;
let P,parts,lv,tick,routes,hist,days,hl,msgT,limA={},omF=1,soilW=0,pondW=0,pFix=0; // pondW: water standing on the surface once every pore is full // limA: each growth limit's share, averaged over a few hours; omF: share of the organic matter reserve left // hist: 8 points a day for the trend chart (last 30 days); days: size at the end of each day (first 60), for comparing runs
/* vf: how far each partner's picture has caught up with its switch, so a switch shows at once (threads brown and
   pull back, nodules pale, bacteria vanish, rot spores swim in) while the simulation itself changes at its own pace.
   pend: fertiliser granules on their way down; they enter the soil in step(), at a set tick, so how often the
   screen redraws never changes when or where they land. pops: short-lived marks (+N, splash rings, a pulse over the roots).
   drops: pictures only, for fertiliser spread while the clock is paused. Those granules are already in the soil (the clock
   cannot carry them down), so each drop is a granule drawn falling onto the spot where its particle already sits. */
let rootBot=0,deepN=0,vf={myco:1,rhiz:1,bact:1,path:0},pend=[],pops=[],drops=[],ff=0; // ff: steps still to fast-forward after a scenario opens
function reset(){
 // alloc starts at .5: sugar the seedling brings from its seed, set aside for its first partners, not sugar made in the run
 // Ph starts at 1.5: seeds store phosphorus (as phytate) that feeds the seedling until its roots and fungi bring in more
 P={bio:16,C:4,N:4,Ph:1.5,K:3,Wt:10,rd:.35,fe:1,mg:1,net:0,alloc:.5,rv:1,deadBy:''};S.fertUsed=false;limA={};omF=1;pFix=0;pondW=0;upCap=0;wlR=0;
 lv={myco:S.myco?.45:0,rhiz:S.rhiz?.4:0,bact:S.bact?.5:0,path:0,anox:0};vf={myco:+S.myco,rhiz:+S.rhiz,bact:+S.bact,path:+S.path};pend=[];pops=[];drops=[];ff=0;
 parts=[];tick=0;hist=[];days=[];hl=null;
 routes={Nsoil:0,Nfix:0,Nfun:0,Proot:0,Pfun:0,Kroot:0,Kfun:0,Wroot:0,Wfun:0,Cgross:0,Cresp:0,Cpaid:0,Cgrow:0,Cburn:0,Cshed:0,Cdead:0,leach:0,kleach:0,pfix:0,prel:0,nitr:0,gas:0,drain:0,runoff:0,rain:0,evap:0};
 for(let i=0;i<40;i++)addP('N',30+rnd()*940,G+10+rnd()*(H-G-30));
 for(let i=0;i<30;i++)addP('A',30+rnd()*940,G+10+(rnd()**1.3)*(H-G-30));
 for(let i=0;i<34;i++)addP('P',30+rnd()*940,G+10+(rnd()**1.4)*(H-G-40));
 for(let i=0;i<70;i++)addP('K',30+rnd()*940,G+10+(rnd()**1.2)*(H-G-40));
 for(let i=0;i<90;i++)addP('W',30+rnd()*940,G+10+rnd()*(H-G-30));
 refreshSoil(); // nothing carries over from the last run
 rebuild();
}
// no limit here: rain, decay and weathering always arrive; losses (drainage, uptake, evaporation, gas) keep the count in check
function addP(t,x,y){parts.push({t,x,y,s:0})}

// spatial grid of capture sites
const CELL=24,GX=Math.ceil(W/CELL),GY=Math.ceil(H/CELL);let grid=[];
let visN=[],visH=[],visNod=[],visB=[];
function rebuild(){
 grid=Array.from({length:GX*GY},()=>[]);
 visN=[];nodes.forEach((n,i)=>{if(n.b<=P.rd)visN.push(i)});
 const add=(x,y,o)=>{const c=Math.floor(y/CELL)*GX+Math.floor(x/CELL);if(grid[c])grid[c].push(o)};
 visN.forEach(i=>{if(i>0)add(nodes[i].x,nodes[i].y,{k:'r',i,tip:!kids[i]||nodes[i].b>P.rd-.08})});
 const nh=Math.round(lv.myco*HY.length);
 visH=HY.filter((h,i)=>i<nh&&h.b<=P.rd);
 visH.forEach(h=>{h.len=Math.max(2,Math.round(h.pts.length*Math.min(1,lv.myco*1.4)));for(let j=2;j<h.len;j++)add(h.pts[j].x,h.pts[j].y,{k:'h',h,j})});
 visNod=NOD.filter((n,i)=>i<Math.round(lv.rhiz*NOD.length)&&nodes[n].b<=P.rd);
 const nb=Math.round(lv.bact*BAC.length);
 visB=BAC.filter((b,i)=>i<nb&&nodes[b.a].b<=P.rd);
 placeB(); // a bacterium shown for the first time gets its place now, so sugar sent to it never heads for a stale spot
 let bi=-1,bx=0;visN.forEach(i=>{if(nodes[i].o>=1&&nodes[i].x>bx){bx=nodes[i].x;bi=i}});
 bridge=bi<0||bx>SX-40?null:[...Array(13)].map((_,k)=>{const t=k/12,n=nodes[bi];return{x:n.x+(SX-6-n.x)*t,y:n.y+(G+55-n.y)*t+Math.sin(k*1.3)*14*(1-Math.abs(t-.5)*2)}});
}
// bacteria drift a little around their root; their place depends only on the clock, so it is the same in every run
function placeB(){visB.forEach((b,i)=>{const n=nodes[b.a];b.x=n.x+b.ox+Math.cos(tick*.02+i)*3;b.y=Math.max(G+6,n.y+b.oy+Math.sin(tick*.025+i)*3)})}
function chain(i){const a=[];while(i>=0){a.push({x:nodes[i].x,y:nodes[i].y});i=nodes[i].p}return a}
// the shoot grows tall with the plant, so a starved plant looks plainly small beside a fed one
const stemTop=()=>G-Math.min(245,30+P.bio*2.6);
function toPlant(p,path,src){if(p.t=='W'&&!p.s)wBand[bandOf(p.f||p.y)]--;p.s=1;p.path=path.concat([{x:CX,y:G-10},{x:CX,y:G-30-P.bio}]);p.j=0;p.src=src}

// ---------- simulation step ----------
const cl=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
function suff(){
 const ct=CT(),gp=.012*(1+P.bio/30)*ct.pace;
 return{gp,n:cl(P.N/(gp*.6*160)),p:cl(P.Ph/(gp*.25*160)),k:cl(P.K/(gp*.4*ct.kd*160)),w:cl(P.Wt/7)};
}
function soilCount(t){let c=0;for(const p of parts)if(p.t==t&&!p.s)c++;return c}
// the soil's running counts, recounted from the particles themselves; called after every change to the starting soil too,
// so salt, root growth and the microbes never work from the counts of the soil before it
function refreshSoil(){soilA=soilCount('A');soilN=soilCount('N')+soilA;soilP=soilCount('P');soilK=soilCount('K');soilW=soilCount('W');
 wBand.fill(0);for(const p of parts)if(p.t=='W'&&!p.s)wBand[bandOf(p.f||p.y)]++}
// soil water by depth, in eight layers: a dry top over moist subsoil is what a drought really looks like, and roots can
// only draw water where their own layer still holds some above the wilting point
const NB=8,wBand=new Array(NB).fill(0),bandOf=y=>Math.min(NB-1,Math.max(0,Math.floor((y-G)/(H-G)*NB)));
const wLocal=y=>cl(wBand[bandOf(y)]*NB/TX().pore,0,1);
// how freely a root (k 1) or a fungal thread (k .5) can draw water in that layer: none at the wilting point, all of it
// at field capacity. Fungal threads are thin enough to reach into finer pores, so they still draw water a little drier.
const wAv=(y,k)=>{const t=TX(),wp=t.wp*k;return cl((wLocal(y)-wp)/(t.fc-wp))};
// dissolved nutrients reach a root only through water films, and they diffuse more slowly as the films thin, roughly with
// the square of the water content below field capacity; in dry soil they barely move, and with no water at all they do not
// reach the root. Fungal threads span air gaps and thin films (e = 1), so they keep supplying a drier soil for longer.
const wNu=(y,e)=>cl(wLocal(y)/TX().fc)**e;
// which pieces of root are still alive: each has its own fixed place in line (rootU), deeper pieces first in line to die,
// since waterlogged soil fills from the bottom up and the deepest roots go longest without air. P.rv is the share of the
// root pieces the plant has now that are alive, counted literally: the pieces are put in their line and the first
// round(rv × count) of them live (rootCut is the place in line of the last living one). So with rv .685 and 205 pieces,
// 140 are alive, and the same 140 absorb in the model and are drawn alive in the picture
const rootU=i=>.7*cl((nodes[i].y-G)/(H-G))+.3*((((i+1)*2654435761)>>>0)%997/997);
let cutKey='',cutRef=null,cutU=1;
function rootCut(){const k=P.rv+':'+visN.length;if(k!==cutKey||cutRef!==visN){cutKey=k;cutRef=visN;const us=visN.map(rootU).sort((a,b)=>a-b),n=Math.round(cl(P.rv)*us.length);
 cutU=P.rv>=1?Infinity:n?us[n-1]:-1}return cutU}
const rootAlive=i=>rootU(i)<=rootCut();
/* how short of air each soil layer is: none until about 65% of its pores hold water, complete when 95% do */
const wlAt=y=>cl((wLocal(y)-.65)/.3);
/* one state for each piece of root, used alike by uptake, nodules, the plant's waterlogging and the drawing: 0 dead,
   1 alive but short of air (its own soil layer is over 80% full of water), 2 alive and working */
const SATL=.8,AIRLOW=.3,rootSt=i=>!rootAlive(i)?0:wLocal(nodes[i].y)>=SATL?1:2;
/* how waterlogged the plant's roots are: the average shortage of air in the layers where its living roots are,
   worked out each step and used by growth, root death and the limit line alike */
let wlR=0;
function rootWL(){let s=0,n=0;for(const i of visN)if(rootAlive(i)){s+=wlAt(nodes[i].y);n++}return n?s/n:wlF()}
let gLast=0,upCap=0,upUsed=0;const UPK=.0005,UPMAX=3; // the growth sum the last step used (read by the tests)
let soilN=0,soilP=0,soilK=0,soilA=0; // soilN is all mineral nitrogen (nitrate plus ammonium); soilA is the ammonium part
const DAYL=480;
const OMUSE=1/2400; // share of the organic reserve (at organic matter 1) used per parcel set free
// the most each store holds; SK names the store for each kind of particle
const CAP={N:14,P:7,K:10,W:22},SK={N:'N',P:'Ph',K:'K',W:'Wt'};
const TEX={sand:{w:1.8,n:1.6,k:2,a:1.5,kw:.0008,pore:420,fc:.3,wp:.1,ks:2.4,inf:.9,c:['#6b4e2e','#8a6a44','#a88a5e']},loam:{w:1,n:1,k:1,a:1,kw:.004,pore:600,fc:.4,wp:.18,ks:.7,inf:.4,c:['#3a2213','#4f3220','#6b4a31']},clay:{w:.5,n:.6,k:.4,a:.3,kw:.007,pore:900,fc:.6,wp:.36,ks:.12,inf:.12,c:['#3b1e14','#55301f','#734331']}};
const TX=()=>TEX[S.tex]||TEX.loam;
const q10=()=>2**((S.temp-20)/10);
const mtF=()=>cl(q10(),0,3)*(S.temp<5?.25:1);
const phN=()=>cl((S.ph-4.5)/2);
/* Soil water is a store: rain fills the pores, and water leaves by draining down (fast in sand, slow in clay), by
   evaporation from the surface and through the plant. pore is how many water parcels fill every pore of the root zone:
   clay has the most pore space, sand the least. wfps is the share of the pores now holding water. Roots and the
   aerobic microbes run short of air once about two-thirds of the pores are full of water, and have none left when all
   are full (water-filled pore space above about 60%: Linn and Doran 1984). So waterlogging follows the soaked soil,
   not the rain: it lasts after the rain stops until the water drains away. */
const wfps=()=>cl(soilW/TX().pore,0,1);
/* Water drains down only while the soil holds more than it can keep against gravity (field capacity, fc, as a share of
   the pores: sand holds little, clay a lot); below that it stays put and leaves only by evaporation and the plant.
   drainV is how fast that excess water moves down; it rises steeply just above field capacity and tops out at ks, the most
   the soil can pass (fast in sand, slow in clay). Rain heavier than that fills every pore and then stands on the surface.
   Dissolved nutrients move down with the draining water and spread only through water films, so in dry soil they hardly
   move and nothing is washed out. */
const drainV=()=>{const t=TX();return t.ks*Math.sqrt(cl((wfps()-t.fc)/(1-t.fc)))};
// the same, layer by layer: water (and what it carries) moves down out of a layer only while that layer is above field capacity
const dvAt=y=>{const t=TX();return t.ks*Math.sqrt(cl((wLocal(y)-t.fc)/(1-t.fc)))};
const wetAt=y=>cl(wLocal(y)/.35); // how freely dissolved nutrients move: by the moisture of their own soil layer
const PONDMAX=40;
/* rain soaks in from the top down, layer by layer, as in the "tipping bucket" of crop models such as DSSAT: each parcel sinks
   fast (f) to the shallowest layer still below field capacity, so after rain the topsoil is the wettest; once every layer holds
   field capacity, it goes to the shallowest layer with an empty pore, and from there drains down (dvAt) */
const rainIn=()=>{const t=TX(),cf=t.fc*t.pore/NB,cp=t.pore/NB;let b=0;while(b<NB-1&&wBand[b]>=cf)b++;
 if(wBand[b]>=cf){b=0;while(b<NB-1&&wBand[b]+1>cp)b++}
 // every layer full: the water stays on the surface (the caller ponds it)
 if(wBand[b]+1>cp)return false;
 const y0=G+(H-G)*b/NB;addP('W',20+rnd()*960,G+3);parts[parts.length-1].f=cl(y0+rnd()*(H-G)/NB,G+12,H-12);wBand[b]++;soilW++;return true};
const wlF=()=>cl((wfps()-.65)/.3);
// where root rot is heading: water moulds need water-filled pores; helpful bacteria and fungi hold them back
const rotT=()=>S.path?cl((1-.55*lv.bact-.45*lv.myco)*(cl(.2+1.5*wfps())+.3*wlR)*CT().rot,.03,1):0;
/* fertiliser burn: salt added above what a soil holds naturally (about 120 parcels of nitrogen and potassium here),
   as a concentration in the soil water, so the same fertiliser burns more in dry soil and rain dilutes and washes it away */
const saltC=()=>Math.max(0,soilN+soilK-120)/(soilW+60);
const saltF=()=>cl(saltC()/.8);
// how hard that salt burns this crop's roots (chilli burns sooner than the others)
const burnF=()=>cl(saltF()*CT().ss);
const hour=()=>(tick/DAYL*24+8)%24;
const dayNum=()=>Math.floor((tick/DAYL*24+8)/24)+1;
const dayF=()=>S.dn?Math.max(0,Math.sin(Math.PI*(hour()-6)/12)):1;
const phAv=()=>{const n=cl(1-((S.ph-6.5)/3)**2,.5,1);return{N:n,A:n,P:cl(1-((S.ph-6.5)/1.6)**2,.15,1),K:S.ph<5.5?.7:1,W:1}};
// light: slider is squared so the dim end, where the compensation point sits, gets room
// sun plant: high capacity, high respiration. shade plant: lean respiration, saturates early, photoinhibited in strong light
const PLANTS={sun:{IK:300,IC:30,PMAX:.03,PI:0,TO:25},shade:{IK:80,IC:8,PMAX:.016,PI:1600,TO:20}};
const tfP=(pl,T=S.temp)=>Math.exp(-(((T-pl.TO)/(T<pl.TO?18:12))**2));
const PL=()=>PLANTS[S.plant]||PLANTS.sun;
// respiration: equals gross photosynthesis at the compensation point at 20 °C, then doubles every 10 °C (Q10 = 2)
const RDf=pl=>pl.PMAX*pl.IC/(pl.IC+pl.IK)*tfP(pl,20)*q10();
const ppfdPeak=()=>2000*S.sun**2;
const ppfd=()=>ppfdPeak()*dayF();
const grossPS=(I,w,pl)=>pl.PMAX*I/(I+pl.IK)*tfP(pl)*(pl.PI?1/(1+(I/pl.PI)**2):1)*w;
const netPS=(I,w=1,pl=PL())=>grossPS(I,w,pl)-RDf(pl);
const maxNet=(pl,w=1)=>{let m=0;for(let i=1;i<=100;i++)m=Math.max(m,netPS(2000*(i/100)**2,w,pl));return m};
// the chart key's words for the loss zones: below the first compensation point, above a second one (photoinhibition), or both
function lossKey(z){const f=v=>Math.round(v).toLocaleString('en-US'),lo=z.find(r=>r[0]==0),hi=z.find(r=>r[0]>0&&r[1]>=2000);
 return lo&&hi?tt('Net loss below about {a} and above about {b}',{a:f(lo[1]),b:f(hi[0])}):hi?tt('Net loss above about {a}: too much light',{a:f(hi[0])}):lo?tt('Net loss below the compensation point, about {a}',{a:f(lo[1])}):tt('No net loss at this temperature')}
// how well the leaves can make sugar, used alike by the simulation, the light chart, the compensation point and the bars:
// leafQ is leaf colour (pale leaves short of iron or magnesium have less chlorophyll); psW adds water (a thirsty leaf closes its pores)
const leafQ=()=>P?.3+.7*Math.min(P.fe,P.mg):1;
const psW=()=>P?suff().w*leafQ():1;
// the light bar: how much of this plant's best sugar gain the light gives now, for leaves of today's colour (water has its own bar)
const lightF=()=>{const q=leafQ(),m=maxNet(PL(),q);return m>0?cl(netPS(ppfd(),q)/m):0};
// warmth: the best sugar gain at today's temperature against the best at the plant's own best temperature (TO)
const atTemp=(T,fn)=>{const s=S.temp;S.temp=T;try{return fn()}finally{S.temp=s}};
const tempF=()=>{const pl=PL(),b=atTemp(pl.TO,()=>maxNet(pl,1));return b>0?cl(maxNet(pl,1)/b):1};
/* What holds growth back now: each entry is the same factor the growth sum in step() uses, so the line under the size,
   the marked bar and the saved run all name the real cause. Light does not hold back a plant whose sugar store is full. */
const LIMS=['sugar shortage','light','temperature','water','nitrogen','phosphorus','potassium','iron','magnesium','root damage','waterlogging','fertiliser burn','acid soil','none'];
/* what held growth back over the last few hours, from growthCalc's own terms (averaged in step, so the line does not flicker).
   An empty sugar store is its own limit, sugar shortage, and sugarWhy() names its cause separately (thirst, pale leaves, light,
   heat or cold, or simply sugar spent on growth and partners); 'light' and 'temperature' stay in LIMS only so older saved runs still read.
   Pale leaves and the size limit they set are named iron or magnesium.
   A low store bar alone is not a limit: it limits only when the plant runs out of it while growing. */
function limits(){const a=k=>limA[k]==null?1:limA[k];
 return[['sugar shortage',a('sugar')],[P.fe<=P.mg?'iron':'magnesium',Math.min(a('leaf'),P.cap<99.5?a('size'):1)],['water',a('water')],
  ['nitrogen',a('nitrogen')],['phosphorus',a('phosphorus')],['potassium',a('potassium')],['root damage',a('root damage')],['waterlogging',a('waterlogging')],['fertiliser burn',a('fertiliser burn')],['acid soil',a('acid soil')]]}
// every stretch of light where this plant loses sugar: dim light, and for a shade plant also light strong enough to damage it
const lossZones=(pl,w=1)=>{const z=[];let a=null,pv=0;for(let i=0;i<=400;i++){const I=2000*(i/400)**2,neg=netPS(I,w,pl)<0;
 if(neg&&a==null)a=i?(pv+I)/2:0;if(!neg&&a!=null){z.push([a,(pv+I)/2]);a=null}pv=I}if(a!=null)z.push([a,2000]);return z};
// why the plant loses sugar now, worked out from the same sums the plant uses: first whether healthy, watered leaves would gain here
function lossWhy(I,pl=PL()){
 if(netPS(I,1,pl)>=0)return netPS(I,leafQ(),pl)<0?'pale':'dry';
 if(maxNet(pl,1)<=0)return 'temp';
 let best=0,bI=0;for(let i=0;i<=400;i++){const J=2000*(i/400)**2,v=netPS(J,1,pl);if(v>best){best=v;bI=J}}
 return I>bI?'bright':'dim'}
/* why sugar runs short: the biggest of the losses that keep this plant's leaves below what they make in good conditions.
   Each loss is measured on its own: thirst (closed leaf pores), pale leaves, light for healthy leaves at today's temperature,
   and temperature itself. When none is large, the leaves are doing well and the plant simply spends its sugar as fast as it
   makes it, on growth, respiration and its partners. */
function sugarWhy(){const pl=PL(),I=ppfd(),m=maxNet(pl,1);
 if(S.dn&&dayF()==0)return 'night';
 // when no light at all lets these leaves make more sugar than they burn, today's temperature is the cause, not the light
 if(m<=0)return S.temp>pl.TO?'heat':'cold';
 const loss={water:1-suff().w,pale:1-leafQ(),light:1-(m>0?cl(netPS(I,1,pl)/m):0),temp:1-tempF()};
 let k='spend',v=.25;for(const j in loss)if(loss[j]>v){v=loss[j];k=j}
 if(k=='temp')return S.temp>pl.TO?'heat':'cold';
 if(k=='light'){let best=0,bI=0;for(let i=0;i<=400;i++){const J=2000*(i/400)**2,x=netPS(J,1,pl);if(x>best){best=x;bI=J}}if(I>bI)return 'bright'}
 return k}
const SWHY={water:'too little water',pale:'pale leaves',light:'too little light',bright:'too much light',heat:'too hot',cold:'too cold',night:'night, no light',spend:'all used for growth and partners'};
const compI=(pl,w=1)=>{for(let i=0;i<=400;i++){const I=2000*(i/400)**2;if(netPS(I,w,pl)>=0)return I}return null};
/* One growth sum for the plant and for the line that says what holds it back. f.gp is the fastest the plant can grow now;
   six conditions slow it (each a factor of 1 or less) and five stores can run out (sugar, nitrogen, phosphorus,
   potassium, and room under the size limit). share gives every term as the part of growth it lets through, so 1 means it does not hold growth back. */
function growthCalc(f=suff()){
 const fm=Math.min(P.fe,P.mg),ct=CT();
 // aluminium in very acid soil and root rot cost root tissue; salt burns root tips; roots in waterlogged soil run short of oxygen;
 // a thirsty plant cannot swell new cells, even with sugar to spare, and with no water left at all it does not grow
 const m={leaf:.2+.8*fm,'acid soil':S.ph<5?.5:S.ph<5.5?.8:1,'root damage':1-.65*Math.max(lv.path,lv.anox,1-P.rv),'fertiliser burn':1-.55*burnF(),waterlogging:cl(1-.7*wlR*ct.ws,.05,1),water:(.15+.85*f.w)*cl(f.w/.15)};
 let rate=f.gp;for(const k in m)rate*=m[k];
 // sugar set aside for the partners (P.alloc) is not the plant's to grow with: growth spends only what is left over
 const c={sugar:Math.max(0,P.C-P.alloc)/2,nitrogen:P.N/.6,phosphorus:P.Ph/.25,potassium:P.K/(.4*ct.kd),size:Math.max(0,P.cap-P.bio)};
 // a store holds growth back only when it has less than the conditions would let the plant use, so it is measured against rate
 const share={};for(const k in m)share[k]=m[k];for(const k in c)share[k]=rate>0?cl(c[k]/rate):1;
 return{g:Math.min(rate,c.sugar,c.nitrogen,c.phosphorus,c.potassium,c.size),share}}
function step(){
 // a dead plant makes and takes nothing more, and the clock stops with it: Replant starts again
 if(P.dead)return;
 tick++;
 const f=suff(),leaf=.5+P.bio/18;
 // photosynthesis (saturating light response) minus respiration, then transpiration
 // yellow (chlorotic) leaves, short of iron or magnesium, have less chlorophyll and so make less sugar
 const pl=PL(),wq=f.w*leafQ(),gross=grossPS(ppfd(),wq,pl)*leaf,resp=RDf(pl)*leaf;
 routes.Cgross+=gross;routes.Cresp+=resp;
 P.C+=gross-resp;
 // an empty sugar store: the plant burns its own body to stay alive, and below size 2 there is nothing left to burn
 if(P.C<0){const need=-P.C,b0=P.bio;P.bio=Math.max(2,b0-need/2);const got=2*(b0-P.bio);routes.Cburn+=got;routes.Cresp-=need-got;P.C=0;P.net=gross-resp;
  if(b0-need/2<2){P.dead=true;P.deadBy='sugar';P.net=0;P.C=0;P.alloc=0;S.run=false;if(typeof syncUI=='function')syncUI();if(act)misTick();return}}
 P.Wt=Math.max(0,P.Wt-(.012*leaf*S.sun*dayF()*(1+(1-f.k)*.6)*Math.max(.3,1+(S.temp-20)/25)+.002));
 // the Soil bacteria switch is the helpful root partners; other soil microbes stay, so with it off the nitrogen cycle slows but goes on
 wlR=rootWL();const mt=mtF(),kbN=S.bact?1:.3,mwAt=y=>cl(.15+wLocal(y)/.4); // decomposers and nitrifiers need moist soil where they live, and slow right down where it dries
 // pay partners
 // partners cost the plant up to about a fifth of the sugar it makes, in line with field measurements
 // (measured against all the sugar the leaves make, before respiration: about 10 to 20% here, which the panel reports)
 const want={myco:S.myco?.00275*lv.myco+.00055:0,rhiz:S.rhiz?.00385*lv.rhiz+.00055:0,bact:S.bact?.001375*(.3+P.rd)*(.3+lv.bact):0};
 const tot=want.myco+want.rhiz+want.bact;
 // the plant sets aside a fifth of the sugar its leaves make for its partners (alloc) and pays them from that, day or night
 const pay=Math.min(tot,P.alloc,P.C);P.C-=pay;P.alloc-=pay;routes.Cpaid+=pay;
 const fr=tot?pay/tot:0;
 /* the partner budget: a fifth of the sugar the leaves make goes into it before the plant grows, and growth cannot spend it
    (growthCalc). It holds at most half a day of what the partners are owed now, enough to keep paying them through a night;
    sugar beyond that stays free for growth. Without this, a fast-growing plant spent every unit on growth, its fungi went
    unpaid for a day and died back, and phosphate stopped coming: a brief, false phosphorus starvation even in Living soil.
    Plants keep feeding their fungi through such spells (they send them more carbon, not less, when phosphate runs low). */
 P.alloc=Math.min(P.C,P.alloc+.2*gross,tot*DAYL/2);
 // plenty of soluble phosphate: the plant all but stops feeding its fungus; plenty of nitrate: it stops feeding nodules;
 // nodules also need iron (leghaemoglobin, nitrogenase), so alkaline soil that locks iron up cuts nodulation
 const capM=soilP>60?.12:1, capR=(soilN>90?.12:1)*(S.ph<5.5?cl(S.ph-4.6,.1,1):1)*(S.ph>7.5?cl(1-(S.ph-7.5)*.9,.2,1):1);
 lv.myco+=((S.myco?fr*capM:0)-lv.myco)*.0025;
 lv.rhiz+=((S.rhiz?fr*capR:0)-lv.rhiz)*.0025;
 lv.bact+=((S.bact?fr*(.4+S.om*omF*.6):0)-lv.bact)*.004;
 // water moulds swim between roots only through water-filled pores, so root rot spreads in wet soil and stalls in dry soil
 lv.path+=(rotT()-lv.path)*.006;
 // roots left without oxygen for days die back (about two days to set in); after drainage new roots take about a week to regrow
 {const ws=CT().ws,t=cl(wlR*ws);lv.anox+=(t-lv.anox)*(t>lv.anox?.0012*ws:.0004)
  /* days on end without air kill roots for good (rv, the share of the plant's root pieces still alive; see rootCut): damage builds once more
     than half the roots lack air, faster in crops that cope badly with wet soil (durian, chilli) and slower in oil palm.
     Roots grow back slowly once the soil drains, but a root system more than 60% dead cannot recover, and with every
     root dead the plant dies. Illustrative rates: a legume seedling lasts about two to three weeks in soaked soil,
     durian and chilli about ten days, oil palm two months. */
  const dmg=cl((lv.anox-.5)/.5);
  if(dmg>0)P.rv=Math.max(0,P.rv-dmg*.06*ws*ws/DAYL);else if(lv.anox<.3&&P.rv>.4)P.rv=Math.min(1,P.rv+.03/DAYL);
  // with most of its roots dead the plant cannot keep its leaves watered, so it sheds them and shrinks before it dies
  // the shed leaves and dead roots leave the plant's body as dead tissue (Cshed, two sugar units for each unit of size)
  if(P.rv<.5){const b0=P.bio;P.bio=Math.max(2,b0-b0*(.5-P.rv)*.5/DAYL);routes.Cshed+=2*(b0-P.bio)}
  if(P.rv<=0){P.dead=true;P.deadBy='roots';P.net=0;routes.Cdead+=P.C;P.C=0;P.alloc=0;S.run=false;if(typeof syncUI=='function')syncUI();if(act)misTick();return}}
 // micronutrients: iron locked up at high pH; magnesium short in acid or sandy soil and when potassium swamps it
 const feT=cl(1-(S.ph-6.8)*.45,.15,1),mgT=cl((S.ph<5.5?1-(5.5-S.ph)*.6:1)*(S.tex=='sand'?.7:1)*(soilK>110?.6:1),.15,1);
 P.fe+=(feT-P.fe)*.002;P.mg+=(mgT-P.mg)*.002;
 if(rnd()<pay*14)sugar();
 // growth
 // aluminium toxicity in very acid soil and root rot both cost root tissue, slowing growth
 // too much soluble fertiliser (nitrogen and potassium salts) draws water out of root tips and burns them
 // roots in waterlogged soil run short of oxygen and grow little; a thirsty plant cannot swell new cells, even with sugar to spare,
 // and with no water left at all it does not grow
 // short of iron or magnesium for long, the leaves stay pale and small: that sets a ceiling on size, not only a slower pace
 P.cap=100*cl(.3+.7*Math.min(P.fe,P.mg));
 // growth never passes the size cap, and only what is grown is paid for in sugar and nutrients (growthCalc, shared with the limit line)
 const GC=growthCalc(suff()),g=GC.g;gLast=g; // the plant's water after this step's transpiration, not before it
 for(const k in GC.share)limA[k]=limA[k]==null?GC.share[k]:limA[k]+(GC.share[k]-limA[k])*.02;
 if(g>0){P.bio+=g;P.C-=g*2;routes.Cgrow+=g*2;P.N-=g*.6;P.Ph-=g*.25;P.K-=g*.4*CT().kd}
 // a full sugar store slows the leaves down (sink limitation): sugar with nowhere to go is not made, so it is not counted as made,
 // and the plant's net gain and its partners' share are worked out from what was really made
 let made=gross;if(P.C>12){made-=P.C-12;routes.Cgross-=P.C-12;P.C=12}
 // sugar the full store could not hold was never made, so its fifth comes back out of the partner budget
 P.net=made-resp;if(made<gross)P.alloc=Math.max(0,P.alloc-.2*(gross-made));P.alloc=Math.min(P.C,P.alloc);
 P.rd=cl((.12+P.bio/70)*(1-.35*cl((soilN-80)/40)),0,1); // rich nitrogen: less root per shoot
 // inputs
 /* rain soaks in while the soil has empty pores; on soil whose every pore is full it stands on the surface (pondW),
    soaks in as room opens (slowly in clay), dries in the sun, and past PONDMAX runs off, so pore water never passes the pores */
 const tx0=TX();
 if(rnd()<S.rain*.55){routes.rain++;if(!(soilW<tx0.pore&&rainIn()))pondW++}
 if(pondW>0){if(soilW<tx0.pore&&rnd()<tx0.inf&&rainIn())pondW--;
  if(pondW>0&&rnd()<.0004*pondW*S.sun*dayF()){pondW--;routes.evap++}
  if(pondW>PONDMAX){routes.runoff+=pondW-PONDMAX;pondW=PONDMAX}}
 // fertiliser lands on its own tick, at the spot chosen when it was spread; the falling granule is only its picture
 for(let k=pend.length-1;k>=0;k--){const d=pend[k];if(d.at>tick)continue;pend.splice(k,1);
  parts.push({t:d.t,x:d.x,y:d.y,s:0});if(!reduce&&!ff&&k%3==0&&pops.length<80)pops.push({ring:1,x:d.x,y:G,c:FC[d.t],life:22})}
 // bacteria drift around their root; where they sit decides where they release nutrients, so it is worked out here, not in the drawing
 const vb=visB.length;
 placeB();
 // organic matter is a reserve: every parcel that bacteria and decay set free uses a little of it up (faster when warm)
 const omE=S.om*omF,omU=()=>{omF=Math.max(0,omF-OMUSE/Math.max(.05,S.om))};
 for(let i=0;i<vb;i++){{const b=visB[i];if(rnd()<.0011*omE*mt*mwAt(b.y)){{const v=rnd();addP(v<.6?'A':v<.88?'P':'K',b.x,b.y);omU()}}}}
 {const o=OM[Math.floor(rnd()*OM.length*omE)];if(o&&rnd()<.006*omE*mt*mwAt(o.y)){const v=rnd();addP(v<.6?'A':v<.88?'P':'K',o.x,o.y);omU()}}
 if(rnd()<TX().kw){const q=PEB[Math.floor(rnd()*PEB.length)];addP('K',q.x,q.y)}
 /* locked phosphate is not lost for good: a little comes free again each day (desorption), more where root bacteria
    release organic acids that dissolve it; most stays locked, so the pool still keeps the soil's free phosphate low */
 if(pFix>0&&rnd()<pFix*5.5e-6*(1+2*(S.bact?lv.bact:0))){pFix--;routes.prel++;const n=nodes[visN[Math.floor(rnd()*visN.length)]||0];addP('P',cl(n.x+(rnd()-.5)*60,8,W-8),Math.max(G+6,n.y+(rnd()-.5)*40))}
 // what is already on its way up to the plant counts against the room in its stores, so a store never passes its limit
 const inT={N:0,P:0,K:0,W:0};for(const p of parts)if(p.s==1&&!p.cmn&&p.t!='S')inT[p.t=='A'?'N':p.t]++;
 // nodules fix nitrogen only while the plant has room for it (a plant full of nitrogen slows its nodules down)
 // nodules fix little in a thirsty plant: drought shuts nitrogen fixation down early, before leaves close (Serraj and others 1999)
 // a nodule lives on its root: on a dead root it fixes nothing, and nitrogenase needs the oxygen its bacteria breathe,
 // so a nodule in a waterlogged layer fixes little (flooding cuts nitrogen fixation sharply)
 for(const n of visNod){const ns=rootSt(n);if(!ns)continue;if(rnd()<.0009*lv.rhiz*f.w*(ns==1?.15:1)&&P.N+inT.N+1<=CAP.N){const p={t:'A',x:nodes[n].x,y:nodes[n].y,s:0};parts.push(p);toPlant(p,chain(n),'fix');inT.N++}}
 if(bridge&&S.myco&&lv.myco>.25&&rnd()<.004*lv.myco)parts.push({t:rnd()<.6?'S':'P',x:bridge[0].x,y:bridge[0].y,s:1,j:0,path:bridge,cmn:1});
 if(tick%15==0){rebuild();fitBands()}
 // particles
 const roomOf=t=>{const k=t=='A'?'N':t;return P[SK[k]]+inT[k]+1<=CAP[k]?1-(P[SK[k]]+inT[k])/CAP[k]:0};
 // phosphate left in the soil is slowly locked onto iron and aluminium (acid soil), calcium (alkaline soil) and clay
 const pfx=5.5e-5*(1+2*cl((5.8-S.ph)/1.3)+1.5*cl((S.ph-7.2)/1))*({sand:.6,loam:1,clay:1.5}[S.tex]||1);
 const phM=phAv(),rootM=(S.ph<5?.4:1)*(1-.7*Math.max(lv.path,lv.anox)),tx=TX(),bCap=tx.pore/NB;
 /* how much the living roots can pass on to the plant this step: water and nutrients from the soil or from fungal threads
    must all cross living root cells, so the root system's capacity grows with its living length and falls when roots lack
    air or are rotting (drowned roots close their water channels, so a flooded plant can wilt in wet soil). A healthy
    root system almost never reaches it; one that is mostly dead does, every step. */
 {let na=0;for(const i of visN)if(rootAlive(i))na++;upCap=Math.min(UPMAX,upCap+UPK*na*(1-.7*Math.max(lv.path,lv.anox)))}
 // only living roots take anything up: each piece of root has its own place in line (alive), and when only a share rv of the
 // root system is still alive, only that share of the pieces can absorb. Fungal threads hand what they gather to living root
 // cells, so a thread whose root has died delivers nothing either; a drowned root system takes up little by either route.
 for(let k=parts.length-1;k>=0;k--){
  const p=parts[k];
  if(p.s==1){move(p,k);continue}
  if(p.s==2){p.y-=1.2;p.x+=Math.sin(p.y*.08)*.6;if(--p.life<=0)parts.splice(k,1);continue}
  if(p.s==3){p.y-=1.3;p.x+=Math.sin(p.y*.1)*.4;if(p.y<G-40)parts.splice(k,1);continue}
  // nitrate moves freely with the draining water; ammonium and potassium cling to clay and humus, so they lag behind it
  // both move by the moisture of the particle's own soil layer: in a dried-out topsoil they stay put even over moist subsoil
  const dv=dvAt(p.y),th=wetAt(p.y);
  if(p.t=='N'){p.x+=(rnd()-.5)*1.1*th;p.y+=(rnd()-.5)*1.1*th+.8*dv}
  else if(p.t=='A'){p.x+=(rnd()-.5)*.6*th;p.y+=(rnd()-.5)*.6*th+.12*dv*tx.a}
  else if(p.t=='K'){p.x+=(rnd()-.5)*.4*th;p.y+=(rnd()-.5)*.4*th+.12*dv*tx.k}
  else if(p.t=='W'){p.x+=(rnd()-.5)*.9;if(p.f){p.y+=2.2*tx.w;if(p.y>=p.f){p.y=p.f;delete p.f}}
   // each soil layer holds only what its own pores hold: water cannot move into a full layer, so it waits above it
   else{const ny=p.y+(rnd()-.5)*.8+dv,ob=bandOf(p.y),nb=bandOf(ny);if(nb==ob||wBand[nb]+1<=bCap){if(nb!=ob){wBand[ob]--;wBand[nb]++}p.y=ny}}}
  else{p.x+=(rnd()-.5)*.12*th;p.y+=(rnd()-.5)*.12*th}
  p.x=cl(p.x,4,W-4);if(p.y<G+3)p.y=G+3;
  // only draining water carries anything out of the root zone; with no drainage the bottom holds
  if(p.y>H-3){if(dv<=0){p.y=H-3}else{if(p.t=='N'||p.t=='A')routes.leach++;else if(p.t=='K')routes.kleach++;else if(p.t=='W'){routes.drain++;wBand[NB-1]--}parts.splice(k,1);continue}}
  // nitrogen cycle: nitrification, ammonia loss at high pH, denitrification when waterlogged
  if(p.t=='A'&&rnd()<.0012*phN()*mt*mwAt(p.y)*(1-wlAt(p.y))*kbN){p.t='N';routes.nitr++}
  else if(p.t=='A'&&S.ph>7.3&&p.y<G+50&&rnd()<.004*(S.ph-7.3)*mt){p.s=3;routes.gas++;continue}
  else if(p.t=='N'&&rnd()<.0025*wlAt(p.y)*mt*kbN){p.s=3;routes.gas++;continue}
  // the sun dries the topsoil by day; at night almost nothing evaporates
  if(p.t=='W'&&p.y<G+40&&rnd()<.0016*S.sun*dayF()){routes.evap++;wBand[bandOf(p.f||p.y)]--;parts.splice(k,1);continue}
  if(p.t=='P'&&rnd()<pfx){routes.pfix++;pFix++;parts.splice(k,1);continue}
  // capture
  const r=roomOf(p.t);if(r<=0)continue;
  const cx=Math.floor(p.x/CELL),cy=Math.floor(p.y/CELL);
  let done=false;
  for(let dy=-1;dy<=1&&!done;dy++)for(let dx=-1;dx<=1&&!done;dx++){
   const c=grid[(cy+dy)*GX+cx+dx];if(!c||cx+dx<0||cx+dx>=GX)continue;
   for(const o of c){
    if(o.k=='r'){
     const rs=rootSt(o.i);if(!rs)continue;
     const n=nodes[o.i],d=Math.hypot(n.x-p.x,n.y-p.y);
     const rad=o.tip?15:9;
     // a bare root takes phosphate poorly: most soil phosphate is held on clay and iron, and only what sits right on the root surface comes free
     const pr={N:.14,A:.1,P:.00015,K:.07,W:.08}[p.t]*(o.tip?1:.5)*phM[p.t]*rootM*(rs==1?AIRLOW:1)*(p.t=='W'?wAv(p.y,1):wNu(p.y,2));
     if(d<rad&&upCap>=1&&rnd()<pr*r){upCap--;upUsed++;toPlant(p,[{x:n.x,y:n.y}].concat(chain(o.i)),'root');inT[p.t=='A'?'N':p.t]++;done=true;break}
    }else{
     if(!rootAlive(o.h.a))continue;
     const q=o.h.pts[o.j],d=Math.hypot(q.x-p.x,q.y-p.y);
     // fungal threads are the plant's best phosphate gatherers: per length they take it up several times faster than roots
     const pr={N:.012,A:.03,P:.14,K:.025,W:.03}[p.t]*phM[p.t]*(wLocal(p.y)>=SATL?.5:1)*(rootSt(o.h.a)==1?AIRLOW:1)*(p.t=='W'?wAv(p.y,.5):wNu(p.y,1));
     if(d<10&&upCap>=1&&rnd()<pr*r){upCap--;upUsed++;const path=o.h.pts.slice(0,o.j+1).reverse().concat(chain(o.h.a));toPlant(p,path,'fun');inT[p.t=='A'?'N':p.t]++;done=true;break}
    }
   }
  }
 }
 if(tick%60==0){hist.push([P.bio,soilN,soilP,soilK,routes.Cburn,routes.Cshed]);if(hist.length>240)hist.shift()}
 if(tick%DAYL==0&&days.length<60)days.push(Math.round(P.bio));
 if(act)misTick();
}
function move(p,k){
 let v=p.t=='S'?2.2:3.2;
 while(v>0&&p.j<p.path.length){
  const q=p.path[p.j],dx=q.x-p.x,dy=q.y-p.y,d=Math.hypot(dx,dy);
  if(d<=v){p.x=q.x;p.y=q.y;p.j++;v-=d}else{p.x+=dx/d*v;p.y+=dy/d*v;v=0}
 }
 if(p.j>=p.path.length){
  if(p.t=='S'||p.cmn){parts.splice(k,1);return}
  deliver(p);p.s=2;p.life=30;
 }
}
function deliver(p){
 if(p.t=='N'||p.t=='A'){P.N+=1;if(p.src=='fix')routes.Nfix++;else if(p.src=='fun')routes.Nfun++;else routes.Nsoil++}
 else if(p.t=='K'){P.K+=1;if(p.src=='fun')routes.Kfun++;else routes.Kroot++}
 else if(p.t=='P'){P.Ph+=1;if(p.src=='fun')routes.Pfun++;else routes.Proot++}
 else{P.Wt+=1;if(p.src=='fun')routes.Wfun++;else routes.Wroot++}
}
function sugar(){
 const opts=[];
 if(visNod.length)opts.push(()=>{const n=visNod[Math.floor(rnd()*visNod.length)];return chain(n).reverse()});
 if(visH.length)opts.push(()=>{const h=visH[Math.floor(rnd()*visH.length)];return chain(h.a).reverse().concat(h.pts.slice(0,Math.min(h.len,8)))});
 if(visB.length)opts.push(()=>{const b=visB[Math.floor(rnd()*visB.length)];return chain(b.a).reverse().concat([{x:b.x,y:b.y}])});
 if(!opts.length)return;
 const path=opts[Math.floor(rnd()*opts.length)]();
 const top=stemTop();
 parts.push({t:'S',x:CX+(rnd()-.5)*20,y:top+30+rnd()*Math.max(10,G-top-60),s:1,j:0,path:[{x:CX,y:G-6}].concat(path)});
}

// ---------- soil water fitting ----------
/* a new soil type has its own pore space: sand holds far less water than clay. Water the new pores cannot hold comes up from the
   top of the soil and stands on the surface, and past PONDMAX runs off, so no water is lost or made and pores never overfill */
/* no soil layer holds more water than its own pores: water over that goes to the nearest layer with room, below first
   (it drains), else above (a perched water table rises); with no room anywhere it stands on the surface */
function fitBands(){refreshSoil();const cap=TX().pore/NB;
 for(let b=0;b<NB;b++){if(wBand[b]<=cap)continue;
  const inb=parts.filter(q=>q.t=='W'&&!q.s&&bandOf(q.f||q.y)==b);
  while(wBand[b]>cap&&inb.length){const q=inb.pop();let t=-1;
   for(let d=1;d<NB&&t<0;d++){if(b+d<NB&&wBand[b+d]+1<=cap)t=b+d;else if(b-d>=0&&wBand[b-d]+1<=cap)t=b-d}
   wBand[b]--;
   if(t<0){parts.splice(parts.indexOf(q),1);pondW++;soilW--;continue}
   delete q.f;q.y=G+(H-G)*(t+.5)/NB+((q.x*7.3)%1-.5)*(H-G)/NB*.8;wBand[t]++}}
 if(pondW>PONDMAX){routes.runoff+=pondW-PONDMAX;pondW=PONDMAX}}
function fitPores(){refreshSoil();let ex=soilW-TX().pore;
 if(ex>0){const ws=parts.filter(q=>q.t=='W'&&!q.s).sort((a,b)=>a.y-b.y).slice(0,ex),gone=new Set(ws);
  parts=parts.filter(q=>!gone.has(q));pondW+=ws.length;if(pondW>PONDMAX){routes.runoff+=pondW-PONDMAX;pondW=PONDMAX}}
 fitBands()}
