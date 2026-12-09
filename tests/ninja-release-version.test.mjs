import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {SKILLS,SUPERS,ACHIEVEMENTS} from '../notification-ninja/src/progression.js';
import {SKINS} from '../notification-ninja/src/skin-catalog.js';
import {SKIN_RARITIES} from '../notification-ninja/src/skin-presentation.js';
import {NINJA_SOLE_Y} from '../notification-ninja/src/ninja-grounding.js';
import {ACTOR_COSMETIC_PHASES,ninjaCosmeticClock} from '../notification-ninja/src/renderer.js';
import {INTRO_DURATION} from '../notification-ninja/src/ninja-intro.js';
import {QUICKSTART_STEPS,createNinjaQuickstartModel} from '../notification-ninja/src/ninja-quickstart.js';
import {DOJO_EXERCISES,createDojoExerciseModel} from '../notification-ninja/src/dojo-exercises.js';
import {NIM_COACH_LIMITS,createNimCoach} from '../notification-ninja/src/nim-coach.js';
import {IMPACT_LIMITS,createImpactFeedback} from '../notification-ninja/src/impact-feedback.js';
import {SKIN_MOTION,SKIN_ACTING,skinMotion} from '../notification-ninja/src/skin-motion.js';
import {SKIN_SIGNATURES,signatureFrame} from '../notification-ninja/src/skin-signatures.js';
import {UNLOCK_EFFECT_LIMITS} from '../notification-ninja/src/unlock-effects.js';
import {createSessionBudget} from '../notification-ninja/src/session-budget.js';
import {normalizeSessionRecap,renderSessionRecap} from '../notification-ninja/src/session-outro.js';
import {PODIUM_REWARDS} from '../server/ninja-competition.mjs';
import {CANONICAL_SITE_ORIGIN} from '../notification-ninja/src/site-location.js';
import {DOJO_SCORE_IDENTITY,DOJO_SCORE_STYLES} from '../notification-ninja/src/dojo-score.js';
import {DOJO_INSTRUMENT_IDS} from '../notification-ninja/src/dojo-instruments.js';
const root='notification-ninja/';
test('release version, homepage download links, SW cache and packaged filename agree',()=>{
  const version=JSON.parse(readFileSync(root+'dist/build.json','utf8')).version;
  const sw=readFileSync(root+'sw.js','utf8');
  const index=readFileSync(root+'index.html','utf8');
  const script=readFileSync('scripts/package_ninja.py','utf8');
  assert.equal(version,'3.19.0');
  assert(sw.includes('${PREFIX}'+version));
  assert.equal((index.match(/downloads\/Notification-Ninja-3\.19\.0\.zip/g)||[]).length,2);

  assert(script.includes("NAME='Notification-Ninja-"+version+"'"));
});

test('release metadata matches the expanded canonical catalogs and implemented online/device features',()=>{
  const metadata=JSON.parse(readFileSync(root+'dist/build.json','utf8'));
  assert.deepEqual([metadata.skills,metadata.supers,metadata.achievements,metadata.skins],[SKILLS.length,SUPERS.length,ACHIEVEMENTS.length,SKINS.length]);
  assert.deepEqual(metadata.grounding,{scope:'presentation-only',fixedSoles:true,soleOffset:NINJA_SOLE_Y,throwPhysicsChanged:false,masterForecourt:true});
  assert.equal(metadata.languageUpdates,'in-place-dom-patch');assert.equal(metadata.activeRoundGuides,'nonblocking');
  assert.equal(metadata.skinRarities,Object.keys(SKIN_RARITIES).length);assert.deepEqual(metadata.rarityTiers,Object.keys(SKIN_RARITIES));
  assert.equal(metadata.skillTree,'bazaar-abilities');assert.equal(metadata.intro,'original-canvas-cinematic');assert.equal(metadata.introDurationSeconds,INTRO_DURATION);
  assert.equal(metadata.devicePlaytime,true);assert.deepEqual(metadata.playtimeReminders,{available:false,replacedBy:'session-budget'});assert.equal(metadata.sessionBudget.requiredOnEntry,true);assert.equal(metadata.sessionBudget.expires,'blocking-choice');assert.equal(metadata.sessionBudget.storedAcrossEntries,false);assert.equal(metadata.narration,'bundled-character-audio-de-en');
  assert.deepEqual(metadata.weeklyPodium,{calendar:'UTC',rewards:[...PODIUM_REWARDS],claims:'once-per-player-per-week',adminExcluded:true});
  assert.equal(metadata.canonicalOrigin,CANONICAL_SITE_ORIGIN);assert.equal(metadata.adminTestAccounts,'server-only');
  assert.deepEqual(metadata.originalDojoScore,{...DOJO_SCORE_IDENTITY,synthesis:'procedural-web-audio',arrangements:Object.keys(DOJO_SCORE_STYLES),instruments:[...DOJO_INSTRUMENT_IDS]});
});

