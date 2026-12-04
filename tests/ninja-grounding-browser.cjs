/* Native source-renderer fixture. No account requests, input grants or scored records. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium}=require('playwright');
const repo=path.resolve(__dirname,'..'),out=path.resolve(process.env.NINJA_GROUNDING_OUTPUT||'test-results/ninja-grounding');
const fixture=`<!doctype html><html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><base href="/notification-ninja/"><style>html,body{margin:0;background:#fff3dc}canvas{display:block;width:100vw;height:100vh}</style><canvas id="arena"></canvas><script type="module">
import {createRenderer} from '/notification-ninja/src/renderer.js';
import {getThrowerLayout,getThrowerPose} from '/notification-ninja/src/throwers.js';
const canvas=document.getElementById('arena');window.groundRenderer=createRenderer(canvas);
window.groundDraw=({world='study',difficulty='normal',skin='default',age=.6,hideActors=false}={})=>{
 const size=groundRenderer.resize(),actors=getThrowerLayout(size.width,size.height,difficulty),context=world==='master'?'study':world;
 const state={started:!hideActors,scene:'playing',paused:true,context,mode:world==='master'?'master':'open',levelIndex:world==='master'?3:0,difficulty,skin,elapsed:0,calmEffects:true,screenShake:false,balance:80,overload:0,effects:{},backgrounds:{study:'classroom',gaming:'game-room',sleep:'bedroom'},objects:actors.map(actor=>({id:'pose-'+actor.index,kind:'distraction',contentId:'streak',cut:true,removed:true,x:-10000,y:-10000,radius:1,age,launch:{throwerIndex:actor.index,windup:.22,arc:.72}}))};
 groundRenderer.render(state,0);const stats=groundRenderer.getStats(),pixels=canvas.getContext('2d');
 const digest=(x,y,w,h)=>{const a=pixels.getImageData(Math.round(x),Math.round(y),Math.max(1,Math.round(w)),Math.max(1,Math.round(h))).data;let hash=2166136261;for(const byte of a)hash=Math.imul(hash^byte,16777619)>>>0;return hash;};
 const bootPixels=actors.map(actor=>[-28.5,29.5].map(center=>digest(actor.x+actor.facing*center*actor.scale-8*actor.scale,actor.y-20*actor.scale,16*actor.scale,18*actor.scale)));
 const floorPixels=actors.map(actor=>[[-28.5*actor.facing,5.5],[29.5*actor.facing,5.5],[-32,22.5]].map(([x,y])=>Array.from(pixels.getImageData(Math.round(actor.x+x*actor.scale),Math.round(actor.y+y*actor.scale),1,1).data).slice(0,3)));
 return {stats,bootPixels,floorPixels,poses:actors.map(actor=>getThrowerPose(actor,age)),size};
};
window.groundDraw();</script></html>`;
const server=http.createServer((req,res)=>{const url=new URL(req.url,'http://localhost');if(url.pathname==='/fixture')return res.writeHead(200,{'Content-Type':'text/html'}).end(fixture);const file=path.resolve(repo,'.'+url.pathname);if(!file.startsWith(repo+path.sep))return res.writeHead(403).end();try{const data=fs.readFileSync(file),type={'.js':'text/javascript','.css':'text/css','.png':'image/png','.svg':'image/svg+xml','.woff2':'font/woff2'}[path.extname(file)]||'application/octet-stream';res.writeHead(200,{'Content-Type':type});res.end(data);}catch{return res.writeHead(404).end();}});
(async()=>{
 fs.mkdirSync(out,{recursive:true});await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch({executablePath:process.env.NINJA_CHROMIUM||(fs.existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined),args:['--no-sandbox']});
 const report={kind:'Native source renderer; immutable throwing origin; actual Canvas boot stability and visible floor contact/cast-shadow contrast',cases:[],errors:[],screenshots:[],floorContact:[]};
 try{
 const p=await browser.newPage({viewport:{width:1280,height:720},deviceScaleFactor:1,reducedMotion:'reduce'});p.on('pageerror',e=>report.errors.push(e.message));await p.goto(base+'/fixture');await p.waitForFunction(()=>window.groundRenderer&&Object.values(window.groundRenderer.getStats().roomAssets).every(a=>a.status==='ready'));await p.evaluate(()=>document.fonts.ready);
 for(const size of [{width:320,height:568},{width:390,height:844},{width:844,height:390},{width:1280,height:720}]){
  await p.setViewportSize(size);
  for(const world of ['study','gaming','sleep','master'])for(const difficulty of ['easy','normal','hard'])for(const skin of ['default','lotus','grandmaster']){
   let bootPixels;
   for(const age of [.03,.12,.19,.24,.31,.44,.60]){
    const result=await p.evaluate(config=>groundDraw(config),{world,difficulty,skin,age});
    const expected=difficulty==='hard'?3:difficulty==='normal'?2:1;assert.equal(result.stats.playerCount,expected);assert.equal(result.stats.backgroundArt,'illustrated-dojo');
    for(let i=0;i<result.stats.players.length;i++){
     const a=result.stats.players[i],pose=result.poses[i];assert(Math.abs(a.groundY-a.soleY)<1e-8,'Sole meets fixed contact floor');assert(Math.abs(a.handX-pose.handX)<1e-8);assert(Math.abs(a.handY-pose.handY)<1e-8,'The glove remains the actual physics origin');assert(a.groundY<size.height);
    }
    if(bootPixels)assert.deepEqual(result.bootPixels,bootPixels,'Native boot pixels remain planted across throwing phases');else bootPixels=result.bootPixels;
    report.cases.push({width:size.width,height:size.height,world,difficulty,skin,age,players:result.stats.playerCount,phase:result.stats.throwPose,drawMs:result.stats.drawMilliseconds,groundContact:true,unchangedHand:true});
   }
   if(skin==='default'){
    const config={world,difficulty,skin,age:.31},withActors=await p.evaluate(config=>groundDraw(config),config);const file=`${size.width}-${world}${difficulty==='normal'?'':'-'+difficulty}.png`;await p.screenshot({path:path.join(out,file)});report.screenshots.push(file);
    const roomOnly=await p.evaluate(config=>groundDraw({...config,hideActors:true}),config);
    const darkness=withActors.floorPixels.map((samples,i)=>samples.map((rgb,j)=>roomOnly.floorPixels[i][j].reduce((sum,value,k)=>sum+value-rgb[k],0)));
    for(const samples of darkness){assert(samples[0]>4&&samples[1]>4,'Both soles visibly darken the room floor outside their outline');assert(samples[2]>4,'The body casts a visible directional shadow onto the room floor');}
    report.floorContact.push({width:size.width,height:size.height,world,difficulty,darkness});
   }
  }
 }
 assert.deepEqual(report.errors,[]);await p.close();
 }finally{await browser.close();server.closeAllConnections?.();await new Promise(r=>server.close(r));fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2));}
 console.log(JSON.stringify({cases:report.cases.length,screenshots:report.screenshots.length,errors:report.errors,output:out}));
})().catch(e=>{console.error(e.stack);process.exitCode=1;});
