/* Release 3.19.0: bundle the playable entry and record bounded presentation features. */
import {build} from 'esbuild';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {SKILLS,SUPERS,ACHIEVEMENTS,WORLDS,BACKGROUNDS,DIFFICULTIES} from '../notification-ninja/src/progression.js';
import {SKINS} from '../notification-ninja/src/skin-catalog.js';
import {SKIN_RARITIES} from '../notification-ninja/src/skin-presentation.js';
import {SKIN_MOTION,SKIN_ACTING} from '../notification-ninja/src/skin-motion.js';
import {SKIN_SIGNATURES} from '../notification-ninja/src/skin-signatures.js';
import {UNLOCK_EFFECT_LIMITS} from '../notification-ninja/src/unlock-effects.js';
import {NINJA_SOLE_Y} from '../notification-ninja/src/ninja-grounding.js';
import {ACTOR_COSMETIC_PHASES} from '../notification-ninja/src/renderer.js';
import {INTRO_DURATION} from '../notification-ninja/src/ninja-intro.js';
import {QUICKSTART_STEPS} from '../notification-ninja/src/ninja-quickstart.js';
import {DOJO_EXERCISES} from '../notification-ninja/src/dojo-exercises.js';
import {NIM_COACH_LIMITS} from '../notification-ninja/src/nim-coach.js';
import {IMPACT_LIMITS} from '../notification-ninja/src/impact-feedback.js';
import {SESSION_BUDGET_MINUTES,SESSION_BUDGET_MAX_MINUTES} from '../notification-ninja/src/session-budget.js';
import {PODIUM_REWARDS} from '../server/ninja-competition.mjs';
import {CANONICAL_SITE_ORIGIN} from '../notification-ninja/src/site-location.js';
import {DOJO_SCORE_IDENTITY,DOJO_SCORE_STYLES} from '../notification-ninja/src/dojo-score.js';
import {DOJO_INSTRUMENT_IDS} from '../notification-ninja/src/dojo-instruments.js';

/** A public account switch is build metadata, never evidence of a tested deployment. */
export function publicAccountsConfigured(config){
  if(!config||typeof config!=='object'||Array.isArray(config)||typeof config.enabled!=='boolean'||config.apiVersion!==3)throw new TypeError('accounts-config.json requires a boolean enabled and apiVersion 3.');
  if(!config.enabled)return false;
  let endpoint;try{endpoint=new URL(config.endpoint);}catch{throw new TypeError('Public accounts require an absolute HTTPS endpoint.');}
  if(endpoint.protocol!=='https:'||endpoint.username||endpoint.password||endpoint.search||endpoint.hash||!/^\/api\/v3\/?$/.test(endpoint.pathname))throw new TypeError('Public accounts require an HTTPS /api/v3 endpoint without credentials, query or fragment.');
  return true;
}

