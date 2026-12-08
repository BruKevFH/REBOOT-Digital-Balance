import test from 'node:test';
import assert from 'node:assert/strict';
import {SKINS} from '../notification-ninja/src/skin-catalog.js';
import {SKIN_SIGNATURES,SIGNATURE_BEATS,signatureFrame,skinSignatureSVG,skinSignatureArmSVG,drawSkinSignature} from '../notification-ninja/src/skin-signatures.js';
import {skinMotion,SKIN_MOTION} from '../notification-ninja/src/skin-motion.js';
const palette={hood:'#234567',dark:'#123456',body:'#345678',arm:'#456789',scarf:'#567890',light:'#abcdef'};
const record=()=>{const calls=[],values={globalAlpha:1};return {calls,ctx:new Proxy(values,{get:(target,key)=>key in target?target[key]:(...args)=>calls.push([key,...args]),set:(target,key,value)=>{calls.push(['set',key,value]);target[key]=value;return true;}})};};

test('each skin has its own immediately recognisable physical prop and staged action',()=>{
 assert.deepEqual(new Set(Object.keys(SKIN_SIGNATURES)),new Set(SKINS.map(skin=>skin.id)));
 const shapes=new Set(),actions=new Set(),paths=new Set();
 for(const skin of SKINS){
  const entry=SKIN_SIGNATURES[skin.id],initial=signatureFrame(skin.id);
  assert.equal(SKIN_MOTION[skin.id].period,entry.period,'Actor phase offsets use the exact action duration');
  assert(entry.period>=5.8&&entry.period<=8);assert(SIGNATURE_BEATS[1]*entry.period<=1,'First distinct action starts within one second');
  assert(entry.parts.some(part=>part.hand&&part.layer==='front'&&part.track[0].alpha>=.5),'A held prop is visible from the resting frame');
  assert(entry.parts.length<=6,'No unbounded particles or continuously added scene objects');
  shapes.add(JSON.stringify(entry.parts.map(part=>part.shapes)));actions.add(entry.name);paths.add(JSON.stringify(entry.hand));
  assert(entry.story.length>=7&&new Set(entry.story).size>=5,'The action has a wind-up, gesture and return, rather than a renamed idle wave');
  const travel=entry.hand.map(([x,y])=>Math.hypot(x-initial.hand.x,y-initial.hand.y));assert(Math.max(...travel)>25,'The hand actually stages a visible action');
  assert.deepEqual(signatureFrame(skin.id,{time:entry.period}),initial,'Every action returns cleanly to its first pose');
 }
 assert.equal(shapes.size,12,'An identical prop with another colour cannot pass');assert.equal(actions.size,12);assert.equal(paths.size,12,'The twelve hand paths must actually differ');
});

test('SVG joints, Canvas arm and held prop anchors share the same choreography',()=>{
 for(const skin of SKINS){
  const definition=SKIN_SIGNATURES[skin.id],front=skinSignatureSVG(skin.id,palette),back=skinSignatureSVG(skin.id,palette,{layer:'back'});
  assert(front.includes(`data-skin-signature="${definition.name}"`));assert(!front.includes('data-signature-layer="back"'));assert(back.includes('data-signature-layer="back"'));
  for(const part of ['upper','forearm','glove']){
   const svg=skinSignatureArmSVG(skin.id,palette,{part});assert(svg.includes('player-avatar-signature-arm'));assert(svg.includes('--signature-7:'));assert(svg.includes('--signature-period:'+definition.period+'s'));
  }
  for(let n=0;n<64;n++){
   const time=definition.period*n/64,frame=signatureFrame(skin.id,{time}),motion=skinMotion(skin.id,{time});
   assert.equal(motion.supportLift,frame.arm.lift);assert.equal(motion.supportSpread,frame.arm.spread);
   assert(Math.abs(-53-motion.supportLift-motion.supportSpread-frame.hand.x)<1e-8);
   assert(Math.abs(-108-motion.supportLift-frame.hand.y)<1e-8);
   assert(Number.isFinite(frame.arm.angle));assert(frame.hand.x>=-125&&frame.hand.x<=-50&&frame.hand.y>=-165&&frame.hand.y<=-100,'The cosmetic hand stays beside the figure');
  }
 }
});

test('calm and operating-system reduced motion freeze every prop and joint',()=>{
 for(const skin of SKINS)for(const quiet of [{calmEffects:true},{reducedMotion:true}]){
  assert.deepEqual(signatureFrame(skin.id,{time:0,...quiet}),signatureFrame(skin.id,{time:12345,...quiet}));
  for(const layer of ['back','front']){const a=record(),b=record();drawSkinSignature(a.ctx,skin.id,palette,{time:0,layer,...quiet});drawSkinSignature(b.ctx,skin.id,palette,{time:12345,layer,...quiet});assert.deepEqual(a.calls,b.calls);}
 }
 assert.equal(signatureFrame('__proto__').id,'default');assert.equal(signatureFrame('constructor').id,'default');
 assert.equal(signatureFrame('default',{time:Infinity}).phase,0);assert(!skinSignatureSVG('\" onload=alert(1)',palette).includes('onload'));
});

test('arena hand override anchors props at the true rendered free glove without mutating state',()=>{
 const options=Object.freeze({time:2.1,hand:Object.freeze({x:-121,y:-156}),layer:'front',actionWeight:.5}),before=JSON.stringify(options);
 for(const skin of SKINS){const result=record(),frame=drawSkinSignature(result.ctx,skin.id,palette,options),definition=SKIN_SIGNATURES[skin.id],selected=definition.parts.filter(part=>part.layer==='front'),translations=result.calls.filter(call=>call[0]==='translate');
  assert.equal(translations.length,selected.length);
  selected.forEach((part,index)=>{const pose=frame.parts.find(item=>item.id===part.id).frame;assert.deepEqual(translations[index],['translate',pose.x+(part.hand?options.hand.x:0),pose.y+(part.hand?options.hand.y:0)]);});
  assert(!result.calls.some(call=>call[0]==='set'&&call[1]==='globalCompositeOperation'),'Props never add a screen-wide blend layer');
 }
 assert.equal(JSON.stringify(options),before);
});
