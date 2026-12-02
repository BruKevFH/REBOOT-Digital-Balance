// Native session-time acceptance on the real built application. No provider or account secrets.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const http=require('node:http');
const {completeNinjaQuickstart}=require('./ninja_browser_session.cjs');
const root=path.resolve(__dirname,'..');
const staticRoot=path.resolve(process.env.NINJA_STATIC_ROOT||path.join(root,'dist/notification-ninja-site'));
const out=path.resolve(process.env.NINJA_TEST_OUTPUT||'test-results/ninja-session-budget');
const version=JSON.parse(fs.readFileSync(path.join(staticRoot,'dist/build.json'),'utf8')).version;
const capture=process.env.NINJA_CAPTURE_SCREENSHOTS!=='0';
const probe=process.env.NINJA_BUDGET_PROBE==='1';
const mime={'.html':'text/html; charset=utf-8','.js':'application/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json; charset=utf-8','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2','.mp3':'audio/mpeg','.webmanifest':'application/manifest+json'};
const snapshot=page=>page.evaluate(()=>window.__NOTIFICATION_NINJA__.getSnapshot());
const dialog=page=>page.locator('[data-session-budget-dialog]');
function server(){return http.createServer((req,res)=>{
 if(!['GET','HEAD'].includes(req.method)){res.writeHead(405).end();return;}
 let pathname;try{pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname);}catch{res.writeHead(400).end();return;}
 if(['/accounts-config.json','/leaderboard-config.json'].includes(pathname)){res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'}).end(JSON.stringify({enabled:false}));return;}
 if(pathname==='/')pathname='/index.html';
 const file=path.resolve(staticRoot,'.'+pathname);if(!file.startsWith(staticRoot+path.sep)){res.writeHead(404).end();return;}
 fs.stat(file,(err,stat)=>{if(err||!stat.isFile()){res.writeHead(404).end();return;}res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream','Cache-Control':'no-store'});if(req.method==='HEAD')res.end();else fs.createReadStream(file).pipe(res);});
});}
async function boot(browser,base,{width=320,language='de',theme='dark',clock=false}={}){
 const context=await browser.newContext({serviceWorkers:'block',viewport:{width,height:width<768?844:960},hasTouch:width<768,reducedMotion:clock?'no-preference':'reduce'});
 const page=await context.newPage(),errors=[],outside=[];
 page.on('pageerror',error=>errors.push(error.message));
 await context.route('**/*',route=>{if(new URL(route.request().url()).origin!==base){outside.push(route.request().url());return route.abort();}return route.continue();});
 await context.addInitScript(({language,theme,clock})=>{localStorage.setItem('notification-ninja:preferences:v1',JSON.stringify({language,calmEffects:!clock,musicVolume:0,effectsVolume:0,muted:true,screenShake:false}));localStorage.setItem('notification-ninja:ui-theme:v1',theme);},{language,theme,clock});
 if(clock)await page.clock.install();
 await page.goto(base+'/play.html#guest');await page.waitForFunction(expected=>window.__NOTIFICATION_NINJA__?.getSnapshot().version===expected,version);
 await dialog(page).waitFor();assert.equal((await snapshot(page)).experience.sessionBudget.phase,'choice');
 return {context,page,errors,outside};
}
async function choose(page,minutes){await page.locator('[data-session-budget-minutes="'+minutes+'"]').click();await dialog(page).waitFor({state:'hidden'});}
async function custom(page,minutes){await page.locator('#session-budget-minutes').fill(String(minutes));await page.locator('[data-session-budget-action="choose-custom"]').click();}
async function acknowledge(page){await completeNinjaQuickstart(page,{advanceTime:ms=>page.clock.runFor(ms)});for(let i=0;i<40;i++){
 const state=await snapshot(page);if(state.experience.intro?.active){await page.locator('[data-intro-action=skip]').click();continue;}
 if(state.mentor.open){await page.locator('#mentor-next').click();continue;}return;
}throw Error('Native intro/mentor did not close');}
async function inspect(page){return page.evaluate(()=>{
 const card=document.querySelector('[data-session-budget-dialog]');
 const rgb=value=>[...(value||'').matchAll(/rgba?\(([^)]+)\)/g)].map(match=>match[1].split(',').map(Number));
 const luminance=v=>v.slice(0,3).map(x=>x/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4).reduce((sum,x,i)=>sum+x*[.2126,.7152,.0722][i],0);
 const samples=[...card.querySelectorAll('h2,p:not([hidden]),small,label,.session-budget-kicker,button,input')].filter(el=>el.checkVisibility({checkVisibilityCSS:true})).map(el=>{
  const style=getComputedStyle(el),color=rgb(style.color)[0];let node=el,backgrounds=[];
  while(node){const s=getComputedStyle(node),flat=rgb(s.backgroundColor)[0];if(flat&&flat[3]!==0){backgrounds=[flat];break;}const gradient=rgb(s.backgroundImage);if(gradient.length){backgrounds=gradient;break;}node=node.parentElement;}
  const fore=luminance(color);return {text:(el.getAttribute('aria-label')||el.textContent||el.placeholder).trim().slice(0,80),contrast:Math.min(...backgrounds.map(bg=>{const back=luminance(bg);return (Math.max(fore,back)+.05)/(Math.min(fore,back)+.05);})),size:parseFloat(style.fontSize)};
 });
 const controls=[...card.querySelectorAll('button,input')].filter(el=>el.checkVisibility({checkVisibilityCSS:true})).map(el=>{const r=el.getBoundingClientRect();return {text:(el.getAttribute('aria-label')||el.textContent).trim(),width:r.width,height:r.height};});
 return {width:innerWidth,documentWidth:document.documentElement.scrollWidth,controls,samples,theme:document.documentElement.dataset.ninjaTheme,language:card.lang};
 });}
async function entryCase(browser,base,width,language,theme){
 const fixture=await boot(browser,base,{width,language,theme}),{page}=fixture,entry={width,language,theme,kind:'entry-and-reentry',ok:false};
 try{
  const before=await snapshot(page);assert.equal(before.experience.sessionBudget.blocked,true);assert.equal(before.experience.intro,null,'Intro waits for the time choice');
  await page.keyboard.press('Escape');assert.equal(await dialog(page).isVisible(),true);
  await page.mouse.click(2,2);assert.equal(await dialog(page).isVisible(),true,'Backdrop cannot bypass time choice');
  await custom(page,0);assert.equal(await dialog(page).isVisible(),true);assert.equal(await page.locator('#session-budget-error').isVisible(),true);
  await page.locator('[data-session-budget-minutes="5"]').focus();for(let i=0;i<14;i++){await page.keyboard.press(i%3===0?'Shift+Tab':'Tab');assert.equal(await page.evaluate(()=>Boolean(document.activeElement.closest('[data-session-budget-dialog]'))),true,'Focus stays in mandatory choice');}
  entry.geometry=await inspect(page);assert(entry.geometry.documentWidth<=width+1,'No horizontal overflow');
  assert(entry.geometry.controls.every(c=>c.width>=43.8&&c.height>=43.8),'All time-choice controls have44px targets');
  assert(entry.geometry.samples.every(s=>Number.isFinite(s.contrast)&&s.contrast>=(s.size>=24?3:4.5)),'All time-choice text is readable: '+JSON.stringify(entry.geometry.samples.filter(s=>s.contrast<(s.size>=24?3:4.5))));
  assert.equal(entry.geometry.language,language);assert.equal(entry.geometry.theme,theme);
  if(capture)await page.screenshot({path:path.join(out,'entry-'+width+'-'+language+'-'+theme+'.png')});
  await choose(page,5);assert.equal((await snapshot(page)).experience.sessionBudget.phase,'running');
  await page.reload();await page.waitForFunction(expected=>window.__NOTIFICATION_NINJA__?.getSnapshot().version===expected,version);await dialog(page).waitFor();
  const again=(await snapshot(page)).experience.sessionBudget;assert.equal(again.phase,'choice');assert.equal(again.minutes,null,'Reload does not reuse a previous allowance');
  await page.locator('[data-session-budget-action="home"]').click();await page.waitForURL(base+'/');await page.locator('article.situation-card').first().waitFor();assert.equal(await page.evaluate(()=>Boolean(window.__NOTIFICATION_NINJA__)),false,'Homepage does not keep the game running');
  assert.deepEqual(fixture.errors,[]);assert.deepEqual(fixture.outside,[]);entry.ok=true;
 }catch(error){entry.error=error.stack;await page.screenshot({path:path.join(out,'FAIL-entry-'+width+'-'+language+'-'+theme+'.png'),fullPage:true}).catch(()=>{});}
 finally{await fixture.context.close();}return entry;
}
async function expiryCase(browser,base,{width,language,theme}){
 const fixture=await boot(browser,base,{width,language,theme,clock:true}),{page}=fixture,entry={width,language,theme,kind:'actual-quickstart-optional-story-and-game-expiry',ok:false};
 try{
  await choose(page,5);await page.waitForFunction(()=>window.__NOTIFICATION_NINJA__.getSnapshot().experience.quickstart?.active===true);
  const beforeQuickstart=await snapshot(page);assert.equal(beforeQuickstart.experience.intro,null,'The long story stays optional after choosing time');
  assert.equal(beforeQuickstart.experience.quickstart.kind,'playable-three-move-quickstart');
  await page.clock.fastForward(240001);await page.locator('[data-session-budget-warning]').waitFor();
  const warning=await snapshot(page);assert.equal(warning.experience.sessionBudget.phase,'running');assert.equal(warning.experience.sessionBudget.blocked,false);assert.equal(warning.experience.quickstart.playing,true,'The one-minute nudge does not block the lesson');
  assert.equal(await page.locator('[data-session-budget-warning]').getAttribute('role'),'status');assert.equal(await page.locator('[data-session-budget-warning]').getAttribute('aria-live'),'polite');
  await page.clock.fastForward(60001);await dialog(page).waitFor();let blocked=await snapshot(page);
  assert.equal(blocked.experience.sessionBudget.phase,'expired');assert.equal(blocked.experience.quickstart.active,true,'Expiry keeps the same playable lesson');assert.equal(blocked.experience.quickstart.playing,false);
  const frozenQuickstart=blocked.experience.quickstart;await page.keyboard.press('Escape');await page.keyboard.press('1');await page.clock.fastForward(10000);blocked=await snapshot(page);
  assert.equal(blocked.experience.quickstart.active,true,'Escape cannot close the lesson behind the gate');assert.equal(blocked.experience.quickstart.elapsed,frozenQuickstart.elapsed);assert.equal(blocked.experience.quickstart.moves,frozenQuickstart.moves);
  await choose(page,5);assert.equal((await snapshot(page)).experience.quickstart.playing,true,'The same lesson resumes after a new explicit time choice');
  await completeNinjaQuickstart(page,{advanceTime:ms=>page.clock.runFor(ms)});const learned=await snapshot(page);
  assert.equal(learned.experience.quickstart,null);assert.equal(learned.experience.intro,null,'Finishing the three moves never auto-starts the long story');
  assert.equal(learned.experience.lastQuickstart.completed,true);assert.equal(learned.experience.lastQuickstart.state.moves,3,'Three native moves really completed');assert.equal(learned.experience.lastQuickstart.state.rewards,false);
  for(const key of ['coins','totalRuns','stats','unlockedSkills','unlockedSkins','achievements'])assert.deepEqual(learned.profile[key],beforeQuickstart.profile[key],'The native three moves do not grant '+key);
  await acknowledge(page);await page.locator('#settings-button:visible,[data-open-settings]:visible').first().click();await acknowledge(page);
  await page.locator('[data-playtime-action=replay-intro]').click();await page.waitForFunction(()=>window.__NOTIFICATION_NINJA__.getSnapshot().experience.intro?.active===true);
  const beforeIntro=(await snapshot(page)).experience.intro;
  await page.clock.fastForward(300001);await dialog(page).waitFor();blocked=await snapshot(page);
  assert.equal(blocked.experience.sessionBudget.phase,'expired');assert.equal(blocked.experience.intro?.active,true,'Expiry pauses rather than completing the intro');assert.equal(blocked.experience.intro.playing,false);
  const frozenIntro=blocked.experience.intro.elapsed;await page.keyboard.press('Escape');await page.clock.fastForward(10000);blocked=await snapshot(page);assert.equal(blocked.experience.intro.active,true,'Escape cannot skip the intro behind the gate');assert.equal(blocked.experience.intro.elapsed,frozenIntro);
  await custom(page,1);await dialog(page).waitFor({state:'hidden'});assert.equal((await snapshot(page)).experience.intro.playing,true,'A previously playing intro resumes after a new explicit choice');await acknowledge(page);assert.equal((await snapshot(page)).ui,'settings','Optional story returns to settings');
  await page.locator('.indie-bottom-nav [data-game-route=play]').click();await acknowledge(page);await page.locator('[data-mode-start=open]:visible').click();await acknowledge(page);await page.locator('[data-action=next]').click();await acknowledge(page);
  await page.waitForFunction(()=>{const s=window.__NOTIFICATION_NINJA__.getSnapshot();return s.ui==='playing'&&!s.mentor.open;});
  const started=await snapshot(page);assert.equal(started.state.paused,false);
  await page.clock.fastForward(61000);await dialog(page).waitFor();const frozen=await snapshot(page);
  assert.equal(frozen.ui,'playing');assert.equal(frozen.state.paused,true,'Expiry pauses the actual NinjaGame');assert.equal(frozen.state.ended,false,'Expiry does not fake a completed run');
  await page.locator('#session-budget-minutes').click();await page.keyboard.press('Space');await page.keyboard.press('ArrowRight');await page.keyboard.press('Escape');
  await page.mouse.move(2,2);await page.mouse.down();await page.mouse.move(12,12);await page.mouse.up();await page.clock.fastForward(30000);
  const still=await snapshot(page);assert.equal(still.experience.sessionBudget.phase,'expired');assert.equal(still.state.elapsed,frozen.state.elapsed);assert.deepEqual(still.state.metrics,frozen.state.metrics);assert.equal(still.profile.coins,frozen.profile.coins,'Blocked input grants no currency');
  if(capture)await page.screenshot({path:path.join(out,'expired-game-'+width+'-'+language+'.png')});
  await choose(page,5);const resumed=await snapshot(page);assert.equal(resumed.ui,'playing');assert.equal(resumed.state.paused,false);assert.equal(resumed.state.startedAt,frozen.state.startedAt,'Renewal continues the same actual run');assert.equal(Number.isInteger(frozen.state.lives),true);assert.equal(resumed.state.lives,frozen.state.lives,'Renewal preserves the actual remaining hearts');
  await page.locator('#pause-button').click();await acknowledge(page);await page.waitForFunction(()=>window.__NOTIFICATION_NINJA__.getSnapshot().ui==='paused');
  await page.clock.fastForward(300001);await dialog(page).waitFor();await choose(page,5);const userPaused=await snapshot(page);assert.equal(userPaused.ui,'paused');assert.equal(userPaused.state.paused,true,'Renewal never resumes an explicit player pause');
  await page.evaluate(()=>{location.hash='#login';});await page.locator('[data-account-form=login]').waitFor();
  await page.clock.fastForward(300001);await dialog(page).waitFor();await page.keyboard.press('Escape');
  assert.equal(await dialog(page).isVisible(),true,'Expiry over an account modal remains mandatory');
  assert.equal(await page.locator('[data-account-form=login]').count(),1,'Escape cannot dismiss an account dialog underneath the budget gate');
  await choose(page,5);await page.locator('[data-account-form=login]').waitFor();
  assert.equal((await snapshot(page)).state.paused,true,'Renewal over an account modal leaves the explicitly paused round paused');
  await page.clock.fastForward(300001);await dialog(page).waitFor();await page.locator('[data-session-budget-action="home"]').click();await page.waitForURL(base+'/');await page.locator('article.situation-card').first().waitFor();assert.equal(await page.evaluate(()=>Boolean(window.__NOTIFICATION_NINJA__)),false);await page.locator('#home-session-recap [data-session-recap]').waitFor();assert.match(await page.locator('#home-session-recap').innerText(),language==='en'?/What you accomplished/:/Das hast du geschafft/);assert.match(await page.locator('#home-session-recap .session-recap-next p').innerText(),/\S/);
  assert.deepEqual(fixture.errors,[]);assert.deepEqual(fixture.outside,[]);Object.assign(entry,{ok:true,oneMinuteWarningNonBlocking:true,quickstartPaused:true,threeNativeMoves:true,quickstartNoRewards:true,optionalStoryExplicit:true,introWasPlaying:beforeIntro.playing,introPaused:true,actualGuestRunPaused:true,noBlockedProgression:true,sameRunRenewed:true,explicitPlayerPausePreserved:true,accountModalProtected:true,homepage:true,actualHomepageRecap:true,clock:'Playwright elapsed-time clock; no game/profile grants'});
 }catch(error){entry.error=error.stack;await page.screenshot({path:path.join(out,'FAIL-expiry-'+width+'-'+language+'.png'),fullPage:true}).catch(()=>{});}
 finally{await fixture.context.close();}return entry;
}
async function run(){
 fs.mkdirSync(out,{recursive:true});const preview=server();await new Promise((resolve,reject)=>{preview.once('error',reject);preview.listen(0,'127.0.0.1',resolve);});const base='http://127.0.0.1:'+preview.address().port;
 const browser=await chromium.launch({executablePath:process.env.NINJA_CHROMIUM||(fs.existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined),headless:true,args:['--no-sandbox']}),report={version,method:'Native real static application, isolated read-only server, accounts disabled, no profile grants',cases:[],issues:[]};
 try{
  if(!probe)for(const width of [320,768,1440])for(const language of ['de','en'])for(const theme of ['relaxed','dark','noir']){const entry=await entryCase(browser,base,width,language,theme);report.cases.push(entry);if(!entry.ok)report.issues.push({kind:entry.kind,width,language,theme,error:entry.error});console.log('SESSION_BUDGET_ENTRY',width,language,theme,entry.ok);fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2));}
  for(const options of probe?[{width:320,language:'de',theme:'dark'}]:[{width:320,language:'de',theme:'dark'},{width:1440,language:'en',theme:'noir'}]){const entry=await expiryCase(browser,base,options);report.cases.push(entry);if(!entry.ok)report.issues.push({kind:entry.kind,...options,error:entry.error});console.log('SESSION_BUDGET_EXPIRY',options.width,options.language,entry.ok);}
 }finally{await browser.close();preview.closeAllConnections?.();await new Promise(resolve=>preview.close(resolve));fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2)+'\n');}
 assert.deepEqual(report.issues,[],'Mandatory session budget passes native real-game acceptance');console.log(JSON.stringify({version,cases:report.cases.length,issues:report.issues},null,2));return report;
}
module.exports={run};if(require.main===module)run().catch(error=>{console.error(error.stack);process.exitCode=1;});
