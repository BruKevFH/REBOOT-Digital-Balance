// Native homepage geometry regression. Only isolated loopback files/configs;
// no player state, unlocks, game clocks or account API mutations.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
let playwright;try{playwright=require('playwright');}catch(error){if(!process.env.PLAYWRIGHT_MODULE_PATH)throw error;playwright=require(process.env.PLAYWRIGHT_MODULE_PATH);}
const root=path.resolve(__dirname,'..'),webRoot=path.resolve(process.env.NINJA_HOME_ROOT||path.join(root,'notification-ninja'));
const output=path.resolve(process.env.NINJA_TEST_OUTPUT||'test-results/ninja-home-language-layout');
const widths=(process.env.NINJA_TEST_WIDTHS||'320,390,600,768,850,1024,1100,1280,1440,1920').split(',').map(Number);
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.svg':'image/svg+xml','.woff2':'font/woff2'};
const frames=p=>p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
function geometry(){
 const targets=['.top-nav','#home-session-recap','.hero','.hero-content','.hero h1','.hero-copy','.access-choices','.access-choices>*','.hero-note','#welten','#spielprinzip','.steps','.balance-note','.access-strip','.access-strip>span','.callout','.callout-actions>.button','.project-info','footer','.nav-links>a'];
 const rects=targets.flatMap(selector=>[...document.querySelectorAll(selector)].filter(el=>el.checkVisibility({checkVisibilityCSS:true})).map((el,index)=>{const r=el.getBoundingClientRect();return {key:selector+':'+index,x:r.x,y:r.y+scrollY,width:r.width,height:r.height};}));
 return {rects,height:document.documentElement.scrollHeight,width:document.documentElement.scrollWidth,scrollY,language:document.documentElement.lang,focus:document.activeElement?.tagName+':'+(document.activeElement?.id||''),focusRetained:!window.__homeFocus||document.activeElement===window.__homeFocus};
}
function compare(before,after){
 assert.equal(after.width,before.width,'Document width changed');assert(Math.abs(after.height-before.height)<=1,`Document height changed ${before.height}→${after.height}; ${JSON.stringify(before.rects.filter((r,i)=>Math.abs(r.height-after.rects[i]?.height)>1||Math.abs(r.y-after.rects[i]?.y)>1).map(r=>({before:r,after:after.rects.find(a=>a.key===r.key)})))}`);
 assert(Math.abs(after.scrollY-before.scrollY)<=1,`Scroll jumped ${before.scrollY}→${after.scrollY}`);
 assert.equal(after.focus,before.focus,'Focused element replaced or moved');assert(after.focusRetained,'Focused control identity changed');assert.equal(after.rects.length,before.rects.length,'Visible navigation count changed');
 for(let i=0;i<before.rects.length;i++)for(const key of ['x','y','width','height'])assert(Math.abs(before.rects[i][key]-after.rects[i][key])<=1,`${before.rects[i].key} ${key} moved ${before.rects[i][key]}→${after.rects[i][key]}`);
}
async function run(){
 fs.mkdirSync(output,{recursive:true});let server,browser,fixtureAccounts=false;const report={kind:'Native homepage DE/EN geometry, real built bundle',environment:'Headless Chromium; responsive emulation, no physical device claim',cases:[],issues:[]};
 try{
 server=http.createServer((req,res)=>{
  if(!['GET','HEAD'].includes(req.method))return res.writeHead(405).end();
  const pathname=new URL(req.url,'http://localhost').pathname;
  if(pathname==='/accounts-config.json')return res.writeHead(200,{'Content-Type':'application/json'}).end(JSON.stringify({enabled:fixtureAccounts,apiVersion:3,endpoint:'http://127.0.0.1:'+server.address().port+'/api/v3'}));
  if(pathname==='/leaderboard-config.json')return res.writeHead(200,{'Content-Type':'application/json'}).end('{"enabled":false}');
  // Controlled GET-only responses exercise authenticated presentation, without
  // registering an account or writing a player, session, reward or API record.
  if(fixtureAccounts&&pathname==='/api/v3/health')return res.writeHead(200,{'Content-Type':'application/json'}).end('{"ok":true,"apiVersion":3}');
  if(fixtureAccounts&&pathname==='/api/v3/me')return res.writeHead(200,{'Content-Type':'application/json'}).end(JSON.stringify({ok:true,user:{id:'fixture-home-layout',username:'Layout Ninja'},profile:{},revision:1}));
  const file=path.resolve(webRoot,'.'+(pathname==='/'?'/home.html':pathname));
  if(!file.startsWith(webRoot+path.sep))return res.writeHead(404).end();
  try{const body=fs.readFileSync(file);res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream','Cache-Control':'no-store'});res.end(req.method==='HEAD'?undefined:body);}catch{res.writeHead(404).end();}
 });await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));const base='http://127.0.0.1:'+server.address().port;
 browser=await playwright.chromium.launch({executablePath:process.env.NINJA_CHROMIUM||(fs.existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined),headless:true,args:['--no-sandbox']});
 for(const width of widths)for(const theme of ['relaxed','dark','noir']){
  const context=await browser.newContext({viewport:{width,height:width<768?844:960},serviceWorkers:'block'}),p=await context.newPage(),entry={width,theme,checks:0,errors:[]};report.cases.push(entry);
  try{
   await context.addInitScript(({theme})=>{localStorage.setItem('notification-ninja:preferences:v1',JSON.stringify({language:'de',muted:true}));localStorage.setItem('notification-ninja:ui-theme:v1',theme);},{theme});
   p.on('pageerror',error=>entry.errors.push(error.message));await context.route('**/*',route=>new URL(route.request().url()).origin===base?route.continue():route.abort());
   await p.goto(base+'/home.html');await p.locator('.hero-copy.home-locale-slot').waitFor();await p.evaluate(()=>document.fonts.ready);await frames(p);await p.evaluate(()=>{window.__homeFocus=document.querySelector('[data-language=de]');window.__homeFocus.focus({preventScroll:true});});
   for(const position of ['top','middle','bottom']){
    await p.evaluate(position=>{window.scrollTo({top:position==='top'?0:position==='middle'?1200:document.documentElement.scrollHeight,behavior:'instant'});},position);await frames(p);
    for(const language of ['en','de','en','de']){
     const before=await p.evaluate(geometry);
     await p.evaluate(language=>document.querySelector('[data-language='+language+']').click(),language);await frames(p);
     const after=await p.evaluate(geometry);assert.equal(after.language,language);compare(before,after);entry.checks++;
    }
   }
   const overflow=await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1);assert.equal(overflow,false,'Horizontal page overflow');
   const clipped=await p.evaluate(()=>[...document.querySelectorAll('a,button,summary')].filter(el=>el.checkVisibility({checkVisibilityCSS:true})).map(el=>el.getBoundingClientRect()).filter(r=>r.left< -1||r.right>innerWidth+1).length);assert.equal(clipped,0,'A visible homepage control is clipped');
   const copies=await p.evaluate(()=>[...document.querySelectorAll('.home-locale-reserve')].every(el=>el.getAttribute('aria-hidden')==='true'&&el.hasAttribute('inert')&&getComputedStyle(el).visibility==='hidden'));assert(copies,'Sizing copies must stay invisible and inaccessible');
   if([390,1280].includes(width)&&theme==='relaxed'){
    // Open policy and a doubled root font remain fluid on later flips.
    // Fixed-pixel type is not a full browser text-zoom measurement.
    await p.evaluate(()=>{document.querySelector('#privacy-details').open=true;document.documentElement.style.fontSize='200%';});await frames(p);
    const before=await p.evaluate(geometry);await p.evaluate(()=>document.querySelector('[data-language=en]').click());await frames(p);compare(before,await p.evaluate(geometry));entry.checks++;
    await p.evaluate(()=>{document.documentElement.style.fontSize='';document.querySelector('[data-language=de]').click();window.scrollTo({top:0,behavior:'instant'});});await frames(p);
    await p.screenshot({path:path.join(output,width+'-homepage.png'),fullPage:true});
   }
   assert.deepEqual(entry.errors,[]);entry.ok=true;
  }catch(error){entry.ok=false;entry.error=error.message;report.issues.push({width,theme,error:error.message});await p.screenshot({path:path.join(output,'FAIL-'+width+'-'+theme+'.png'),fullPage:true}).catch(()=>{});}
  finally{await context.close();fs.writeFileSync(path.join(output,'report.json'),JSON.stringify(report,null,2)+'\n');}
 }
 // An already English device must also capture the authored German alternative
 // before localization, and reload without accumulating duplicate sizing copies.
 for(const width of [390,1280]){
  const context=await browser.newContext({viewport:{width,height:900},serviceWorkers:'block'}),p=await context.newPage(),entry={width,initialLanguage:'en',checks:0};report.cases.push(entry);
  try{await context.addInitScript(()=>localStorage.setItem('notification-ninja:preferences:v1',JSON.stringify({language:'en',muted:true})));await p.goto(base+'/home.html');await p.locator('.hero-copy.home-locale-slot').waitFor();await p.evaluate(()=>document.fonts.ready);await frames(p);const before=await p.evaluate(geometry);await p.evaluate(()=>document.querySelector('[data-language=de]').click());await frames(p);compare(before,await p.evaluate(geometry));entry.checks++;entry.ok=true;}catch(error){entry.ok=false;report.issues.push({width,initialLanguage:'en',error:error.message});}finally{await context.close();fs.writeFileSync(path.join(output,'report.json'),JSON.stringify(report,null,2)+'\n');}
 }

 // Dynamic copy must reserve both locales after a verified login response or a
 // genuine-format tab recap is rendered. The data below is explicitly a fixture.
 fixtureAccounts=true;
 for(const width of [320,390,768,850,1024,1100,1280,1440])for(const initialLanguage of ['de','en'])for(const kind of ['authenticated','recap']){
  const context=await browser.newContext({viewport:{width,height:900},serviceWorkers:'block'}),p=await context.newPage(),entry={width,initialLanguage,kind,checks:0,errors:[]};report.cases.push(entry);
  try{
   p.on('pageerror',error=>entry.errors.push(error.message));
   await context.addInitScript(({language,kind,base})=>{
    localStorage.setItem('notification-ninja:preferences:v1',JSON.stringify({language,muted:true}));
    if(kind==='authenticated')sessionStorage.setItem('notification-ninja:account-session:v3',JSON.stringify({token:'a'.repeat(43),user:{id:'fixture-home-layout',username:'Layout Ninja'},expiresAt:Date.now()+3600000,endpoint:base+'/api/v3'}));
    else sessionStorage.setItem('notification-ninja.session-recap.v1',JSON.stringify({version:1,at:Date.now(),timeMs:123456,activeTime:true,rounds:3,correctDecisions:1234,nextMission:'Ein klarer Anfang'}));
   },{language:initialLanguage,kind,base});
   await context.route('**/*',route=>new URL(route.request().url()).origin===base?route.continue():route.abort());
   await p.goto(base+'/home.html');await p.locator('.hero-copy.home-locale-slot').waitFor();await p.evaluate(()=>document.fonts.ready);
   await p.locator(kind==='authenticated'?'.home-auth-state':'#home-session-recap').waitFor();await frames(p);
   if(kind==='authenticated')assert.equal(await p.locator('.access-choices').getByRole('link').count(),1,'One accessible personal-dojo link');
   else assert.equal(await p.locator('#home-session-recap [data-session-recap]').count(),1,'One real recap, without duplicate semantic copies');
   for(const language of [initialLanguage==='en'?'de':'en',initialLanguage]){
    const before=await p.evaluate(geometry);await p.evaluate(language=>document.querySelector('[data-language='+language+']').click(),language);await frames(p);compare(before,await p.evaluate(geometry));entry.checks++;
   }
   const clipped=await p.evaluate(()=>[...document.querySelectorAll('a,button,summary')].filter(el=>el.checkVisibility({checkVisibilityCSS:true})).map(el=>el.getBoundingClientRect()).filter(r=>r.left< -1||r.right>innerWidth+1).length);assert.equal(clipped,0,'Dynamic homepage control clipped');
   assert.deepEqual(entry.errors,[]);entry.ok=true;
  }catch(error){entry.ok=false;entry.error=error.message;report.issues.push({width,initialLanguage,kind,error:error.message});}
  finally{await context.close();fs.writeFileSync(path.join(output,'report.json'),JSON.stringify(report,null,2)+'\n');}
 }
 }finally{await browser?.close();if(server){server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}fs.writeFileSync(path.join(output,'report.json'),JSON.stringify(report,null,2)+'\n');}
 console.log(JSON.stringify({output,cases:report.cases.length,flips:report.cases.reduce((n,e)=>n+e.checks,0),issues:report.issues},null,2));assert.equal(report.issues.length,0,'Homepage layout regressions; see report');return report;
}
if(require.main===module)run().catch(error=>{console.error(error.stack);process.exitCode=1;});module.exports={run};
