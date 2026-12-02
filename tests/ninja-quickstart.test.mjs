import test from 'node:test';
import assert from 'node:assert/strict';
import {CONTENT} from '../notification-ninja/src/game.js';
import {QUICKSTART_STORAGE_PREFIX,QUICKSTART_STEPS,createNinjaQuickstartModel,readNinjaQuickstart,shouldShowNinjaQuickstart,markNinjaQuickstart,resetNinjaQuickstart} from '../notification-ninja/src/ninja-quickstart.js';

const store=()=>{const data=new Map();return {data,getItem:key=>data.get(key)??null,setItem:(key,value)=>data.set(key,String(value)),removeItem:key=>data.delete(key)};};
const tick=(model,n=8)=>{for(let i=0;i<n;i++)model.advance(.1);};
const swipe=(model,y=.46)=>model.slice({x:.1,y},{x:.9,y});

test('three short moves teach the same useful and distracting study decisions as the real game',()=>{
  assert.deepEqual(QUICKSTART_STEPS,['slice','keep','combo']);assert(Object.isFrozen(QUICKSTART_STEPS));
  for(const [id,kind]of [['autoplay','distraction'],['homework','useful'],['streak','distraction']])assert.equal(CONTENT.find(item=>item.id===id).kindByContext.study,kind);
  const model=createNinjaQuickstartModel();assert.equal(model.getState().playing,false);assert.equal(swipe(model).ok,false);model.play();
  assert.deepEqual(swipe(model).hits,['feed']);assert.equal(model.getState().phase,'success');tick(model);assert.equal(model.getState().stepId,'keep');
  tick(model,24);assert.equal(model.getState().feedback,'keep');assert.equal(model.getState().moves,2);tick(model);assert.equal(model.getState().stepId,'combo');
  assert.deepEqual(swipe(model).hits,['feed','streak']);assert.equal(model.getState().combo,2);tick(model);
  const end=model.getState();assert.equal(end.finished,true);assert.equal(end.moves,3);assert.equal(end.playing,false);assert(end.elapsed<6);
  assert.equal(end.ranked,false);assert.equal(end.rewards,false);for(const field of ['coins','score','xp','inventory','profile'])assert.equal(field in end,false);
  assert.equal(model.play(),false);assert.equal(model.choose('slice').ok,false);tick(model,50);assert.deepEqual(model.getState(),end);
});

test('a tap, an empty swipe, malformed coordinates and repeated cuts cannot complete a move',()=>{
  const model=createNinjaQuickstartModel();model.play();
  assert.equal(model.slice({x:.5,y:.46},{x:.5,y:.46}).ok,false);assert.equal(model.slice({x:.5,y:.46},{x:.505,y:.46}).ok,false);
  for(const bad of [null,undefined,{x:NaN,y:.4},{x:Infinity,y:.4},{x:'0.3',y:.4}])assert.equal(model.slice(bad,{x:.9,y:.46}).ok,false);
  assert.deepEqual(swipe(model,.02).hits,[]);assert.equal(model.getState().phase,'ready');assert.equal(model.getState().moves,0);
  swipe(model);assert.equal(swipe(model).ok,false);assert.equal(model.getState().moves,1);
});

test('cutting the useful schoolbook restarts its pass window without rewards or a fail screen',()=>{
  const model=createNinjaQuickstartModel();model.play();swipe(model);tick(model);tick(model,15);
  const before=model.getState();assert(before.stepElapsed>=1.5);assert.equal(swipe(model).correct,false);assert.equal(model.getState().stepElapsed,0);assert.equal(model.getState().feedback,'protect');
  tick(model,15);assert.equal(model.getState().phase,'ready');assert.equal(model.getState().moves,1);
  tick(model,9);assert.equal(model.getState().phase,'success');assert.equal(model.getState().feedback,'keep');assert.equal(model.getState().moves,2);
});

test('two actual short swipes form one combo and the same card cannot count twice',()=>{
  const model=createNinjaQuickstartModel();model.play();model.choose('slice');tick(model);model.choose('keep');tick(model);
  assert.equal(model.getState().stepId,'combo');assert.equal(model.slice({x:.16,y:.5},{x:.46,y:.4}).correct,true);assert.equal(model.getState().combo,1);assert.equal(model.getState().phase,'ready');
  assert.deepEqual(model.slice({x:.16,y:.5},{x:.46,y:.4}).hits,[]);assert.equal(model.getState().combo,1);
  assert.equal(model.slice({x:.5,y:.5},{x:.84,y:.4}).correct,true);assert.equal(model.getState().combo,2);tick(model);assert.equal(model.getState().finished,true);
});

test('keyboard/button decisions teach all three moves without precise gestures or a speed requirement',()=>{
  const model=createNinjaQuickstartModel();model.play();assert.equal(model.choose('keep').correct,false);assert.equal(model.getState().step,0);
  assert.equal(model.choose('hack').ok,false);assert.equal(model.choose('slice').correct,true);tick(model);
  assert.equal(model.choose('slice').correct,false);assert.equal(model.getState().phase,'ready');assert.equal(model.choose('keep').correct,true);tick(model);
  tick(model,300);assert.equal(model.getState().step,2);assert.equal(model.getState().finished,false,'The combo waits for the player instead of failing on a timer');
  assert.equal(model.choose('slice').correct,true);assert.equal(model.getState().combo,1);assert.equal(model.choose('slice').correct,true);tick(model);assert.equal(model.getState().finished,true);
});

