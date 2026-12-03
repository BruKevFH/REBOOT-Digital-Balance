// Native built-app UI switching checks. Uses visible controls and reads the game
// bridge; it never grants profile progress or calls a bridge state mutator.
// NINJA_BASE_URL must be an isolated loopback service. If omitted, this script
// starts its own service with a fresh temporary SQLite database and free port.
// Run: node scripts/check_ninja_ui_switch.cjs
// Optional: NINJA_TEST_OUTPUT, NINJA_EXPECTED_VERSION, NINJA_TEST_WIDTHS,
// NINJA_CHROMIUM, PLAYWRIGHT_MODULE_PATH, NINJA_CAPTURE_SCREENSHOTS=0.
// NINJA_SWITCH_PAUSED_ONLY=1 runs just the focused English-startup HUD check.
// NINJA_SWITCH_BASELINE=1 records an older build's expected failures without
// failing the process; NINJA_WEB_ROOT can point the own service at a frozen app.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
let playwright;
try{playwright=require('playwright');}catch(error){
 if(!process.env.PLAYWRIGHT_MODULE_PATH)throw error;
 playwright=require(process.env.PLAYWRIGHT_MODULE_PATH);
}
const {chooseSessionBudget}=require('./ninja_browser_session.cjs');
const root=path.resolve(__dirname,'..');
const snapshot=page=>page.evaluate(()=>window.__NOTIFICATION_NINJA__.getSnapshot());
const economy=state=>Object.fromEntries(['coins','xp','totalRuns','stats','adventure','unlockedSkills','selectedSuper','unlockedWorlds','unlockedSkins','selectedSkin','achievements','claimedAchievements'].map(key=>[key,state.profile[key]]));
const frames=page=>page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));

// Install before the app so every action uses the same browser-level observers.
// Layout shifts include recent input: switching layout changes must stay visible
// in this report even though Core Web Vitals normally excludes those entries.
function installProbe(){
 const longTasks=[],shifts=[],gaps=[];let lastFrame=0,probe=null;
 for(const [type,items] of [['longtask',longTasks],['layout-shift',shifts]]){
  try{new PerformanceObserver(list=>{for(const entry of list.getEntries())items.push(type==='longtask'?{start:entry.startTime,duration:entry.duration}:{start:entry.startTime,value:entry.value,recentInput:entry.hadRecentInput});}).observe({type,buffered:true});}catch{}
 }
 function tick(time){if(lastFrame)gaps.push({start:lastFrame,duration:time-lastFrame});lastFrame=time;requestAnimationFrame(tick);}requestAnimationFrame(tick);
 const stable=new Set(['context-label','level-label','wallet-value','quick-wallet-value','run-coins','speed-value','super-name','legend']);
 const observer=new MutationObserver(records=>{
  if(!probe)return;
  for(const record of records){
   const el=record.target.nodeType===1?record.target:record.target.parentElement;
   const key=el?.id||el?.closest('[id]')?.id||el?.tagName||'detached';
   probe.total++;probe.types[record.type]++;
   const target=key+(record.type==='attributes'?'@'+record.attributeName:'');
   probe.targets[target]=(probe.targets[target]||0)+1;
   if(el?.closest('#hud')){
    probe.hud.total++;probe.hud[record.type]++;
    if(record.type!=='attributes'&&stable.has(key))probe.hud.stableTextWrites++;
   }
  }
 });
 observer.observe(document,{subtree:true,childList:true,characterData:true,attributes:true});
 window.__ninjaSwitchProbe={
  start(label){probe={label,start:performance.now(),total:0,types:{attributes:0,childList:0,characterData:0},hud:{total:0,attributes:0,childList:0,characterData:0,stableTextWrites:0},targets:{}};},
  end(){
   const end=performance.now(),result=probe;probe=null;
   result.elapsedMs=end-result.start;
   result.longTasks=longTasks.filter(item=>item.start>=result.start&&item.start<end);
   result.layoutShifts=shifts.filter(item=>item.start>=result.start&&item.start<end);
   result.cls=result.layoutShifts.filter(item=>!item.recentInput).reduce((sum,item)=>sum+item.value,0);
   result.inputLayoutShift=result.layoutShifts.reduce((sum,item)=>sum+item.value,0);
   const selected=gaps.filter(item=>item.start>=result.start&&item.start<end).map(item=>item.duration).sort((a,b)=>a-b);
   result.frames={count:selected.length,p95Ms:selected[Math.max(0,Math.ceil(selected.length*.95)-1)]||0,maxMs:selected.at(-1)||0,over50Ms:selected.filter(value=>value>50).length};
   result.targets=Object.entries(result.targets).sort((a,b)=>b[1]-a[1]).slice(0,12);
   delete result.start;return result;
  }
 };
}

