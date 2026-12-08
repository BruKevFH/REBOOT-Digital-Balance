/* Native regression for the reported synchronized-clone defect.
 * The negative control is served from memory: it changes only actor.index to 0
 * in the cosmetic clock call. It never writes application files or game data.
 * Identical canvas positions, room art and times isolate real painted acting.
 */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
let playwright;try{playwright=require('playwright');}catch(error){if(!process.env.PLAYWRIGHT_MODULE_PATH)throw error;playwright=require(process.env.PLAYWRIGHT_MODULE_PATH);}
const repo=path.resolve(__dirname,'..'),out=path.resolve(process.env.NINJA_SQUAD_OUTPUT||'test-results/ninja-squad-signatures');
const source=fs.readFileSync(path.join(repo,'notification-ninja/src/renderer.js'),'utf8'),needle='arena?actor.index:0';
assert.equal(source.split(needle).length,2,'Negative control patches only the one actor cosmetic-clock selection');
const synchronized=source.replace(needle,'0');
const fixture=`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><base href="/notification-ninja/"><style>*{box-sizing:border-box}body{margin:0;padding:16px;background:#fff3dc;color:#103d43;font:14px system-ui}.pair{display:flex;gap:12px}figure{margin:0}figcaption{height:36px;font-weight:800}canvas{display:block;width:390px;height:844px;border:0}</style><h1>Native source: independent actors / synchronized negative control</h1><p>No accounts, scored rounds or player data. Same room, skin, global clock and physical throw.</p><div class="pair"><figure><figcaption>Actual independent choreography</figcaption><canvas id="actual"></canvas></figure><figure><figcaption>Test-only synchronized-clock control</figcaption><canvas id="control"></canvas></figure></div><script type="module">
import {createRenderer} from '/notification-ninja/src/renderer.js';
import {createRenderer as controlRenderer} from '/notification-ninja/src/__synchronized_renderer__.js';
import {SKIN_SIGNATURES} from '/notification-ninja/src/skin-signatures.js';
import {getThrowerLayout,getThrowerPose} from '/notification-ninja/src/throwers.js';
const canvases=[document.getElementById('actual'),document.getElementById('control')],renderers=[createRenderer(canvases[0]),controlRenderer(canvases[1])];
window.squadReady=()=>renderers.every(renderer=>Object.values(renderer.getStats().roomAssets).every(asset=>asset.status==='ready'));
window.squadSkins=Object.keys(SKIN_SIGNATURES);
const digest=bytes=>{let hash=2166136261;for(const byte of bytes)hash=Math.imul(hash^byte,16777619)>>>0;return hash;};
const changed=(a,b)=>{let n=0;for(let i=0;i<a.length;i+=4)if(Math.max(Math.abs(a[i]-b[i]),Math.abs(a[i+1]-b[i+1]),Math.abs(a[i+2]-b[i+2]))>20)n++;return n;};
window.squadDraw=({width=390,height=844,skin='default',fraction=.1,calm=false,age=1}={})=>{
 for(const canvas of canvases){canvas.style.width=width+'px';canvas.style.height=height+'px';}
 const actors=getThrowerLayout(width,height,'hard'),elapsed=SKIN_SIGNATURES[skin].period*fraction;
 const state={started:true,scene:'playing',paused:true,context:'study',mode:'open',difficulty:'hard',skin,elapsed,calmEffects:calm,screenShake:false,balance:80,overload:0,effects:{},backgrounds:{study:'classroom'},objects:actors.map(actor=>({id:'pose-'+actor.index,kind:'distraction',contentId:'streak',cut:true,removed:true,x:-10000,y:-10000,radius:1,age,launch:{throwerIndex:actor.index,windup:.22,arc:.72}}))};
 renderers.forEach(renderer=>renderer.render(state,0));
 const contexts=canvases.map(canvas=>canvas.getContext('2d')),stats=renderers.map(renderer=>renderer.getStats());
 const sample=(ctx,x,y,w,h)=>ctx.getImageData(Math.round(x),Math.round(y),Math.max(1,Math.round(w)),Math.max(1,Math.round(h))).data;
 const rows=actors.map((actor,index)=>{
  const s=actor.scale,x=actor.x-125*s,y=actor.y-330*s,w=250*s,h=334*s;
  const images=contexts.map(ctx=>sample(ctx,x,y,w,h));
  const boots=contexts.map(ctx=>[-28.5,29.5].map(center=>digest(sample(ctx,actor.x+actor.facing*center*s-6*s,actor.y-19*s,12*s,14*s))));
  const pose=getThrowerPose(actor,age),hands=contexts.map(ctx=>digest(sample(ctx,pose.handX-3*s,pose.handY-3*s,6*s,6*s)));
  return {index,changedPixels:changed(images[0],images[1]),samplePixels:images[0].length/4,boots,hands,pose,actual:stats[0].players[index],control:stats[1].players[index]};
 });
 return {skin,elapsed,fraction,age,calm,rows,stats:stats.map(s=>({players:s.playerCount,background:s.backgroundArt,reduced:s.reducedMotion,drawMs:s.drawMilliseconds}))};
};
window.squadDraw();</script>`;
const server=http.createServer((req,res)=>{const pathname=new URL(req.url,'http://127.0.0.1').pathname;if(pathname==='/fixture')return res.writeHead(200,{'Content-Type':'text/html'}).end(fixture);if(pathname==='/notification-ninja/src/__synchronized_renderer__.js')return res.writeHead(200,{'Content-Type':'text/javascript'}).end(synchronized);const file=path.resolve(repo,'.'+pathname);if(!file.startsWith(repo+path.sep))return res.writeHead(403).end();try{const bytes=fs.readFileSync(file),type={'.js':'text/javascript','.css':'text/css','.png':'image/png','.svg':'image/svg+xml','.woff2':'font/woff2'}[path.extname(file)]||'application/octet-stream';res.writeHead(200,{'Content-Type':type}).end(bytes);}catch{res.writeHead(404).end();}});
(async()=>{
 fs.mkdirSync(out,{recursive:true});await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));const origin='http://127.0.0.1:'+server.address().port;
 const browser=await playwright.chromium.launch({executablePath:process.env.NINJA_CHROMIUM||(fs.existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined),headless:true,args:['--no-sandbox']});
 const report={kind:'Native source: real painted independent actors against one-line in-memory synchronized-clock negative control',environment:'Headless Chromium, emulated canvas sizes; no physical device or teenage participant claim',cases:[],errors:[],screenshots:[]};
 try{
 const p=await browser.newPage({viewport:{width:820,height:960},deviceScaleFactor:1,reducedMotion:'no-preference'});p.on('pageerror',error=>report.errors.push(error.message));await p.route('**/*',route=>new URL(route.request().url()).origin===origin?route.continue():route.abort());await p.goto(origin+'/fixture');await p.waitForFunction(()=>window.squadReady?.());
 const skins=await p.evaluate(()=>window.squadSkins);
 for(const size of [{width:320,height:568},{width:844,height:390},{width:1280,height:720}]){
  await p.setViewportSize({width:Math.max(820,size.width*2+44),height:size.height+140});
  for(const skin of skins)for(const mode of ['live','calm','reduced']){
   await p.emulateMedia({reducedMotion:mode==='reduced'?'reduce':'no-preference'});
   for(const fraction of [.1,.32,.6]){
    const result=await p.evaluate(config=>window.squadDraw(config),{...size,skin,fraction,calm:mode==='calm'});
    assert.deepEqual(result.stats.map(s=>s.players),[3,3]);assert(result.stats.every(s=>s.background==='illustrated-dojo'));
    for(const row of result.rows){
     assert.equal(row.actual.handX,row.pose.handX);assert.equal(row.actual.handY,row.pose.handY,'Actual physical glove stays at model origin');assert(Math.abs(row.actual.groundY-row.actual.soleY)<1e-8,'Soles stay planted');assert.deepEqual(row.boots[0],row.boots[1],'Changing only the cosmetic phase never changes boot pixels');assert.equal(row.hands[0],row.hands[1],'Physical glove pixels stay identical to the synchronized control');
     if(mode==='live'){
      if(row.index===0)assert.equal(row.changedPixels,0,'The leader is bit-identical to control; room and geometry are held constant');
      else assert(row.changedPixels>=80,skin+' actor '+row.index+' must visibly differ from synchronized acting ('+row.changedPixels+' pixels)');
     }else{assert.equal(row.changedPixels,0,mode+' collapses all three cosmetic clocks into the designed still pose');assert.equal(row.actual.cosmeticTime,0);}
    }
    if(mode==='live'){assert.equal(new Set(result.rows.map(row=>row.actual.cosmeticTime)).size,3,'Three same-skin actors have independent presentation clocks');assert(new Set(result.rows.map(row=>JSON.stringify(row.actual.freeHand))).size>=2,'Distinct visible arm poses, not metadata alone');}
    report.cases.push({...size,skin,mode,fraction,changedPixels:result.rows.map(row=>row.changedPixels),sameBootPixels:true,samePhysicalGlovePixels:true});
   }
   if(mode==='live'){
    await p.evaluate(config=>window.squadDraw(config),{...size,skin,fraction:.1});const file=size.width+'-'+skin+'-independent.png';await p.screenshot({path:path.join(out,file)});report.screenshots.push(file);
   }
  }
  // Every school's charge/release/recovery remains cosmetic, including live motion.
  await p.emulateMedia({reducedMotion:'no-preference'});
  for(const skin of skins)for(const age of [.08,.19,.24,.31,.48,.6]){
   const result=await p.evaluate(config=>window.squadDraw(config),{...size,skin,fraction:.21,age});
   for(const row of result.rows){assert.equal(row.actual.handX,row.pose.handX);assert.equal(row.actual.handY,row.pose.handY);assert(Math.abs(row.actual.groundY-row.actual.soleY)<1e-8);assert.deepEqual(row.boots[0],row.boots[1]);assert.equal(row.hands[0],row.hands[1]);}
   report.cases.push({...size,skin,age,throwPhase:result.rows[0].pose.phase,sameBootPixels:true,samePhysicalGlovePixels:true});
  }
 }
 assert.deepEqual(report.errors,[]);
 }finally{await browser.close();server.closeAllConnections?.();await new Promise(resolve=>server.close(resolve));fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2)+'\n');}
 console.log(JSON.stringify({cases:report.cases.length,screenshots:report.screenshots.length,errors:report.errors,output:out}));
})().catch(error=>{console.error(error.stack);process.exitCode=1;});
