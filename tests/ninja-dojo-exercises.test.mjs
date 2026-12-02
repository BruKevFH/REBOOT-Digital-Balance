import test from 'node:test';
import assert from 'node:assert/strict';
import {createDojoExerciseModel,DOJO_EXERCISES} from '../notification-ninja/src/dojo-exercises.js';

const advance=(model,ms)=>{for(let elapsed=0;elapsed<ms;elapsed+=100)model.advance(Math.min(100,ms-elapsed));};

test('Dojo exercises are separate authored practice with no account, rank or economy state',()=>{
 for(const context of ['study','gaming','sleep']){
  const model=createDojoExerciseModel(context),state=model.getState();
  assert.equal(state.context,context);assert.equal(state.ranked,false);assert.equal(state.rewards,false);assert.equal(state.finished,false);
  for(const key of ['coins','xp','inventory','score','wallet','profile','rank','reward'])assert.equal(Object.hasOwn(state,key),false);
 }
 assert.equal(createDojoExerciseModel('invented').getState().context,'study');
 assert.equal(Object.isFrozen(DOJO_EXERCISES),true);assert.equal(Object.isFrozen(DOJO_EXERCISES.sleep.points[0]),true);
});

test('Study prioritises genuine safety and needs before task information and irrelevant feeds',()=>{
 const model=createDojoExerciseModel('study');
 assert.equal(model.choose('feed'),false);assert.equal(model.getState().errors,1);assert.equal(model.getState().index,0);assert.equal(model.getState().feedback,'retry');
 assert.equal(model.next(),false);assert.equal(model.choose('safety'),true);assert.equal(model.choose('safety'),false);
 assert.equal(model.choose('task'),true);assert.equal(model.choose('feed'),true);assert.equal(model.getState().phase,'round-complete');
 assert.equal(model.choose('feed'),false);assert.equal(model.next(),true);assert.equal(model.getState().round,1);
 assert.equal(model.choose('correction'),false);assert.equal(model.choose('break'),true);assert.equal(model.choose('correction'),true);assert.equal(model.choose('offer'),true);
 assert.equal(model.next(),true);assert.equal(model.getState().finished,true);assert.equal(model.getState().rewards,false);assert.equal(model.next(),false);
});

test('Only valid current Study signals enter feedback; snapshots cannot change the model',()=>{
 const model=createDojoExerciseModel('study');
 for(const invalid of ['rest','__proto__',null,{},''])assert.equal(model.choose(invalid),false);
 const state=model.getState();state.sequence[0]='feed';state.index=50;
 assert.equal(model.getState().sequence[0],'safety');assert.equal(model.getState().index,0);assert.equal(model.getState().errors,0);
});

test('Gaming actually plays the team pattern before accepting a reply',()=>{
 const model=createDojoExerciseModel('gaming');assert.equal(model.getState().phase,'observe');assert.equal(model.getState().beat,0);
 assert.equal(model.choose('together'),false);advance(model,750);assert.equal(model.getState().beat,1);
 advance(model,1500);assert.equal(model.getState().phase,'input');assert.equal(model.getState().beat,-1);
 assert.equal(model.choose('together'),true);assert.equal(model.choose('rest'),false);assert.equal(model.getState().index,0);assert.equal(model.getState().errors,1);
 for(const signal of ['together','cover','rest'])assert.equal(model.choose(signal),true);
 assert.equal(model.next(),true);assert.deepEqual(model.getState().sequence,['together','cover','together','rest']);
 advance(model,3000);for(const signal of model.getState().sequence)assert.equal(model.choose(signal),true);
 assert.equal(model.next(),true);assert.equal(model.getState().finished,true);assert.equal(model.replay(),false);
});

test('Gaming replay restarts the authored cue and removes a partial reply without a penalty',()=>{
 const model=createDojoExerciseModel('gaming');advance(model,2250);model.choose('together');
 assert.equal(model.replay(),true);assert.equal(model.getState().phase,'observe');assert.equal(model.getState().index,0);assert.equal(model.getState().beat,0);assert.equal(model.getState().errors,0);
});