async function click(page,selector){const control=page.locator(selector).filter({visible:true}).last();await control.scrollIntoViewIfNeeded();await control.click();}
async function dismiss(page){await chooseSessionBudget(page);for(let n=0;n<30&&(await snapshot(page)).mentor.open;n++)await click(page,'#mentor-next');await frames(page);}
async function route(page,name){await page.evaluate(value=>{location.hash=value;},name);await page.waitForFunction(value=>window.__NOTIFICATION_NINJA__?.getSnapshot().ui===value,{settings:'settings',bazaar:'shop',profile:'profile',play:'modes'}[name]||name);await dismiss(page);}
function finding(report,entry,label,actual,expected=true){
 const passed=typeof expected==='number'?Math.abs(actual-expected)<=1:JSON.stringify(actual)===JSON.stringify(expected);
 entry.checks.push({label,passed,actual,expected});if(!passed)report.issues.push({width:entry.width,label,actual,expected});
}
async function measuredControl(page,selector,label){
 await page.evaluate(label=>window.__ninjaSwitchProbe.start(label),label);
 // DOM click deliberately keeps the focused draft/selection in place. It runs
 // the app's normal visible button handler, without setting language/theme or
 // profile state through imports or the diagnostic bridge.
 const action=await page.evaluate(async selector=>{
  const target=[...document.querySelectorAll(selector)].filter(el=>el.checkVisibility({checkVisibilityCSS:true})).at(-1);if(!target)throw Error('Visible control missing: '+selector);
  const expectedLanguage=target.dataset.settingsLanguage||target.dataset.language;
  const panel=document.querySelector('#overlay-root .panel'),kind=panel?.classList.contains('shop-panel')?'shop':panel?.classList.contains('profile-panel')?'profile':panel?.classList.contains('settings-panel')?'settings':null;
  const expectedTitle=expectedLanguage&&({shop:{en:'The Ninja bazaar',de:'Der Ninja-Basar'},profile:{en:'Your Ninja profile',de:'Dein Ninja-Profil'},settings:{en:'Your game. Your pace.',de:'Dein Spiel. Dein Tempo.'}}[kind]?.[expectedLanguage]);
  const capture=()=>({language:document.documentElement.lang,title:document.querySelector('#dialog-title')?.textContent,bazaarLanguage:document.querySelector('.refined-bazaar')?.lang});
  const start=performance.now();target.click();const actionMs=performance.now()-start,immediate=capture();
  const firstFrame=await new Promise(resolve=>requestAnimationFrame(()=>resolve(capture())));
  return {actionMs,paint:expectedLanguage?{expectedLanguage,expectedTitle,immediate,firstFrame}:null};
 },selector);
 await frames(page);await page.waitForTimeout(140);await frames(page);
 return {...await page.evaluate(()=>window.__ninjaSwitchProbe.end()),...action};
}
async function remember(page,kind){
 return page.evaluate(kind=>{
  const panel=document.querySelector('#overlay-root .panel');
  const input=kind==='profile'?panel.querySelector('#username-input'):kind==='shop'?panel.querySelector('#shop-rarity-filter'):panel.querySelector('#settings-musicVolume');
  const details=panel.querySelector('details');if(details)details.open=true;
  if(kind==='profile'){input.value='WELT 01 · Ninjälino';input.focus({preventScroll:true});input.setSelectionRange(2,7);}
  else input?.focus({preventScroll:true});
  const scrollCandidates=[document.scrollingElement,...document.querySelectorAll('#overlay-root,#overlay-root .modal-shade,#overlay-root .panel')];
  const scroller=scrollCandidates.find(node=>node.scrollHeight>node.clientHeight+150)||panel;
  scroller.scrollTop=Math.min(180,scroller.scrollHeight-scroller.clientHeight);
  window.__ninjaSwitchRefs={kind,panel,input,details,scroller,scrollTop:scroller.scrollTop,value:input?.value,selection:input&&'selectionStart'in input?[input.selectionStart,input.selectionEnd]:null};
  return {scrollTop:scroller.scrollTop,value:input?.value,hasInput:Boolean(input),hasDetails:Boolean(details)};
 },kind);
}
async function inspectRemembered(page){
 return page.evaluate(()=>{
  const r=window.__ninjaSwitchRefs,current=r.input?document.querySelector(r.kind==='results'?'.result-coaching summary':'#'+r.input.id):null;
  return {panelIdentity:r.panel===document.querySelector('#overlay-root .panel'),inputIdentity:!r.input||r.input===current,focus:!r.input||document.activeElement===r.input,value:!r.input||current?.value===r.value,selection:!r.selection||r.selection[0]===current?.selectionStart&&r.selection[1]===current?.selectionEnd,disclosure:!r.details||r.details.isConnected&&r.details.open,scroll:r.scroller.isConnected&&Math.abs(r.scroller.scrollTop-r.scrollTop)<=1,scrollTop:r.scroller.scrollTop};
 });
}

