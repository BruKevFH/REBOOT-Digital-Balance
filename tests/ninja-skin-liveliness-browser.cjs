/* Native source fixture: rendered pixels, never catalog data, prove skin acting. */
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const {existsSync}=require('node:fs');
const path=require('node:path');
const http=require('node:http');
const os=require('node:os');
const {chromium}=require('playwright');
const repo=path.resolve(__dirname,'..');
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.svg':'image/svg+xml','.woff2':'font/woff2'};
const fixture=`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><base href="/notification-ninja/"><link rel="stylesheet" href="/notification-ninja/dressing-room.css"><link rel="stylesheet" href="/notification-ninja/skin-motion.css"><style>
*{box-sizing:border-box}html,body{margin:0;background:#f8ecd5;color:#092b35;font:14px system-ui}main{width:1280px;padding:24px}.sheet{display:grid;grid-template-columns:repeat(4,1fr);gap:12px;padding:12px;background:#d9d4bb}.sheet article{background:#fff4df;display:flex;flex-direction:column;align-items:center;overflow:hidden}.sheet h2{margin:10px;font-size:15px}.portrait-grid .dressing-room-miniature{display:block;width:180px;height:200px;filter:none}.portrait-grid .player-ninja-avatar{display:block;width:180px;height:200px}.native .portrait-grid .dressing-room-miniature,.native .portrait-grid .player-ninja-avatar{width:75px;height:82px}.arena-grid canvas{display:block;width:296px;height:420px}.sheet p{font-size:11px;margin:6px;color:#365b51}.section-label{font-size:18px;margin:14px 0 10px}
</style></head><body><main><h1 class="section-label">Original skin acting · SVG collection portraits</h1><section class="sheet portrait-grid" id="portraits"></section><h1 class="section-label">Original skin acting · native Canvas arena</h1><section class="sheet arena-grid" id="arenas"></section></main><script type="module">
import {SKINS} from '/notification-ninja/src/skin-catalog.js';
import {createRenderer,playerPortrait} from '/notification-ninja/src/renderer.js';
import {getThrowerLayout} from '/notification-ninja/src/throwers.js';
const portraits=document.getElementById('portraits'),arenas=document.getElementById('arenas');
portraits.innerHTML=SKINS.map(skin=>'<article data-portrait="'+skin.id+'"><h2>'+skin.name+'</h2>'+'<span class="dressing-room-miniature">'+playerPortrait(skin.id)+'</span></article>').join('');
arenas.innerHTML=SKINS.map(skin=>'<article data-arena="'+skin.id+'"><h2>'+skin.name+'</h2><canvas></canvas><p>Real arena · planted feet · shared throw hand</p></article>').join('');
const entries=SKINS.map(skin=>{const canvas=document.querySelector('[data-arena="'+skin.id+'"] canvas');return {id:skin.id,canvas,renderer:createRenderer(canvas)};});
const maxDelta=(a,b,i)=>Math.max(Math.abs(a[i]-b[i]),Math.abs(a[i+1]-b[i+1]),Math.abs(a[i+2]-b[i+2]),Math.abs(a[i+3]-b[i+3]));
function changed(a,b){let pixels=0;for(let i=0;i<a.length;i+=4)if(maxDelta(a,b,i)>20)pixels++;return pixels;}
function digest(bytes){let hash=2166136261;for(const byte of bytes)hash=Math.imul(hash^byte,16777619)>>>0;return hash;}
window.skinPixelReady=()=>entries.every(entry=>Object.values(entry.renderer.getStats().roomAssets).every(asset=>asset.status==='ready'));
window.skinPixelIds=SKINS.map(skin=>skin.id);
window.skinPixelRender=(time,{calm=false,remember=false}={})=>{
 document.body.classList.toggle('calm-view',calm);
 return entries.map(entry=>{
  const state={started:true,scene:'playing',paused:true,context:'study',mode:'open',difficulty:'easy',skin:entry.id,elapsed:time,calmEffects:calm,screenShake:false,balance:80,overload:0,effects:{},backgrounds:{study:'classroom'},objects:[]};
  // Pin the renderer/background clock. Only the character's simulation time advances.
  entry.renderer.render(state,0);
  const ctx=entry.canvas.getContext('2d'),size=entry.renderer.getSize(),actor=getThrowerLayout(size.width,size.height,'easy')[0],s=actor.scale;
  const crop={x:Math.floor(actor.x-160*s),y:Math.floor(actor.y-335*s),width:Math.ceil(320*s),height:Math.ceil(342*s)};
  const bytes=ctx.getImageData(crop.x,crop.y,crop.width,crop.height).data;
  const stats=entry.renderer.getStats(),player=stats.players[0];
  const bootPixels=[-28.5,29.5].map(center=>digest(ctx.getImageData(Math.round(actor.x+center*s-8*s),Math.round(actor.y-20*s),Math.round(16*s),Math.round(18*s)).data));
  const result={id:entry.id,changed:entry.before?changed(entry.before,bytes):0,samplePixels:bytes.length/4,bootPixels,hand:{x:player.handX,y:player.handY},groundY:player.groundY,soleY:player.soleY,players:stats.playerCount,background:stats.backgroundArt,worldStage:stats.worldStage,calm:stats.calmEffects};
  if(remember)entry.before=new Uint8ClampedArray(bytes);
  return result;
 });
};
window.skinPixelAnimations=async time=>{const animations=document.getAnimations();for(const animation of animations){animation.pause();animation.currentTime=time*1000;}await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));return animations.length;};
window.skinPixelDiff=async({first,second})=>{
 const decode=async encoded=>{const image=new Image();image.src='data:image/png;base64,'+encoded;await image.decode();const canvas=document.createElement('canvas');canvas.width=image.naturalWidth;canvas.height=image.naturalHeight;const ctx=canvas.getContext('2d');ctx.drawImage(image,0,0);return {width:canvas.width,height:canvas.height,bytes:ctx.getImageData(0,0,canvas.width,canvas.height).data};};
 const [a,b]=await Promise.all([decode(first),decode(second)]);if(a.width!==b.width||a.height!==b.height)throw new Error('Compared frames changed size');const region=(x,y,w,h)=>{let pixels=0;for(let row=y;row<y+h;row++)for(let col=x;col<x+w;col++)if(maxDelta(a.bytes,b.bytes,(row*a.width+col)*4)>20)pixels++;return pixels;};return {changed:changed(a.bytes,b.bytes),samplePixels:a.width*a.height,bootChanges:a.width>=180?region(61,180,12,6)+region(111,180,10,6):null,throwHandChanges:a.width>=180?region(138,111,7,7):null};
};
window.skinPixelRender(0,{remember:true});
</script></body></html>`;
(async()=>{
 const {SKIN_SIGNATURES,signatureFrame}=await import('../notification-ninja/src/skin-signatures.js');
 const output=await fs.mkdtemp(path.join(os.tmpdir(),'ninja-skin-liveliness-'));
 const server=http.createServer(async(req,res)=>{try{const pathname=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname);if(pathname==='/__liveliness__'){res.writeHead(200,{'Content-Type':'text/html'}).end(fixture);return;}const file=path.resolve(repo,'.'+pathname);if(!file.startsWith(repo+path.sep)){res.writeHead(403).end();return;}const data=await fs.readFile(file);res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream'}).end(data);}catch{res.writeHead(404).end();}});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const origin='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch({executablePath:process.env.NINJA_CHROMIUM||process.env.CHROMIUM_PATH||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined),headless:true,args:['--no-sandbox']});
 const errors=[],results=[];
 try{
  const context=await browser.newContext({viewport:{width:1280,height:1000},deviceScaleFactor:1,reducedMotion:'no-preference'});
  await context.route('**/*',route=>route.request().url().startsWith(origin+'/')?route.continue():route.abort());
  const page=await context.newPage();page.on('pageerror',error=>errors.push(String(error)));
  await page.goto(origin+'/__liveliness__');await page.waitForFunction(()=>window.skinPixelReady?.());await page.evaluate(()=>document.fonts.ready);
  const ids=await page.evaluate(()=>window.skinPixelIds);assert.equal(ids.length,12);
  const signatureTimelineRows=[],jointContinuityRows=[];
  for(const setting of [{name:'live',calm:false,reduced:false},{name:'calm',calm:true,reduced:false},{name:'reduced-motion',calm:false,reduced:true}]){
   await page.emulateMedia({reducedMotion:setting.reduced?'reduce':'no-preference'});
   const firstCanvas=await page.evaluate(config=>window.skinPixelRender(0,{...config,remember:true}),{calm:setting.calm});
   const animationCount=await page.evaluate(()=>window.skinPixelAnimations(0));
   if(setting.name==='live')assert(animationCount>=12,'Every collection portrait has running authored acting');else assert.equal(animationCount,0,'Comfort settings disable every CSS animation');
   const supportArmNames=await page.locator('#portraits .player-ninja-avatar').evaluateAll(nodes=>nodes.map(node=>({id:node.dataset.playerSkin,signature:node.dataset.skinSignature,parts:node.querySelectorAll('.player-avatar-signature-piece').length,joints:[...node.querySelectorAll('.player-avatar-signature-arm')].map(joint=>getComputedStyle(joint).animationName),props:[...node.querySelectorAll('.player-avatar-signature-piece')].map(piece=>getComputedStyle(piece).animationName)})));
   if(setting.name==='live'){
    assert.equal(new Set(supportArmNames.map(row=>row.signature)).size,12,'Every actual portrait stages a distinct weapon or spell');
    assert(supportArmNames.every(row=>row.parts>0&&row.joints.length===3&&[...row.joints,...row.props].every(name=>name==='skin-signature-'+row.id)),'Three free-arm joints and every prop share their own skin action timeline');
   }
   const portraitBefore=new Map();for(const id of ids)portraitBefore.set(id,await page.locator('[data-portrait="'+id+'"] svg').screenshot());
   if(setting.name==='live'){await page.locator('#portraits').screenshot({path:path.join(output,'portraits-before.png')});await page.locator('#arenas').screenshot({path:path.join(output,'arena-before.png')});}
   const secondCanvas=await page.evaluate(config=>window.skinPixelRender(1.15,config),{calm:setting.calm});
   await page.evaluate(()=>window.skinPixelAnimations(1.15));
   const rows=[];
   for(let index=0;index<ids.length;index++){
    const id=ids[index],portraitAfter=await page.locator('[data-portrait="'+id+'"] svg').screenshot();
    const svg=await page.evaluate(config=>window.skinPixelDiff(config),{first:portraitBefore.get(id).toString('base64'),second:portraitAfter.toString('base64')});
    const before=firstCanvas[index],canvas=secondCanvas[index];
    assert.equal(canvas.background,'illustrated-dojo');assert.equal(canvas.players,1);assert.equal(canvas.worldStage,0);assert.deepEqual(canvas.hand,before.hand,id+' keeps the shared physical throw hand');assert.deepEqual(canvas.bootPixels,before.bootPixels,id+' boot pixels remain planted');assert(Math.abs(canvas.groundY-canvas.soleY)<1e-8,id+' sole meets floor');
    assert.equal(svg.bootChanges,0,id+' collection portrait boots remain planted');assert.equal(svg.throwHandChanges,0,id+' collection portrait throwing hand stays fixed');
    if(setting.name==='live'){assert(svg.changed>=120,id+' SVG must visibly act ('+svg.changed+' changed pixels)');assert(canvas.changed>=1000,id+' real Canvas ninja must visibly act ('+canvas.changed+' changed pixels)');}
    else{assert.equal(svg.changed,0,id+' SVG freezes with '+setting.name);assert.equal(canvas.changed,0,id+' Canvas freezes with '+setting.name);}
    rows.push({id,svgChangedPixels:svg.changed,svgSamplePixels:svg.samplePixels,arenaChangedPixels:canvas.changed,arenaSamplePixels:canvas.samplePixels,groundContact:true,unchangedHand:true,unchangedBootPixels:true,svgBootChanges:svg.bootChanges,svgThrowHandChanges:svg.throwHandChanges});
   }
   if(setting.name==='live'){await page.locator('#portraits').screenshot({path:path.join(output,'portraits-after.png')});await page.locator('#arenas').screenshot({path:path.join(output,'arena-after.png')});}
   results.push({setting:setting.name,animationCount,supportArmNames,frames:[0,1.15],rows});
  }
  // Compare real browser keyframes and matrices with the Canvas choreography at
  // every authored contact. A renamed animation or mismatched prop cannot pass.
  await page.emulateMedia({reducedMotion:'no-preference'});await page.evaluate(()=>window.skinPixelRender(0,{calm:false}));
  const matrix=({x,y,angle=0,sx=1,sy=1})=>{const a=angle*Math.PI/180;return [Math.cos(a)*sx,Math.sin(a)*sx,-Math.sin(a)*sy,Math.cos(a)*sy,x,y];};
  const segment=(start,end)=>({x:start.x,y:start.y,angle:Math.atan2(end.y-start.y,end.x-start.x)*180/Math.PI,sx:Math.hypot(end.x-start.x,end.y-start.y)/40,sy:1});
  for(const id of ids){
   const definition=SKIN_SIGNATURES[id];
   for(const [index,beat] of definition.beats.entries()){
    const time=definition.period*beat,frame=signatureFrame(id,{time}),expected=new Map([
     [id+'-free-arm-upper',matrix(segment({x:-36,y:-153},frame.elbow))],
     [id+'-free-arm-forearm',matrix(segment(frame.elbow,frame.hand))],
     [id+'-free-arm-glove',matrix(frame.hand)],
     ...frame.parts.map(part=>[part.id,matrix({...part.frame,x:part.frame.x+(part.hand?frame.hand.x:0),y:part.frame.y+(part.hand?frame.hand.y:0)})])
    ]);
    const actual=await page.locator('[data-portrait="'+id+'"] svg').evaluate(async(svg,{time})=>{
     const nodes=[...svg.querySelectorAll('.player-avatar-signature-arm,.player-avatar-signature-piece')];
     for(const node of nodes)for(const animation of node.getAnimations()){animation.pause();animation.currentTime=time*1000;}
     await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
     return nodes.map(node=>{const animation=node.getAnimations()[0],m=new DOMMatrixReadOnly(getComputedStyle(node).transform);return {id:node.dataset.signaturePiece,matrix:[m.a,m.b,m.c,m.d,m.e,m.f],offsets:animation.effect.getKeyframes().map(keyframe=>keyframe.offset),duration:animation.effect.getTiming().duration,currentTime:animation.currentTime};});
    },{time});
    assert.equal(actual.length,expected.size,id+' renders every authored joint and prop');
    for(const piece of actual){
     assert.equal(piece.offsets.length,definition.beats.length,id+' exact eight authored timestamps');
     piece.offsets.forEach((offset,n)=>assert(Math.abs(offset-definition.beats[n])<1e-10,id+' browser keyframes follow the actual per-skin beats'));
     assert.equal(piece.duration,definition.period*1000);assert(Math.abs(piece.currentTime-time*1000)<1e-6,id+' joints and props share exact animation time');
     const target=expected.get(piece.id);assert(target,id+' unexpected signature piece '+piece.id);
     piece.matrix.forEach((value,n)=>assert(Math.abs(value-target[n])<.005,id+' '+piece.id+' matrix component '+n+' matches Canvas at beat '+index+' ('+value+' vs '+target[n]+')'));
    }
    signatureTimelineRows.push({id,beat:index,fraction:beat,time,joints:3,props:definition.parts.length,matchingMatrices:actual.length});
   }
   for(let beat=0;beat<definition.beats.length-1;beat++)for(const progress of [.25,.5,.75]){
    const fraction=definition.beats[beat]+(definition.beats[beat+1]-definition.beats[beat])*progress,time=definition.period*fraction;
    const actual=await page.locator('[data-portrait="'+id+'"] svg').evaluate(async(svg,time)=>{
     for(const node of svg.querySelectorAll('.player-avatar-signature-arm'))for(const animation of node.getAnimations()){animation.pause();animation.currentTime=time*1000;}
     await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
     const transform=part=>new DOMMatrixReadOnly(getComputedStyle(svg.querySelector('[data-signature-piece$="-free-arm-'+part+'"]')).transform),upper=transform('upper'),forearm=transform('forearm'),glove=transform('glove');
     return {elbowError:Math.hypot(upper.e+40*upper.a-forearm.e,upper.f+40*upper.b-forearm.f),wristError:Math.hypot(forearm.e+40*forearm.a-glove.e,forearm.f+40*forearm.b-glove.f)};
    },time);
    // Rotation/scale interpolation may move a segment's centerline a little,
    // while its 25-unit outline must still cover the adjoining elbow.
    assert(actual.elbowError<=8,id+' upper arm stays attached between authored beats ('+actual.elbowError+' units at '+fraction+')');
    assert(actual.wristError<.005,id+' forearm remains exactly anchored to the free glove');
    jointContinuityRows.push({id,beat,progress,fraction,time,...actual});
   }
  }
  await page.emulateMedia({reducedMotion:'no-preference'});await page.evaluate(()=>{window.skinPixelRender(0,{calm:false});document.body.classList.add('native');});await page.evaluate(()=>window.skinPixelAnimations(0));
  const nativeBefore=new Map();for(const id of ids)nativeBefore.set(id,await page.locator('[data-portrait="'+id+'"] svg').screenshot());
  await page.locator('#portraits').screenshot({path:path.join(output,'portraits-native-before.png')});await page.evaluate(()=>window.skinPixelAnimations(1.15));
  const nativePortraitRows=[];for(const id of ids){const after=await page.locator('[data-portrait="'+id+'"] svg').screenshot();const diff=await page.evaluate(config=>window.skinPixelDiff(config),{first:nativeBefore.get(id).toString('base64'),second:after.toString('base64')});assert.equal(diff.samplePixels,75*82);assert(diff.changed>=40,id+' production-sized 75×82 portrait must visibly act ('+diff.changed+' changed pixels)');nativePortraitRows.push({id,width:75,height:82,changedPixels:diff.changed,changedRatio:diff.changed/diff.samplePixels});}
  await page.locator('#portraits').screenshot({path:path.join(output,'portraits-native-after.png')});
  assert.deepEqual(errors,[]);
  const report={kind:'Native source; matching real SVG and Canvas pixel frames; production wardrobe CSS; fixed background clock; no accounts or scored records',physicalDeviceTest:false,teenageParticipants:0,states:results.length,renderedOutfits:ids.length,errors,results,signatureTimelineRows,jointContinuityRows,nativePortraitRows};
  await fs.writeFile(path.join(output,'report.json'),JSON.stringify(report,null,2));
  console.log(JSON.stringify({ok:true,outfits:ids.length,states:results.length,output,livePixelChanges:results[0].rows.map(row=>({id:row.id,svg:row.svgChangedPixels,arena:row.arenaChangedPixels})),nativePortraitChanges:nativePortraitRows.map(row=>({id:row.id,pixels:row.changedPixels}))}));
 }finally{await browser.close();server.closeAllConnections?.();await new Promise(resolve=>server.close(resolve));}
})().catch(error=>{console.error(error.stack);process.exitCode=1;});
