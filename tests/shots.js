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
 for(var [lang,fs_,k,wide,mic] of [['zh',0,0,0,'c3'],['en',0,0,1,'c3'],['ms',0,0,0,'c3']]){
  var dd=Object.assign({},d);if(wide){dd.viewport={width:1280,height:900};dd.isMobile=false;dd.hasTouch=false;dd.deviceScaleFactor=1}
  var c=await b.newContext(dd);await c.addInitScript(function(a){localStorage.setItem('rsl-lang',a[0]);localStorage.setItem('rsl-fs',String(a[1]))},[lang,fs_]);var page=await c.newPage();
  page.on('pageerror',e=>console.log('PAGEERR '+e.message));
  await page.goto(B);await page.waitForTimeout(1200);
  var name=lang+fs_+'_'+(k+1)+(wide?'W':'')+(mic||'');
  if(!mic){await page.focus('#swheel');await page.keyboard.press('Home');for(var j=0;j<k;j++)await page.keyboard.press('ArrowUp');await page.evaluate(()=>document.activeElement.blur());
   if(k==0){await page.keyboard.press('ArrowUp');await page.waitForTimeout(400);await page.focus('#swheel');await page.keyboard.press('Home');await page.evaluate(()=>document.activeElement.blur())}
   await page.waitForTimeout(3000);await grab(page,name+'a','.scene-wrap','.under');
   console.log('STATE '+name+' '+await page.evaluate(()=>window.__ev?window.__ev('JSON.stringify({bio:P.bio.toFixed(0),fe:P.fe.toFixed(2),N:soilN,rd:P.rd.toFixed(2),rootBot:Math.round(rootBot),deepN,ff,salt:saltF().toFixed(2)})'):'no ev'));}
  else if(mic=='cec'){await page.locator('#micro').scrollIntoViewIfNeeded();await page.click('[data-m="cec"]');await page.waitForTimeout(5000);
   await grab(page,name+'a','.mbar','#mzh');
   if(!wide){var mb=await page.locator('#mcv').boundingBox();await page.mouse.dblclick(mb.x+mb.width*.3,mb.y+mb.height*.45);await page.waitForTimeout(1500);await grab(page,name+'z','#mcv','#mzh');
    await grab(page,name+'t','.mtext','.mtext');}}
  else{await page.locator('#micro').scrollIntoViewIfNeeded();await page.click('[data-m="'+(mic=='c3'?'cec':'hair')+'"]');await page.click('#m3d');await page.waitForTimeout(5000);await grab(page,name+'a','.mbar','#mzh');await page.waitForTimeout(6000);await grab(page,name+'b','#m3','#m3');}
  await c.close();}
 await b.close();srv.close();});
