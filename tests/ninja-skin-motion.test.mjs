import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {SKINS} from '../notification-ninja/src/skin-catalog.js';
import {SKIN_MOTION,SKIN_ACTING,SKIN_FINISHES,skinMotion,skinPoseLabel,skinSilhouette,skinSilhouetteSVG,drawSkinSilhouette,skinFinish,skinFinishFrame} from '../notification-ninja/src/skin-motion.js';
import {skinPresentation} from '../notification-ninja/src/skin-presentation.js';
import {playerPortrait} from '../notification-ninja/src/renderer.js';
import {createDressingModel} from '../notification-ninja/src/dressing-room.js';

const palette={hood:'#234567',dark:'#123456',body:'#345678',arm:'#456789',scarf:'#567890',light:'#abcdef'};
const freeze=value=>{if(value&&typeof value==='object'){for(const item of Object.values(value))freeze(item);Object.freeze(value);}return value;};
function recorder(){const calls=[];return {calls,ctx:new Proxy({},{get:(_,name)=>(...args)=>calls.push([name,...args]),set:(_,name,value)=>{calls.push(['set',name,value]);return true;}})};}

test('all twelve existing outfits have distinct colour-independent backpiece outlines and acting',()=>{
  assert.equal(SKINS.length,12);assert.deepEqual(new Set(Object.keys(SKIN_MOTION)),new Set(SKINS.map(skin=>skin.id)));
  const outlines=new Set(),poses=new Set();
  for(const skin of SKINS){
    const shapes=skinSilhouette(skin.id),outline=shapes.filter(shape=>shape.type!=='line').map(({type,points,x,y,rx,ry,rotation})=>({type,points,x,y,rx,ry,rotation}));
    assert(outline.length>0,skin.id);outlines.add(JSON.stringify(outline));poses.add(skinMotion(skin.id).pose);
    for(const shape of shapes){assert(Object.isFrozen(shape));for(const point of shape.points||[]){assert(point.every(Number.isFinite));assert(Math.abs(point[0])<=160&&point[1]>=-315&&point[1]<=12,`${skin.id} stays in the authored player bounds`);}}
    const mono=skinSilhouetteSVG(skin.id,palette,{monochrome:true});assert(!/#[a-f0-9]{6}/gi.exec(mono.replaceAll('#092b35','')),'Recognition must not depend on skin palette');
  }
  assert.equal(outlines.size,12,'A recolour cannot satisfy the twelve distinct silhouettes');assert.equal(poses.size,12);
});

test('portrait and arena use the same authored geometry without exposing raw input in markup',()=>{
  for(const skin of SKINS){
    const shapes=skinSilhouette(skin.id),svg=skinSilhouetteSVG(skin.id,palette,{ornaments:false}),portrait=playerPortrait(skin.id),drawing=recorder();
    drawSkinSilhouette(drawing.ctx,skin.id,palette,{reducedMotion:true,ornaments:false});
    assert.equal((svg.match(/<polygon\b/g)||[]).length,shapes.filter(shape=>shape.type==='poly').length);
    assert.equal((svg.match(/<ellipse\b/g)||[]).length,drawing.calls.filter(call=>call[0]==='ellipse').length);
    const expected=shapes.filter(shape=>shape.points).flatMap(shape=>shape.points.map((point,index)=>[index?'lineTo':'moveTo',...point]));
    assert.deepEqual(drawing.calls.filter(call=>call[0]==='lineTo'||call[0]==='moveTo'),expected,skin.id);
    assert(portrait.includes(`data-skin-silhouette="${skin.id}"`));assert(portrait.includes(`data-skin-pose="${skinMotion(skin.id).pose}"`));
  }
  assert.equal(skinMotion('<script>').id,'default');assert.equal(skinPoseLabel('constructor'),'Bereit zum Schnitt');
  assert(!playerPortrait('\" onload=alert(1)').includes('onload'));assert(skinSilhouetteSVG('__proto__',palette).includes('data-skin-silhouette="default"'));
});

test('reduced motion and calm effects stop every temporal pose and backpiece transform',()=>{
  for(const skin of SKINS){
    for(const preference of [{reducedMotion:true},{calmEffects:true}]){
      const start=skinMotion(skin.id,{time:0,...preference}),later=skinMotion(skin.id,{time:1000,...preference});
      assert.deepEqual(later,start,`${skin.id} ${JSON.stringify(preference)}`);assert.equal(start.animated,false);assert.equal(start.capeTurn,0);assert.equal(start.scarfAmplitude,0);assert.equal(start.breath,0);
      const a=recorder(),b=recorder();drawSkinSilhouette(a.ctx,skin.id,palette,{time:0,...preference});drawSkinSilhouette(b.ctx,skin.id,palette,{time:1000,...preference});assert.deepEqual(a.calls,b.calls);
    }
    const still=skinMotion(skin.id,{time:0}),moving=skinMotion(skin.id,{time:1});
    assert.notEqual(still.capeTurn,moving.capeTurn);assert(Math.abs(moving.capeTurn)<.15);assert(Math.abs(moving.supportLift-still.supportLift)<=65);assert(moving.scarfAmplitude<=23);
    assert.equal(skinMotion(skin.id,{reducedMotion:true}).eyeOpen,1);
    assert.deepEqual(skinMotion(skin.id,{time:Infinity}),still);
  }
  const css=readFileSync('notification-ninja/skin-motion.css','utf8');
  assert(css.includes('prefers-reduced-motion:reduce'));assert(css.includes('body.calm-view'));assert(css.includes('data-ninja-session-budget-blocked=true'));
});

test('all twelve outfits have visible, bounded free-arm acting and distinct rarity finish tracks',()=>{
  assert.deepEqual(new Set(Object.keys(SKIN_ACTING)),new Set(SKINS.map(skin=>skin.id)));
  assert.deepEqual(new Set(Object.keys(SKIN_FINISHES)),new Set(SKINS.map(skin=>skin.id)));
  const gestures=new Set(),finishes=new Set(),tracks=new Set();
  for(const skin of SKINS){
    const direction=SKIN_MOTION[skin.id],finish=skinFinish(skin.id),frames=Array.from({length:65},(_,i)=>skinMotion(skin.id,{time:direction.period*i/64}));
    gestures.add(frames[0].gesture);finishes.add(finish.finish);tracks.add(JSON.stringify(finish.pieces));
    assert.equal(finish.rarity,skinPresentation(skin.id).rarity);
    const lifts=frames.map(frame=>frame.supportLift),spreads=frames.map(frame=>frame.supportSpread);
    assert(Math.max(...lifts)-Math.min(...lifts)>=8,`${skin.id}: its free hand visibly moves`);
    assert(Math.max(...spreads)-Math.min(...spreads)>=6,`${skin.id}: its free arm opens`);
    assert(frames.every(frame=>frame.eyeOpen>=.12-1e-8&&frame.eyeOpen<=1));
    assert(finish.pieces.length>=1&&finish.pieces.length<=3,'A finish remains a bounded authored accessory, without particle emitters');
    const svg=skinSilhouetteSVG(skin.id,palette);
    assert(svg.includes(`data-skin-finish="${finish.finish}"`));assert(svg.includes(`data-skin-finish-rarity="${finish.rarity}"`));
    for(const item of finish.pieces){
      assert.equal(item.track.length,4);assert(item.period>=3.5);
      assert.notDeepEqual(skinFinishFrame(item),skinFinishFrame(item,{time:item.period*.25}));
      assert.deepEqual(skinFinishFrame(item,{time:item.period}),skinFinishFrame(item));
      for(const quiet of [{calmEffects:true},{reducedMotion:true}])assert.deepEqual(skinFinishFrame(item,{time:0,...quiet}),skinFinishFrame(item,{time:999,...quiet}));
      item.track.forEach((frame,index)=>{
        assert(Object.values(frame).every(Number.isFinite));assert(frame.opacity>=.7&&frame.opacity<=1,'No flashing or additive glow');
        assert(Math.abs(frame.x)<=120&&frame.y>=-310&&frame.y<=-30,'Accessories stay around the ninja');
        assert(svg.includes(`--finish-${index}:translate(${frame.x}px,${frame.y}px) rotate(${frame.angle}deg) scale(${frame.scale})`),'Canvas and SVG use the same authored transform track');
      });
    }
  }
  assert.equal(gestures.size,12);assert.equal(finishes.size,12);assert.equal(tracks.size,12);
  const css=readFileSync('notification-ninja/skin-motion.css','utf8');
  assert(css.includes('.player-avatar-body{transform:none;animation:none}'),'The old whole-body bounce must not lift portrait feet or the throwing glove');
  assert(!css.includes('skin-breathe'));
});

test('wardrobe presentation preserves a frozen real profile, inventory and existing five rarities',()=>{
  const profile=freeze({coins:423,selectedSkin:'mint',unlockedSkins:['default','mint'],stats:{correct:77,superUses:4},totalRuns:5,missionScores:{study1:100}}),before=JSON.stringify(profile),model=createDressingModel(profile),rarities=new Set();
  for(const skin of SKINS){
    model.select(skin.id);const state=model.getState();rarities.add(state.presentation.rarity);
    assert.equal(state.presentation.pose,skinMotion(skin.id).pose);assert.equal(state.equipped,skin.id==='mint');assert.equal(state.owned,['default','mint'].includes(skin.id));
    const de=skinPresentation(skin.id,{language:'de'}),en=skinPresentation(skin.id,{language:'en'});assert.notEqual(de.poseLabel,en.poseLabel);assert.equal(en.poseLabel,skinPoseLabel(skin.id,'en'));assert.equal(de.rarity,en.rarity);
    playerPortrait(skin.id);drawSkinSilhouette(recorder().ctx,skin.id,palette,{time:2});
  }
  assert.equal(JSON.stringify(profile),before);assert.equal(rarities.size,5);assert.equal(model.getState().total,12);
});
