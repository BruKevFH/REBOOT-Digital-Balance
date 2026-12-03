// Actual guest play: visible controls, native swipes, no fabricated progress.
const {chromium}=require('playwright');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chooseSessionBudget}=require('./ninja_browser_session.cjs');
const {createStaticTestServer}=require('./check_ninja_315.cjs');
const root=path.resolve(__dirname,'..'),version=JSON.parse(fs.readFileSync(path.join(root,'notification-ninja/dist/build.json'))).version;
const out=path.resolve(process.env.NINJA_TEST_OUTPUT||'test-results/ninja-playflow');
const snap=p=>p.evaluate(()=>window.__NOTIFICATION_NINJA__.getSnapshot());
async function run(){
 fs.mkdirSync(out,{recursive:true});let server,base=process.env.NINJA_BASE_URL;
 if(!base){server=createStaticTestServer();await new Promise(r=>server.listen(0,'127.0.0.1',r));base='http://127.0.0.1:'+server.address().port+'/';}
 assert(['127.0.0.1','localhost','[::1]'].includes(new URL(base).hostname));const game=new URL(server?'play.html':'index.html',base).href;
 const browser=await chromium.launch({executablePath:process.env.NINJA_CHROMIUM||(fs.existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined),args:['--no-sandbox']});
 const report={version,kind:'Native real guest trials, no profile grants, no external requests',cases:[],issues:[]};
 try{for(const cfg of [{width:390,height:844,language:'de'},{width:1280,height:960,language:'en'}]){
  const context=await browser.newContext({viewport:{width:cfg.width,height:cfg.height},serviceWorkers:'block'}),p=await context.newPage(),entry={...cfg,worlds:[],errors:[],externalRequests:[]};report.cases.push(entry);p.setDefaultTimeout(15000);
  p.on('pageerror',e=>entry.errors.push(e.message));await context.route('**/*',r=>{if(new URL(r.request().url()).origin!==new URL(base).origin){entry.externalRequests.push(r.request().url());return r.abort();}return r.continue();});
  await context.addInitScript(c=>localStorage.setItem('notification-ninja:preferences:v1',JSON.stringify({language:c.language,muted:true,calmEffects:false,screenShake:false})),cfg);
  async function ack(){await chooseSessionBudget(p);for(let n=0;n<12&&(await snap(p)).mentor.open;n++)await p.locator('#mentor-next').click();}
  try{
   await p.goto(game+'#guest');await p.waitForFunction(v=>window.__NOTIFICATION_NINJA__?.getSnapshot().version===v,version);await ack();
   for(const world of ['study','gaming','sleep']){
    await p.goto(game+'#play');await ack();await p.locator(`[data-world-inspect=${world}]`).click();await p.locator('#indie-world-difficulty').selectOption('normal');await p.locator(`.indie-world-detail-panel [data-quick-context=${world}]`).click();await ack();
    const briefingWords=(await p.locator('.briefing-panel').innerText()).trim().split(/\s+/).length;assert.equal(await p.locator('.briefing-decision-pair>div').count(),2);assert.equal(await p.locator('.briefing-example').count(),0,'No duplicate explanation paragraph');
    await p.locator('[data-action=next]').click();await p.waitForFunction(()=>{const s=window.__NOTIFICATION_NINJA__.getSnapshot();return s.ui==='playing'&&!s.state.paused&&!s.mentor.open;});
    const before=(await snap(p)).state.metrics.cuts||0,deadline=Date.now()+25000;let attempts=0;
    while(Date.now()<deadline){const s=(await snap(p)).state;if((s.metrics.cuts||0)>before)break;assert.equal(s.ended,false);const box=await p.locator('#world').boundingBox();
     const item=s.objects.find(o=>o.kind==='distraction'&&!o.cut&&!o.removed&&(!o.launch||o.age>=o.launch.windup+o.launch.arc)&&o.x>15&&o.x<box.width-15&&o.y>25&&o.y<box.height-20&&!s.objects.some(v=>v.id!==o.id&&v.kind!=='distraction'&&Math.hypot(v.x-o.x,v.y-o.y)<v.radius*1.35+18));
     if(item){attempts++;await p.mouse.move(box.x+item.x-10,box.y+item.y);await p.mouse.down();await p.mouse.move(box.x+item.x+10,box.y+item.y,{steps:2});await p.mouse.up();}await p.waitForTimeout(35);
    }
    await p.waitForTimeout(220);const s=await snap(p);assert((s.state.metrics.cuts||0)>before,'A native cut is recorded');assert.equal(s.mentor.open,false,'No automatic guide pauses the real round');assert.equal(s.state.paused,false);
    assert.equal(await p.locator('.nn-celebration:visible').count(),0,'Achievements do not cover the arena');assert.doesNotMatch(await p.locator('#toast-root').innerText(),/Erfolg:|Geschafft:|Achievement:|Münzbelohnung|coin reward/i);
    assert(s.renderer.players.every(a=>a.grounded&&Math.abs(a.groundY-a.soleY)<.01));assert.equal(s.renderer.playerCount,2);assert.deepEqual(s.translation.missing,[]);
    if(process.env.NINJA_CAPTURE_SCREENSHOTS!=='0')await p.screenshot({path:path.join(out,`${cfg.width}-${world}-native.png`),fullPage:true});
    entry.worlds.push({world,nativeCuts:s.state.metrics.cuts,score:s.state.score,attempts,briefingWords,grounded:true,noInterruptingGuide:true,noAchievementOverlay:true});
    await p.locator('#pause-button').click();await p.locator('[data-action=finish-round]').click();await p.waitForFunction(()=>window.__NOTIFICATION_NINJA__.getSnapshot().ui==='results');assert.equal((await snap(p)).state.ended,true);
   }
   assert.deepEqual(entry.errors,[]);assert.deepEqual(entry.externalRequests,[]);entry.ok=true;
  }catch(e){entry.error=e.stack;entry.failureSnapshot=await snap(p).catch(()=>null);report.issues.push({width:cfg.width,error:e.message});await p.screenshot({path:path.join(out,`FAIL-${cfg.width}.png`),fullPage:true}).catch(()=>{});}
  finally{await context.close();fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2));}
 }}finally{await browser.close();if(server){server.closeAllConnections?.();await new Promise(r=>server.close(r));}}
 assert.deepEqual(report.issues,[]);console.log(JSON.stringify({version,cases:report.cases.length,nativeTrials:report.cases.reduce((n,c)=>n+c.worlds.length,0),issues:report.issues}));
}
module.exports={run};if(require.main===module)run().catch(e=>{console.error(e.stack);process.exitCode=1;});
