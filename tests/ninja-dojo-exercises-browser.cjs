/* Native Chromium fixture for the unranked Dojo moves. No credentials or server writes. */
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const http=require('node:http');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..');
const out=process.env.NINJA_DOJO_OUTPUT||'/tmp/ninja-dojo-exercises';
const executablePath=process.env.NINJA_CHROMIUM||(fs.existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined);
const fixture=`<!doctype html><html lang="de"><meta charset="utf-8"><base href="/notification-ninja/"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/notification-ninja/dojo-exercises.css"><style>body{margin:0;font:16px system-ui;background:#fff3dc}#after{min-height:44px}</style><body><main id="background"><button id="after">Back in world</button></main><div id="overlay"></div><script type="module">
import {createDojoExercise} from '/notification-ninja/src/dojo-exercises.js';
window.completed=[];window.dojoClosed=0;window.openExercise=(context,language='de')=>{window.exercise?.destroy();window.exercise=createDojoExercise({container:document.getElementById('overlay'),context,language,onClose:()=>window.dojoClosed++,onComplete:value=>window.completed.push(value)}).show();};
window.openExercise('study');</script></body></html>`;
const server=http.createServer((req,res)=>{
 if(req.url==='/fixture'){res.setHeader('content-type','text/html');res.end(fixture);return;}
 const name=path.resolve(root,'.'+new URL(req.url,'http://fixture').pathname);if(!name.startsWith(root+path.sep)){res.writeHead(403);res.end();return;}
 try{const buffer=fs.readFileSync(name);res.setHeader('content-type',name.endsWith('.js')?'text/javascript':name.endsWith('.css')?'text/css':name.endsWith('.png')?'image/png':'application/octet-stream');res.end(buffer);}catch{res.writeHead(404);res.end();}
});
function luminance(rgb){return rgb.map(c=>{const s=c/255;return s<=.04045?s/12.92:((s+.055)/1.055)**2.4;}).reduce((sum,c,i)=>sum+c*[.2126,.7152,.0722][i],0);}
function contrast(a,b){const x=luminance(a),y=luminance(b);return(Math.max(x,y)+.05)/(Math.min(x,y)+.05);}
async function state(page){return page.evaluate(()=>window.exercise.getState());}
async function fit(page){
 return page.evaluate(()=>{const panel=document.querySelector('.dojo-move-panel');const rect=panel.getBoundingClientRect();return {overflow:panel.scrollWidth-panel.clientWidth,bodyOverflow:document.documentElement.scrollWidth-innerWidth,rect:{left:rect.left,right:rect.right,top:rect.top,bottom:rect.bottom},small:[...panel.querySelectorAll('button:not(:disabled)')].filter(el=>{const r=el.getBoundingClientRect();return r.width<44||r.height<44;}).map(el=>el.textContent.trim())};});
}
(async()=>{
 fs.mkdirSync(out,{recursive:true});await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const url=`http://127.0.0.1:${server.address().port}/fixture`;
 const browser=await chromium.launch({executablePath,headless:true,args:['--no-sandbox']});const report={viewports:[],interactions:[],errors:[]};
 try{
  const context=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,serviceWorkers:'block'}),page=await context.newPage();
  page.on('pageerror',error=>report.errors.push(error.message));await page.goto(url);await page.waitForFunction(()=>window.exercise,null,{timeout:5000}).catch(async error=>{throw new Error(`${error.message}; module errors: ${report.errors.join('; ')}`);});await page.locator('[data-dojo-choice="feed"]').waitFor();
  await page.locator('[data-dojo-choice="feed"]').tap();assert.equal((await state(page)).errors,1);assert.equal((await state(page)).index,0);
  for(const id of ['safety','task','feed'])await page.locator(`[data-dojo-choice="${id}"]`).tap();
  await page.locator('[data-dojo-action="next"]').tap();for(const id of ['break','correction','offer'])await page.locator(`[data-dojo-choice="${id}"]`).tap();
  await page.locator('[data-dojo-action="next"]').tap();assert.equal((await state(page)).finished,true);assert.equal(await page.evaluate(()=>window.completed.length),1);
  assert.deepEqual(await page.evaluate(()=>window.completed[0]),{context:'study',completed:true,ranked:false,rewards:false});report.interactions.push('Study wrong choice, all six ordered choices, one reward-free completion');
  await page.evaluate(()=>window.openExercise('gaming','en'));
  await page.waitForFunction(()=>window.exercise.getState().phase==='input');await page.keyboard.press('1');await page.keyboard.press('3');assert.equal((await state(page)).errors,1);assert.equal((await state(page)).index,0);
  await page.locator('[data-dojo-action="replay"]').tap();assert.equal((await state(page)).phase,'observe');
  await page.evaluate(()=>window.exercise.pause());const paused=await state(page);await page.waitForTimeout(900);assert.equal((await state(page)).beat,paused.beat);
  await page.evaluate(()=>window.exercise.resume());await page.waitForFunction(()=>window.exercise.getState().phase==='input');
  for(const key of ['1','2','3'])await page.keyboard.press(key);await page.locator('[data-dojo-action="next"]').tap();
  await page.waitForFunction(()=>window.exercise.getState().phase==='input');for(const key of ['1','2','1','3'])await page.keyboard.press(key);await page.locator('[data-dojo-action="next"]').tap();assert.equal((await state(page)).finished,true);report.interactions.push('Gaming live cue, keyboard echo, wrong reply, replay, paused cue, both patterns');
  await page.evaluate(()=>window.openExercise('sleep','en'));
  for(let i=0;i<5;i++)await page.locator('[data-dojo-action="step"]').tap();
  await page.locator('[data-dojo-hold]').focus();await page.keyboard.down(' ');await page.waitForTimeout(600);assert((await state(page)).holdProgress>0);
  await page.keyboard.up(' ');assert.equal((await state(page)).holdProgress,0);
  await page.keyboard.down(' ');await page.waitForTimeout(300);await page.evaluate(()=>{document.documentElement.dataset.ninjaSessionBudgetBlocked='true';window.exercise.pause();});await page.keyboard.up(' ');
  const gateState=await state(page);await page.keyboard.press('Escape');await page.waitForTimeout(500);assert.equal((await state(page)).active,true);assert.equal((await state(page)).finished,false);assert.equal((await state(page)).holdProgress,gateState.holdProgress);
  await page.evaluate(()=>{delete document.documentElement.dataset.ninjaSessionBudgetBlocked;window.exercise.resume();});await page.locator('[data-dojo-hold]').focus();await page.keyboard.down(' ');await page.waitForFunction(()=>window.exercise.getState().finished);await page.keyboard.up(' ');assert.equal((await state(page)).finished,true);report.interactions.push('Sleep button alternative, real held Space gesture, released hold reset, mandatory-gate priority and completion');
  await page.evaluate(()=>window.openExercise('sleep','de'));const rect=await page.locator('[data-dojo-path]').boundingBox();
  const points=[{x:.13,y:.76},{x:.29,y:.45},{x:.5,y:.26},{x:.71,y:.45},{x:.87,y:.76}];await page.mouse.move(rect.x+rect.width*points[0].x,rect.y+rect.height*points[0].y);await page.mouse.down();
  for(const p of points.slice(1))await page.mouse.move(rect.x+rect.width*p.x,rect.y+rect.height*p.y,{steps:10});await page.mouse.up();assert.equal((await state(page)).phase,'hold');report.interactions.push('Sleep continuous mouse trace follows all five lanterns');
  await page.evaluate(()=>window.openExercise('sleep','en'));const touchRect=await page.locator('[data-dojo-path]').boundingBox(),cdp=await context.newCDPSession(page);
  const touchPoint=p=>({x:touchRect.x+touchRect.width*p.x,y:touchRect.y+touchRect.height*p.y});
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[touchPoint(points[0])]});
  for(let i=1;i<points.length;i++)for(let step=1;step<=5;step++){const p={x:points[i-1].x+(points[i].x-points[i-1].x)*step/5,y:points[i-1].y+(points[i].y-points[i-1].y)*step/5};await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[touchPoint(p)]});}
  await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await cdp.detach();assert.equal((await state(page)).phase,'hold');report.interactions.push('Chromium touch emulation continuously traces the full lantern path');
  await page.evaluate(()=>window.openExercise('study','en'));await page.evaluate(()=>{document.getElementById('overlay').inert=true;});await page.keyboard.press('1');await page.keyboard.press('Escape');assert.equal((await state(page)).active,true);assert.equal((await state(page)).index,0);await page.evaluate(()=>{document.getElementById('overlay').inert=false;window.exercise.resume();});
  await page.keyboard.press('Escape');assert.equal((await state(page)).active,false);assert.equal(await page.locator('.dojo-move-panel').count(),0);report.interactions.push('Ancestor inert blocks input and Escape; destroy closes only own panel');
  for(const viewport of [{width:320,height:568},{width:390,height:844},{width:844,height:390},{width:768,height:1024},{width:1440,height:900}]){
   await page.setViewportSize(viewport);
   for(const theme of ['light','dark','noir'])for(const language of ['de','en'])for(const world of ['study','gaming','sleep']){
    await page.evaluate(({theme,language,world})=>{document.documentElement.dataset.ninjaTheme=theme;window.openExercise(world,language);},{theme,language,world});
    const fitResult=await fit(page);assert(fitResult.overflow<=1,JSON.stringify({viewport,theme,language,world,...fitResult}));assert(fitResult.bodyOverflow<=1);assert.deepEqual(fitResult.small,[]);
    const colors=await page.evaluate(()=>{const p=document.querySelector('.dojo-move-panel'),title=p.querySelector('h2'),copy=p.querySelector('.dojo-move-goal');const parse=value=>(value.match(/[\d.]+/g)||[]).slice(0,3).map(Number);return{bg:parse(getComputedStyle(p).backgroundColor),title:parse(getComputedStyle(title).color),copy:parse(getComputedStyle(copy).color),text:p.innerText};});
    assert(contrast(colors.bg,colors.title)>=4.5);assert(contrast(colors.bg,colors.copy)>=4.5);
    if(language==='en')assert.doesNotMatch(colors.text,/Zurück|Runde|Nächste|Münzen|Aufgabe|Schulaufgabe|Laterne|Übung/);
    report.viewports.push({...viewport,theme,language,world,fit:fitResult,titleContrast:+contrast(colors.bg,colors.title).toFixed(2),copyContrast:+contrast(colors.bg,colors.copy).toFixed(2)});
   }
  }
  await page.emulateMedia({reducedMotion:'reduce'});await page.evaluate(()=>window.openExercise('gaming','en'));await page.screenshot({path:path.join(out,'gaming-noir-1440.png')});
  await page.setViewportSize({width:390,height:844});await page.evaluate(()=>{document.documentElement.dataset.ninjaTheme='light';window.openExercise('sleep','de');});await page.screenshot({path:path.join(out,'sleep-390.png')});
  assert.deepEqual(report.errors,[]);await context.close();fs.writeFileSync(path.join(out,'results.json'),JSON.stringify(report,null,2));console.log(JSON.stringify({ok:true,states:report.viewports.length,interactions:report.interactions,errors:report.errors,output:out}));
 }finally{await browser.close();await new Promise(resolve=>server.close(resolve));}
})().catch(error=>{console.error(error);process.exitCode=1;});