test('release experience metadata matches the actual isolated models and bounded presentation limits',()=>{
  const metadata=JSON.parse(readFileSync(root+'dist/build.json','utf8'));
  const quickstart=createNinjaQuickstartModel().getState();
  assert.deepEqual(metadata.firstPlay,{kind:'playable-three-move-quickstart',steps:[...QUICKSTART_STEPS],after:'session-budget',profileScoped:true,skippable:true,ranked:quickstart.ranked,rewards:quickstart.rewards});
  assert.deepEqual(QUICKSTART_STEPS,['slice','keep','combo']);assert.equal(metadata.storyOptional,true);
  assert.deepEqual(metadata.dojoPractice.contexts,Object.keys(DOJO_EXERCISES));
  assert.equal(metadata.dojoPractice.optional,true);assert.equal(metadata.dojoPractice.affectsCoreRules,false);
  for(const context of metadata.dojoPractice.contexts){const state=createDojoExerciseModel(context).getState();assert.equal(state.context,context);assert.equal(metadata.dojoPractice.ranked,state.ranked);assert.equal(metadata.dojoPractice.rewards,state.rewards);}
  assert.deepEqual(metadata.nimCoach,{source:'authored-context-lines',...createNimCoach().getState().limits,humanRecorded:false});
  assert.deepEqual(createNimCoach().getState().limits,NIM_COACH_LIMITS);
  assert.deepEqual(metadata.impactFeedback,{scope:'presentation-only',maxMarks:IMPACT_LIMITS.marks,markLifetimeSeconds:IMPACT_LIMITS.lifetime,debrisHoldSeconds:IMPACT_LIMITS.hold,maxDebrisHoldSeconds:IMPACT_LIMITS.comboHold,liveTargetsPaused:false});
  assert.equal(createImpactFeedback().getState().presentationOnly,true);
  assert.deepEqual(metadata.skinMotion,{outfits:Object.keys(SKIN_MOTION).length,sharedSilhouette:'canvas-svg',reducedMotion:true,cosmeticOnly:true});
  assert.deepEqual(new Set(Object.keys(SKIN_MOTION)),new Set(SKINS.map(skin=>skin.id)));
  assert.deepEqual(metadata.skinActing,{outfits:Object.keys(SKIN_ACTING).length,rarityFinishes:Object.keys(SKIN_RARITIES).length,plantedFeet:true,throwingHandUnchanged:true});
  assert.deepEqual(new Set(Object.keys(SKIN_ACTING)),new Set(SKINS.map(skin=>skin.id)));
  assert.deepEqual(metadata.skinSignatures,{outfits:Object.keys(SKIN_SIGNATURES).length,actions:Object.values(SKIN_SIGNATURES).map(signature=>signature.name),keyframesBySkin:Object.fromEntries(Object.entries(SKIN_SIGNATURES).map(([id,signature])=>[id,[...signature.beats]])),timing:'per-skin-storyboard',sharedGeometry:'canvas-svg',cosmeticOnly:true,reducedMotion:true});
  assert.deepEqual(new Set(Object.keys(SKIN_SIGNATURES)),new Set(SKINS.map(skin=>skin.id)));assert.equal(new Set(metadata.skinSignatures.actions).size,SKINS.length);
  for(const skin of SKINS)assert.deepEqual(signatureFrame(skin.id,{time:123,reducedMotion:true}),signatureFrame(skin.id,{time:0,reducedMotion:true}));
  assert.deepEqual(metadata.squadChoreography,{scope:'presentation-only',independentPhases:true,phaseFractions:[...ACTOR_COSMETIC_PHASES],quietRestPose:true,throwPhysicsChanged:false});
  for(const skin of SKINS){const clocks=ACTOR_COSMETIC_PHASES.map((_,index)=>ninjaCosmeticClock(skin.id,1,index));assert.equal(new Set(clocks).size,ACTOR_COSMETIC_PHASES.length);for(let index=0;index<ACTOR_COSMETIC_PHASES.length;index++)assert.equal(ninjaCosmeticClock(skin.id,123,index,{quiet:true}),0);}
  assert.deepEqual(metadata.unlockEffects,{scope:'presentation-only',...UNLOCK_EFFECT_LIMITS,nonblocking:true,reducedMotion:true});
  assert.equal(metadata.homepageLanguageLayout,'intrinsic-bilingual-grid');
  for(const skin of SKINS){const zero=skinMotion(skin.id,{time:0,reducedMotion:true}),later=skinMotion(skin.id,{time:123,reducedMotion:true});assert.deepEqual(zero,later);assert.equal(zero.animated,false);}
});