export async function buildNinja(){
const accountsConfigured=publicAccountsConfigured(JSON.parse(await readFile('notification-ninja/accounts-config.json','utf8')));
await mkdir('notification-ninja/dist',{recursive:true});
await build({entryPoints:['notification-ninja/src/home.js'],bundle:true,format:'iife',target:['es2020'],outfile:'notification-ninja/dist/home.js',minify:true,legalComments:'eof',sourcemap:false,logLevel:'info'});
await build({entryPoints:['notification-ninja/src/main.js'],bundle:true,format:'iife',target:['es2020'],outfile:'notification-ninja/dist/ninja.js',minify:true,legalComments:'eof',sourcemap:false,logLevel:'info'});
await writeFile('notification-ninja/dist/build.json',JSON.stringify({
  name:'Notification Ninja',version:'3.19.0',engine:'Canvas 2D / Web Audio',style:'Sakura indie dojo',
  sharedPlayMenu:true,illustrationAtlas:true,illustratedScenes:true,senseiScenarios:12,notificationCodex:true,
  dressingRoom:true,missionDetailsSheet:true,deviceHandedness:true,roundCoaching:true,illustratedRoomArt:true,
  villageMap:true,logo:'assets/indie-wordmark.png',languages:['de','en'],guestPlay:true,
  quickRounds:['study','gaming','sleep'],calmEffects:true,reflection:true,entry:'index.html',homepage:'home.html',
  inbox:'unread-only',offline:true,levels:4,difficulties:DIFFICULTIES.length,skills:SKILLS.length,
  supers:SUPERS.length,achievements:ACHIEVEMENTS.length,worlds:WORLDS.length,backgrounds:BACKGROUNDS.length,
  localProfile:true,ninjaGuide:true,unlockInbox:50,skillTree:'bazaar-abilities',openRun:true,animatedPlayer:true,
  publicLanding:true,throwerCounts:[1,2,3],realHandThrows:true,fullscreen:true,
  hudLayout:'framed-arena-bottom-ribbon',largeHearts:true,ninjaRanks:5,skins:SKINS.length,
  skinRarities:Object.keys(SKIN_RARITIES).length,rarityTiers:Object.keys(SKIN_RARITIES),
  dailyChallenges:3,careerMissions:26,mainMissions:18,accountAPI:3,accountSync:true,
  publicAccountsConfigured:accountsConfigured,canonicalOrigin:CANONICAL_SITE_ORIGIN,
  backendRequiresPersistentDatabase:true,databaseAdapters:['postgresql','sqlite'],bossRush:true,dailyRun:true,
  registrationEmailAndConsent:true,accessiblePractice:true,autoplayBosses:3,weeklyChallenges:3,
  weeklyOutfits:['lotus','ember','tide'],comboMilestones:[10,25,50],dynamicWorld:true,menuMusic:true,
  intro:'original-canvas-cinematic',introDurationSeconds:INTRO_DURATION,
  firstPlay:{kind:'playable-three-move-quickstart',steps:[...QUICKSTART_STEPS],after:'session-budget',profileScoped:true,skippable:true,ranked:false,rewards:false},storyOptional:true,
  dojoPractice:{contexts:Object.keys(DOJO_EXERCISES),optional:true,ranked:false,rewards:false,affectsCoreRules:false},
  nimCoach:{source:'authored-context-lines',...NIM_COACH_LIMITS,humanRecorded:false},
  impactFeedback:{scope:'presentation-only',maxMarks:IMPACT_LIMITS.marks,markLifetimeSeconds:IMPACT_LIMITS.lifetime,debrisHoldSeconds:IMPACT_LIMITS.hold,maxDebrisHoldSeconds:IMPACT_LIMITS.comboHold,liveTargetsPaused:false},
  grounding:{scope:'presentation-only',fixedSoles:true,soleOffset:NINJA_SOLE_Y,throwPhysicsChanged:false,masterForecourt:true},
  languageUpdates:'in-place-dom-patch',hudUpdates:'localized-changes-only',activeRoundGuides:'nonblocking',briefing:'visual-example-pair',
  skinMotion:{outfits:Object.keys(SKIN_MOTION).length,sharedSilhouette:'canvas-svg',reducedMotion:true,cosmeticOnly:true},
  skinActing:{outfits:Object.keys(SKIN_ACTING).length,rarityFinishes:Object.keys(SKIN_RARITIES).length,plantedFeet:true,throwingHandUnchanged:true},
  skinSignatures:{outfits:Object.keys(SKIN_SIGNATURES).length,actions:Object.values(SKIN_SIGNATURES).map(signature=>signature.name),keyframesBySkin:Object.fromEntries(Object.entries(SKIN_SIGNATURES).map(([id,signature])=>[id,[...signature.beats]])),timing:'per-skin-storyboard',sharedGeometry:'canvas-svg',cosmeticOnly:true,reducedMotion:true},
  squadChoreography:{scope:'presentation-only',independentPhases:true,phaseFractions:[...ACTOR_COSMETIC_PHASES],quietRestPose:true,throwPhysicsChanged:false},
  unlockEffects:{scope:'presentation-only',...UNLOCK_EFFECT_LIMITS,nonblocking:true,reducedMotion:true},
  homepageLanguageLayout:'intrinsic-bilingual-grid',
  devicePlaytime:true,playtimeReminders:{available:false,replacedBy:'session-budget'},
  sessionBudget:{requiredOnEntry:true,minMinutes:1,maxMinutes:SESSION_BUDGET_MAX_MINUTES,presets:[...SESSION_BUDGET_MINUTES],expires:'blocking-choice',counts:'foreground-including-menus',storedAcrossEntries:false,warningBeforeExpiry:true,departureRecap:true},
  narration:'bundled-character-audio-de-en',
  originalDojoScore:{...DOJO_SCORE_IDENTITY,synthesis:'procedural-web-audio',arrangements:Object.keys(DOJO_SCORE_STYLES),instruments:[...DOJO_INSTRUMENT_IDS]},
  weeklyPodium:{calendar:'UTC',rewards:[...PODIUM_REWARDS],claims:'once-per-player-per-week',adminExcluded:true},
  adminTestAccounts:'server-only',openRuleset:'open-v2',openHearts:3,leaderboard:'server-replay-automatic-new-account-runs'
},null,2)+'\n');
}

if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))await buildNinja();