test('explicit pauses, hidden tabs and an expired session freeze time, state and practice input',()=>{
  const model=createNinjaQuickstartModel();model.play();model.choose('slice');tick(model);tick(model,6);
  const before=model.getState();for(const dt of [0,-1,NaN,Infinity,'1',null])model.advance(dt);model.advance(.1,{hidden:true});model.advance(.1,{blocked:true});assert.deepEqual(model.getState(),before);
  model.pause();const paused=model.getState();for(let i=0;i<80;i++)model.advance(.1);assert.equal(model.choose('keep').ok,false);assert.equal(swipe(model).ok,false);assert.deepEqual(model.getState(),paused);
  model.play();model.advance(9999);assert(Math.abs(model.getState().elapsed-before.elapsed-.1)<1e-8,'Long frames cannot finish the pass window at once');assert.equal(model.getState().step,before.step);
});

test('returned model snapshots cannot mutate targets or simulate a learned move',()=>{
  const model=createNinjaQuickstartModel();model.play();const snapshot=model.getState();snapshot.targets[0].cut=true;snapshot.targets[0].x=0;snapshot.moves=99;snapshot.finished=true;
  assert.equal(model.getState().moves,0);assert.equal(model.getState().finished,false);assert.equal(model.getState().targets[0].cut,false);assert.equal(model.getState().targets[0].x,.5);
});

test('a scoped onboarding choice never changes existing saves and distinguishes skipped from completed',()=>{
  const storage=store();storage.setItem('notification-ninja:save:v1','existing guest progress');storage.setItem('notification-ninja:account:alpha','existing account progress');
  assert.equal(shouldShowNinjaQuickstart({storage,scope:'account:alpha'}),true);assert.equal(markNinjaQuickstart(storage,'account:alpha',{completed:true}),true);
  assert.deepEqual(readNinjaQuickstart({storage,scope:'account:alpha'}),{seen:true,completed:true,available:true});assert.equal(shouldShowNinjaQuickstart(storage,'account:beta'),true);assert.equal(shouldShowNinjaQuickstart(storage,'guest'),true);
  markNinjaQuickstart(storage,'guest');assert.deepEqual(readNinjaQuickstart(storage,'guest'),{seen:true,completed:false,available:true});assert.equal(shouldShowNinjaQuickstart(storage,'guest'),false);
  resetNinjaQuickstart(storage,'account:alpha');assert.equal(shouldShowNinjaQuickstart(storage,'account:alpha'),true);assert.equal(shouldShowNinjaQuickstart(storage,'guest'),false);
  assert.equal(storage.getItem('notification-ninja:save:v1'),'existing guest progress');assert.equal(storage.getItem('notification-ninja:account:alpha'),'existing account progress');
  assert.deepEqual(JSON.parse(storage.getItem(QUICKSTART_STORAGE_PREFIX+'guest')),{version:1,seen:true,completed:false});
});

test('blocked storage has session-only suppression and corrupt/untrusted acknowledgements never skip practice',()=>{
  for(const raw of ['broken',JSON.stringify({version:2,seen:true,completed:true}),JSON.stringify({version:1,seen:'true',completed:true}),JSON.stringify({version:1,seen:true,completed:'yes'}),'x'.repeat(4096)]){const storage=store();storage.setItem(QUICKSTART_STORAGE_PREFIX+'guest',raw);assert.equal(shouldShowNinjaQuickstart(storage),true);}
  const blocked={getItem(){throw Error('blocked');},setItem(){throw Error('blocked');},removeItem(){throw Error('blocked');}};
  assert.deepEqual(readNinjaQuickstart(blocked),{seen:false,completed:false,available:false});assert.equal(markNinjaQuickstart(blocked,'guest',{completed:true}),false);assert.deepEqual(readNinjaQuickstart(blocked),{seen:true,completed:true,available:false});assert.equal(shouldShowNinjaQuickstart(blocked,'other'),true);
  assert.equal(resetNinjaQuickstart(blocked),false);assert.equal(shouldShowNinjaQuickstart(blocked),true);
});

test('malformed or overlong scopes fall back safely and punctuation is encoded into an independent preference key',()=>{
  const storage=store();markNinjaQuickstart(storage,'profile /?#',{completed:true});assert(storage.data.has(QUICKSTART_STORAGE_PREFIX+'profile%20%2F%3F%23'));assert.equal(shouldShowNinjaQuickstart(storage,'guest'),true);
  markNinjaQuickstart(storage,'x'.repeat(161));assert.equal(shouldShowNinjaQuickstart(storage,'guest'),false);assert.equal(shouldShowNinjaQuickstart(storage,'other'),true);
});