test('release warning and recap metadata is supported by a real foreground countdown and factual rendering',()=>{
  const metadata=JSON.parse(readFileSync(root+'dist/build.json','utf8'));let now=0,warnings=0;
  const budget=createSessionBudget({now:()=>now,onWarning:()=>warnings++});budget.chooseMinutes(2);
  now=59999;budget.tick();assert.equal(warnings,0);
  now=60000;budget.tick();assert.equal(warnings,1);assert.equal(budget.getState().remainingMs,60000);assert.equal(budget.getState().blocked,false);
  now=90000;budget.tick();assert.equal(warnings,1);now=120000;budget.tick();assert.equal(budget.getState().blocked,true);
  assert.equal(metadata.sessionBudget.warningBeforeExpiry,true);assert.equal(metadata.sessionBudget.departureRecap,true);
  const recap=normalizeSessionRecap({activeMs:83000,correctDecisions:11,nextMission:'A clear beginning'},budget.getState());
  const html=renderSessionRecap(recap,{language:'en'});assert.match(html,/What you accomplished/);assert.match(html,/Next time, start here/);assert.match(html,/1:23/);assert.doesNotMatch(html,/coins|reward|score/i);budget.destroy();
});

test('release runtime dependencies are included in both offline manifests and trigger asset publication',()=>{
  const sw=readFileSync(root+'sw.js','utf8'),workflow=readFileSync('.github/workflows/notification-ninja-assets.yml','utf8');
  const files=JSON.parse(execFileSync('python3',['-c',`import ast,json
tree=ast.parse(open('scripts/package_ninja.py').read())
print(json.dumps(next(ast.literal_eval(node.value) for node in tree.body if isinstance(node,ast.Assign) and any(isinstance(target,ast.Name) and target.id=='FILES' for target in node.targets))))`],{encoding:'utf8'}));
  const gameMarkup=readFileSync(root+'index.html','utf8'),homeMarkup=readFileSync(root+'home.html','utf8'),markup=gameMarkup+homeMarkup;
  const newStyles=['quickstart.css','dojo-exercises.css','nim-coach.css','skin-motion.css','unlock-effects.css'];
  for(const file of ['presentation-polish.css','intro-experience.css','playtime-experience.css','session-budget.css','theme-boot.js',...newStyles]){
    assert(existsSync(root+file),file+' exists as a real runtime asset');
    assert(markup.includes(`./${file}`),file+' is requested by the runtime');
    assert(sw.includes(`'./${file}'`),file+' has a service-worker fallback');
    assert(files.includes(file),file+' is available in the standalone guest archive');
    assert(workflow.includes(`'notification-ninja/${file}'`),file+' changes trigger asset publication');
  }
  for(const file of newStyles)assert(gameMarkup.includes(`href="./${file}"`),file+' is loaded by the game document');
  assert(homeMarkup.includes('href="./session-budget.css"'),'The homepage styles the one-use departure recap');
  assert.equal(new Set(files).size,files.length,'Offline archive has no duplicate file entries');
});
