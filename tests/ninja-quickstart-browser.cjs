/* Isolated native-browser input test. No production service or game rewards. */
const {chromium}=require('playwright');
const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const repo=path.resolve(__dirname,'..'),output=path.resolve(process.env.NINJA_TEST_OUTPUT||'test-results/ninja-quickstart');fs.mkdirSync(output,{recursive:true});
const server=http.createServer((req,res)=>{
 const u=new URL(req.url,'http://localhost');
 if(u.pathname==='/')return res.writeHead(200,{'Content-Type':'text/html'}).end(`<!doctype html><html lang="${u.searchParams.get('lang')||'de'}" data-ninja-theme="${u.searchParams.get('theme')||'relaxed'}"><head><base href="/notification-ninja/"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/notification-ninja/indie-theme.css"><link rel="stylesheet" href="/notification-ninja/intro-experience.css"><link rel="stylesheet" href="/notification-ninja/session-budget.css"><link rel="stylesheet" href="/notification-ninja/quickstart.css"><style>body{margin:0;font-family:Nunito,system-ui,sans-serif}</style></head><body><main id="background"><button id="background-action">Background game</button></main><div id="budget"></div><div id="quickstart"></div><script type="module">
 import {createNinjaQuickstart,shouldShowNinjaQuickstart} from '/notification-ninja/src/ninja-quickstart.js';
 import {createSessionBudget,createSessionBudgetGate} from '/notification-ninja/src/session-budget.js';
 import {installModalAccessibility} from '/notification-ninja/src/account-ui.js';
 installModalAccessibility(document);window.clock=0;window.events=[];window.backgroundClicks=0;window.backgroundKeydowns=0;
 document.querySelector('#background-action').addEventListener('click',()=>backgroundClicks++);document.querySelector('#background-action').addEventListener('keydown',()=>backgroundKeydowns++);
 const scope='fixture';const storage=new Map();window.fixtureStorage={getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)};
 window.quick=createNinjaQuickstart({container:document.querySelector('#quickstart'),storage:fixtureStorage,scope,language:document.documentElement.lang,autoTick:false,onDone:r=>events.push({completed:r.completed,skipped:r.skipped})});
 let opened=false;const model=createSessionBudget({now:()=>clock});window.gate=createSessionBudgetGate({container:document.querySelector('#budget'),model,autoTick:false,onChoose:()=>{if(!opened){opened=true;quick.show();}},onBlock:blocked=>{if(opened){if(blocked)quick.pause();else quick.resume();}}});
 window.seen=()=>!shouldShowNinjaQuickstart(fixtureStorage,scope);window.tick=n=>{for(let i=0;i<n;i++)quick.advance(.1);};window.fixtureReady=true;
 </script></body></html>`);
 const file=path.resolve(repo,'.'+u.pathname);if(!file.startsWith(repo+'/notification-ninja/')||!(/\.(?:js|css|woff2|png|svg)$/.test(file)))return res.writeHead(404).end();
 try{const bytes=fs.readFileSync(file),ext=path.extname(file);res.writeHead(200,{'Content-Type':({'.js':'text/javascript','.css':'text/css','.woff2':'font/woff2','.svg':'image/svg+xml','.png':'image/png'})[ext]}).end(bytes);}catch{res.writeHead(404).end();}
});
async function swipe(p,from={x:.12,y:.46},to={x:.89,y:.46}){const box=await p.locator('[data-quickstart-stage]').boundingBox();await p.mouse.move(box.x+box.width*from.x,box.y+box.height*from.y);await p.mouse.down();await p.mouse.move(box.x+box.width*to.x,box.y+box.height*to.y,{steps:18});await p.mouse.up();}
const advance=(p,n)=>p.evaluate(count=>window.tick(count),n);
(async()=>{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));const browser=await chromium.launch({executablePath:process.env.NINJA_CHROMIUM||(fs.existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined),args:['--no-sandbox']});
 const report={kind:'Native Chromium; real pointer/keyboard input; isolated practice and injected session clock; device emulation, no human/physical-device testing',cases:[],issues:[]};
 try{
  const viewports=process.env.NINJA_TEST_VIEWPORTS==='none'?[]:(process.env.NINJA_TEST_VIEWPORTS||'320x568,390x844,768x1024,1440x900,812x375').split(',').map(s=>{const [width,height]=s.split('x').map(Number);return {width,height};});
  for(const viewport of viewports)for(const lang of ['de','en'])for(const theme of ['relaxed','dark','noir']){
   const page=await browser.newPage({viewport}),errors=[],entry={...viewport,lang,theme};page.on('pageerror',e=>errors.push(e.message));await page.goto(`http://127.0.0.1:${server.address().port}/?lang=${lang}&theme=${theme}`);await page.waitForFunction(()=>window.fixtureReady);
   assert.equal(await page.locator('#ninja-quickstart').count(),0,'The lesson must never bypass the mandatory time choice');
   await page.locator('[name=minutes]').fill('1');await page.locator('[data-session-budget-action=choose-custom]').click();await page.locator('#ninja-quickstart').waitFor();
   const geometry=await page.evaluate(()=>({overflow:document.documentElement.scrollWidth>innerWidth+1,small:[...document.querySelectorAll('#ninja-quickstart button')].map(e=>{const r=e.getBoundingClientRect();return {text:e.textContent,width:r.width,height:r.height};}).filter(r=>r.width<43.9||r.height<43.9)}));assert.equal(geometry.overflow,false);assert.deepEqual(geometry.small,[]);
   assert.equal(await page.locator('#background').evaluate(e=>e.inert),true);await page.keyboard.press('Escape');assert.equal(await page.evaluate(()=>seen()),false,'Only the explicit hub button skips the lesson');if(process.env.NINJA_CAPTURE_SCREENSHOTS!=='0')await page.screenshot({path:path.join(output,`${viewport.width}x${viewport.height}-${lang}-${theme}-move1.png`)});
   await swipe(page);assert.equal(await page.evaluate(()=>quick.getState().phase),'success');await advance(page,8);assert.equal(await page.evaluate(()=>quick.getState().stepId),'keep');
   await advance(page,8);const prior=await page.evaluate(()=>quick.getState().stepElapsed);await page.evaluate(()=>{clock=60000;gate.model.tick();});assert.equal(await page.locator('[data-session-budget-dialog]').count(),1);
   await advance(page,80);await page.keyboard.press('2');await page.evaluate(()=>document.querySelector('[data-quickstart-skip]').click());assert.equal(await page.evaluate(()=>quick.getState().stepElapsed),prior);assert.equal(await page.evaluate(()=>seen()),false);assert.equal(await page.evaluate(()=>events.length),0);
   await page.locator('[data-session-budget-minutes="5"]').click();assert.equal(await page.evaluate(()=>quick.getState().stepId),'keep');assert.equal(await page.evaluate(()=>quick.getState().playing),true);
   await swipe(page);assert.equal(await page.evaluate(()=>quick.getState().feedback),'protect');assert.equal(await page.evaluate(()=>quick.getState().stepElapsed),0);await advance(page,24);assert.equal(await page.evaluate(()=>quick.getState().feedback),'keep');await advance(page,8);
   assert.equal(await page.evaluate(()=>quick.getState().stepId),'combo');await swipe(page);assert.equal(await page.evaluate(()=>quick.getState().combo),2,'One continuous pointer swipe cuts both cards');await advance(page,8);assert.equal(await page.evaluate(()=>quick.getState().finished),true);
   entry.contrast=await page.evaluate(()=>{const lin=n=>(n/=255)<=.04045?n/12.92:((n+.055)/1.055)**2.4,lum=c=>c.slice(0,3).map(lin).reduce((s,n,i)=>s+n*[.2126,.7152,.0722][i],0),bg=getComputedStyle(document.querySelector('#ninja-quickstart')).backgroundColor.match(/[\d.]+/g).map(Number);return [...document.querySelectorAll('#ninja-quickstart-title,#ninja-quickstart-hint,.ninja-quickstart-top>span,.ninja-quickstart footer')].map(e=>{const a=lum(getComputedStyle(e).color.match(/[\d.]+/g).map(Number)),b=lum(bg);return {text:e.textContent,ratio:(Math.max(a,b)+.05)/(Math.min(a,b)+.05)};});});assert(entry.contrast.every(x=>x.ratio>=4.5));
   if(process.env.NINJA_CAPTURE_SCREENSHOTS!=='0')await page.screenshot({path:path.join(output,`${viewport.width}x${viewport.height}-${lang}-${theme}.png`)});
   await page.locator('[data-quickstart-finish]').click();assert.equal(await page.locator('#ninja-quickstart').count(),0);assert.deepEqual(await page.evaluate(()=>events),[{completed:true,skipped:false}]);assert.equal(await page.evaluate(()=>seen()),true);assert.equal(await page.locator('#background').evaluate(e=>e.inert),false);assert.deepEqual(errors,[]);
   entry.ok=true;report.cases.push(entry);await page.close();
  }
  // Actual touchscreen PointerEvents and the button/keyboard alternatives are independent input paths.
  for(const method of (process.env.NINJA_TEST_METHODS||'touch,keyboard,skip').split(',')){
   const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true,reducedMotion:'reduce'});await page.goto(`http://127.0.0.1:${server.address().port}/?lang=en&theme=noir`);await page.waitForFunction(()=>window.fixtureReady);await page.locator('[data-session-budget-minutes="5"]').tap();
   if(method==='skip'){await page.locator('[data-quickstart-skip]').tap();assert.deepEqual(await page.evaluate(()=>events),[{completed:false,skipped:true}]);}
   else{
    if(method==='touch'){
     const client=await page.context().newCDPSession(page),box=await page.locator('[data-quickstart-stage]').boundingBox(),y=box.y+box.height*.46;
     await client.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:box.x+box.width*.1,y}]});for(let i=1;i<=12;i++)await client.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:box.x+box.width*(.1+.8*i/12),y}]});await client.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    }else{await page.keyboard.press('1');}
    assert.equal(await page.evaluate(()=>quick.getState().phase),'success');await advance(page,8);assert.equal(await page.evaluate(()=>quick.getState().stepId),'keep');
    // Let the real touch stream settle, just as the real .7s feedback phase does.
    // The injected clock above advances .8s synchronously, inside Chrome's ghost-tap suppression window.
    if(method==='touch')await page.waitForTimeout(800);await page.locator('[data-quickstart-keep]').tap();await page.waitForFunction(()=>quick.getState().phase==='success',{},{timeout:2000});await advance(page,8);assert.equal(await page.evaluate(()=>quick.getState().stepId),'combo');await page.keyboard.press('1');assert.equal(await page.evaluate(()=>quick.getState().combo),1,`${method}: first keyboard combo cut`);await page.keyboard.press('1');assert.equal(await page.evaluate(()=>quick.getState().combo),2,`${method}: second keyboard combo cut`);await advance(page,8);assert.equal(await page.evaluate(()=>quick.getState().finished),true);await page.locator('[data-quickstart-finish]').tap();assert.deepEqual(await page.evaluate(()=>events),[{completed:true,skipped:false}]);
   }
   assert.equal(await page.evaluate(()=>seen()),true);report.cases.push({method,reducedMotion:true,ok:true});await page.close();
  }
  report.ok=true;console.log(JSON.stringify({cases:report.cases.length,issues:report.issues}));
 }catch(error){report.issues.push(error.stack);console.error(error.stack);process.exitCode=1;}
 finally{fs.writeFileSync(path.join(output,'report.json'),JSON.stringify(report,null,2));await browser.close();server.close();}
})();
