/* Native source-renderer/component fixture: real HUD CSS, no account/backend or scored records. */
const {chromium}=require('playwright');
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),out=path.resolve(process.env.NINJA_COACH_OUTPUT||'test-results/nim-coach');
const source=fs.readFileSync(path.join(root,'notification-ninja/index.html'),'utf8');
const styles=[...source.matchAll(/<link rel="stylesheet" href="([^"]+)"/g)].map(match=>`<link rel="stylesheet" href="${match[1]}">`).join('');
const hud=source.slice(source.indexOf('<div id="hud"'),source.indexOf('<div id="combo-pop"'))
  .replace('<div id="hud" class="hud" hidden>','<div id="hud" class="hud">')
  .replace('class="stop-button" hidden','class="stop-button"')
  .replace('class="super-ready-hint" hidden','class="super-ready-hint"')
  .replace('class="effect-chips power-status" aria-live="polite"></div>','class="effect-chips power-status" aria-live="polite"><span>Schutz aktiv</span></div>');
const fixture=`<!doctype html><html data-ninja-theme="relaxed"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><base href="/notification-ninja/">${styles}</head><body class="is-playing game-focus-view" data-ui="playing" data-comfort-hand="right"><div class="arena"><canvas id="world" tabindex="0" aria-label="Game target"></canvas></div>${hud}<div id="coach"></div><script type="module">
import {createNimCoachView,getNimCoachLine} from './src/nim-coach.js';
import {createRenderer} from './src/renderer.js';
import {NinjaGame} from './src/game.js';
import {getThrowerLayout} from './src/throwers.js';
import {ninjaPortrait} from './src/mentor.js';
const canvas=document.getElementById('world'),renderer=createRenderer(canvas),storage=new Map();
const game=new NinjaGame({width:320,height:400,seed:'coach-clearance',storage:{getItem:key=>storage.get(key)??null,setItem:(key,value)=>storage.set(key,String(value))}});
game.start({mode:'study',tutorial:false});game.nextLevel();
window.profileBefore=JSON.stringify(game.profile);window.clicks=0;canvas.onclick=()=>window.clicks++;
window.coachConfigure=({language,theme,hand,difficulty,cue=false})=>{
 window.component?.destroy();window.lang=language;document.documentElement.dataset.ninjaTheme=theme;document.body.dataset.comfortHand=hand;
 document.getElementById('boss-hud').hidden=!cue;document.getElementById('boss-cue').hidden=!cue;
 let expire;window.component=createNimCoachView({container:document.getElementById('coach'),getLanguage:()=>window.lang,getActors:()=>renderer.getStats().players,portrait:ninjaPortrait(),setTimer:fn=>(expire=fn,1),clearTimer:()=>{}});
 window.expireCoach=()=>expire();canvas.focus();
 const size=renderer.resize();renderer.render({...game.state,objects:[],difficulty,skin:'default',calmEffects:true,screenShake:false,paused:true},0);
 window.difficulty=difficulty;
};
window.coachMeasure=id=>{
 if(id)window.component.show(getNimCoachLine(id,{language:window.lang}));
 const node=document.querySelector('.nim-coach'),rect=node.getBoundingClientRect(),style=getComputedStyle(node);
 const rgb=value=>value.match(/[\\d.]+/g).slice(0,3).map(Number),luminance=rgb=>rgb.map(v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4;}).reduce((sum,v,i)=>sum+v*[.2126,.7152,.0722][i],0),a=luminance(rgb(style.color)),b=luminance(rgb(style.backgroundColor));
 const overlaps=other=>rect.left<other.right&&rect.right>other.left&&rect.top<other.bottom&&rect.bottom>other.top;
 const occupied=[...document.querySelectorAll('.hud-top,.hud-sidebar,#stop-button,.effect-chips,.super-dock,.super-ready-hint,#boss-hud,.boss-cue')].filter(el=>el.checkVisibility({checkVisibilityCSS:true}));
 const bounds=canvas.getBoundingClientRect();
 // Independent conservative boxes enclose whole authored figures: headwear to
 // soles, trailing scarf/support arm and extended throwing glove, with outlines.
 const bodies=getThrowerLayout(canvas.clientWidth,canvas.clientHeight,window.difficulty).map(actor=>({left:bounds.left+actor.x-(actor.facing===1?175:135)*actor.scale,right:bounds.left+actor.x+(actor.facing===1?135:175)*actor.scale,top:bounds.top+actor.y-325*actor.scale,bottom:bounds.top+actor.y+12*actor.scale}));
 return {id,text:node.textContent,lang:node.lang,visible:!node.hidden,role:node.getAttribute('role'),live:node.getAttribute('aria-live'),translate:node.getAttribute('translate'),focus:document.activeElement.id,left:rect.left,right:rect.right,top:rect.top,bottom:rect.bottom,width:rect.width,height:rect.height,placement:node.dataset.placement,contrast:(Math.max(a,b)+.05)/(Math.min(a,b)+.05),center:{x:rect.x+rect.width/2,y:rect.y+rect.height/2},wide:document.documentElement.scrollWidth>innerWidth,overlapHUD:occupied.filter(el=>overlaps(el.getBoundingClientRect())).map(el=>el.id||el.className),overlapBodies:bodies.filter(overlaps),profileUnchanged:JSON.stringify(game.profile)===window.profileBefore};
};
window.coachReady=()=>Object.values(renderer.getStats().roomAssets).every(asset=>asset.status==='ready');
</script></body></html>`;
const server=http.createServer((request,response)=>{
 const url=new URL(request.url,'http://localhost');if(url.pathname==='/fixture')return response.writeHead(200,{'Content-Type':'text/html'}).end(fixture);
 const file=path.resolve(root,'.'+url.pathname);if(!file.startsWith(root+path.sep))return response.writeHead(403).end();
 try{const data=fs.readFileSync(file),type={'.js':'text/javascript','.css':'text/css','.png':'image/png','.svg':'image/svg+xml','.woff2':'font/woff2'}[path.extname(file)]||'application/octet-stream';response.writeHead(200,{'Content-Type':type});response.end(data);}catch{return response.writeHead(404).end();}
});
const ids=['world-study','world-gaming','world-sleep','cut','keep','combo','useful-mistake','distraction-missed','shield','steady','steady-sleep','steady-gaming','steady-study'];
(async()=>{
 fs.mkdirSync(out,{recursive:true});await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const browser=await chromium.launch({executablePath:process.env.NINJA_CHROMIUM||process.env.CHROMIUM_PATH||(fs.existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined),headless:true,args:['--no-sandbox']});
 const report={kind:'isolated native source-renderer/component with actual HUD styles',collisionBounds:'Whole authored ninja boxes: x -175..135 units (mirrored by facing), y -325..12 units, scaled at height/310 from actual thrower origins; includes headwear, scarf, glove, body, legs and soles. Also all visible HUD controls and wave cues.',states:0,lineChecks:0,placements:{},minimumTextContrast:null,screenshots:[],errors:[],physicalDevicesTested:false,teenParticipantsTested:0};let minContrast=Infinity;
 try{
  for(const viewport of [{width:320,height:568},{width:768,height:1024},{width:1280,height:720},{width:720,height:360}]){
   const page=await browser.newPage({viewport,reducedMotion:'reduce'});page.on('pageerror',error=>report.errors.push(error.message));
   await page.goto('http://127.0.0.1:'+server.address().port+'/fixture');await page.waitForFunction(()=>window.coachReady?.());await page.evaluate(()=>document.fonts.ready);
   for(const language of ['de','en'])for(const theme of ['relaxed','dark','noir'])for(const hand of ['right','left'])for(const difficulty of ['easy','normal','hard']){
    const config={language,theme,hand,difficulty};await page.evaluate(config=>window.coachConfigure(config),config);
    for(const id of ids){
     const result=await page.evaluate(id=>window.coachMeasure(id),id),label=JSON.stringify({...viewport,...config,id});
     assert(result.visible,label);assert.equal(result.lang,language,label);assert.equal(result.role,'status');assert.equal(result.live,'polite');assert.equal(result.translate,'no');assert.equal(result.focus,'world');
     assert(result.left>=0&&result.right<=viewport.width&&result.top>=0&&result.bottom<=viewport.height,label);assert(!result.wide,label);assert(result.width<=180.1,label);assert(result.height<=64,label);assert(result.contrast>=4.5,label);
     assert.deepEqual(result.overlapHUD,[],label+' covers HUD');assert.deepEqual(result.overlapBodies,[],label+' covers a whole ninja');assert(result.profileUnchanged,label);
     minContrast=Math.min(minContrast,result.contrast);report.lineChecks++;report.placements[result.placement]=(report.placements[result.placement]||0)+1;
    }
    const result=await page.evaluate(()=>window.coachMeasure('world-study'));
    if(viewport.width===320)assert.equal(result.placement,'upper-left');
    if(viewport.width===1280&&difficulty!=='hard')assert.equal(result.placement,'lower-left');
    const clicksBefore=await page.evaluate(()=>window.clicks);await page.mouse.click(result.center.x,result.center.y);assert.equal(await page.evaluate(()=>window.clicks),clicksBefore+1);
    await page.evaluate(()=>{window.lang=window.lang==='en'?'de':'en';window.component.setLanguage();});assert.equal(await page.locator('.nim-coach').getAttribute('lang'),language==='en'?'de':'en');
    const changed=await page.evaluate(()=>window.coachMeasure());assert(changed.visible);assert.deepEqual(changed.overlapBodies,[]);assert.deepEqual(changed.overlapHUD,[]);report.lineChecks++;
    if(language==='de'&&theme==='relaxed'&&hand==='right'&&difficulty!=='normal'&&viewport.width!==768){
     await page.evaluate(()=>{window.lang='de';window.component.setLanguage();});const file=viewport.width+'-'+difficulty+'.png';await page.screenshot({path:path.join(out,file)});report.screenshots.push(file);
    }
    assert.equal(await page.evaluate(()=>{window.expireCoach();return window.component.getState().visible;}),false);report.states++;
   }
   // A cue can appear after a caption. The observer relocates or suppresses the
   // caption through real DOM changes, then a later line chooses a clear slot.
   for(const difficulty of ['easy','normal','hard']){
    await page.evaluate(config=>window.coachConfigure(config),{language:'en',theme:'relaxed',hand:'right',difficulty,cue:false});
    await page.evaluate(()=>window.coachMeasure('world-study'));
    await page.evaluate(()=>{document.getElementById('boss-hud').hidden=false;document.getElementById('boss-cue').hidden=false;});
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(resolve)));
    const result=await page.evaluate(()=>window.coachMeasure());
    assert.deepEqual(result.overlapHUD,[]);assert.deepEqual(result.overlapBodies,[]);assert(result.visible,'Wave cue leaves a clear arena edge');report.lineChecks++;
   }
   await page.evaluate(config=>window.coachConfigure(config),{language:'en',theme:'relaxed',hand:'left',difficulty:'hard'});
   await page.evaluate(()=>window.coachMeasure('world-study'));
   const resized=viewport.width===320?{width:720,height:360}:{width:320,height:568};await page.setViewportSize(resized);
   await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
   const afterResize=await page.evaluate(()=>window.coachMeasure());assert(afterResize.visible);assert.deepEqual(afterResize.overlapHUD,[]);assert.deepEqual(afterResize.overlapBodies,[]);assert(afterResize.right<=resized.width);report.lineChecks++;
   // Essential UI owns all space: the existing caption must disappear, never
   // cover the overlay or take focus. Trigger the same visible/hidden mutation.
   await page.evaluate(()=>{const cue=document.getElementById('boss-hud');cue.style.cssText='position:fixed;inset:0;width:100vw;height:100dvh;transform:none';cue.hidden=false;});
   await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(resolve)));
   assert.equal(await page.evaluate(()=>window.component.getState().visible),false);assert.equal(await page.evaluate(()=>document.activeElement.id),'world');
   await page.close();
  }
  assert.deepEqual(report.errors,[]);report.minimumTextContrast=Number(minContrast.toFixed(3));
 }finally{await browser.close();server.closeAllConnections?.();await new Promise(resolve=>server.close(resolve));fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2));}
 process.stdout.write(JSON.stringify({...report,output:out})+'\n');
})().catch(error=>{console.error(error);process.exitCode=1;});
