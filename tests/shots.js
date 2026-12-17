/* throwaway: prints JPEG screenshots as base64 lines for a visual check */
var http=require('http'),fs=require('fs'),path=require('path'),pw=require('playwright');var ROOT=path.join(__dirname,'..');
var srv=http.createServer(function(q,r){if(/index\.html$|\/Symbiosis\/$/.test(q.url.split('?')[0])){r.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});return r.end(fs.readFileSync(path.join(ROOT,'index.html'),'utf8').replace('reset();syncUI();resize();requestAnimationFrame(loop);','reset();syncUI();resize();requestAnimationFrame(loop);window.__ev=s=>eval(s);'))}var p=decodeURIComponent(q.url.split('?')[0]);var rel=p.replace(/^\/Symbiosis\//,'')||'index.html';var f=path.join(ROOT,rel);
 if(!fs.existsSync(f)||!fs.statSync(f).isFile()){r.writeHead(404);return r.end()}r.writeHead(200,{'Content-Type':/\.html$/.test(f)?'text/html; charset=utf-8':/\.js$/.test(f)?'text/javascript':'application/octet-stream'});fs.createReadStream(f).pipe(r)});
srv.listen(0,async function(){var B='http://127.0.0.1:'+srv.address().port+'/Symbiosis/';
 var d=Object.assign({},pw.devices['iPhone 14']||pw.devices['iPhone 13']);delete d.defaultBrowserType;d.deviceScaleFactor=1.5;
 var b=await pw.webkit.launch();
 async function grab(page,name,a,bsel){var r=await page.evaluate(function(q){var x=document.querySelector(q[0]).getBoundingClientRect(),y=document.querySelector(q[1]).getBoundingClientRect();return [x.top+scrollY,y.bottom+scrollY]},[a,bsel]);
  var vw=page.viewportSize();var buf=await page.screenshot({type:'jpeg',quality:50,fullPage:true,clip:{x:0,y:Math.max(0,r[0]-6),width:vw.width,height:r[1]-r[0]+12}});
  var s=buf.toString('base64');for(var i=0;i<s.length;i+=8000)console.log('SHOT'+name+' '+s.slice(i,i+8000));}

 for(var [lang,fs_,mode] of [['zh',0,'wheel'],['ms',2,'wheel'],['en',1,'wheel'],['zh',0,'card'],['ms',1,'card'],['zh',0,'runs'],['ms',2,'runs'],['en',0,'runs']]){
  var c=await b.newContext(d);await c.addInitScript(function(a){localStorage.setItem('rsl-lang',a[0]);localStorage.setItem('rsl-fs',String(a[1]))},[lang,fs_]);var page=await c.newPage();
  page.on('pageerror',e=>console.log('PAGEERR '+e.message));
  await page.goto(B);await page.waitForTimeout(1200);var name=lang+fs_+mode;
  if(mode=='wheel'){for(var k of [12,3,9,1]){await page.focus('#swheel');await page.keyboard.press('Home');for(var j=0;j<k;j++)await page.keyboard.press('ArrowUp');await page.evaluate(()=>document.activeElement.blur());await page.waitForTimeout(2500);
    await grab(page,name+k,'.scene-wrap','#play');console.log('STATE '+name+k+' playTop='+await page.evaluate(()=>Math.round(document.querySelector('#play').getBoundingClientRect().top+scrollY)));}}
  else if(mode=='card'){await page.evaluate(()=>window.__ev("S.run=false;S.tex='sand';for(let i=0;i<DAYL*9;i++)step();panel()"));await page.locator('#bio').scrollIntoViewIfNeeded();await page.waitForTimeout(500);await grab(page,name,'.big','#msg');
    await page.evaluate(()=>window.__ev("S.tex='loam';for(let i=0;i<DAYL*9;i++)step();panel()"));await page.waitForTimeout(300);await grab(page,name+'b','.big','#msg');}
  else if(mode=='runs'){for(var k of [3,1,9]){await page.waitForTimeout(2600);await page.focus('#swheel');await page.keyboard.press('Home');for(var j=0;j<k;j++)await page.keyboard.press('ArrowUp');await page.evaluate(()=>document.activeElement.blur());}
    await page.waitForTimeout(2000);await page.locator('#runs').scrollIntoViewIfNeeded();await page.waitForTimeout(400);await grab(page,name,'#runs','#runs');}
  else if(mode=='chart'){await page.evaluate(()=>window.__ev("S.run=false;S.temp=37;S.rain=.12;for(let i=0;i<DAYL*2;i++)step();syncUI&&syncUI();panel()"));await page.locator('#lrc').scrollIntoViewIfNeeded();await page.waitForTimeout(500);await grab(page,name,'#ppfd','#lkey');
    await page.evaluate(()=>window.__ev("S.temp=26;S.rain=.6;for(let i=0;i<DAYL*2;i++)step();panel()"));await page.waitForTimeout(300);await grab(page,name+'b','#ppfd','#lkey');}
  else if(mode=='mic'){await page.locator('#micro').scrollIntoViewIfNeeded();for(var m of ['arb','nod','hair','tip']){await page.click('[data-m="'+m+'"]');await page.waitForTimeout(2500);await grab(page,name+m,'#mcv','#msc');}}
  else if(mode=='scn'){await page.evaluate(()=>window.__ev("for(let i=0;i<DAYL*6;i++)step()"));await page.waitForTimeout(1500);await grab(page,name,'.scene-wrap','#okey');}
  else{await page.locator('#micro').scrollIntoViewIfNeeded();await page.click('[data-m="cec"]');await page.click('#m3d');await page.waitForTimeout(6000);await grab(page,name,'#m3','#mzh');}
  await c.close();}
 await b.close();srv.close();process.exit(0);});
