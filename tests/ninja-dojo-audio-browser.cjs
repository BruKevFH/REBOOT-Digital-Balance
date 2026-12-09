// Real built-app controls + real Chromium AudioContext/AnalyserNode. No profile
// grants, private credentials, provider calls, sample downloads or audio mocks.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
let playwright;try{playwright=require('playwright');}catch(error){if(!process.env.PLAYWRIGHT_MODULE_PATH)throw error;playwright=require(process.env.PLAYWRIGHT_MODULE_PATH);}
const {chooseSessionBudget}=require('../scripts/ninja_browser_session.cjs');
const repo=path.resolve(__dirname,'..'),webRoot=path.resolve(process.env.NINJA_AUDIO_WEB_ROOT||path.join(repo,'notification-ninja'));
const output=path.resolve(process.env.NINJA_TEST_OUTPUT||'/tmp/ninja-dojo-audio-browser');
const snapshot=p=>p.evaluate(()=>window.__NOTIFICATION_NINJA__?.getSnapshot());
const frames=p=>p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
function annotateFailure(title,error,details){
 if(!process.env.GITHUB_ACTIONS)return;
 const message=(error?.stack||String(error))+(details?'\n'+JSON.stringify(details,null,2):'');
 const escaped=message.replace(/%/g,'%25').replace(/\r/g,'%0D').replace(/\n/g,'%0A');
 console.error('::error title='+title+'::'+escaped);
}
function installAudioMeter(){
 const Original=window.AudioContext||window.webkitAudioContext,connect=AudioNode.prototype.connect,contexts=new Map(),wired=new WeakSet();
 const state={created:0,connectedOutputs:0};let captureRequest=0;
 const captureProcessor=`class DojoPcmCapture extends AudioWorkletProcessor{
  constructor(){super();this.armed=false;this.port.onmessage=event=>{
   const message=event.data;
   if(message.type==='arm'){
    this.armed=true;this.frames=0;this.samples=0;this.energy=0;this.peak=0;this.maxRms=0;this.nonfinite=0;this.stopAt=null;
    this.port.postMessage({id:message.id,type:'armed',audioFrame:currentFrame});
   }else if(message.type==='stop'){
    this.stopAt=this.frames+message.afterFrames;this.stopId=message.id;
   }
  };}
  process(inputs){
   if(!this.armed)return true;
   const channels=inputs[0]||[],frames=channels[0]?.length||128;let blockEnergy=0,blockSamples=0;
   for(const channel of channels)for(const value of channel){
    if(!Number.isFinite(value))this.nonfinite++;
    else{this.peak=Math.max(this.peak,Math.abs(value));blockEnergy+=value*value;}
    blockSamples++;
   }
   this.frames+=frames;this.samples+=blockSamples;this.energy+=blockEnergy;
   this.maxRms=Math.max(this.maxRms,Math.sqrt(blockEnergy/(blockSamples||frames)));
   if(this.stopAt!==null&&this.frames>=this.stopAt){
    this.armed=false;this.port.postMessage({id:this.stopId,type:'stopped',frames:this.frames,samples:this.samples,
     rms:Math.sqrt(this.energy/(this.samples||1)),peak:this.peak,maxRms:this.maxRms,nonfinite:this.nonfinite,durationSeconds:this.frames/sampleRate});
   }
   return true;
  }
 }registerProcessor('dojo-pcm-capture',DojoPcmCapture);`;
 async function captureNode(context,record){
  if(!record.captureReady)record.captureReady=(async()=>{
   const url=URL.createObjectURL(new Blob([captureProcessor],{type:'text/javascript'}));
   try{await context.audioWorklet.addModule(url);}finally{URL.revokeObjectURL(url);}
   const node=new AudioWorkletNode(context,'dojo-pcm-capture',{numberOfInputs:1,numberOfOutputs:1,outputChannelCount:[1]});
   record.captureResponses=new Map();node.port.onmessage=event=>{
    const pending=record.captureResponses.get(event.data.id);if(!pending)return;
    record.captureResponses.delete(event.data.id);clearTimeout(pending.timer);pending.resolve(event.data);
   };
   // This branch is pulled by the same zero-gain sink as the steady analyser.
   // The worklet emits zeros and measures every input render quantum.
   connect.call(record.analyser,node);connect.call(node,record.silence);record.captureNode=node;return node;
  })();
  return record.captureReady;
 }
 async function captureMessage(type,afterMilliseconds=0){
  const [context,record]=[...contexts.entries()].at(-1)||[];
  if(!context||context.state!=='running')throw Error('Native PCM capture requires the already-running audio context');
  const node=await captureNode(context,record),id=++captureRequest;
  return new Promise((resolve,reject)=>{
   const timer=setTimeout(()=>{record.captureResponses.delete(id);reject(Error('Native PCM capture did not acknowledge '+type));},5000);
   record.captureResponses.set(id,{resolve,reject,timer});node.port.postMessage({id,type,afterFrames:Math.ceil(context.sampleRate*afterMilliseconds/1000)});
  });
 }
 function disposeCapture(record){
  for(const pending of record.captureResponses?.values()||[]){clearTimeout(pending.timer);pending.reject(Error('Native PCM capture context closed'));}
  record.captureResponses?.clear();record.captureNode?.disconnect();record.captureNode?.port.close();
 }
 // The original output remains untouched. A parallel analyser branch ends in a
 // zero-gain sink, so observation never doubles the audible signal.
 AudioNode.prototype.connect=function(destination,...args){
  const result=connect.call(this,destination,...args),record=contexts.get(this.context);
  if(record&&destination===this.context.destination&&!wired.has(this)){
   wired.add(this);connect.call(this,record.analyser);state.connectedOutputs++;
  }
  return result;
 };
 if(Original){
  const Wrapped=new Proxy(Original,{construct(target,args){
   const context=Reflect.construct(target,args),analyser=context.createAnalyser(),silence=context.createGain();
   analyser.fftSize=2048;analyser.smoothingTimeConstant=0;silence.gain.value=0;
   connect.call(analyser,silence);connect.call(silence,context.destination);
   const record={analyser,silence,data:new Float32Array(analyser.fftSize)};contexts.set(context,record);
   context.addEventListener('statechange',()=>{if(context.state==='closed')disposeCapture(record);});
   state.created++;return context;
  }});
  window.AudioContext=Wrapped;if(window.webkitAudioContext)window.webkitAudioContext=Wrapped;
 }
 window.__dojoAudioMeter={
  armCapture:()=>captureMessage('arm'),
  async stopCapture(milliseconds=180){const capture=await captureMessage('stop',milliseconds);return {...capture,maxPeak:capture.peak,created:state.created,states:[...contexts.keys()].map(context=>context.state),meter:'native-audio-worklet'};},
  async suspend(){for(const context of contexts.keys())await context.suspend();return [...contexts.keys()].map(context=>context.state);},read(){
  let peak=0,sum=0,count=0;
  for(const [context,record] of contexts){
   if(context.state!=='running')continue;
   record.analyser.getFloatTimeDomainData(record.data);
   for(const sample of record.data){peak=Math.max(peak,Math.abs(sample));sum+=sample*sample;count++;}
  }
  return {...state,rms:count?Math.sqrt(sum/count):0,peak,states:[...contexts.keys()].map(context=>context.state)};
 }};
}
async function levels(p,milliseconds=1200){
 return p.evaluate(async duration=>{
  const values=[],end=performance.now()+duration;
  while(performance.now()<end){values.push(window.__dojoAudioMeter.read());await new Promise(resolve=>setTimeout(resolve,35));}
  return {samples:values.length,maxRms:Math.max(...values.map(v=>v.rms)),maxPeak:Math.max(...values.map(v=>v.peak)),created:values.at(-1)?.created||0,states:values.at(-1)?.states||[]};
 },milliseconds);
}
async function dismiss(p){
 await chooseSessionBudget(p);
 for(let n=0;n<32;n++){
  await frames(p);const current=await snapshot(p);
  if(current.experience?.intro?.active){await p.locator('[data-intro-action=skip]').click();continue;}
  if(current.mentor.open){await p.locator('#mentor-next').click();continue;}
  return;
 }
 throw Error('Native intro or mentor did not close');
}
async function click(p,selector){const control=p.locator(selector).filter({visible:true}).last();await control.scrollIntoViewIfNeeded();await control.click();}
async function range(p,field,value){
 const control=p.locator('[data-setting-range="'+field+'"]');await control.focus();await control.press('Home');
 for(let n=0;n<value;n++)await control.press('ArrowRight');
 await control.press('Tab');assert.equal(Number(await control.inputValue()),value);
}
async function exerciseQuickstart(p,entry){
 for(let moves=0;moves<16;moves++){
  const lesson=(await snapshot(p)).experience.quickstart;
  if(!lesson?.active)return;
  if(lesson.finished){await click(p,'[data-quickstart-finish]');return;}
  assert.equal(lesson.blocked,false);assert.equal(lesson.paused,false);
  if(lesson.phase==='ready'){
   const beforeCue=(await snapshot(p)).audio;
   await p.evaluate(()=>window.__dojoAudioMeter.armCapture());
   await click(p,lesson.stepId==='keep'?'[data-quickstart-keep]':'[data-quickstart-cut]');
   const cue=await p.evaluate(()=>window.__dojoAudioMeter.stopCapture(180)),audio=(await snapshot(p)).audio;
   assert(cue.frames>0&&cue.samples>0,'The audio-thread capture contains actual native render frames');assert.equal(cue.nonfinite,0);
   assert(cue.maxRms>1e-5&&cue.maxPeak>1e-4,'Each real lesson action produces its native contact or keep cue');
   if(lesson.stepId==='keep')assert.equal(audio.lastEvent,'useful-passed','The keep decision emits its specific feedback');
   else assert.equal(audio.impactSounds,beforeCue.impactSounds+1,'Each accepted lesson cut emits one physical contact cue');
   assert.equal(audio.musicVoices,0,'The lesson has gameplay cues with its background score paused');assert.equal(audio.musicGain,0);assert.equal(audio.playing,false);
   entry.probes.push({label:'quickstart-'+lesson.stepId+'-native-cue',...cue});
   continue;
  }
  await p.waitForFunction(previous=>{const next=window.__NOTIFICATION_NINJA__.getSnapshot().experience.quickstart;return !next?.active||next.finished||next.stepId!==previous.stepId||next.phase!==previous.phase;},{stepId:lesson.stepId,phase:lesson.phase});
 }
 throw Error('The native lesson did not finish through its visible alternatives');
}
async function readyMenu(p,ui){await p.waitForFunction(ui=>window.__NOTIFICATION_NINJA__?.getSnapshot().ui===ui,ui);await dismiss(p);await p.waitForFunction(()=>window.__NOTIFICATION_NINJA__.getSnapshot().audio.playing===true);}
async function silent(p,label){
 await p.waitForFunction(()=>{const a=window.__NOTIFICATION_NINJA__.getSnapshot().audio;return !a.playing&&a.activeVoices===0;});
 await p.waitForTimeout(140);const sample=await levels(p,250);
 assert(sample.maxPeak<1e-6,label+': native output must actually be silent');return sample;
}
async function run(){
 fs.mkdirSync(output,{recursive:true});let server,browser;const report={kind:'Native built game with real audio graph; visible controls only; no profile grants',environment:'Headless Chromium in Linux, responsive emulation; acoustic assertions are measurements, not a listening review',version:null,cases:[],issues:[]};
 try{
  server=http.createServer((req,res)=>{
   if(!['GET','HEAD'].includes(req.method))return res.writeHead(405).end();
   const pathname=new URL(req.url,'http://localhost').pathname;
   if(['/accounts-config.json','/leaderboard-config.json'].includes(pathname))return res.writeHead(200,{'Content-Type':'application/json'}).end('{"enabled":false,"apiVersion":3}');
   const file=path.resolve(webRoot,'.'+(pathname==='/'?'/home.html':pathname));
   if(!file.startsWith(webRoot+path.sep))return res.writeHead(404).end();
   try{const content=fs.readFileSync(file),type={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.svg':'image/svg+xml','.woff2':'font/woff2','.mp3':'audio/mpeg'}[path.extname(file)]||'application/octet-stream';res.writeHead(200,{'Content-Type':type,'Cache-Control':'no-store'});res.end(req.method==='HEAD'?undefined:content);}catch{res.writeHead(404).end();}
  });await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));const base='http://127.0.0.1:'+server.address().port;
  browser=await playwright.chromium.launch({executablePath:process.env.NINJA_CHROMIUM||(fs.existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined),headless:true,args:['--no-sandbox','--autoplay-policy=user-gesture-required']});
  report.browserVersion=browser.version();
  for(const {width,language} of [{width:390,language:'de'},{width:1280,language:'en'}]){
   const context=await browser.newContext({viewport:{width,height:width<768?844:960},hasTouch:width<768,serviceWorkers:'block'}),p=await context.newPage(),entry={width,language,menus:[],probes:[],errors:[],externalRequests:[]};report.cases.push(entry);p.setDefaultTimeout(20000);
   try{
    await context.addInitScript(installAudioMeter);
    await context.addInitScript(language=>{if(!localStorage.getItem('notification-ninja:preferences:v1'))localStorage.setItem('notification-ninja:preferences:v1',JSON.stringify({language,musicVolume:.5,effectsVolume:.4,muted:false,calmEffects:false,screenShake:false}));},language);
    p.on('pageerror',error=>entry.errors.push(error.message));await context.route('**/*',route=>{const url=new URL(route.request().url());if(!['data:','blob:'].includes(url.protocol)&&url.origin!==base){entry.externalRequests.push(url.origin);return route.abort();}return route.continue();});
    await p.goto(base+'/home.html');await p.locator('article.situation-card').first().waitFor();await p.waitForTimeout(180);assert.equal((await p.evaluate(()=>window.__dojoAudioMeter.read())).created,0,'Homepage does not construct an AudioContext');
    await p.goto(base+'/index.html#guest');await p.waitForFunction(()=>Boolean(window.__NOTIFICATION_NINJA__));await frames(p);
    assert.equal((await p.evaluate(()=>window.__dojoAudioMeter.read())).created,0,'Before time choice, the game has no audio device');
    const locked=await snapshot(p);assert.equal(locked.audio.unlocked,false);assert.equal(locked.audio.playing,false);
    await click(p,'[data-session-budget-language="'+(language==='de'?'en':'de')+'"]');
    assert.equal((await p.evaluate(()=>window.__dojoAudioMeter.read())).created,0,'An early budget language click cannot unlock audio or consume the real unlock listener');
    await click(p,'[data-session-budget-minutes="30"]');
    await p.waitForFunction(()=>window.__NOTIFICATION_NINJA__.getSnapshot().audio.unlocked);
    assert.equal((await p.evaluate(()=>window.__dojoAudioMeter.read())).created,1,'The first valid time choice itself is the audio gesture');
    await p.waitForFunction(()=>window.__NOTIFICATION_NINJA__.getSnapshot().experience.quickstart?.active===true);
    entry.probes.push({label:'first-visit-quickstart-gate',...await silent(p,'Quickstart')});
    await exerciseQuickstart(p,entry);
    await dismiss(p);await readyMenu(p,'home');report.version=(await snapshot(p)).version;
    if(process.env.NINJA_EXPECTED_VERSION)assert.equal(report.version,process.env.NINJA_EXPECTED_VERSION);
    const baseline=(await snapshot(p)).profile;const hub=await levels(p,1800);assert(hub.maxRms>1e-5,'The first real time choice and lesson unlock an audible hub score');assert.equal(hub.created,1,'One shared context');entry.probes.push({label:'first-visit-hub',...hub});
    const afterFirst=(await snapshot(p)).audio;assert(afterFirst.scoreId,'Shared score identity is observable');
    for(const [route,ui] of [['play','modes'],['campaign','career'],['bazaar','shop'],['leaderboard','leaderboard'],['home','home']]){
     await click(p,'.indie-bottom-nav [data-game-route="'+route+'"]');await readyMenu(p,ui);const audio=(await snapshot(p)).audio;
     assert.equal(audio.mode,'menu','Every browsing page keeps the quiet menu score');assert.equal(audio.scoreId,afterFirst.scoreId);assert.equal(audio.transitionCount,afterFirst.transitionCount,'Browsing the five navigation pages preserves the score transport');assert.equal((await p.evaluate(()=>window.__dojoAudioMeter.read())).created,1);entry.menus.push({route,ui,playing:audio.playing,scoreId:audio.scoreId,transitionCount:audio.transitionCount});
    }
    assert.deepEqual(await p.evaluate(()=>window.__dojoAudioMeter.suspend()),['suspended'],'Controlled native device interruption suspends the actual context');
    await p.waitForFunction(()=>!window.__NOTIFICATION_NINJA__.getSnapshot().audio.playing);
    assert.equal((await snapshot(p)).audio.contextState,'suspended');entry.probes.push({label:'controlled-native-device-suspension',...await silent(p,'Native device suspension')});
    await click(p,'.indie-bottom-nav [data-game-route=play]');await readyMenu(p,'modes');
    await p.waitForFunction(()=>window.__NOTIFICATION_NINJA__.getSnapshot().audio.contextState==='running');
    const recovered=await levels(p,900);assert(recovered.maxRms>1e-5,'A real navigation gesture resumes the interrupted native device');assert.equal(recovered.created,1,'Device recovery reuses its native context');entry.probes.push({label:'native-device-resumed-by-real-gesture',...recovered});
    await click(p,'.indie-bottom-nav [data-game-route=home]');await readyMenu(p,'home');
    await click(p,'[data-open-settings]');await readyMenu(p,'settings');
    const beforeDisplaySnapshot=await snapshot(p),beforeDisplay=beforeDisplaySnapshot.audio;
    await click(p,'[data-settings-language="'+((await snapshot(p)).language==='de'?'en':'de')+'"]');
    for(const theme of ['dark','noir','relaxed'])await click(p,'button[data-ninja-theme="'+theme+'"]');
    const afterDisplaySnapshot=await snapshot(p),afterDisplay=afterDisplaySnapshot.audio;assert.notEqual(afterDisplaySnapshot.language,beforeDisplaySnapshot.language,'A real language change was exercised');assert.equal(afterDisplay.playing,true);assert.equal(afterDisplay.scoreId,beforeDisplay.scoreId);assert.equal(afterDisplay.transitionCount,beforeDisplay.transitionCount,'Display-only changes cannot restart music');assert.equal((await p.evaluate(()=>window.__dojoAudioMeter.read())).created,1);
    // Music and effects keep independent native preference buses.
    await range(p,'musicVolume',0);await p.waitForFunction(()=>window.__NOTIFICATION_NINJA__.getSnapshot().audio.musicGain===0);
    const noMusic=(await snapshot(p)).audio;assert.equal(noMusic.effectsVolume,.4);assert.equal(noMusic.muted,false);
    await range(p,'musicVolume',24);await range(p,'effectsVolume',71);await p.waitForFunction(()=>window.__NOTIFICATION_NINJA__.getSnapshot().audio.playing);
    const independent=(await snapshot(p)).audio;assert.equal(independent.musicVolume,.24);assert.equal(independent.effectsVolume,.71);
    const mute=p.locator('[data-setting-toggle=muted]');await mute.check();entry.probes.push({label:'settings-muted',...await silent(p,'Settings mute')});
    await click(p,'[data-settings-language="'+((await snapshot(p)).language==='de'?'en':'de')+'"]');assert.equal((await snapshot(p)).audio.muted,true);assert.equal((await snapshot(p)).audio.activeVoices,0);
    await mute.uncheck();await p.waitForFunction(()=>window.__NOTIFICATION_NINJA__.getSnapshot().audio.playing);assert.equal((await p.evaluate(()=>window.__dojoAudioMeter.read())).created,1);
    await click(p,'[data-playtime-action=replay-intro]');await p.waitForFunction(()=>window.__NOTIFICATION_NINJA__.getSnapshot().experience.intro?.active===true);
    entry.probes.push({label:'native-replayed-intro',...await silent(p,'Intro')});
    await click(p,'[data-intro-action=skip]');await readyMenu(p,'settings');
    await p.reload();await dismiss(p);await readyMenu(p,'settings');
    const persisted=await snapshot(p);assert.equal(persisted.preferences.musicVolume,.24);assert.equal(persisted.preferences.effectsVolume,.71);assert.equal(persisted.preferences.muted,false);assert.equal(Number(await p.locator('[data-setting-range=musicVolume]').inputValue()),24);assert.equal(Number(await p.locator('[data-setting-range=effectsVolume]').inputValue()),71);
    entry.persistedVolumes={musicVolume:persisted.preferences.musicVolume,effectsVolume:persisted.preferences.effectsVolume};
    await click(p,'[data-settings-command=back]');await dismiss(p);
    await click(p,'.indie-bottom-nav [data-game-route=play]');await readyMenu(p,'modes');await click(p,'[data-world-inspect=study]');await dismiss(p);await click(p,'.indie-world-detail-panel [data-quick-context=study]');await dismiss(p);await click(p,'[data-action=next]');await dismiss(p);
    await p.waitForFunction(()=>{const s=window.__NOTIFICATION_NINJA__.getSnapshot();return s.ui==='playing'&&!s.state.paused&&s.audio.playing;});const playing=await snapshot(p);assert.equal(playing.audio.mode,'study');const roundAudio=await levels(p,900);assert(roundAudio.maxRms>1e-5&&roundAudio.maxPeak<.95,'The actual round emits finite music below clipping');entry.probes.push({label:'actual-study-round',...roundAudio});
    await click(p,'#pause-button');await p.waitForFunction(()=>window.__NOTIFICATION_NINJA__.getSnapshot().ui==='paused');entry.probes.push({label:'native-pause',...await silent(p,'Pause')});
    const roundTime=(await snapshot(p)).state.elapsed;await click(p,'.pause-access-row [data-language="'+((await snapshot(p)).language==='de'?'en':'de')+'"]');await p.waitForTimeout(180);assert.equal((await snapshot(p)).state.elapsed,roundTime);assert.equal((await snapshot(p)).audio.activeVoices,0,'Paused language changes stay silent');
    await click(p,'[data-action=resume]');await p.waitForFunction(()=>window.__NOTIFICATION_NINJA__.getSnapshot().audio.playing);assert.equal((await p.evaluate(()=>window.__dojoAudioMeter.read())).created,1);
    const other=await context.newPage();await other.goto('about:blank');
    // Playwright enables focus emulation for every page by default. Removing
    // that override lets Chromium emit its genuine visibility/focus events.
    const sessions=await Promise.all([context.newCDPSession(p),context.newCDPSession(other)]);
    for(const session of sessions)await session.send('Emulation.setFocusEmulationEnabled',{enabled:false});
    await other.bringToFront();await p.waitForFunction(()=>document.hasFocus()===false,null,{polling:50});
    entry.nativeVisibility=await p.evaluate(()=>({hidden:document.hidden,state:document.visibilityState,hasFocus:document.hasFocus()}));
    // Chromium headless keeps each native page visible while it correctly
    // emits blur. Record that limitation; the source fixture separately meters
    // the hidden transport gate without claiming a native tab-hidden result.
    entry.probes.push({label:entry.nativeVisibility.hidden?'native-hidden-tab':'native-blur-headless-visible',...await silent(p,'Native loss of focus')});
    await p.bringToFront();await p.waitForFunction(()=>document.hidden===false&&document.hasFocus(),null,{polling:50});await p.waitForFunction(()=>window.__NOTIFICATION_NINJA__.getSnapshot().ui==='paused');entry.probes.push({label:'native-return-requires-resume',...await silent(p,'Return respects the game pause')});await other.close();await click(p,'[data-action=resume]');await p.waitForFunction(()=>window.__NOTIFICATION_NINJA__.getSnapshot().audio.playing);for(const session of sessions)await session.detach().catch(()=>{});
    const end=await snapshot(p);assert.equal(end.audio.scoreId,afterFirst.scoreId);assert(end.audio.activeVoices<=32);assert(end.audio.allocatedVoices<=32);assert(end.audio.musicVoices<=20);assert(end.audio.effectVoices<=12);assert(end.audio.musicBanks<=2);assert.equal((await p.evaluate(()=>window.__dojoAudioMeter.read())).created,1);assert.equal(end.profile.coins,baseline.coins,'Sound-only menu actions grant no coins');assert.equal(end.profile.totalRuns,baseline.totalRuns,'An unfinished short audio probe is not a completed run');assert.deepEqual(entry.errors,[]);assert.deepEqual(entry.externalRequests,[]);entry.ok=true;
   }catch(error){entry.ok=false;entry.error=error.stack||String(error);entry.failureAudio=(await snapshot(p).catch(()=>null))?.audio||null;report.issues.push({width,language,error:error.message,stack:entry.error});annotateFailure('Native dojo audio UI '+width+'px '+language,error,{browserVersion:report.browserVersion,pageErrors:entry.errors,completedProbes:entry.probes.map(probe=>probe.label),audio:entry.failureAudio});await p.screenshot({path:path.join(output,'FAIL-'+width+'.png'),fullPage:true}).catch(()=>{});}
   finally{await context.close();fs.writeFileSync(path.join(output,'report.json'),JSON.stringify(report,null,2)+'\n');}
  }
 }finally{await browser?.close();if(server){server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}fs.writeFileSync(path.join(output,'report.json'),JSON.stringify(report,null,2)+'\n');}
 console.log(JSON.stringify({version:report.version,output,cases:report.cases.length,probes:report.cases.map(c=>c.probes.length),issues:report.issues},null,2));assert.equal(report.issues.length,0,'Native dojo audio lifecycle regression');return report;
}
if(require.main===module)run().catch(error=>{annotateFailure('Native dojo audio UI failed',error);console.error(error.stack);process.exitCode=1;});module.exports={run};
