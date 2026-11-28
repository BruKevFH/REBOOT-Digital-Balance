const fs=require('node:fs');
const path=require('node:path');
const http=require('node:http');
const os=require('node:os');
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {buildSync}=require('esbuild');
const root=path.resolve(__dirname,'../notification-ninja'),temp=fs.mkdtempSync(path.join(os.tmpdir(),'ninja-narration-fixture-'));
const output=path.resolve(process.env.NINJA_TEST_OUTPUT||'/tmp/ninja-narration-browser');fs.mkdirSync(output,{recursive:true});
buildSync({entryPoints:[path.join(root,'src/ninja-intro.js')],bundle:true,format:'esm',target:['es2022'],outfile:path.join(temp,'intro.js'),logLevel:'silent'});
const html=`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/intro-experience.css"></head><body><button id="outside">Outside</button><div id="intro"></div><button id="choice">Choose time</button><script type="module">import {createNinjaIntro} from '/intro.js';window.openStory=language=>{window.story?.destroy();window.story=createNinjaIntro({container:document.querySelector('#intro'),storage:null,language,audioPrefs:()=>({muted:false,effectsVolume:.4,calmEffects:false})});window.story.show({force:true});};window.fixtureReady=true;</script></body></html>`;
const server=http.createServer((req,res)=>{
 const u=new URL(req.url,'http://localhost');let file;if(u.pathname==='/'){res.writeHead(200,{'Content-Type':'text/html'});res.end(html);return;}
 if(u.pathname==='/intro.js')file=path.join(temp,'intro.js');else{file=path.resolve(root,'.'+decodeURIComponent(u.pathname));if(!file.startsWith(root+path.sep)){res.writeHead(404);res.end();return;}}
 if(!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);res.end();return;}
 const type={'.js':'text/javascript','.css':'text/css','.png':'image/png','.mp3':'audio/mpeg','.svg':'image/svg+xml'}[path.extname(file)]||'application/octet-stream';res.writeHead(200,{'Content-Type':type});fs.createReadStream(file).pipe(res);
});
(async()=>{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));let browser;const report={kind:'Native local MP3 decoding and character narration controls',audio:[],issues:[]};
 try{
  browser=await chromium.launch({headless:true,executablePath:process.env.NINJA_CHROMIUM||(fs.existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined),args:['--no-sandbox','--autoplay-policy=no-user-gesture-required']});
  const page=await browser.newPage({viewport:{width:768,height:960}});page.on('pageerror',e=>report.issues.push(e.message));await page.goto(`http://127.0.0.1:${server.address().port}/`);await page.waitForFunction(()=>window.fixtureReady);
  report.audio=await page.evaluate(async()=>Promise.all(['de','en'].flatMap(language=>['arrival','focus','play','rest'].map(async step=>{
   const audio=new Audio(`/assets/narration/ninja-${language}-${step}.mp3`);audio.volume=0;audio.playbackRate=4;
   await new Promise((resolve,reject)=>{audio.onloadedmetadata=resolve;audio.onerror=()=>reject(Error('Could not decode '+audio.src));audio.load();});
   const duration=audio.duration;await audio.play();await new Promise((resolve,reject)=>{audio.onended=resolve;audio.onerror=reject;});
   return {language,step,duration,ended:audio.ended};
  }))));
  assert.equal(report.audio.length,8);for(const clip of report.audio){assert(clip.ended);assert(clip.duration>1&&clip.duration<({arrival:4,focus:5,play:5,rest:6}[clip.step]-.1),'Audio must fit its scene with a margin: '+JSON.stringify(clip));}
  for(const language of ['de','en']){
   await page.evaluate(language=>window.openStory(language),language);await page.locator('[data-intro-action=voice]').click();await page.waitForFunction(()=>window.story.getState().narration.status==='playing');
   const playing=await page.evaluate(()=>window.story.getState());assert(playing.voiceOn);assert.equal(playing.narration.kind,'prerendered-character-audio');assert(playing.narration.clip.includes('ninja-'+language+'-arrival'));
   await page.evaluate(()=>{story.pause();document.documentElement.dataset.ninjaSessionBudgetBlocked='true';document.querySelector('#intro').inert=true;document.querySelector('#choice').inert=false;document.querySelector('#choice').focus();});
   await page.keyboard.press('Escape');assert.equal(await page.evaluate(()=>story.getState().active),true,'Budget Escape must not skip the intro underneath');assert.equal(await page.evaluate(()=>story.resume()),false,'Budget blocks animation and audio resume');assert.equal(await page.evaluate(()=>story.getState().narration.active),false);
   await page.evaluate(()=>{document.querySelector('#intro').inert=false;document.dispatchEvent(new Event('visibilitychange'));});await page.keyboard.press('Escape');assert.equal(await page.evaluate(()=>story.getState().active),true,'Marker also protects the intro when inert is absent');
   await page.evaluate(()=>{delete document.documentElement.dataset.ninjaSessionBudgetBlocked;story.resume();});await page.waitForFunction(()=>window.story.getState().narration.status==='playing');await page.screenshot({path:path.join(output,'ninja-voice-'+language+'.png')});
   await page.keyboard.press('Escape');assert.equal(await page.evaluate(()=>story.getState().active),false);assert.equal(await page.evaluate(()=>story.getState().narration.active),false);
  }
  assert.deepEqual(report.issues,[]);report.ok=true;
 }finally{await browser?.close();await new Promise(resolve=>server.close(resolve));fs.rmSync(temp,{recursive:true,force:true});fs.writeFileSync(path.join(output,'report.json'),JSON.stringify(report,null,2)+'\n');}
 console.log(JSON.stringify(report,null,2));
})().catch(e=>{console.error(e.stack);process.exitCode=1;});
