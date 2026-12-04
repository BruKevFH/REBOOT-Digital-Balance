import test from 'node:test';
import assert from 'node:assert/strict';
import {getUnlockPresentation,UNLOCK_EFFECT_LIMITS,createUnlockEffects} from '../notification-ninja/src/unlock-effects.js';
import {SKIN_PRESENTATIONS,SKIN_RARITIES} from '../notification-ninja/src/skin-presentation.js';

test('every real skin uses its catalog rarity and bounded bilingual reveal copy',()=>{
  const rarities=new Set();
  for(const [id,presentation] of Object.entries(SKIN_PRESENTATIONS))for(const language of ['de','en']){
    const event=Object.freeze({type:'skin',id,rarity:'legendary'}),before=JSON.stringify(event);
    const info=getUnlockPresentation(event,{language});
    assert.equal(info.rarity,presentation.rarity);assert.equal(info.skinId,id);assert.equal(info.rank,SKIN_RARITIES[presentation.rarity].rank);assert.equal(info.language,language);
    assert.equal(info.rarityLabel,SKIN_RARITIES[presentation.rarity][language]);assert(info.label.length<=25);assert(info.newLabel.length<=3);assert(info.announcement.includes(info.rarityLabel));
    assert.equal(JSON.stringify(event),before);assert.equal('reward' in info,false);assert.equal('coins' in info,false);rarities.add(info.rarity);
  }
  assert.equal(rarities.size,5);
});

test('the six actual unlock categories have explicit local copy without a fabricated award',()=>{
  for(const type of ['skin','achievement','skill','world','level','background']){
    const de=getUnlockPresentation({type,id:'real-id'}),en=getUnlockPresentation({type,id:'real-id'},{language:'en'});
    assert.notEqual(de.label,en.label);assert.match(de.announcement,/Freigeschaltet/);assert.match(en.announcement,/Unlocked/);
    assert.doesNotMatch(de.announcement,/XP|Münzen|perfekt|unendlich/);assert.doesNotMatch(en.announcement,/XP|coins|perfect|unlimited/);
    if(type!=='skin')assert(!de.announcement.includes(de.rarityLabel),'Only real skin rarity is announced');
    assert.equal(getUnlockPresentation(de,{language:'en'}).title,en.title,'Default titles follow an active language change');
  }
});

test('untrusted event titles remain bounded text and cannot change presentation metadata',()=>{
  const event=Object.freeze({type:'achievement',id:'native',title:'\u0000 <img onerror="danger()">\n'.repeat(20),skinId:'constructor',rarity:'__proto__'}),before=JSON.stringify(event);
  const info=getUnlockPresentation(event);
  assert(info.title.length<=80);assert(info.title.includes('<img'));assert.doesNotMatch(info.title,/[\u0000-\u001f]/);assert.equal(info.skinId,null);assert.equal(info.rarity,'uncommon');assert.equal(JSON.stringify(event),before);
  for(const bad of [null,undefined,{},[],{type:'constructor',id:'real'},{type:'skill',id:''},{type:'skill',id:12},{type:'skill',id:'x'.repeat(129)},{type:'skill',id:'new\nitem'}])assert.equal(getUnlockPresentation(bad),null);
  assert.equal(getUnlockPresentation({type:'world',id:'sleep',title:'   '},{language:'unknown'}).language,'de');
  assert.throws(()=>createUnlockEffects(),/DOM container/);
});

test('the cosmetic queue is brief and bounded independently of player progression',()=>{
  assert.deepEqual(UNLOCK_EFFECT_LIMITS,{durationMs:2600,maxQueue:3,maxRemembered:256});assert(Object.isFrozen(UNLOCK_EFFECT_LIMITS));
});