test('Pause and hidden tabs freeze the team cue and reject input until both are cleared',()=>{
 const model=createDojoExerciseModel('gaming');advance(model,750);model.pause();advance(model,5000);assert.equal(model.getState().beat,1);
 assert.equal(model.replay(),false);model.setHidden(true);model.resume();advance(model,5000);assert.equal(model.getState().beat,1);
 model.setHidden(false);advance(model,1500);assert.equal(model.getState().phase,'input');
 model.pause();assert.equal(model.choose('together'),false);model.resume();assert.equal(model.choose('together'),true);
});

test('Sleep requires a continuous route near all five lanterns before the calm hold',()=>{
 const model=createDojoExerciseModel('sleep'),points=DOJO_EXERCISES.sleep.points;
 assert.equal(model.startHold(),false);assert.equal(model.beginTrace(points[4]),false);assert.equal(model.getState().feedback,'start');
 assert.equal(model.beginTrace(points[0]),true);assert.equal(model.moveTrace(points[4]),false);assert.equal(model.getState().index,1);
 for(const point of points.slice(1))assert.equal(model.moveTrace(point),true);
 assert.equal(model.getState().phase,'hold');assert.equal(model.getState().tracing,false);
 assert.equal(model.startHold(),true);advance(model,2900);assert.equal(model.getState().finished,false);assert.equal(model.getState().holding,true);
 advance(model,100);assert.equal(model.getState().finished,true);assert.equal(model.getState().holding,false);assert.equal(model.getState().rewards,false);
});

test('Going slightly off the Sleep path pauses progress without a timed failure or lost hearts',()=>{
 const model=createDojoExerciseModel('sleep'),points=DOJO_EXERCISES.sleep.points;model.beginTrace(points[0]);
 assert.equal(model.moveTrace({x:0,y:0}),false);assert.equal(model.getState().feedback,'steady');assert.equal(model.getState().index,1);assert.equal(model.getState().errors,0);
 assert.equal(model.moveTrace(points[1]),true);assert.equal(model.endTrace(),true);assert.equal(model.getState().index,0);assert.equal(model.getState().phase,'path');
 assert.equal(model.beginTrace(points[0]),true);
});

test('Five accessible Sleep steps reach the identical calm hold and completion',()=>{
 const model=createDojoExerciseModel('sleep');for(let i=0;i<5;i++)assert.equal(model.step(),true);
 assert.equal(model.getState().phase,'hold');assert.equal(model.step(),false);assert.equal(model.startHold(),true);advance(model,3000);
 assert.equal(model.getState().finished,true);assert.equal(model.startHold(),false);assert.equal(model.advance(10),false);
});

test('Releasing, pausing or hiding cancels a held gesture instead of completing it in the background',()=>{
 for(const stop of ['endHold','pause','setHidden']){
  const model=createDojoExerciseModel('sleep');for(let i=0;i<5;i++)model.step();model.startHold();advance(model,1500);
  assert.equal(model.getState().holdProgress,.5);if(stop==='setHidden')model.setHidden(true);else model[stop]();
  advance(model,10000);assert.equal(model.getState().finished,false);assert.equal(model.getState().holdProgress,0);assert.equal(model.getState().holding,false);
  if(stop==='pause')model.resume();if(stop==='setHidden')model.setHidden(false);model.startHold();advance(model,3000);assert.equal(model.getState().finished,true);
 }
});

test('Invalid geometry and clocks do not move a Sleep exercise; long background deltas are bounded',()=>{
 const model=createDojoExerciseModel('sleep');for(const point of [null,{}, {x:NaN,y:0}, {x:0,y:Infinity}])assert.equal(model.beginTrace(point),false);
 for(let i=0;i<5;i++)model.step();model.startHold();for(const delta of [NaN,Infinity,-5,0,'1000'])assert.equal(model.advance(delta),false);
 model.advance(50000);assert.equal(model.getState().holdProgress,250/3000);assert.equal(model.getState().finished,false);
});

test('Study, Gaming and Sleep all reject their context-specific controls while paused or hidden',()=>{
 for(const context of ['study','gaming','sleep']){
  const model=createDojoExerciseModel(context);model.pause();
  assert.equal(model.choose('safety'),false);assert.equal(model.step(),false);assert.equal(model.beginTrace({x:.13,y:.76}),false);assert.equal(model.startHold(),false);assert.equal(model.next(),false);
  model.resume();model.setHidden(true);assert.equal(model.choose('safety'),false);assert.equal(model.step(),false);assert.equal(model.replay(),false);
 }
});