async function menuMatrix(page,report,entry){
 const before=economy(await snapshot(page));
 for(const theme of ['relaxed','dark','noir']){
  await route(page,'settings');
  await remember(page,'settings');
  const themeProbe=await measuredControl(page,`button[data-ninja-theme="${theme}"]`,'settings-theme-'+theme);entry.probes.push(themeProbe);
  finding(report,entry,theme+' theme applied',await page.locator('html').getAttribute('data-ninja-theme'),theme);
  const themeIdentity=await inspectRemembered(page);for(const field of ['panelIdentity','inputIdentity','focus','value','scroll'])finding(report,entry,theme+' settings '+field,themeIdentity[field]);
  for(const language of ['en','de']){
   await remember(page,'settings');entry.probes.push(await measuredControl(page,`[data-settings-language="${language}"]`,'settings-'+theme+'-'+language));
   finding(report,entry,theme+' settings language',await page.locator('html').getAttribute('lang'),language);
   const identity=await inspectRemembered(page);for(const field of ['panelIdentity','inputIdentity','focus','value','scroll'])finding(report,entry,theme+' '+language+' settings '+field,identity[field]);
  }
  await route(page,'bazaar');await click(page,'[data-shop-tab=skins]');await page.locator('#shop-rarity-filter').selectOption('uncommon');
  for(const language of ['en','de']){
   await remember(page,'shop');entry.probes.push(await measuredControl(page,`#overlay-root [data-language="${language}"]`,'shop-'+theme+'-'+language));
   const identity=await inspectRemembered(page);for(const field of ['panelIdentity','inputIdentity','focus','value','scroll'])finding(report,entry,theme+' '+language+' shop '+field,identity[field]);
   finding(report,entry,theme+' '+language+' shop authored locale',await page.locator('.refined-bazaar').getAttribute('lang'),language);
   finding(report,entry,theme+' '+language+' shop filter',await page.locator('#shop-rarity-filter').inputValue(),'uncommon');
  }
  await route(page,'profile');
  for(const language of ['en','de']){
   await remember(page,'profile');entry.probes.push(await measuredControl(page,`#overlay-root [data-language="${language}"]`,'profile-'+theme+'-'+language));
   const identity=await inspectRemembered(page);for(const field of ['panelIdentity','inputIdentity','focus','value','selection','disclosure','scroll'])finding(report,entry,theme+' '+language+' profile '+field,identity[field]);
  }
  if(process.env.NINJA_CAPTURE_SCREENSHOTS!=='0')await page.screenshot({path:path.join(report.output,`${entry.width}-${theme}-profile.png`),fullPage:true});
 }
 finding(report,entry,'Language/theme menu browsing preserves progression',economy(await snapshot(page)),before);
}

