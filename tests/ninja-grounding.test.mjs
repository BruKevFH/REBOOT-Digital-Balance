import test from 'node:test';
import assert from 'node:assert/strict';
import {ninjaGrounding,NINJA_SOLE_Y} from '../notification-ninja/src/ninja-grounding.js';
import {getThrowerLayout,getThrowerPose,THROW_RECOVERY} from '../notification-ninja/src/throwers.js';
const near=(a,b)=>assert(Math.abs(a-b)<1e-8,`${a} differs from ${b}`);

test('boots and floor keep a fixed contact throughout every real throw phase and resize',()=>{
 for(const [w,h] of [[320,568],[844,390],[1280,720],[1920,1080]])for(const difficulty of ['easy','normal','hard']){
  const actors=getThrowerLayout(w,h,difficulty);
  for(const actor of actors)for(let frame=0;frame<=60;frame++){
   const pose=getThrowerPose(actor,frame/60*(.22+THROW_RECOVERY)),g=ninjaGrounding(actor,pose.crouch);
   const bootBottom=actor.y+(pose.crouch+g.bootTop+g.bootHeight+NINJA_SOLE_Y)*actor.scale;
   near(bootBottom,g.groundY);near(g.groundY,actor.y+NINJA_SOLE_Y*actor.scale);
   assert(g.groundY<h&&g.groundY>h*.88);assert(g.leftFootX>=0&&g.leftFootX<=w);assert(g.rightFootX>=0&&g.rightFootX<=w);
  }
 }
});
test('grounding is presentation only and never moves the shared hand or actor',()=>{
 for(const actor of getThrowerLayout(1000,700,'hard'))for(const age of [0,.08,.19,.22,.28,.4,.54,Infinity]){
  const before=structuredClone(actor),pose=getThrowerPose(actor,age),expected=structuredClone(pose);
  Object.freeze(actor);Object.freeze(pose);
  const g=ninjaGrounding(actor,pose.crouch);assert.deepEqual(actor,before);assert.deepEqual(pose,expected);
  near(actor.x+actor.facing*pose.hand.x*actor.scale,pose.handX);
  near(actor.y+(pose.hand.y+g.bodyOffset)*actor.scale,pose.handY);
 }
});
test('absent and invalid optional preview geometry never creates invalid Canvas transforms',()=>{
 for(const [actor,crouch] of [[undefined,undefined],[{},0],[{x:NaN,y:Infinity,scale:NaN,facing:0},NaN],[{x:-3,y:0,scale:-4,facing:-1},-5]]){
  const g=ninjaGrounding(actor,crouch);assert(Object.values(g).every(Number.isFinite));assert(g.scale>0);assert([1,-1].includes(g.facing));
 }
});
