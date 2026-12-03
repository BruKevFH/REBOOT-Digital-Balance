// Actual built game, visible controls and real gestures. Isolated localhost only.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium}=require('playwright');
const {chooseSessionBudget}=require('./ninja_browser_session.cjs');
const root=path.resolve(__dirname,'..'),staticRoot=path.join(root,'dist/notification-ninja-site');
const out=path.resolve(process.env.NINJA_TEST_OUTPUT||'test-results/ninja-315');
const version=JSON.parse(fs.readFileSync(path.join(root,'notification-ninja/dist/build.json'),'utf8')).version;
const snapshot=p=>p.evaluate(()=>window.__NOTIFICATION_NINJA__.getSnapshot());
const economy=s=>Object.fromEntries(['coins','xp','totalRuns','stats','adventure','unlockedSkills','selectedSuper','unlockedWorlds','unlockedSkins','selectedSkin','achievements','claimedAchievements'].map(k=>[k,s.profile[k]]));
function preview(){return http.createServer((req,res)=>{
 const pathname=new URL(req.url,'http://localhost').pathname;
 if(!['GET','HEAD'].includes(req.method))return res.writeHead(405).end();
 if(['/accounts-config.json','/leaderboard-config.json'].includes(pathname))return res.writeHead(200,{'Content-Type':'application/json'}).end('{"enabled":false}');
 const file=path.resolve(staticRoot,'.'+(pathname==='/'?'/index.html':pathname));
 if(!file.startsWith(staticRoot+path.sep))return res.writeHead(404).end();
 try{const buffer=fs.readFileSync(file),type={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.svg':'image/svg+xml','.woff2':'font/woff2','.mp3':'audio/mpeg'}[path.extname(file)]||'application/octet-stream';res.writeHead(200,{'Content-Type':type});res.end(req.method==='HEAD'?undefined:buffer);}catch{return res.writeHead(404).end();}
 });}
async function fit(p){const g=await p.evaluate(()=>{const panel=document.querySelector('[data-dojo-context]'),r=panel.getBoundingClientRect();return {width:innerWidth,scroll:document.documentElement.scrollWidth,left:r.left,right:r.right,small:[...panel.querySelectorAll('button:not(:disabled)')].map(e=>{const b=e.getBoundingClientRect();return {text:e.textContent.trim(),w:b.width,h:b.height};}).filter(b=>b.w<43.8||b.h<43.8)};});assert(g.scroll<=g.width+1);assert(g.left>=-1&&g.right<=g.width+1);assert.deepEqual(g.small,[]);return g;}
async function press(p,selector,touch){const b=p.locator(selector).last();await b.scrollIntoViewIfNeeded();if(touch)await b.tap();else await b.click();}
async function run(){
 fs.mkdirSync(out,{recursive:true});let server,base=process.env.NINJA_BASE_URL;
 if(!base){server=preview();await new Promise(r=>server.listen(0,'127.0.0.1',r));base='http://127.0.0.1:'+server.address().port+'/';}
 assert(['127.0.0.1','localhost','[::1]'].includes(new URL(base).hostname),'Never mutate a production environment');
 const own=Boolean(server),game=new URL(own?'play.html':'index.html',base).href;
 const browser=await chromium.launch({executablePath:process.env.NINJA_CHROMIUM||(fs.existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined),args:['--no-sandbox']});
 const report={version,kind:'Native real game, no profile grants, visible dojo controls',cases:[],issues:[]};
 try{for(const cfg of [{width:320,height:844,language:'de',theme:'dark',touch:true},{width:1280,height:960,language:'en',theme:'noir',touch:false}]){
  const context=await browser.newContext({viewport:{width:cfg.width,height:cfg.height},hasTouch:cfg.touch,serviceWorkers:'block'}),p=await context.newPage(),entry={...cfg,exercises:[],errors:[],externalRequests:[]};report.cases.push(entry);p.setDefaultTimeout(15000);
  p.on('pageerror',e=>entry.errors.push(e.message));await context.route('**/*',route=>{if(new URL(route.request().url()).origin!==new URL(base).origin){entry.externalRequests.push(route.request().url());return route.abort();}return route.continue();});
  await context.addInitScript(c=>{localStorage.setItem('notification-ninja:preferences:v1',JSON.stringify({language:c.language,muted:true,calmEffects:false,screenShake:false}));localStorage.setItem('notification-ninja:ui-theme:v1',c.theme);},cfg);
  try{
   await p.clock.install();await p.goto(game+'#guest');await p.waitForFunction(v=>window.__NOTIFICATION_NINJA__?.getSnapshot().version===v,version);await chooseSessionBudget(p);
   assert.equal((await snapshot(p)).experience.lastQuickstart.completed,true,'First entry really learns three moves');assert.equal((await snapshot(p)).experience.intro,null,'Long story is optional');const before=economy(await snapshot(p));
   for(const world of ['study','gaming','sleep']){
    await press(p,'#indie-bottom-nav [data-game-route=play]',cfg.touch);await press(p,`[data-world-inspect=${world}]`,cfg.touch);await press(p,`[data-dojo-exercise=${world}]`,cfg.touch);
    await p.waitForFunction(w=>window.__NOTIFICATION_NINJA__.getSnapshot().experience.dojoExercise?.context===w,world);
    assert.equal(await p.locator('[data-dojo-context]').getAttribute('lang'),cfg.language);const geometry=await fit(p);
    if(world==='gaming'){
     // Time expiry during a real exercise must preserve it and block all input.
     await p.clock.fastForward(30*60000+100);await p.locator('[data-session-budget-dialog]').waitFor();const frozen=(await snapshot(p)).experience.dojoExercise;
     assert.equal(frozen.paused,true);await p.keyboard.press('1');await p.keyboard.press('Escape');assert.equal((await snapshot(p)).experience.dojoExercise.index,frozen.index);
     await press(p,'[data-session-budget-minutes="30"]',cfg.touch);assert.equal((await snapshot(p)).experience.dojoExercise.paused,false);
    }
    if(world==='sleep'){
     // Accessible path and a continuous real keyboard hold; no model mutation.
     for(let i=0;i<5;i++)await press(p,'[data-dojo-action=step]',cfg.touch);
     const hold=p.locator('[data-dojo-hold]');await hold.focus();await p.keyboard.down('Space');await p.clock.runFor(3200);await p.keyboard.up('Space');
    }else{
     const sequences=world==='study'?[['safety','task','feed'],['break','correction','offer']]:[['together','cover','rest'],['together','cover','together','rest']];
     for(const sequence of sequences){await p.waitForFunction(()=>window.__NOTIFICATION_NINJA__.getSnapshot().experience.dojoExercise.phase==='input');for(const id of sequence)await press(p,`[data-dojo-choice=${id}]`,cfg.touch);await press(p,'[data-dojo-action=next]',cfg.touch);}
    }
    const result=(await snapshot(p)).experience.dojoExercise;assert.equal(result.completed,true);assert.equal(result.ranked,false);assert.equal(result.rewards,false);assert.deepEqual(economy(await snapshot(p)),before,'Dojo exercises cannot credit progression');
    if(process.env.NINJA_CAPTURE_SCREENSHOTS!=='0')await p.screenshot({path:path.join(out,`${cfg.width}-${cfg.language}-${world}.png`)});
    await press(p,'[data-dojo-action=close]',cfg.touch);await p.waitForFunction(()=>window.__NOTIFICATION_NINJA__.getSnapshot().ui==='world-detail');assert.equal((await snapshot(p)).experience.dojoExercise,null);
    entry.exercises.push({world,completed:true,geometry,noRewards:true,expiryProtected:world==='gaming'});
   }
   assert.deepEqual((await snapshot(p)).translation.missing,[]);assert.deepEqual(entry.errors,[]);assert.deepEqual(entry.externalRequests,[]);entry.ok=true;
  }catch(e){entry.error=e.stack;report.issues.push({width:cfg.width,language:cfg.language,error:e.message});await p.screenshot({path:path.join(out,`FAIL-${cfg.width}.png`),fullPage:true}).catch(()=>{});}
  finally{await context.close();fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2));}
 }}finally{await browser.close();if(server){server.closeAllConnections?.();await new Promise(r=>server.close(r));}}
 assert.deepEqual(report.issues,[]);console.log(JSON.stringify({version:report.version,cases:report.cases.length,exercises:report.cases.reduce((n,c)=>n+c.exercises.length,0),issues:report.issues}));
}
if(require.main===module)run().catch(e=>{console.error(e.stack);process.exitCode=1;});module.exports={run,createStaticTestServer:preview};
