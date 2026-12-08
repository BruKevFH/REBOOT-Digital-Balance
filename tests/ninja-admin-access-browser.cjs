// Actual isolated HTTP login/equip/logout/restart. Synthetic credentials only;
// never reads the owner's private account or contacts a production API.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {pathToFileURL}=require('node:url'),{randomBytes}=require('node:crypto'),{chromium}=require('playwright');
const {chooseSessionBudget}=require('../scripts/ninja_browser_session.cjs');
const repo=path.resolve(__dirname,'..'),output=path.resolve(process.env.NINJA_TEST_OUTPUT||'test-results/ninja-admin-access');
const snap=p=>p.evaluate(()=>window.__NOTIFICATION_NINJA__.getSnapshot());
async function dismiss(p){await chooseSessionBudget(p);if((await snap(p)).experience.intro?.active)await p.locator('[data-intro-action=skip]').click();for(let i=0;i<30&&(await snap(p)).mentor.open;i++)await p.locator('#mentor-next').click();}
async function route(p,id){await p.evaluate(id=>{location.hash=id;},id);await p.waitForTimeout(30);await dismiss(p);}
async function run(){
 fs.mkdirSync(output,{recursive:true});const directory=fs.mkdtempSync(path.join(os.tmpdir(),'ninja-admin-browser-')),databasePath=path.join(directory,'isolated.sqlite');
 const {createNinjaServer}=await import(pathToFileURL(path.join(repo,'server/ninja-service.mjs')).href),{bootstrapNinjaAdminFromEnv}=await import(pathToFileURL(path.join(repo,'server/ninja-admin-bootstrap.mjs')).href);
 const {SKINS}=await import(pathToFileURL(path.join(repo,'notification-ninja/src/skin-catalog.js')).href),{SUPERS}=await import(pathToFileURL(path.join(repo,'notification-ninja/src/progression.js')).href);
 const username='UIAdmin-'+randomBytes(3).toString('hex'),password='Synthetic!'+randomBytes(24).toString('base64url');
 let server,browser;const report={kind:'Synthetic local admin, real HTTP + UI, durable restart, no production requests',cases:[],issues:[],temporaryDataRemoved:false};
 async function stop(){if(server){server.closeAllConnections();await new Promise(resolve=>server.close(resolve));await server.ninja.storageClosed;server=null;}}
 async function start(){server=createNinjaServer({databasePath});await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));return 'http://127.0.0.1:'+server.address().port;}
 try{
 let origin=await start();const setup=await bootstrapNinjaAdminFromEnv({store:server.ninja.store,auth:server.ninja.auth,game:server.ninja.game,verifyCredentials:true,testLoadout:true,env:{NINJA_ADMIN_BOOTSTRAP_USERNAME:username,NINJA_ADMIN_BOOTSTRAP_PASSWORD:password}});
 assert.equal(setup.verification.temporarySessionRevoked,true);assert.equal(setup.verification.budget,1000000000);
 browser=await chromium.launch({executablePath:process.env.NINJA_CHROMIUM||(fs.existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined),headless:true,args:['--no-sandbox']});
 for(const [index,{width,language}] of [{width:390,language:'de'},{width:1280,language:'en'}].entries()){
  if(index){await stop();origin=await start();}
  const context=await browser.newContext({viewport:{width,height:width<768?844:960},hasTouch:width<768,serviceWorkers:'block'}),p=await context.newPage(),entry={width,language,afterServerRestart:index>0,equippedSkins:[],equippedSupers:[],errors:[],externalRequests:[]};report.cases.push(entry);
  try{
   p.on('pageerror',error=>entry.errors.push(error.message));await context.route('**/*',request=>{if(new URL(request.request().url()).origin!==origin){entry.externalRequests.push(new URL(request.request().url()).origin);return request.abort();}return request.continue();});
   await context.addInitScript(language=>localStorage.setItem('notification-ninja:preferences:v1',JSON.stringify({language,muted:true})),language);
   await p.goto(origin+'/notification-ninja/index.html#login');await p.waitForFunction(()=>Boolean(window.__NOTIFICATION_NINJA__));await dismiss(p);
   await p.locator('[data-account-form=login]').waitFor();await p.locator('[name=username]').fill(username);await p.locator('[name=password]').fill(password);await p.locator('[data-account-form=login] button[type=submit]').click();await p.waitForFunction(()=>window.__NOTIFICATION_NINJA__.getSnapshot().session.kind==='account');await dismiss(p);
   let s=await snap(p);assert.equal(s.profile.coins,1000000000);assert.equal(s.profile.adminSandbox,true);assert.equal(s.playerProgress.xp,0);assert.equal(s.profile.totalRuns,0);assert.equal(s.profile.unlockedSkins.length,12);assert.equal(s.profile.unlockedSkills.length,18);assert.equal(s.profile.unlockedWorlds.length,4);
   if(index)assert.equal(s.profile.selectedSkin,SKINS.at(-1).id,'Selected skin persists through actual server restart');
   await route(p,'bazaar');await p.locator('[data-shop-tab=skins]').click();await p.locator('[data-shop-skin]').first().waitFor();assert.match(await p.locator('.shop-wallet').innerText(),/∞/);
   for(const skin of SKINS){const button=p.locator('[data-skin="'+skin.id+'"]');if((await snap(p)).profile.selectedSkin!==skin.id){assert.equal(await button.isDisabled(),false,'Admin owns the real skin');await button.scrollIntoViewIfNeeded();await button.click();await p.waitForFunction(id=>window.__NOTIFICATION_NINJA__.getSnapshot().profile.selectedSkin===id,skin.id);await dismiss(p);}entry.equippedSkins.push(skin.id);}
   await p.locator('[data-shop-tab=abilities]').click();
   for(const item of SUPERS){const button=p.locator('[data-super-equip="'+item.id+'"]');if((await snap(p)).profile.selectedSuper!==item.id){assert.equal(await button.isDisabled(),false,'Admin owns the actual Super');await button.scrollIntoViewIfNeeded();await button.click();await p.waitForFunction(id=>window.__NOTIFICATION_NINJA__.getSnapshot().profile.selectedSuper===id,item.id);await dismiss(p);}entry.equippedSupers.push(item.id);}
   s=await snap(p);assert.equal(s.profile.coins,1000000000);assert.equal(s.profile.totalRuns,0);assert.equal(s.playerProgress.xp,0);assert.deepEqual(entry.errors,[]);assert.deepEqual(entry.externalRequests,[]);
   await p.screenshot({path:path.join(output,width+'-admin-loadout.png'),fullPage:true});
   await route(p,'account');await p.locator('[data-account=logout]').click();await p.waitForFunction(()=>window.__NOTIFICATION_NINJA__.getSnapshot().session.kind==='guest');entry.loggedOut=true;entry.ok=true;
  }catch(error){entry.error=error.message;entry.ok=false;report.issues.push({width,language,error:error.message});await p.screenshot({path:path.join(output,'FAIL-'+width+'.png'),fullPage:true,mask:[p.locator('[name=password]'),p.locator('[name=username]')]}).catch(()=>{});}
  finally{await context.close();}
 }
 assert.equal(Number((await server.ninja.store.db.prepare('SELECT count(*) AS n FROM sessions').get()).n),0,'All synthetic login sessions revoked');
 }finally{await browser?.close();await stop();fs.rmSync(directory,{recursive:true,force:true});report.temporaryDataRemoved=true;fs.writeFileSync(path.join(output,'report.json'),JSON.stringify(report,null,2)+'\n');}
 console.log(JSON.stringify({cases:report.cases.length,skins:report.cases.map(c=>c.equippedSkins.length),supers:report.cases.map(c=>c.equippedSupers.length),issues:report.issues,temporaryDataRemoved:report.temporaryDataRemoved},null,2));assert.equal(report.issues.length,0,'Native admin access regression');return report;
}
if(require.main===module)run().catch(error=>{console.error(error.stack);process.exitCode=1;});module.exports={run};