async function activeHud(page,report,entry){
 await route(page,'settings');await click(page,'[data-settings-language=en]');await route(page,'play');await click(page,'[data-mode-start=open]');await dismiss(page);await click(page,'[data-action=next]');await dismiss(page);
 await page.waitForFunction(()=>window.__NOTIFICATION_NINJA__.getSnapshot().ui==='playing'&&!window.__NOTIFICATION_NINJA__.getSnapshot().mentor.open);
 await page.waitForTimeout(350);
 const before=await page.evaluate(()=>{const s=window.__NOTIFICATION_NINJA__.getSnapshot().state,h=document.querySelector('#score-value'),r=h.getBoundingClientRect(),style=getComputedStyle(h);return {elapsed:s.elapsed,paused:s.paused,scene:s.scene,hudVisible:h.checkVisibility({checkVisibilityCSS:true})&&r.width>0&&r.height>0,hudRect:{width:r.width,height:r.height},hudVisibility:style.visibility,hudDisplay:style.display};});
 await page.evaluate(()=>window.__ninjaSwitchProbe.start('steady-English-active-HUD'));await page.waitForTimeout(1250);await frames(page);
 const hud=await page.evaluate(()=>window.__ninjaSwitchProbe.end());entry.probes.push(hud);entry.hud=hud;
 const after=await page.evaluate(()=>{const s=window.__NOTIFICATION_NINJA__.getSnapshot().state,h=document.querySelector('#score-value'),r=h.getBoundingClientRect(),style=getComputedStyle(h);return {elapsed:s.elapsed,paused:s.paused,scene:s.scene,hudVisible:h.checkVisibility({checkVisibilityCSS:true})&&r.width>0&&r.height>0,hudRect:{width:r.width,height:r.height},hudVisibility:style.visibility,hudDisplay:style.display};});entry.hudGame={before,after};
 finding(report,entry,'HUD probe observes an advancing unpaused visible native round',before.paused===false&&after.paused===false&&before.scene==='playing'&&after.scene==='playing'&&before.hudVisible&&after.hudVisible&&after.elapsed>before.elapsed+.5);
 finding(report,entry,'English HUD stable labels avoid repeated text writes',hud.hud.stableTextWrites<=3);
 finding(report,entry,'Active HUD uses English',await page.locator('html').getAttribute('lang'),'en');
 await click(page,'#pause-button');await dismiss(page);await click(page,'[data-action=finish-round]');await dismiss(page);await page.waitForFunction(()=>window.__NOTIFICATION_NINJA__.getSnapshot().ui==='results');
 // The result review is produced by a real unranked round through native start,
 // pause and finish controls. Opening its disclosure must survive translation.
 await page.locator('.result-coaching').evaluate(node=>{node.open=true;node.querySelector('summary').focus({preventScroll:true});});
 await page.evaluate(()=>{const panel=document.querySelector('#overlay-root .panel'),details=panel.querySelector('.result-coaching'),scroller=panel.scrollHeight>panel.clientHeight?panel:document.scrollingElement;scroller.scrollTop=Math.min(120,scroller.scrollHeight-scroller.clientHeight);window.__ninjaSwitchRefs={kind:'results',panel,input:details.querySelector('summary'),details,scroller,scrollTop:scroller.scrollTop};});
 // Results do not expose a language picker in the compact layout. The existing
 // document language button runs the exact same app handler while the native
 // result stays open; no new control is inserted for this check.
 await page.evaluate(()=>window.__ninjaSwitchProbe.start('results-de'));
 const actionMs=await page.evaluate(()=>{const button=document.querySelector('[data-language=de]');if(!button)throw Error('Document language control missing');const start=performance.now();button.click();return performance.now()-start;});await frames(page);await page.waitForTimeout(140);await frames(page);entry.probes.push({...await page.evaluate(()=>window.__ninjaSwitchProbe.end()),actionMs});
 const identity=await inspectRemembered(page);for(const field of ['panelIdentity','inputIdentity','focus','disclosure','scroll'])finding(report,entry,'results '+field,identity[field]);
}

async function pausedEnglishStartup(browser,report,entry,baseURL,entryURL){
 const context=await browser.newContext({viewport:{width:entry.width,height:entry.width<768?844:960},hasTouch:entry.width<768,serviceWorkers:'block'}),page=await context.newPage();page.setDefaultTimeout(20000);
 await context.addInitScript(()=>{localStorage.setItem('notification-ninja:preferences:v1',JSON.stringify({language:'en',muted:true,calmEffects:false,screenShake:false}));localStorage.setItem('notification-ninja:ui-theme:v1','relaxed');});
 page.on('pageerror',error=>entry.errors.push(error.message));
 await context.route('**/*',route=>{const requested=new URL(route.request().url());if(!['data:','blob:'].includes(requested.protocol)&&requested.origin!==baseURL.origin){entry.externalRequests.push(requested.href);return route.abort();}return route.continue();});
 try{
  await page.goto(entryURL+'#guest');await page.waitForFunction(()=>Boolean(window.__NOTIFICATION_NINJA__));await dismiss(page);
  finding(report,entry,'Fresh context starts in English',(await snapshot(page)).language,'en');
  await route(page,'play');await click(page,'[data-mode-start=open]');await dismiss(page);await click(page,'[data-action=next]');await dismiss(page);
  await page.waitForFunction(()=>window.__NOTIFICATION_NINJA__.getSnapshot().ui==='playing'&&!window.__NOTIFICATION_NINJA__.getSnapshot().mentor.open);
  await click(page,'#pause-button');await dismiss(page);await page.waitForFunction(()=>window.__NOTIFICATION_NINJA__.getSnapshot().ui==='paused');
  // Every read happens before this evaluate returns: no microtask, wait or rAF
  // can repair a dynamic label that captured English as its authored source.
  const result=await page.evaluate(()=>{
   const state=window.__NOTIFICATION_NINJA__.getSnapshot().state,read=()=>({language:document.documentElement.lang,context:document.querySelector('#context-label').textContent,level:document.querySelector('#level-label').textContent,superName:document.querySelector('#super-name').textContent,legend:document.querySelector('#legend').textContent,clock:document.querySelector('#time-value').previousElementSibling.textContent,hearts:document.querySelector('#lives-value').getAttribute('aria-label'),superLabel:document.querySelector('#super-button').getAttribute('aria-label'),superTitle:document.querySelector('#super-button').getAttribute('title'),achievementLabel:document.querySelector('#achievements-button').getAttribute('aria-label')});
   const initial=read(),flips=[];
   for(const language of ['de','en','de']){const button=document.querySelector('.pause-access-row [data-language="'+language+'"]');if(!button||!button.checkVisibility({checkVisibilityCSS:true}))throw Error('Visible paused language control missing');button.click();flips.push({requested:language,...read()});}
   const end=window.__NOTIFICATION_NINJA__.getSnapshot().state;
   return {initial,flips,lives:state.lives,maxLives:state.maxLives,pausedBefore:state.paused,pausedAfter:end.paused,elapsedBefore:state.elapsed,elapsedAfter:end.elapsed};
  });entry.pausedEnglishStartup=result;
  const expected={de:{context:'Lernzimmer',level:'OPEN RUN · BIS ZUM LETZTEN HERZ',superName:'Open Run · ohne Supers',legend:'Fokus: Schulaufgabe',clock:'Ohne Limit',hearts:result.lives+' von '+result.maxLives+' Herzen',superLabel:'Super im Basar freischalten',superTitle:'Im Basar eine Super freischalten und ausrüsten',achievementLabel:'Erfolge · 0 Belohnungen abholbar'},en:{context:'Study room',level:'OPEN RUN · UNTIL YOUR LAST HEART',superName:'Open Run · no Supers',legend:'Focus: school task',clock:'No limit',hearts:result.lives+' of '+result.maxLives+' hearts',superLabel:'Unlock a Super in the bazaar',superTitle:'Unlock and equip a Super in the bazaar',achievementLabel:'Achievements · 0 rewards to claim'}};
  for(const [index,flip]of result.flips.entries()){
   finding(report,entry,'Paused English-startup flip '+index+' language',flip.language,flip.requested);
   for(const [field,value]of Object.entries(expected[flip.requested]))finding(report,entry,'Paused English-startup flip '+index+' synchronous '+field,flip[field],value);
  }
  finding(report,entry,'Language flips preserve paused round and elapsed time',result.pausedBefore&&result.pausedAfter&&result.elapsedBefore===result.elapsedAfter);
 }finally{await context.close();}
}

async function run(){
 const output=path.resolve(process.env.NINJA_TEST_OUTPUT||'/tmp/ninja-ui-switch');fs.mkdirSync(output,{recursive:true});
 let server,temp,base=process.env.NINJA_BASE_URL,browser;
 const report={kind:'Native built-app browser regression; no profile grants',environment:'Headless Chromium in this Linux container; timings are observations, not physical-device zero-jank guarantees',output,base:null,version:null,cases:[],issues:[]};
 try{
  if(!base){temp=fs.mkdtempSync(path.join(os.tmpdir(),'ninja-ui-switch-'));const {createNinjaServer}=await import(pathToFileURL(path.join(root,'server/ninja-service.mjs')).href);server=createNinjaServer({databasePath:path.join(temp,'isolated.sqlite'),webRoot:process.env.NINJA_WEB_ROOT||undefined});await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));base='http://127.0.0.1:'+server.address().port+'/';}
  const baseURL=new URL(base);assert(['127.0.0.1','localhost','[::1]'].includes(baseURL.hostname),'UI switch regression requires an isolated loopback service');assert(!baseURL.username&&!baseURL.password,'No remote credentials');report.base=base;
  const entryURL=new URL(process.env.NINJA_GAME_ENTRY||'index.html',base).href;
  browser=await playwright.chromium.launch({executablePath:process.env.NINJA_CHROMIUM||(fs.existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined),headless:true,args:['--no-sandbox']});
  for(const width of (process.env.NINJA_TEST_WIDTHS||'320,1280').split(',').map(Number)){
   const context=await browser.newContext({viewport:{width,height:width<768?844:960},hasTouch:width<768,serviceWorkers:'block'}),page=await context.newPage(),entry={width,checks:[],probes:[],errors:[],externalRequests:[]};report.cases.push(entry);page.setDefaultTimeout(20000);
   await context.addInitScript(()=>{localStorage.setItem('notification-ninja:preferences:v1',JSON.stringify({language:'de',muted:true,calmEffects:false,screenShake:false}));localStorage.setItem('notification-ninja:ui-theme:v1','relaxed');});
   await context.addInitScript(installProbe);page.on('pageerror',error=>entry.errors.push(error.message));
   await context.route('**/*',route=>{const requested=new URL(route.request().url());if(!['data:','blob:'].includes(requested.protocol)&&requested.origin!==baseURL.origin){entry.externalRequests.push(requested.href);return route.abort();}return route.continue();});
   try{
    await page.goto(entryURL+'#guest');await page.waitForFunction(()=>Boolean(window.__NOTIFICATION_NINJA__));await dismiss(page);await page.evaluate(()=>document.fonts.ready);report.version=(await snapshot(page)).version;
    if(process.env.NINJA_EXPECTED_VERSION)finding(report,entry,'Expected built version',report.version,process.env.NINJA_EXPECTED_VERSION);
    if(process.env.NINJA_SWITCH_PAUSED_ONLY!=='1'){await menuMatrix(page,report,entry);await activeHud(page,report,entry);}
    await pausedEnglishStartup(browser,report,entry,baseURL,entryURL);
    // Keep click-return state as a diagnostic; an observer microtask runs before
    // paint. Assert the first animation frame so deferred visible translation
    // fails without mistaking an unpainted synchronous intermediate for flicker.
    for(const probe of entry.probes)if(probe.paint)for(const moment of ['firstFrame']){
     finding(report,entry,probe.label+' '+moment+' language',probe.paint[moment].language,probe.paint.expectedLanguage);
     if(probe.paint.expectedTitle)finding(report,entry,probe.label+' '+moment+' complete title',probe.paint[moment].title,probe.paint.expectedTitle);
     if(probe.paint[moment].bazaarLanguage)finding(report,entry,probe.label+' '+moment+' complete bazaar',probe.paint[moment].bazaarLanguage,probe.paint.expectedLanguage);
    }
    finding(report,entry,'No JavaScript errors',entry.errors,[]);finding(report,entry,'No requests to external services',entry.externalRequests,[]);
    entry.ok=!report.issues.some(issue=>issue.width===width);
   }catch(error){entry.error=error.stack;report.issues.push({width,error:error.message});entry.ok=false;await page.screenshot({path:path.join(output,`FAIL-${width}.png`),fullPage:true}).catch(()=>{});}
   finally{await context.close();fs.writeFileSync(path.join(output,'report.json'),JSON.stringify(report,null,2)+'\n');}
  }
 }finally{await browser?.close();if(server){server.closeAllConnections?.();await new Promise(resolve=>server.close(resolve));await server.ninja.storageClosed;}if(temp)fs.rmSync(temp,{recursive:true,force:true});fs.writeFileSync(path.join(output,'report.json'),JSON.stringify(report,null,2)+'\n');}
 console.log(JSON.stringify({version:report.version,output,viewports:report.cases.map(entry=>({width:entry.width,ok:entry.ok,checks:entry.checks.length,hud:entry.hud?.hud,probes:entry.probes.length})),issueCount:report.issues.length,firstIssues:report.issues.slice(0,8)},null,2));
 if(report.issues.length&&process.env.NINJA_SWITCH_BASELINE!=='1')throw Error('UI switch regression found '+report.issues.length+' issue(s); see '+path.join(output,'report.json'));
 return report;
}
if(require.main===module)run().catch(error=>{console.error(error.stack);process.exitCode=1;});
module.exports={run};
