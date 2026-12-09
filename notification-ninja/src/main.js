import {createAccountStartup,canRestoreAccountMenu,resolveAccountStartupTarget} from './account-startup.js';
import {createAutoRankingPublisher} from './auto-ranking.js';
import {paintHudNumber} from './hud-numbers.js';
import {patchViewMarkup} from './view-patch.js';
import {renderWeeklyPodium} from './podium-ui.js';
import {skinRarityBadge} from './skin-presentation.js';
import {createNinjaIntro,resetNinjaIntro,markNinjaIntroSeen} from './ninja-intro.js';
import {createNinjaQuickstart,shouldShowNinjaQuickstart,resetNinjaQuickstart} from './ninja-quickstart.js';
import {createDojoExercise} from './dojo-exercises.js';
import {createNimCoach,createNimCoachView} from './nim-coach.js';
import {createUnlockEffects} from './unlock-effects.js';
import {publishSessionRecap} from './session-outro.js';
import {createPlaytimeTracker,createPlaytimePanel,renderPlaytimeBadge,clearPlaytime} from './playtime.js';
import {createSessionBudgetGate,renderSessionBudgetBadge} from './session-budget.js';
import {canonicalGameURL,getSiteLocation} from './site-location.js';
import {createGuestTransferSender,createGuestTransferReceiver} from './guest-transfer.js';
import {createSenseiTrials,readLearningProgress,clearLearningProgress} from './sensei-trials.js';
import {createNotificationCodex} from './notification-codex.js';
import {createDressingRoom} from './dressing-room.js';
import {createCareerExperience} from './career-experience.js';
import {applyComfort,getComfort,comfortFeedback} from './comfort.js';
import {renderRoundInsights} from './round-insights.js';
import {createAccounts,createAccountStorage} from './accounts.js';
import {sceneArt,worldArt,journeyArt} from './scene-art.js';
import {renderBazaar} from './bazaar-ui.js';
import {WORLD_DETAILS,legendaryCareer,legendaryLeaderboard} from './ninja-legend-ui.js';
import {applyTheme,setTheme,cycleTheme,getTheme} from './display-theme.js';
import {reflectionQuest,renderReflectionQuest,readReflectionSeals,awardReflectionSeal,clearReflectionSeals} from './reflection-quest.js';
import {createVerifiedRun,gameFromServerSnapshot,readVerifiedTrace,restoreVerifiedGame,traceKey} from './verified-run.js';
import {createAccountUI,installModalAccessibility} from './account-ui.js';
import {createSettingsUI} from './settings-ui.js';
import {createPractice} from './practice.js';
import {tr,getLanguage,setLanguage,getLocale,setLocalizedText,setLocalizedAttribute,observeTranslations,localizeDOM,onLanguageChange,getTranslationCoverage,getMissingTranslations} from './i18n.js';
import {getPreferences,updatePreferences} from './preferences.js';
import {NinjaGame,LEVELS,SKINS,CONTENT} from './game.js';
import {createRenderer,playerPortrait} from './renderer.js';
import {createAudio} from './audio.js';
import {createFullscreen} from './fullscreen.js';
import {getThrowerCount} from './throwers.js';
import {createMentor,ninjaPortrait} from './mentor.js';
import {getPlayerProgress} from './player.js';
import {getRank,getDailyChallenges,NINJA_RANKS} from './journey.js';
import {getCareerMissions,getMissionOutcome,getWeeklyChallenges,getWeeklyReward,getWeekInfo,AUTOPLAY_BOSSES} from './adventure.js';
import {isSignedIn,setSignedIn,deleteLocalProfile} from './local-profile.js';
import {createLeaderboard} from './leaderboard.js';
import {deleteGuestProfile} from './guest-profile-deletion.js';
import {upgradeArt,dojoTreeArt} from './art.js';
import {DIFFICULTIES,SKILLS,ACHIEVEMENTS,WORLDS,BACKGROUNDS,getAchievementProgress} from './progression.js';

const $=id=>document.getElementById(id);
const escape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const clone=value=>JSON.parse(JSON.stringify(value));
let autoRanking=null,autoRankingStatus=null;
let accountStartup=null,accountNavigationRevision=0;
let sessionBudgetGate=null,sessionBudgetFreeze=null;
let quickstartView=null,lastQuickstartState=null,quickstartShownInVisit=false,dojoExerciseView=null,nimCoach=null,nimCoachView=null,nimRound=null;
const visitProgress=new Map(),visitEndedRounds=new WeakSet();
const sessionTimeBlocked=()=>!sessionBudgetGate||sessionBudgetGate.getState().blocked;
let accounts,accountUI,accountState=null,accountStorage=null,guestGame=null,accountUserId=null,verifiedRun=null,lastVerified=null,verifyBusy=false,accountBusy=false,settingsUI=null,practiceView=null;
let senseiView=null,codexView=null,dressingView=null,careerView=null,lastDressingState=null,experienceContext='study',previewSkinId='default',practiceReturnTo=null;
let introView=null,lastIntroState=null,playtimeTracker=null,playtimeScope=null,playtimePanel=null,playtimeReminder=null,playtimeBadgeToken='',transferSender=null,transferReceiver=null;
let languageRefresh=false;
let audioWindowActive=true;
let unlockEffects=null;
const markupSources=new WeakMap();
function paintText(target,value,{literal=false}={}){setLocalizedText(typeof target==='string'?$(target):target,value,{literal});}
function paintAttribute(node,name,value){setLocalizedAttribute(node,name,value);}
function paintProperty(node,name,value){if(node[name]!==value)node[name]=value;}
function paintWidth(node,value){if(node.style.width!==value)node.style.width=value;}
function paintMarkup(node,markup){if(markupSources.get(node)===markup)return;markupSources.set(node,markup);if(node.innerHTML!==markup)node.innerHTML=markup;}
const accountActive=()=>Boolean(accountState&&accounts?.getSession());
function applyAccountState(result,expectedUser=accountUserId){
  if(!result?.profile||!accountActive()||accounts.getSession().user.id!==expectedUser||Number.isFinite(accountState.revision)&&result.revision<accountState.revision)return;
  // The live run can contain provisional unlocks. Only confirmed account data
  // provides the baseline for a newly verified cosmetic announcement.
  const previousUnlocks=currentUnlocks(accountState.profile),previousLevel=getPlayerProgress(accountState.profile).level;
  accountState={profile:clone(result.profile),revision:result.revision,account:clone(result.account||accountState?.account||{}),podium:clone(result.podium||accountState?.podium||{})};
  game.profile=clone(result.profile);knownUnlocks=currentUnlocks();knownLevel=getPlayerProgress(game.profile).level;
  for(const key of knownUnlocks)if(!previousUnlocks.has(key)){
    const split=key.indexOf(':'),type=key.slice(0,split),ref=key.slice(split+1),message=unlockText(type,ref);
    if(message){showUnlockEffect(type,ref);celebrateUnlock(type,ref);rewardToast(message.title);guideOnce(`${type}:${ref}`,{...message,animation:type==='achievement'?'achievement':'unlock'});}
  }
  if(knownLevel>previousLevel){const ref=String(knownLevel),message=unlockText('level',ref);if(message){showUnlockEffect('level',ref);celebrateUnlock('level',ref);guideOnce('level-up',{...message,animation:'achievement'});}}
  mapToken='';overviewToken='';journeyToken='';save();renderHUD();
}
function captureAccountStartupContext(requestedRoute=''){
  const view=captureView(),{scroll,...selection}=view;
  const aliases={start:'landing',overview:'home',worlds:'modes',dojos:'modes',play:'modes',campaign:'career',bazaar:'shop',dojo:'home'};
  const activeRound=Boolean(game.state.started&&!game.state.ended),targetKind=resolveAccountStartupTarget(aliases[requestedRoute]||requestedRoute||view.kind,view.kind,{activeRound});
  return {session:navSession,depth:navDepth,navigation:accountNavigationRevision,view,viewKey:JSON.stringify(selection),targetKind,game,modal:document.querySelector('#account-root [data-account-screen]'),activeRound};
}
const canApplyAccountStartup=context=>!sessionTimeBlocked()&&canRestoreAccountMenu(context,captureAccountStartupContext(context.targetKind));
async function acceptAccount(result,{startupContext=null}={}){
  const expectedUser=result.user?.id,expectedToken=accounts.getSession()?.token;
  const current=()=>expectedUser===accounts.getSession()?.user?.id&&expectedToken===accounts.getSession()?.token&&(!startupContext||canApplyAccountStartup(startupContext));
  if(!current())return false;
  if(!startupContext)accountStartup?.cancel();
  if(!result.profile.settings){const expectedUser=result.user.id;try{const configured=await accounts.action('settings.update',null,getPreferences());if(accounts.getSession()?.user.id!==expectedUser)return false;Object.assign(result,configured);}catch(error){if(error.code==='STALE_SESSION')return false;toast(error.message);}}
  if(!current())return false;
  if(startupContext){if(startupContext.modal&&!accountUI.close())return false;accountStartup?.cancel();}
  if(!accountActive())guestGame=game;
  resetUnlockEffects();
  verifiedRun?.destroy();verifiedRun=null;lastVerified=null;
  $('account-connection-note')?.remove();
  const session=accounts.getSession();accountUserId=session.user.id;accountStorage=createAccountStorage(accounts.storage,session.user.id);accountState={profile:clone(result.profile),revision:result.revision,account:clone(result.account||accountState?.account||{}),podium:clone(result.podium||accountState?.podium||{})};
  game=new NinjaGame({storage:null});game.storage=accountStorage;game.profile=clone(result.profile);game.initialJourneyEvents=[];
  const trace=readVerifiedTrace(accounts.storage,session.user.id);
  if(trace&&trace.run.expiresAt<=Date.now()){try{accounts.storage?.removeItem(traceKey(session.user.id));}catch{}toast('Dein gespeicherter Run ist abgelaufen. Er bleibt ungewertet; du kannst eine neue Runde starten.');}
  if(trace&&trace.run.expiresAt>Date.now())try{game=restoreVerifiedGame(trace,{storage:accountStorage});game.profile=clone(result.profile);attachVerified(trace.run,trace.commands);if(!game.state.ended)game.pause();else void validateRun();}catch{try{accounts.storage?.removeItem(traceKey(session.user.id));}catch{}}
  if(result.profile.settings){updatePreferences(result.profile.settings);setLanguage(result.profile.settings.language||getLanguage());applyDisplayPreferences();}localLoggedIn=true;mentorResume=false;mentor?.clear();pendingGuides.clear();knownUnlocks=currentUnlocks();knownLevel=getPlayerProgress(game.profile).level;mapToken='';overviewToken='';journeyToken='';showHome();resetNavigation();
  toast(result.recoveryKey?'Konto erstellt – Willkommen im Dojo!':'✓ Erfolgreich angemeldet. Willkommen zurück im Dojo!');
  void autoRanking?.flush();
  if(startupContext){
    if(startupContext.targetKind==='account')accountUI.profile(game.profile);
    else if(!['landing','home'].includes(startupContext.targetKind)){restoreView({...startupContext.view,kind:startupContext.targetKind});resetNavigation();}
    return true;
  }
  if(requestedQuickContext)launchQuick(requestedQuickContext,{requestFullscreen:false});
  if(!quickstartEligible())guideOnce('welcome',{title:'Dein Fokus-Abenteuer beginnt!',text:'Ich bin NIM. Wähle Lernen, Gaming oder Schlafen. Die erste Runde braucht keinen Namen. Im Training üben wir das Wischen und bewusste Durchlassen zusammen.',animation:'wave'});
}
function attachVerified(run,commands=[]){
  verifiedRun?.destroy();verifiedRun=createVerifiedRun(game,{run,userId:accounts.getSession().user.id,storage:accounts.storage,commands,onEnded:()=>{game.profile=clone(accountState.profile);void validateRun();},onOverflow:()=>toast('Dieser lange Run bleibt als Übung gespeichert. Das Prüfprotokoll ist voll.'),onError:()=>toast('Dein Browser konnte das Prüfprotokoll nicht speichern. Lass diesen Tab bis zum Rundenende offen.')});
}
async function validateRun(){
  if(!accountActive()||!verifiedRun||!game.state.ended||verifyBusy)return;
  if(verifiedRun.getStatus().overflow)return;
  const recorder=verifiedRun;verifyBusy=true;renderAccountRunStatus();
  try{const response=await accounts.finish(recorder.getRun().runId,recorder.getCommands());if(!accountActive()||verifiedRun!==recorder)return;lastVerified=response.run;applyAccountState(response);const queued=autoRanking.enqueue(lastVerified);if(queued.ok){if(queued.durable)recorder.clear();await autoRanking.flush();if(lastVerified?.published)recorder.clear();}else if(queued.reason==='ineligible')recorder.clear();else toast('Der Ranglisteneintrag wartet. Bitte versuche es erneut.');if(ui==='results')results();toast('Runde geprüft. Dein Fortschritt ist online gesichert.');}
  catch(error){if(verifiedRun===recorder){if(accountState)game.profile=clone(accountState.profile);handleAccountError(error);}}
  finally{verifyBusy=false;renderAccountRunStatus();}
}
function renderAccountConnection(){
  const session=accounts?.getSession(),status=accounts?.getStatus();let note=$('account-connection-note');
  if(!session||accountActive()){note?.remove();return;}
  if(!note){note=document.createElement('aside');note.id='account-connection-note';note.className='account-connection-note';note.setAttribute('role','status');$('ninja-hub')?.before(note);}
  const ready=status?.online===true;
  note.innerHTML=`<span>${ready?tr('Dein Online-Konto ist bereit.'):tr('Dein Online-Konto wird verbunden …')}</span><button type="button" class="btn ghost" data-account-view="profile">${tr('Konto öffnen')}</button><button type="button" class="btn ghost" data-game-route="guest">${tr('Als Gast spielen')}</button>`;
}
function renderAccountRunStatus(){
  if(!accountActive()||ui!=='results')return;let box=$('account-run-status');if(!box){box=document.createElement('aside');box.id='account-run-status';box.className='account-sync-note';box.setAttribute('role','status');$('overlay-root').querySelector('.result-summary')?.after(box);}
  const checked=lastVerified?.id===verifiedRun?.getRun().runId,overflow=verifiedRun?.getStatus().overflow;
  box.innerHTML=overflow?'<strong>Dieser Run bleibt eine ungewertete Übung.</strong><p>Das Prüfprotokoll ist voll. Dein Kontoguthaben bleibt unverändert.</p><button class="btn ghost" data-action="discard-run">Übung abschließen & neue Runde ermöglichen</button>':checked?'<strong>✓ Runde geprüft · Fortschritt gesichert</strong>':verifyBusy?'<strong>Deine Runde wird geprüft …</strong><p>Münzen sind nach der Prüfung im Konto verfügbar.</p>':'<strong>Prüfung steht noch aus</strong><p>Deine Runde bleibt in diesem Tab gespeichert. Ungeprüfte Münzen können nicht ausgegeben werden.</p><button class="btn primary" data-action="retry-run">Erneut verbinden & prüfen</button><button class="btn ghost" data-action="discard-run">Als Übung abschließen · ohne Kontobelohnung</button>';
  if(checked&&lastVerified.mode==='open'&&lastVerified.result==='lives'&&lastVerified.score>0&&!adminTest()){
    const text=lastVerified.published?'✓ Automatisch in der Rangliste eingetragen':autoRankingStatus?.status==='publishing'?'Ranglisteneintrag wird gesichert …':'Ranglisteneintrag wartet auf Verbindung.';
    box.insertAdjacentHTML('beforeend',`<p class="auto-ranking-status">${escape(text)}</p>${!lastVerified.published&&autoRankingStatus?.status!=='publishing'?'<button type="button" class="btn ghost" data-action="submit-score">Eintrag erneut versuchen</button>':''}`);
  }

}
async function startAccountRun(options){
  if(accountBusy){toast('Einen Moment. Deine letzte Aktion wird noch gespeichert.');return true;}const originUser=accountUserId;
  if(verifiedRun?.getStatus().ended&&!lastVerified){toast('Bitte lass zuerst deine letzte Runde prüfen.');if(ui!=='results')results();return true;}
  accountBusy=true;
  try{const size=renderer.getSize(),run=await accounts.start({...options,viewport:{width:Math.max(240,size.width),height:Math.max(240,size.height)}});if(!accountActive()||accountUserId!==originUser)return true;verifiedRun?.destroy();lastVerified=null;game=gameFromServerSnapshot(run.initial,{storage:accountStorage});attachVerified(run);reflectionChoice=null;reflectionReason=null;reflectionStep='choice';reflectionReward=null;sleepOfferToken=null;pushNavigation('briefing');ui='briefing';lastCoreToken='';sync();audio.play({type:'click'});if(requestedQuickContext){requestedQuickContext=null;const address=new URL(location.href);address.searchParams.delete('quick');history.replaceState(history.state,'',address.pathname+address.search+address.hash);}}
  catch(error){handleAccountError(error,originUser);}finally{accountBusy=false;}return true;
}
async function accountAction(type,id,payload,{render=true,key}={}){
  const originUser=accountUserId;if(!accountActive())return null;accountBusy=true;
  try{const result=await accounts.action(type,id,payload,key);if(!accountActive()||accountUserId!==originUser)return null;applyAccountState(result,originUser);if(result.events)handle(result.events);if(render)refreshAccountView();return result;}
  catch(error){handleAccountError(error,originUser);return null;}finally{accountBusy=false;}
}
function refreshAccountView(){const view=captureView();restoringView=true;try{if(view.kind==='world-detail')inspectIndieWorld(selectedIndieWorld);else if(view.kind==='profile')playerMenu();else if(view.kind==='shop'||view.kind==='skins')shop(shopTab);else if(view.kind==='career')careerMenu();else if(view.kind==='dressing')openDressingRoom(previewSkinId);else if(view.kind==='leaderboard')void leaderboardMenu();else if(view.kind==='weekly')weeklyMenu();else if(view.kind==='achievements')achievementMenu();else if(view.kind==='abilities')abilities();else if(view.kind==='notifications')notifications();else if(view.kind==='results')results();else renderHUD();}finally{restoringView=false;}}
async function refreshAccount(){const originUser=accountUserId;try{const result=await accounts.restore();if(!result||accountUserId!==originUser||!accountActive())return false;applyAccountState(result,originUser);if(result.profile?.settings){updatePreferences(result.profile.settings);applyDisplayPreferences();updateSoundUI();}return result;}catch(error){handleAccountError(error,originUser);throw error;}}
async function leaveAccount(){
  const currentId=accounts.getSession()?.user?.id,currentToken=accounts.getSession()?.token;verifiedRun?.flush();try{await accounts.logout();}catch(error){toast(error.message);}
  if(accountUserId&&accountUserId!==currentId||accounts.getSession()&&accounts.getSession().token!==currentToken)return;detachAccount(currentId);toast('Abgemeldet. Dein Konto bleibt sicher online gespeichert.');
}
function handleAccountError(error,userId=accountUserId){if(userId&&accountUserId&&userId!==accountUserId)return;if(error.code==='STALE_SESSION')return;if(error.status===401){detachAccount(userId,{preserveTrace:true});accountUI.login();}toast(error.message);}
function detachAccount(userId=accountUserId,{preserveTrace=false}={}){
  resetUnlockEffects();
  verifiedRun?.destroy();verifiedRun=null;lastVerified=null;accountState=null;accountUserId=null;accountStorage?.clear();accountStorage=null;if(userId&&!preserveTrace)try{accounts.storage?.removeItem(traceKey(userId));}catch{}
  mentorResume=false;mentor?.clear();pendingGuides.clear();game=guestGame||new NinjaGame();guestGame=null;localLoggedIn=false;setSignedIn(game.storage,false);mapToken='';overviewToken='';journeyToken='';knownUnlocks=currentUnlocks();knownLevel=getPlayerProgress(game.profile).level;showLanding();resetNavigation();
}
function beginPurchase(type,id){
  const item=(type==='skin'?skinList():type==='world'?WORLDS:type==='background'?BACKGROUNDS:SKILLS).find(value=>value.id===id);if(!item)return;
  game.pause();accountUI.confirmPurchase({kind:type,name:item.name,cost:item.cost,description:item.description||'Deine Auswahl bleibt in deiner Sammlung.',preview:type==='skin'?playerPortrait(id):upgradeArt(type,id),onConfirm:async()=>{
    if(accountActive()){const result=await accountAction(type+'.buy',id,null,{render:false});if(!result)throw new Error('Der Kauf wurde nicht abgeschlossen. Prüfe deine Verbindung und dein Guthaben.');refreshAccountView();return;}
    const method={skin:'buySkin',world:'buyWorld',background:'buyBackground',skill:'buySkill'}[type],result=game[method](id);if(!good(result))throw new Error(why(result));save();refreshAccountView();renderHUD();toast('Freigeschaltet! Deine Auswahl ist in deiner Sammlung.');
  }});
}
function handleAccountClick(event){
  const element=event.target.closest('button,a');if(!element||element.disabled)return;
  const data=element.dataset,action=data.action;if(data.account==='close')return;if((data.gameRoute||data.route)){event.preventDefault();event.stopImmediatePropagation();navigateRoute(data.gameRoute||data.route);return;}
  if(data.accountView){event.preventDefault();event.stopImmediatePropagation();game.pause();dressingView?.setSuspended?.(true);const pending=data.accountView==='profile'?accountStartup?.takeReady():null;if(pending){void acceptAccount(pending).then(()=>accountUI.profile(game.profile));return;}const target=data.accountView==='profile'&&!accountActive()?'login':data.accountView;accountUI[target]?.();return;}
  const purchase=data.worldBuy?['world',data.worldBuy]:data.backgroundBuy?['background',data.backgroundBuy]:data.skillBuy?['skill',data.skillBuy]:data.skin&&!game.profile.unlockedSkins.includes(data.skin)?['skin',data.skin]:null;
  if(purchase){event.preventDefault();event.stopImmediatePropagation();beginPurchase(...purchase);return;}
  if(action==='discard-run'){event.preventDefault();event.stopImmediatePropagation();verifiedRun?.clear();verifiedRun?.destroy();verifiedRun=null;lastVerified=null;if(accountState)game.profile=clone(accountState.profile);showHome();toast('Als Übung abgeschlossen. Keine Kontobelohnung vergeben.');return;}
  if(action==='retry-run'){event.preventDefault();event.stopImmediatePropagation();void validateRun();return;}
  if(action==='account'){event.preventDefault();event.stopImmediatePropagation();accountUI.profile(game.profile);return;}
  if(!accountActive())return;
  const command=data.profileSkin?['skin.equip',data.profileSkin]:data.skin?['skin.equip',data.skin]:data.backgroundEquip?['background.equip',data.backgroundEquip]:data.superEquip?['super.equip',data.superEquip]:data.achievementClaim?['achievement.claim',data.achievementClaim]:data.dailyClaim?['daily.claim',data.dailyClaim]:data.podiumClaim?['podium.claim',data.podiumClaim]:data.careerClaim?['career.claim',data.careerClaim]:data.weeklyClaim?['weekly.claim',data.weeklyClaim]:action==='claim-weekly-skin'?['weekly.skin']:action==='read-notifications'?['notifications.read']:null;
  if(command){event.preventDefault();event.stopImmediatePropagation();void accountAction(...command);return;}
  if(data.unlockView&&data.notificationId){event.preventDefault();event.stopImmediatePropagation();void accountAction('notification.read',data.notificationId,null,{render:false}).then(result=>{if(!result)return;if(data.unlockView==='skill'){selectedSkill=data.unlockRef;abilities();}else if(data.unlockView==='achievement')achievementMenu();else if(data.unlockView==='level')playerMenu();else shop(data.unlockView==='world'?'worlds':data.unlockView==='skin'?'skins':'backgrounds');});return;}
  if(action==='logout'){event.preventDefault();event.stopImmediatePropagation();void leaveAccount();}else if(action==='delete-profile'){event.preventDefault();event.stopImmediatePropagation();accountUI.profile(game.profile);}
}
function navigateRoute(route,{replace=false}={}){
  accountNavigationRevision++;
  if(route==='guest'){if(!accountActive())accountStartup?.cancel({forget:true});if(accountActive()||localLoggedIn)showHome();else enterDojo();if(replace)history.replaceState(history.state,'',routeHash(ui));return;}
  if(route==='account'){accountActive()?accountUI.profile(game.profile):accountUI.login();return;}
  const aliases={worlds:'modes',dojos:'modes',play:'modes',campaign:'career',bazaar:'shop',dojo:'home',overview:'home'},target=aliases[route]||route;
  if(['login','register','recovery'].includes(target)){if(accountActive()){showHome();toast('Du bist bereits angemeldet.');}else accountUI[target]();return;}
  if(!localLoggedIn){showLanding();return;}
  if(target==='home'){if(ui!=='home')pushNavigation('home');showHome();}
  else if(target==='modes')modesMenu();else if(target==='practice')startAccessiblePractice();else{if(ui!==target)pushNavigation(target);restoreView({kind:target});saveNavigation();}
  if(replace)history.replaceState(history.state,'',routeHash(ui));
}

function disposeExperienceViews(){
  quickstartView?.destroy();quickstartView=null;$('ninja-quickstart-host')?.remove();
  dojoExerciseView?.destroy();dojoExerciseView=null;nimCoachView?.hide();
  if(introView){markNinjaIntroSeen(reflectionStorage(),reflectionScope());introView.destroy();lastIntroState=clone(introView.getState());introView=null;$('ninja-intro-host')?.remove();}
  playtimePanel?.destroy();playtimePanel=null;
  senseiView?.destroy();senseiView=null;codexView?.destroy();codexView=null;careerView?.destroy();careerView=null;
  if(dressingView){dressingView.destroy();lastDressingState=clone(dressingView.getState());dressingView=null;}
  practiceView?.destroy();practiceView=null;settingsUI?.destroy();
}
function openSenseiPath(){
  if(!openMenu('sensei'))return;
  dialog('NIMs Fokuspfad','<div id="sensei-experience-root"></div>','',{label:'NIMS DOJO · DEIN ALLTAG',classes:'sensei-experience-panel'});
  senseiView=createSenseiTrials({container:$('sensei-experience-root'),storage:reflectionStorage(),scope:reflectionScope(),onPractice:context=>startAccessiblePractice(context,{returnTo:'sensei'}),onExit:navigateBack});senseiView.show();
}
function openNotificationCodex(context='study'){
  experienceContext=['study','gaming','sleep'].includes(context)?context:'study';if(!openMenu('codex'))return;
  dialog('Symbollexikon','<div id="notification-codex-root"></div>','',{label:'NIMS DOJO · DEINE SIGNALE',classes:'notification-codex-panel'});
  codexView=createNotificationCodex({container:$('notification-codex-root'),context:experienceContext,onPractice:value=>{experienceContext=value;startAccessiblePractice(value,{returnTo:'codex'});},onExit:navigateBack});codexView.show();
}
function openDressingRoom(id=game.profile.selectedSkin){
  previewSkinId=SKINS.some(skin=>skin.id===id)?id:'default';if(!openMenu('dressing'))return;
  dialog('Deine Ninja-Garderobe','<div id="dressing-room-root"></div>','',{label:'ANPROBIEREN · DEIN EIGENER STIL',classes:'dressing-room-panel'});
  dressingView=createDressingRoom({container:$('dressing-room-root'),profile:clone(game.profile),initialSkin:previewSkinId,calmEffects:getPreferences().calmEffects,onOffer:skinId=>{shopFilter='all';shopRarity='all';shop('skins');requestAnimationFrame(()=>$('overlay-root').querySelector(`[data-skin-preview="${CSS.escape(skinId)}"]`)?.scrollIntoView({block:'center'}));},onExit:navigateBack});dressingView.show();
}
function renderLearningOverview(){
  if(ui!=='home'||!$('sensei-learning-progress'))return;
  const progress=readLearningProgress(reflectionStorage(),reflectionScope());
  paintText('sensei-learning-progress',!progress.available?(getLanguage()==='en'?'Learning in this session · storage unavailable':'Lernen in dieser Sitzung · Speicherung nicht verfügbar'):getLanguage()==='en'?`${progress.completed.length} / 12 situations understood · on this device`:`${progress.completed.length} / 12 Alltagssituationen verstanden · auf diesem Gerät`);
}

function quickstartEligible(){
  return Boolean(game&&localLoggedIn&&!quickstartShownInVisit&&(!accounts?.getSession()||accountActive())&&(game.profile.totalRuns||0)===0&&shouldShowNinjaQuickstart(reflectionStorage(),reflectionScope()));
}
function showNinjaQuickstart({force=false}={}){
  if(quickstartView||!game||sessionTimeBlocked()||(!force&&!quickstartEligible()))return false;
  game.pause();mentor?.clear();mentorResume=false;nimCoachView?.hide();
  const host=document.createElement('div');host.id='ninja-quickstart-host';document.body.append(host);
  const heardCuts=new Set();let heardMoves=0;void audio?.unlock();
  quickstartView=createNinjaQuickstart({container:host,storage:reflectionStorage(),scope:reflectionScope(),getLanguage,onLanguageChange,reducedMotion:getPreferences().calmEffects?true:undefined,
    onStateChange:state=>{
      if(!state.active||state.paused||state.blocked||document.hidden)return;
      for(const target of state.targets||[])if(target.cut&&!heardCuts.has(`${state.step}:${target.id}`)){heardCuts.add(`${state.step}:${target.id}`);audio?.play({type:'sliced',kind:'distraction',combo:state.combo||1});}
      if(state.moves>heardMoves&&state.step===1)audio?.play({type:'useful-passed'});heardMoves=state.moves;
    },
    onDone:result=>{
      const current=quickstartView;quickstartView=null;lastQuickstartState=clone(result);quickstartShownInVisit=true;current?.destroy();host.remove();
      if(accountActive())void accountAction('guide.seen','welcome',null,{render:false});else game.markGuideSeen('welcome');
      renderHUD();
    }
  });
  return quickstartView.show();
}
function canStartQuickstart(){return !sessionTimeBlocked()&&ui==='home'&&!introView&&!quickstartView&&!mentor?.isOpen()&&!accountUI?.isOpen()&&quickstartEligible();}
function maybeAutoQuickstart(){if(canStartQuickstart())showNinjaQuickstart();}
function openDojoExercise(context='study'){
  if(!['study','gaming','sleep'].includes(context)||sessionTimeBlocked()||!requirePlayer())return;
  pushNavigation('dojo-exercise');game.pause();mentor?.clear();clear();scene('dojo-exercise');
  const host=document.createElement('div');host.id='dojo-exercise-root';$('overlay-root').append(host);
  dojoExerciseView=createDojoExercise({container:host,context,getLanguage,onClose:()=>{if(navDepth>0)navigateBack();else inspectIndieWorld(context);},onComplete:()=>{nimCoachView?.hide();}});
  dojoExerciseView.show();saveNavigation();
}
function currentVisitProgress(){const scope=reflectionScope();if(!visitProgress.has(scope))visitProgress.set(scope,{rounds:0,correctDecisions:0});return visitProgress.get(scope);}
function sessionRecap(state=sessionBudgetGate?.getState()||{}){
  const progress=currentVisitProgress(),next=getCareerMissions(game.profile).find(item=>item.section==='main'&&item.available&&!item.completed);
  return {timeMs:Math.max(0,Number(state.usedMs)||0),activeTime:false,rounds:progress.rounds||null,correctDecisions:progress.correctDecisions||null,nextMission:next?tr(next.title):getLanguage()==='en'?'Choose your next dojo':'Wähle dein nächstes Dojo'};
}
function returnToHomepage(recap=sessionRecap()){
  const next=getCareerMissions(game.profile).find(item=>item.section==='main'&&item.available&&!item.completed);publishSessionRecap({...recap,nextMission:next?.title||'Wähle dein nächstes Dojo'});game?.pause();introView?.pause();quickstartView?.pause();dojoExerciseView?.pause();nimCoachView?.hide();save();location.assign(getSiteLocation().homeURL);
}
function ensureNimCoach(){
  if(nimCoach)return;
  const host=document.createElement('div');host.id='nim-coach-host';document.body.append(host);
  nimCoachView=createNimCoachView({container:host,getLanguage,portrait:ninjaPortrait(),getActors:()=>renderer?.getStats().players||[]});
  nimCoach=createNimCoach({getLanguage,onLine:line=>{if(running()&&!document.hidden)nimCoachView.show(line);}});
}
function ensureUnlockEffects(){
  if(unlockEffects)return unlockEffects;
  const host=document.createElement('div');host.id='unlock-effects-host';document.body.append(host);
  unlockEffects=createUnlockEffects({container:host,getLanguage,getPreferences,getActors:()=>renderer?.getStats().players||[],getTitle:event=>{if(event.language===getLanguage())return event.title;const item=unlockCatalog(event.type,event.id);return item?tr(item.name):event.title;}});
  return unlockEffects;
}
function showUnlockEffect(type,ref){
  if(languageRefresh||!running()||document.hidden||accountUI?.isOpen())return false;
  const item=unlockCatalog(type,ref);if(!item)return false;
  return ensureUnlockEffects().show({type,id:ref,title:tr(item.name),skinId:type==='skin'?ref:undefined});
}
function resetUnlockEffects(){unlockEffects?.destroy();unlockEffects=null;$('unlock-effects-host')?.remove();}
function updateNimCoach(){
  ensureNimCoach();const state=game.state;
  if(!running()||document.hidden){nimCoachView.hide();if(state.ended&&nimRound===state){nimCoach.endRound();nimRound=null;}return;}
  if(nimRound!==state){nimRound=state;nimCoach.beginRound({context:state.context});}
}
function showNinjaIntro({force=false}={}){
  if(introView||!game||!force&&!quickstartEligible())return false;
  game.pause();mentor?.clear();mentorResume=false;
  const host=document.createElement('div');host.id='ninja-intro-host';document.body.append(host);
  introView=createNinjaIntro({container:host,storage:reflectionStorage(),scope:reflectionScope(),skinId:game.profile.selectedSkin,audioPrefs:getPreferences,onDone:()=>{
    const current=introView;introView=null;current?.destroy();lastIntroState=current?clone(current.getState()):null;host.remove();if(accountActive())void accountAction('guide.seen','welcome',null,{render:false});else game.markGuideSeen('welcome');renderHUD();
  }});
  if(!introView.show({force})){introView.destroy();introView=null;host.remove();return false;}
  return true;
}
function setupSessionBudget(onFirstChoice){
  const host=document.createElement('div');host.id='session-budget-host';document.body.append(host);
  let first=true;
  sessionBudgetGate=createSessionBudgetGate({container:host,getLanguage,onLanguageChange:setLanguage,getRecap:sessionRecap,
    onBlock:blocked=>{
      if(blocked){
        audio?.update({paused:true},0);
        const round=Boolean(game?.state.started&&!game.state.ended&&game.state.scene==='playing'&&!game.state.paused);
        sessionBudgetFreeze={game,round,intro:introView,introPlaying:introView?.getState().playing===true,quickstart:quickstartView,quickstartPlaying:Boolean(quickstartView?.getState().active&&!quickstartView?.getState().paused),dojo:dojoExerciseView,dojoPlaying:Boolean(dojoExerciseView?.getState().active&&!dojoExerciseView?.getState().paused)};
        if(round)game.pause();introView?.pause();quickstartView?.pause();dojoExerciseView?.pause();nimCoachView?.hide();unlockEffects?.hide();const pointer=swipePointer;swipePointer=null;lastPoint=null;trail=[];if(pointer!==null&&$('world').hasPointerCapture?.(pointer))$('world').releasePointerCapture(pointer);save();
      }else{
        const frozen=sessionBudgetFreeze;sessionBudgetFreeze=null;
        if(frozen?.game===game&&frozen.round&&ui==='playing'&&!document.hidden)game.resume();
        if(frozen?.intro===introView&&frozen?.introPlaying&&!document.hidden)introView?.resume();
        if(frozen?.quickstart===quickstartView&&frozen?.quickstartPlaying&&!document.hidden)quickstartView?.resume();
        if(frozen?.dojo===dojoExerciseView&&frozen?.dojoPlaying&&!document.hidden)dojoExerciseView?.resume();
      }
    },
    onChoose:()=>{if(first){first=false;onFirstChoice?.();}maybeAutoQuickstart();renderPlaytimeOverview();},
    onHome:recap=>returnToHomepage(recap)
  });
}
function ensurePlaytime(){
  if(!game)return;const scope=reflectionScope();if(playtimeTracker&&scope===playtimeScope)return;
  playtimePanel?.destroy();playtimePanel=null;playtimeReminder?.destroy();playtimeTracker?.destroy();playtimeScope=scope;
  playtimeTracker=createPlaytimeTracker({storage:reflectionStorage(),scope});
  playtimeBadgeToken='';
}
function renderPlaytimeOverview(){
  if(ui!=='home'||!game)return;ensurePlaytime();let host=$('playtime-overview');
  if(!host){host=document.createElement('div');host.id='playtime-overview';host.className='playtime-overview';const anchor=$('ninja-hub');if(anchor)anchor.insertAdjacentElement('afterend',host);else return;}
  const summary=playtimeTracker.getSummary(),budget=sessionBudgetGate?.getState(),token=getLanguage()+':'+Math.floor(summary.totalSeconds)+':'+playtimeScope+':'+budget?.remainingSeconds;
  if(token!==playtimeBadgeToken){host.innerHTML=renderPlaytimeBadge(summary)+(budget&&!budget.blocked?renderSessionBudgetBadge(budget,{language:getLanguage()}):'');playtimeBadgeToken=token;}
}
function mountPlaytimeSettings(){
  ensurePlaytime();playtimePanel?.destroy();const container=$('overlay-root')?.querySelector('[data-playtime-panel-root]');
  if(container)playtimePanel=createPlaytimePanel({container,tracker:playtimeTracker,onReplayIntro:()=>showNinjaIntro({force:true}),onQuickstart:()=>showNinjaQuickstart({force:true})}).show();
}
function clearCurrentExperienceData(scope=reflectionScope()){
  if(playtimeScope===scope){playtimePanel?.destroy();playtimePanel=null;playtimeReminder?.destroy();playtimeReminder=null;playtimeTracker?.destroy();playtimeTracker=null;playtimeScope=null;}
  clearPlaytime(reflectionStorage(),scope);resetNinjaIntro(reflectionStorage(),scope);resetNinjaQuickstart(reflectionStorage(),scope);
}
function transferStatus(state){
  let host=$('guest-transfer-note');if(!host){host=document.createElement('aside');host.id='guest-transfer-note';host.className='guest-transfer-note';document.body.append(host);}
  const en=getLanguage()==='en';
  if(state.status==='awaiting-accept'&&state.profile)host.innerHTML=`<div role="dialog" aria-modal="true" aria-labelledby="transfer-title"><h2 id="transfer-title">${en?'Bring your ninja with you':'Nimm deinen Ninja mit'}</h2><p>${en?'Import this local guest profile on the new game address? The original remains on the old website.':'Diesen lokalen Gastspielstand an der neuen Spieladresse übernehmen? Das Original bleibt auf der alten Website erhalten.'}</p><p data-user-text>${escape(state.profile?.player?.username||'Ninja')}</p>${(game.profile.totalRuns||0)>0||(game.profile.coins||0)>0?`<p>${en?'The guest profile at this address will be replaced and backed up locally. Accounts are kept separate.':'Der Gastspielstand an dieser Adresse wird ersetzt und lokal gesichert. Konten bleiben getrennt.'}</p>`:''}<button type="button" class="btn primary" data-transfer-accept>${en?'Import guest profile':'Gastspielstand übernehmen'}</button><button type="button" class="btn ghost" data-transfer-cancel>${en?'Cancel':'Abbrechen'}</button></div>`;
  else{const copy={'awaiting-accept':en?'Confirm the transfer in the new dojo window.':'Bestätige die Übernahme im neuen Dojo-Fenster.',waiting:en?'The new dojo is opening. Confirm the transfer there.':'Das neue Dojo wird geöffnet. Bestätige die Übernahme dort.',complete:en?'Your guest profile has arrived. The original is kept.':'Dein Gastspielstand ist angekommen. Das Original bleibt erhalten.','popup-blocked':en?'Allow the new window, then try again.':'Erlaube das neue Fenster und versuche es erneut.',expired:en?'The transfer expired. Start it again from the old dojo.':'Die Übernahme ist abgelaufen. Starte sie im alten Dojo erneut.',failed:en?'The transfer could not be completed. Your original profile is kept.':'Die Übernahme konnte nicht abgeschlossen werden. Dein ursprünglicher Spielstand bleibt erhalten.','import-failed':en?'Import failed. Your original profile is kept.':'Die Übernahme ist fehlgeschlagen. Dein ursprünglicher Spielstand bleibt erhalten.'};host.innerHTML=`<p role="status">${copy[state.status]||copy.failed}</p><button type="button" class="btn ghost" data-transfer-cancel>${en?'Close':'Schließen'}</button>`;}
}
function installGuestTransfer(){
  transferReceiver=createGuestTransferReceiver({onStatus:transferStatus,onImport:async profile=>{
    if(accountActive())throw new Error('Bitte melde dich für die Übernahme zuerst ab.');
    const storage=game.storage||reflectionStorage(),candidate=new NinjaGame({storage:null});candidate.profile=clone(profile);candidate.storage=storage;
    if((game.profile.totalRuns||0)>0||(game.profile.coins||0)>0){
      try{storage.setItem('notification-ninja:guest-transfer-backup:v1',JSON.stringify({version:1,createdAt:Date.now(),profile:clone(game.profile)}));}
      catch{throw new Error('Eine Sicherung des vorhandenen Gastspielstands ist gerade nicht möglich.');}
    }
    if(!candidate.save().ok)throw new Error('Dein Browser konnte den Gastspielstand nicht speichern.');
    resetUnlockEffects();game=candidate;localLoggedIn=true;setSignedIn(storage,true);knownUnlocks=currentUnlocks();knownLevel=getPlayerProgress(game.profile).level;hubToken='';overviewToken='';journeyToken='';showHome();resetNavigation();
  }});transferReceiver.start();
  document.addEventListener('click',event=>{
    if(event.target.closest('[data-transfer-accept]')){event.preventDefault();void transferReceiver.accept();}
    if(event.target.closest('[data-transfer-cancel]')){event.preventDefault();transferSender?.destroy();transferReceiver?.destroy();$('guest-transfer-note')?.remove();}
    if(event.target.closest('[data-transfer-launch]')){event.preventDefault();transferSender?.destroy();transferSender=createGuestTransferSender({getProfile:()=>accountActive()?(guestGame?.profile||null):game.profile,onStatus:transferStatus});transferSender.start();}
  });
  const site=getSiteLocation();if(site.isLegacy){const host=document.createElement('aside');host.className='canonical-game-note';host.innerHTML=`<strong>${getLanguage()==='en'?'Your dojo has its own address':'Dein Dojo hat eine eigene Adresse'}</strong><a class="btn ghost" href="${canonicalGameURL('overview')}">${getLanguage()==='en'?'Open the new dojo':'Neues Dojo öffnen'}</a><button type="button" class="btn primary" data-transfer-launch>${getLanguage()==='en'?'Bring my guest profile':'Gastspielstand mitnehmen'}</button>`;$('home')?.append(host);}
}

function indieIcon(kind){
  const drawings={
    settings:'<path d="m13 3-1 4-4 2-4-1-2 5 3 3v4l-3 3 2 5 4-1 4 2 1 4h6l1-4 4-2 4 1 2-5-3-3v-4l3-3-2-5-4 1-4-2-1-4h-6Z"/><circle cx="16" cy="16" r="5"/>',
    home:'<path d="m4 12 12-9 12 9M8 11v17h16V11M13 28v-9h6v9"/>',
    play:'<path d="M4 6h24M6 9h20M9 7v22m14-22v22M6 18h20"/><path d="m12 2 4 3 4-3"/>',
    career:'<path d="m4 6 8-3 8 4 8-3v23l-8 3-8-4-8 3V6Zm8-3v23m8-19v23"/><path d="m8 18 5-6 7 7 5-7"/>',
    bazaar:'<path d="M5 14v15h22V14M3 14 7 4h18l4 10H3Zm5 0c0 5 8 5 8 0 0 5 8 5 8 0M12 29v-9h8v9"/>',
    ranking:'<path d="M3 29h26M5 29V16h6v13m2-1V5h6v23m2 1V12h6v17"/>',
    boss:'<path d="m5 5 20 20M9 3 3 9m20 14-4 4m6-22L5 25M23 3l6 6M9 23l4 4"/><path d="m4 26 3 3m18-3-3 3"/>',
    daily:'<rect x="4" y="6" width="24" height="23" rx="4"/><path d="M4 13h24M10 3v7m12-7v7m-12 8h2m6 0h2m-10 5h2m6 0h2"/>',
    zen:'<path d="M16 26C4 27 2 19 3 15c6 0 10 3 13 8 3-5 7-8 13-8 1 4-1 12-13 11Zm0-4C5 18 9 9 16 4c7 5 11 14 0 18Z"/>',
    weekly:'<path d="M9 4h14v10a7 7 0 0 1-14 0V4Zm0 2H4v5c0 5 5 7 7 7m12-12h5v5c0 5-5 7-7 7M16 21v6m-6 2h12"/>',
    gaming:'<path d="M10 8h12c7 0 13 22 8 23-4 1-7-7-11-7h-6c-4 0-7 8-11 7C-3 30 3 8 10 8Zm0 5v9m-4-5h8m9-3h.1m3 6h.1"/>',
    study:'<path d="M16 6C11 2 5 3 2 5v23c4-2 9-2 14 1 5-3 10-3 14-1V5c-3-2-9-3-14 1Zm0 0v23M6 10h6m-6 5h6m-6 5h6m8-10h6m-6 5h6m-6 5h6"/>',
    sleep:'<path d="M21 3A13 13 0 1 0 29 24 14 14 0 0 1 21 3Z"/><path d="m25 7 1 3 3 1-3 1-1 3-1-3-3-1 3-1 1-3Z"/>',
    master:'<path d="M16 3v25M5 9h22M8 9l-5 12h10L8 9Zm16 0-5 12h10L24 9ZM10 29h12"/>',
    arrow:'<path d="M5 16h22m-8-8 8 8-8 8"/>',
    start:'<path d="m11 5 17 11-17 11V5Z"/>'
  };
  return `<svg class="indie-icon" viewBox="0 0 32 32" fill="none" aria-hidden="true" stroke="currentColor" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round">${drawings[kind]||drawings.play}</svg>`;
}
const indieWorlds=[{id:'gaming',name:'Gaming-Dojo',description:'Dein Team. Dein Tempo. Dein Cyber-Dojo.'},{id:'study',name:'Schul-Dojo',description:'Sonnenlicht, Bücher und dein nächster klarer Gedanke.'},{id:'sleep',name:'Schlaf-Dojo',description:'Mondlicht, Laternen und ein ruhiger Abschluss.'},{id:'master',name:'Balance-Master',description:'Alle Welten. Ein Gefühl für die richtige Balance.'}];
function modesMenu(){
  if(!openMenu('modes'))return;
  const owned=game.profile.unlockedWorlds||['study'];
  const modes=[
    {id:'boss',name:'Boss Rush',action:'data-mode-start="boss-rush"',detail:'Drei Bosse. Drei Taktiken.',status:'Drei Herzen · drei Bosskämpfe'},
    {id:'daily',name:'Tages-Challenge',action:'data-mode-start="daily"',detail:accountActive()?'Gleiche Challenge für alle. Täglich neu.':'Als Gast üben. Für geprüfte Runs anmelden.',status:accountActive()?'SERVERZEIT UTC':'LOKALE ÜBUNG'},
    {id:'zen',name:'Zen-Training',action:'data-game-route="practice"',detail:'Wischen üben. Ohne Münzen und Rangliste.',status:'In Ruhe üben · ohne Zeitlimit'},
    {id:'weekly',name:'Wochenziele',action:'data-game-route="weekly"',detail:'Drei Ziele. Dein Bonus-Look.',status:'Erspielen · abholen · ausrüsten'}
  ];
  const cards=modes.map(mode=>`<button class="indie-mode-card" data-mode="${mode.id}" ${mode.action} aria-label="${escape(mode.name)}"><span class="indie-mode-art" aria-hidden="true"></span><span class="indie-mode-badge" aria-hidden="true">${indieIcon(mode.id)}</span><span class="indie-mode-copy"><strong>${escape(mode.name)}</strong><small>${escape(mode.detail)}</small><span class="indie-card-status">${escape(mode.status)}</span></span><span class="indie-card-play" aria-hidden="true">${indieIcon('start')}</span></button>`).join('');
  const worlds=indieWorlds.map(world=>`<button class="indie-world-card ${owned.includes(world.id)?'is-owned':'is-locked'}" data-world="${world.id}" data-world-inspect="${world.id}"><span class="indie-world-art" aria-hidden="true"></span><span class="indie-world-copy"><span class="indie-world-badge" aria-hidden="true">${indieIcon(world.id)}</span><strong>${escape(world.name)}</strong><span class="indie-world-enter">${owned.includes(world.id)?'Welt betreten':'Welt entdecken'} ${indieIcon('arrow')}</span>${!owned.includes(world.id)?'<small class="indie-world-lock">Neue Welt · mit Spielmünzen freischalten</small>':''}</span></button>`).join('');
  dialog('Spielen',`<div class="indie-mode-list" aria-label="Deine Herausforderungen">${cards}</div><div class="indie-section-title"><span aria-hidden="true">${indieIcon('play')}</span><h3>Spielwelten</h3></div><div class="indie-world-grid" aria-label="Deine Spielwelten">${worlds}</div><section class="indie-open-run indie-feature-run" data-feature-mode="open"><div class="indie-feature-art">${worldArt('master')}</div><div class="indie-feature-copy"><span class="eyebrow">DIE ENDLOSE PRÜFUNG</span><h3>Open Run</h3><p>Drei Herzen. Steigende Wellen.</p><div class="indie-feature-tags"><span>♥ ♥ ♥</span><span>∞ Ohne Rundenlimit</span><span>Gleiche Chancen</span></div><button class="btn primary" data-mode-start="open">Open Run starten ${indieIcon('arrow')}</button></div></section><section class="indie-extra-adventure indie-feature-run" data-feature-mode="campaign"><div class="indie-feature-art">${journeyArt('study')}</div><div class="indie-feature-copy"><span class="eyebrow">DEIN TAG IM DOJO</span><h3>Ein ganzer Tag</h3><p>Ein Run: Lernen → Gaming → Schlaf.</p><div class="indie-feature-tags"><span>☀ Lernen</span><span>遊 Gaming</span><span>☾ Zur Ruhe kommen</span></div><label for="indie-campaign-limit">Gaming-Rundenlimit<select id="indie-campaign-limit"><option value="45">45 Sekunden</option><option value="60">60 Sekunden</option><option value="90">90 Sekunden</option></select></label><button class="btn primary" data-mode-start="campaign">Abenteuer starten ${indieIcon('arrow')}</button></div></section>`, '',{label:'DEIN ABENTEUER BEGINNT HIER',classes:'modes-panel indie-play-panel'});
  $('indie-campaign-limit').value=$('gaming-limit').value;
}
function inspectIndieWorld(id){
  const world=indieWorlds.find(item=>item.id===id),catalog=WORLDS.find(item=>item.id===id);if(!world||!catalog)return;
  selectedIndieWorld=id;if(id!=='master')currentWorld=id;
  if(!openMenu('world-detail'))return;
  const lesson=WORLD_DETAILS[id];
  const learning=lesson?`<details class="indie-world-learning"><summary>Dojo-Tipps</summary><h3>${escape(lesson.subtitle)}</h3><p>${escape(lesson.story)}</p><h4>Hier lernst du:</h4><ul>${lesson.cues.map(cue=>`<li>${escape(cue)}</li>`).join('')}</ul><blockquote><strong>Sensei NIM</strong> <q>${escape(lesson.mentor)}</q></blockquote><button type="button" class="btn ghost" data-world-practice="${id}">Ohne Zeitdruck üben</button></details>`:'';
  const owned=(game.profile.unlockedWorlds||['study']).includes(id);
  const trial=id!=='master'?`<button class="btn ghost" data-quick-context="${id}">45 Sekunden testen</button>`:'';
  dialog(world.name,`<div class="indie-world-hero" data-world="${world.id}" aria-hidden="true"><span class="indie-world-art"></span></div><p class="indie-world-description">${escape(world.description)}</p><p class="muted">${owned?'Wähle dein Tempo. Los geht’s.':'Im Basar mit Spielmünzen freischalten.'}</p><label class="indie-world-difficulty" for="indie-world-difficulty">Dein Tempo<select id="indie-world-difficulty"><option value="easy">Entspannt</option><option value="normal">Normal</option><option value="hard">Profi</option></select></label><div class="indie-world-actions">${worldAction(catalog)}${trial}</div>${id!=='master'?`<button type="button" class="btn ghost dojo-exercise-open" data-dojo-exercise="${id}">${tr('Dojo-Move üben')} <span aria-hidden="true">→</span></button>`:''}${learning}`, `<button class="btn ghost" data-game-route="play">Zurück zu Spielen</button>`,{label:'DEINE WELT · DEIN TEMPO',classes:'indie-world-detail-panel'});
  $('indie-world-difficulty').value=$('difficulty-select').value;$('quick-difficulty').value=$('difficulty-select').value;
}
let currentWorld='study';
function dojosMenu(){modesMenu();}
function worldDetailsMenu(context='study'){if(!['study','gaming','sleep'].includes(context))return;currentWorld=context;selectedIndieWorld=context;inspectIndieWorld(context);}
let accountModalHistory=null;
function accountRouteChanged(kind){
  unlockEffects?.hide();
  if(kind==='profile'&&!accountActive()){const pending=accountStartup?.takeReady();if(pending){accountUI.close();void acceptAccount(pending).then(()=>accountUI.profile(game.profile));return;}}
  const route={login:'login',register:'register',recovery:'recovery',profile:'account'}[kind];
  if(!route||restoringView)return;
  const active=history.state?.ninjaAccountModal;
  if(active?.session===navSession){accountModalHistory=active;history.replaceState(history.state,'',`#${route}`);return;}
  saveNavigation();
  accountModalHistory={session:navSession,depth:navDepth,view:captureView(),revision:accountState?.revision??null};
  history.pushState({...history.state,ninjaAccountModal:accountModalHistory},'',`#${route}`);
}
function dismissAccountRoute(){
  dressingView?.setSuspended?.(false);
  if(restoringView)return;
  const active=history.state?.ninjaAccountModal;
  if(active?.session===navSession){accountModalHistory=active;history.back();return;}
  history.replaceState(history.state,'',routeHash(ui));
}
function navigateFromAccount(route){
  const active=history.state?.ninjaAccountModal;
  if(active?.session!==navSession){navigateRoute(route);return;}
  if(route===ui){dismissAccountRoute();return;}
  // Reuse the modal entry for the chosen game page instead of duplicating its base.
  restoringView=true;try{navigateRoute(route);}finally{restoringView=false;}
  navDepth=active.depth+1;accountModalHistory=null;saveNavigation();
}
function startAccessiblePractice(context='study',{returnTo=null,history=[]}={}){
  if(!requirePlayer())return;game.pause();mentor?.clear();clear();pushNavigation('practice');scene('practice');practiceView?.destroy();
  practiceReturnTo=['sensei','codex'].includes(returnTo)?returnTo:null;
  practiceView=createPractice({context,history,container:$('overlay-root'),onStateChange:saveNavigation,onExit:()=>{practiceView?.destroy();practiceView=null;if(practiceReturnTo)navigateBack();else showHome();},onFinish:()=>{}});practiceView.show?.();
}

const contexts={study:{name:'Lernzimmer',time:'16:00',goal:'Konzentriere dich auf deine Schulaufgabe.',pass:['Notizbuch & Stift','Schulaufgabe','Trinkpause'],slice:['Video-Feed','Gaming-Einladung','Werbung']},gaming:{name:'Gaming-Zimmer',time:'18:30',goal:'Deine Aufgaben sind erledigt. Zeit für dein Team!',pass:['Controller & Spieltipp','Dein Team','Zeitlimit-Erinnerung'],slice:['Endlos-Autoplay','Werbung','Unnötiger Klick-Alarm']},sleep:{name:'Traumzimmer',time:'22:30',goal:'Dein Tag ist vorbei. Finde in die Ruhe.',pass:['Kissen & Teddy','Mond & Ruhezeit'],slice:['Noch ein Video','Nur noch ein Match','Autoplay']}};
const modes={campaign:'Digitaler Tag',study:'Lernen',gaming:'Gaming',sleep:'Schlafen',master:'Balance Master',open:'Open Run'};
const list=value=>Array.isArray(value)?value:Object.entries(value||{}).map(([id,v])=>({id,...v}));
const skinList=()=>list(SKINS);
const skillById=id=>SKILLS.find(skill=>skill.id===id);
const difficultyFor=id=>DIFFICULTIES.find(difficulty=>difficulty.id===id)||DIFFICULTIES[0];
let game,renderer,audio,ui='home',sound=true,previousUI='home',lastCoreToken='',lastTime=performance.now(),saveClock=0,hudClock=0,swipePointer=null,lastPoint=null,trail=[],toastTimer,popTimer,contextTimer,popPriority=0;
let sleepOfferToken=null,fullscreen,localLoggedIn=false,leaderboard,leaderboardMode='open',leaderboardDifficulty='normal',leaderboardBusy=false,leaderboardRequest=0,deletionBusy=false;
let navDepth=0,navSession=String(Date.now()),restoringView=false,heartAnimationTimer;
let shopFilter='all',shopRarity='all';
let shopTab='worlds',mapToken='',overviewToken='',journeyToken='',superWasReady=false,selectedSkill='focus-root',mentor,mentorResume=false,knownUnlocks=new Set(),knownLevel=1;
const pendingGuides=new Set();
let hubToken='';
let selectedIndieWorld='study',selectedMissionId='study-01',weeklyMenuWeek='',reflectionChoice=null,reflectionReason=null,reflectionStep='choice',reflectionReward=null;
let requestedQuickContext=(()=>{const value=new URLSearchParams(location.search).get('quick');return ['study','gaming','sleep'].includes(value)?value:null;})();
const menuKinds=['dojo-exercise','sensei','codex','dressing','world-detail','modes','settings','career','weekly','help','skins','highscores','abilities','achievements','shop','profile','notifications','leaderboard','delete-profile'];
const money=()=>game.profile?.coins??0;
const adminTest=()=>accountActive()&&accountState?.account?.unlimitedCoins===true;
const moneyText=()=>adminTest()?'∞':money();
const good=r=>r?.ok===true;
const why=r=>r?.reason||'Diese Aktion ist gerade nicht möglich.';
const running=()=>!sessionTimeBlocked()&&ui==='playing'&&game.state.scene==='playing'&&!game.state.paused&&!mentor?.isOpen();
const resumeAvailable=()=>['playing','briefing','limit-choice'].includes(game.state?.scene);
const levelName=()=>game.state.mode==='daily'?'Deine Tagesherausforderung':['boss','boss-rush'].includes(game.state.mode)?'Stell dich Autoplay!':game.state.missionId?(getCareerMissions(game.profile).find(m=>m.id===game.state.missionId)?.title||'Deine nächste Mission'):game.state.mode==='open'?'Dein Open Run beginnt!':game.state.isTutorial?'Dein erstes Training':['Ab ins Lernzimmer!','Zeit zum Zocken!','Gute Nacht, Ninja!','Die bunte Bonusrunde'][game.state.levelIndex];
function toast(text,{duration=3600}={}){clearTimeout(toastTimer);paintText('toast-root',text);$('toast-root').classList.add('visible');toastTimer=setTimeout(()=>$('toast-root').classList.remove('visible'),duration)}
/* Decorative-only reward announcements. No XP, skins or coins are minted here. */
const celebrationQueue=[],celebrationSeen=new Set();
let celebrationActive=false,celebrationTimer=null;
const roundInProgress=()=>Boolean(game?.state.started&&!game.state.ended);
function rewardToast(text){if(!roundInProgress())toast(text);}
function showNextCelebration(){
 if(roundInProgress())return;
 const root=$('nn-celebration-root');if(!root){celebrationQueue.length=0;celebrationActive=false;return;}
 const next=celebrationQueue.shift();if(!next){celebrationActive=false;root.replaceChildren();return;}
 celebrationActive=true;
 const portrait=next.skinId&&game?.profile?.unlockedSkins?.includes(next.skinId)?playerPortrait(next.skinId):ninjaPortrait();
 root.innerHTML=`<div class="nn-celebration nn-celebration-${escape(next.kind)}" role="status">
  <span class="nn-celebration-avatar">${portrait}</span>
  <div><span class="nn-celebration-kicker">✦ NINJA-MEILENSTEIN ✦</span><h3>${escape(next.title)}</h3><p>${escape(next.detail)}</p></div>
  <span class="nn-celebration-spark s-one" aria-hidden="true">✦</span><span class="nn-celebration-spark s-two" aria-hidden="true">★</span><span class="nn-celebration-spark s-three" aria-hidden="true">✧</span><span class="nn-celebration-spark s-four" aria-hidden="true">✦</span>
 </div>`;
 if(getPreferences().calmEffects){root.querySelector('.nn-celebration')?.classList.add('is-calm');}
 clearTimeout(celebrationTimer);
 celebrationTimer=setTimeout(()=>{const card=root.querySelector('.nn-celebration');card?.classList.add('is-leaving');
  setTimeout(()=>{root.replaceChildren();celebrationActive=false;showNextCelebration();},getPreferences().calmEffects?0:300);
 },getPreferences().calmEffects?2400:3500);
}
function celebrateMilestone(kind,title,detail,skinId=null,key=null){
 const unique=key||kind+':'+title;
 if(celebrationSeen.has(unique))return;
 celebrationSeen.add(unique);
 if(celebrationQueue.length>=3)celebrationQueue.shift();
 celebrationQueue.push({kind,title,detail,skinId});
 if(!celebrationActive)showNextCelebration();
}
function celebrateUnlock(type,ref){
 if(!['skin','level','skill','achievement','world'].includes(type))return;
 const item=unlockCatalog(type,ref),message=unlockText(type,ref);if(!item||!message)return;
 const kind=type==='skin'?'skin':type==='level'?'level':type==='achievement'?'mission':type==='skill'?'skill':'mission';
 const text=type==='skin'?'Dein neuer Ninja-Look ist in der Garderobe verfügbar.':
  type==='level'?'Deine echten XP haben dich aufsteigen lassen.':
  type==='achievement'?'Dein Erfolg ist in deiner Sammlung gespeichert.':
  type==='world'?'Ein neuer Spielort ist bereit.':'Deine neue Fähigkeit ist freigeschaltet.';
 celebrateMilestone(kind,message.title,text,type==='skin'?ref:null,`unlock:${type}:${ref}`);
}
function save(){game.save();verifiedRun?.flush();$('save-indicator').textContent=accountActive()?verifiedRun&&!lastVerified?'Konto · Run wird am Ende geprüft':'Konto · bestätigter Fortschritt':game.storageFailed?'Speicherung blockiert · Sitzung spielbar':'Lokal gespeichert'}
function routeHash(kind){return '#'+({home:'overview',modes:'play','world-detail':'play',career:'campaign',shop:'bazaar',landing:'start',onboarding:'name'}[kind]||kind);}
function captureView(){return {kind:ui,exerciseContext:dojoExerciseView?.getState().context||currentWorld,shopTab,selectedSkill,selectedMissionId,selectedIndieWorld,practice:practiceView?.getState()||null,practiceReturnTo,experienceContext:codexView?.getState()?.context||experienceContext,previewSkinId:dressingView?.getState()?.skinId||previewSkinId,scroll:$('overlay-root').querySelector('.panel')?.scrollTop??window.scrollY};}
function saveNavigation(){if(restoringView)return;history.replaceState({ninjaNavigation:navSession,depth:navDepth,view:captureView()},'',routeHash(ui));}
function resetNavigation(){accountNavigationRevision++;navDepth=0;navSession=String(Date.now())+Math.random().toString(36).slice(2);saveNavigation();}
function pushNavigation(kind){if(restoringView||ui===kind)return;accountNavigationRevision++;saveNavigation();navDepth++;history.pushState({ninjaNavigation:navSession,depth:navDepth,view:{kind,shopTab,selectedSkill,selectedMissionId,scroll:0}},'',routeHash(kind));}
function restoreView(view){
  if(!localLoggedIn){showLanding();return;}
  restoringView=true;
  try{shopTab=view.shopTab||shopTab;selectedSkill=view.selectedSkill||selectedSkill;selectedMissionId=view.selectedMissionId||selectedMissionId;selectedIndieWorld=view.selectedIndieWorld||selectedIndieWorld;experienceContext=view.experienceContext||experienceContext;previewSkinId=view.previewSkinId||previewSkinId;
    const routes={'dojo-exercise':()=>openDojoExercise(view.exerciseContext||'study'),practice:()=>startAccessiblePractice(view.practice?.context||'study',{returnTo:view.practiceReturnTo,history:view.practice?.history||[]}),sensei:openSenseiPath,codex:()=>openNotificationCodex(experienceContext),dressing:()=>openDressingRoom(previewSkinId),dojos:modesMenu,world:()=>worldDetailsMenu(currentWorld),'world-detail':()=>inspectIndieWorld(selectedIndieWorld),modes:modesMenu,home:showHome,settings:settingsMenu,rest:showRest,career:careerMenu,weekly:weeklyMenu,profile:playerMenu,abilities,achievements:achievementMenu,notifications,shop:()=>shop(shopTab),skins,highscores,help,leaderboard:leaderboardMenu,'delete-profile':deleteProfileMenu,paused:pauseDialog,'sleep-choice':sleepChoice,playing:resume};
    if(routes[view.kind])routes[view.kind]();else if(view.kind==='briefing'&&game.state.scene==='briefing')briefing();else if(view.kind==='results'&&game.state.ended)results();else showHome();
  }finally{restoringView=false;}
  requestAnimationFrame(()=>{const panel=$('overlay-root').querySelector('.panel');if(panel)panel.scrollTop=view.scroll||0;else window.scrollTo(0,view.scroll||0);});
}
function navigateBack(){
  if(mentor?.isOpen()||deletionBusy)return;
  if(navDepth>0){history.back();return;}
  if(ui==='onboarding')showLanding();else if(ui==='paused'||ui==='sleep-choice')resume();else showHome();
}
function scene(next){
  if(next!=='playing')unlockEffects?.hide();
  if(languageRefresh&&ui===next)return;
  if(next==='playing'&&celebrationActive){clearTimeout(celebrationTimer);$('nn-celebration-root')?.replaceChildren();celebrationActive=false;}
  ui=next;document.body.dataset.ui=next;if(next!=='playing')comfortFeedback.stop?.();
  const menuOpen=menuKinds.includes(next)||next==='practice';
  document.body.classList.toggle('nn-menu-context',next==='home'||menuOpen);
  document.body.classList.toggle('is-menu',menuKinds.includes(next));
  document.body.classList.toggle('indie-menu-open',menuOpen);
  const route=({home:'home',modes:'play','world-detail':'play',career:'campaign',weekly:'play',sensei:'play',codex:'play',dressing:'bazaar',shop:'bazaar'}[next]||next);
  for(const nav of document.querySelectorAll('[data-game-route],[data-route]')){
    const target=nav.dataset.gameRoute||nav.dataset.route;
    if(target===route)nav.setAttribute('aria-current','page');else nav.removeAttribute('aria-current');
  }
  const lobby=['home','landing','onboarding','rest'].includes(next);
  const navigation=$('indie-bottom-nav');if(navigation)navigation.hidden=!localLoggedIn||!['home',...menuKinds,'practice'].includes(next);
  $('home').hidden=next!=='home';if($('landing'))$('landing').hidden=next!=='landing';$('hud').hidden=lobby||menuKinds.includes(next)||next==='practice';
  document.body.classList.toggle('is-landing',next==='landing'||next==='onboarding');document.body.classList.toggle('is-playing',!lobby&&!menuOpen);document.body.classList.toggle('is-paused',next!=='playing');
  swipePointer=null;lastPoint=null;renderer.resize();const size=renderer.getSize();game.resize(size.width,size.height);saveNavigation();
}
function dialog(title,body,actions,{label='NOTIFICATION NINJA',classes=''}={}){
  if(!languageRefresh)disposeExperienceViews();
  const page=menuKinds.includes(ui)&&ui!=='delete-profile';
  const backLabel=ui==='onboarding'?'Startseite':ui==='paused'?'Weiterspielen':'Zurück';
  const header=`<header class="panel-header"><button class="panel-back" data-action="nav-back" aria-label="${backLabel}"><span aria-hidden="true">←</span> ${backLabel}</button><span class="panel-header-title">${ui==='onboarding'?'DEIN NINJA':'NOTIFICATION NINJA'}</span>${localLoggedIn?'<button class="panel-home" data-action="home" aria-label="Zur Dojo-Übersicht">Übersicht</button>':''}</header>`;
  const masthead=page?'<div class="indie-masthead" aria-hidden="true"><img src="./assets/indie-wordmark.png" alt="" /></div>':'';
  const tools=page?`<div class="indie-page-tools">${languageButtons()}<div><button type="button" class="indie-profile-tool" data-action="profile" aria-label="Dein Ninja-Profil öffnen">${indieIcon('home')}<span>Dein Ninja</span></button><button type="button" class="indie-account-tool" data-account-view="profile">Konto</button><button type="button" class="access-settings" data-open-settings aria-label="Einstellungen öffnen">${indieIcon('settings')}<span>Einstellungen</span></button></div></div>`:'';
  const markup=`<div class="modal-shade ${page?'indie-page-shade':''}"><section class="panel ${classes} ${page?'indie-page':''}" role="${page?'region':'dialog'}" ${page?'':'aria-modal="true"'} aria-labelledby="dialog-title">${header}${masthead}${tools}<div class="eyebrow">${label}</div><h2 id="dialog-title">${title}</h2>${body}${actions?`<div class="overlay-actions">${actions}</div>`:''}</section></div>`;
  if(languageRefresh)patchViewMarkup($('overlay-root'),markup);else $('overlay-root').innerHTML=markup;
  applyTheme();
  if(!languageRefresh)$('overlay-root').querySelector('button:not(:disabled),input')?.focus({preventScroll:true});
}
function clear(){disposeExperienceViews();$('overlay-root').replaceChildren()}
function button(label,action,kind='primary'){return `<button class="btn ${kind}" data-action="${action}">${label}</button>`}
function showHome(){if(!localLoggedIn||!game.profile.player.username){showLanding();return;}game.pause();save();clear();scene('home');updateLanguageControls();drawPreviews($('quick-play'));$('continue').hidden=!resumeAvailable();lastCoreToken='';$('stop-button').hidden=true;document.body.classList.remove('is-flow','is-overloaded');renderHUD()}
function requirePlayer(){if(localLoggedIn&&game.profile.player.username)return true;showLanding();return false;}
function usernameForm(rename=false){return `<form id="username-form" novalidate><label for="username-input">${rename?'Dein Ninja-Name':'Wie soll dein Ninja heißen?'}</label><input id="username-input" name="username" type="text" autocomplete="nickname" autocapitalize="off" spellcheck="false" maxlength="36" value="${escape(game.profile.player.guest?'':game.profile.player.username)}" placeholder="z. B. KeksNinja" aria-describedby="username-help username-error" required><p id="username-help" class="muted">3–18 Zeichen · Buchstaben, Zahlen, Leerzeichen, _ oder -</p><p id="username-error" class="form-error" role="alert"></p><button class="btn primary" type="submit">${rename?'Namen speichern':'Mein Dojo eröffnen →'}</button></form>`;}
function showOnboarding(){pushNavigation('onboarding');game.pause();clear();scene('onboarding');$('hud').hidden=true;dialog('Dein Ninja. Dein Abenteuer.',`<div class="profile-avatar">${ninjaPortrait()}</div><p>Dein Ninja-Name ist freiwillig. Wähle einen Spitznamen, wenn du dein Profil persönlicher machen oder später ein Ergebnis veröffentlichen möchtest.</p>${usernameForm()}<p class="local-profile-note">Dein Profil wird auf diesem Gerät gespeichert. Kein Passwort, keine E-Mail. Münzen und vorhandene Freischaltungen bleiben erhalten.</p>`,'',{label:'WILLKOMMEN IN DEINEM DOJO',classes:'onboarding-panel'});}
function xpMarkup(progress){return `<div class="xp-track" role="progressbar" aria-label="Fortschritt zum nächsten Level" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(progress.progress*100)}"><span style="width:${progress.progress*100}%"></span></div><small class="xp-caption">${progress.xp-progress.currentXP} / ${progress.nextXP-progress.currentXP} XP bis Level ${progress.level+1}</small>`;}
function renderJourney(){
  if(ui!=='home'||!$('journey-overview')||!$('daily-challenges'))return;
  const rank=getRank(game.profile),daily=getDailyChallenges(game.profile),token=JSON.stringify([rank.id,rank.xp,game.profile.selectedSkin,daily]);
  if(token===journeyToken)return;journeyToken=token;
  $('journey-overview').innerHTML=`<article class="journey-card"><div class="rank-medallion">${playerPortrait(game.profile.selectedSkin)}</div><div><small>DEIN NINJA-RANG</small><h3>${escape(rank.name)}</h3><p>${rank.nextRank?`${rank.needed.toLocaleString(getLocale())} XP bis ${escape(rank.nextRank.name)}`:'Du bist Großmeister. Dein Dojo feiert dich!'}</p><div class="rank-progress" role="progressbar" aria-label="Nächster Ninja-Rang" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(rank.progress*100)}"><span style="width:${rank.progress*100}%"></span></div><small>${rank.nextRank?.skin?'Beim Rangaufstieg wartet ein neues Outfit.':'Ränge wachsen mit deinen gesicherten XP.'}</small></div></article>`;
  const ordered=[...daily].sort((a,b)=>(a.claimed?2:a.completed?0:1)-(b.claimed?2:b.completed?0:1));
  $('daily-challenges').innerHTML=`<div class="daily-heading"><h3>Deine drei Tagesmissionen</h3><small>Neue Aufgaben jeden Tag · bis zu 9 Münzen. Gewertete Runden ab 8 richtigen Entscheidungen zählen; Training zählt nicht.</small></div><div class="daily-grid">${ordered.map(task=>`<article class="daily-card ${task.claimed?'is-claimed':task.completed?'is-claimable':''}" data-daily-card="${task.id}"><span class="daily-icon" aria-hidden="true">${upgradeArt('achievement',({combo:'combo-10',keep:'careful-stage',slice:'first-cut',flow:'flow-five',clock:'runs-10',ninja:'runs-25',study:'context-master',focus:'correct-250'})[task.icon]||'correct-250')}</span><h4>${escape(task.title)}</h4><p>${escape(task.description)}</p><small>${task.current} / ${task.target} · +${task.reward} Münzen</small><button class="btn daily-claim ${task.completed&&!task.claimed?'primary':'ghost'}" data-daily-claim="${task.id}" ${!task.completed||task.claimed?'disabled':''}>${task.claimed?'Abgeholt ✓':task.completed?'Münzen abholen':'Noch offen'}</button></article>`).join('')}</div>`;
}
function claimDaily(id){const result=game.claimDailyReward(id);if(!good(result)){toast(why(result));return;}handle(result.events||[]);journeyToken='';audio.play({type:'coin-earned',amount:result.reward});toast(`Tagesmission: +${result.reward} Münzen!`);renderHUD();save();if(ui==='weekly')weeklyMenu();}
function adventureArt(kind='map'){
  const frame='<circle cx="40" cy="40" r="35" fill="#ffedbf" stroke="#ae8757" stroke-width="2"/>';
  const drawing=kind==='boss'?'<path d="m14 25 17 8 9-16 9 16 17-8-8 25-18 13-18-13-8-25Z" fill="#bb987c" stroke="#735f57" stroke-width="2.5" stroke-linejoin="round"/><path d="m14 25 20 18-12 7m44-25L46 43l12 7M40 17v27" fill="none" stroke="#f5dfbc" stroke-width="2" stroke-linejoin="round"/><path d="m31 44 9-9 9 9-9 14-9-14Z" fill="#e6bf89" stroke="#735f57" stroke-width="2"/><path d="m37 42 8 5-8 5V42Z" fill="#fff1c9"/><path d="m25 35 7 3m23-3-7 3" stroke="#5d5656" stroke-width="3" stroke-linecap="round"/>':kind==='weekly'?'<path d="M24 24h32v32H24z" fill="#fff7e2" stroke="#715f58" stroke-width="2.5" stroke-linejoin="round"/><path d="M24 33h32M32 19v9m16-9v9" stroke="#715f58" stroke-width="3" stroke-linecap="round"/><path d="m40 37 3 6 7 1-5 5 1 7-6-4-6 4 1-7-5-5 7-1z" fill="#efb95e" stroke="#a17c3f" stroke-width="1.5"/>':kind==='sleep'?'<path d="M48 19a23 23 0 1 0 13 34A24 24 0 0 1 48 19Z" fill="#aa98c7" stroke="#64566d" stroke-width="2.5"/><path d="m55 21 2 5 6 1-5 3 1 6-4-4-5 1 3-5-1-5z" fill="#f6ce76"/>':kind==='open'?'<path d="M40 40C24 13 12 25 16 42s16 16 24-2c16-27 28-15 24 2S48 58 40 40Z" fill="none" stroke="#7d9882" stroke-width="7" stroke-linecap="round"/>':kind==='gaming'?'<path d="M29 28h22c8 0 15 27 8 28-6 1-10-9-14-9H35c-4 0-8 10-14 9-7-1 0-28 8-28Z" fill="#ad9bc7" stroke="#64566d" stroke-width="2.5"/><path d="M28 34v12m-6-6h12" stroke="#64566d" stroke-width="3" stroke-linecap="round"/><circle cx="51" cy="36" r="3" fill="#ed967d"/><circle cx="56" cy="43" r="3" fill="#f4d578"/>':kind==='study'?'<path d="M23 19h30v41H23z" fill="#a3c6aa" stroke="#647461" stroke-width="2.5" stroke-linejoin="round"/><path d="M28 19v41m8-29h11m-11 8h11m-11 8h8" stroke="#fff6d6" stroke-width="2.5" stroke-linecap="round"/><path d="m54 47 8-22 4 2-8 22-5 6z" fill="#e7b86a" stroke="#8e7050" stroke-width="2"/>':'<path d="m20 24 13-5 15 7 13-4v34l-13 5-15-7-13 5V24Z" fill="#b9cba4" stroke="#7c795b" stroke-width="2.5" stroke-linejoin="round"/><path d="M33 19v35m15-28v35" stroke="#fff6d6" stroke-width="2"/><path d="m28 43 8-8 8 9 9-9" fill="none" stroke="#a87b52" stroke-width="3" stroke-linecap="round" stroke-dasharray="2 5"/><circle cx="53" cy="34" r="4" fill="#eea17b" stroke="#805e55" stroke-width="2"/>';
  return `<svg viewBox="0 0 80 80" fill="none" aria-hidden="true">${frame}${drawing}</svg>`;
}
function missionArt(mission){return adventureArt(mission.bossId?'boss':mission.mode==='open'?'open':['study','gaming','sleep'].includes(mission.mode)?mission.mode:'map');}
function progressMarkup(current,target,label){const cap=Math.max(1,Number(target)||1),value=Math.min(cap,Math.max(0,Number(current)||0));return `<div class="adventure-progress" role="progressbar" aria-label="${escape(label)}" aria-valuemin="0" aria-valuemax="${cap}" aria-valuenow="${value}"><span style="width:${Math.round(value/cap*100)}%"></span></div>`;}
function renderAdventureOverview(){
  if(ui!=='home')return;const missions=getCareerMissions(game.profile),weekly=getWeeklyChallenges(game.profile),reward=getWeeklyReward(game.profile),pending=missions.filter(m=>m.completed&&!m.claimed).length,weeklyReady=weekly.filter(m=>m.completed&&!m.claimed).length;
  const main=missions.filter(m=>m.section==='main'),next=main.find(m=>m.available&&!m.completed)||main.find(m=>m.available)||main[0],progress=getPlayerProgress(game.profile),p=game.profile;
  const token=JSON.stringify([p.player.username,p.selectedSkin,p.coins,progress.xp,next?.id,next?.completed,accountActive(),resumeAvailable()]);
  if(token!==hubToken&&$('ninja-hub')){hubToken=token;$('ninja-hub').innerHTML=`<div class="hub-village"><div class="hub-scenery" aria-hidden="true">${sceneArt('village')}</div><div class="hub-greeting"><span class="eyebrow">DEIN NINJA-HUB</span><h1 data-user-text translate="no">${escape(p.player.username)}</h1><span class="hub-save-kind">${accountActive()?'Online-Konto · bestätigter Fortschritt':'Gastprofil · auf diesem Gerät'}</span></div><div class="hub-portrait">${playerPortrait(p.selectedSkin)}</div><div class="hub-stats"><span class="hub-stat-level"><span aria-hidden="true">✦</span><strong>Level ${progress.level}</strong></span><span class="hub-stat-xp"><span aria-hidden="true">★</span><strong>${progress.xp}</strong> XP</span><span class="hub-stat-coins"><span aria-hidden="true">●</span><strong>${moneyText()}</strong> Münzen</span></div></div><div class="hub-identity"><div class="hub-progress">${xpMarkup(progress)}</div><section class="hub-mission"><span class="hub-mission-emblem" aria-hidden="true">${indieIcon('career')}</span><div><small>DEINE NÄCHSTE MISSION</small><strong>${escape(next?.title||'Lernen')}</strong>${next?progressMarkup(next.current,next.target,next.title):''}</div></section><button class="btn primary hub-play" data-game-route="play">${indieIcon('start')} Spielen ${indieIcon('arrow')}</button><a class="hub-other-modes" href="#campaign" data-game-route="campaign">Deine Karriere ansehen ${indieIcon('arrow')}</a></div>`;}

  paintText('career-status',pending?`${pending} Münzbelohnung${pending===1?'':'en'} abholen`:`${missions.filter(m=>m.completed).length} / ${missions.length} Missionen · drei Bosse`);
  paintText('weekly-status',weeklyReady?`${weeklyReady} Belohnung${weeklyReady===1?'':'en'} bereit`:reward.ready&&!reward.claimed?'Dein Wochen-Outfit ist bereit':`${weekly.filter(m=>m.completed).length} / 3 Aufgaben · besonderes Outfit`);
  $('career-button').classList.toggle('has-reward',pending>0);$('weekly-button').classList.toggle('has-reward',weeklyReady>0||reward.ready&&!reward.claimed);
}
function careerRewardCard(mission){return `<article class="adventure-reward" data-career-reward="${mission.id}"><span>${missionArt(mission)}</span><div><small>MISSION GESCHAFFT</small><strong>${escape(mission.title)}</strong></div><button class="btn primary" data-career-claim="${mission.id}">+${mission.reward} Münzen abholen</button></article>`;}
function careerMenu({showDetails=false}={}){
  if(ui!=='career'&&!openMenu('career'))return;
  const missions=getCareerMissions(game.profile),selected=missions.find(m=>m.id===selectedMissionId)||missions.find(m=>m.section==='main'&&m.available&&!m.completed)||missions.find(m=>m.section==='main');
  if(!selected)return;
  selectedMissionId=selected.id;
  dialog('Deine Karriere',legendaryCareer({missions,selectedId:selectedMissionId}),
     '',
    {label:'KARRIERE · 18 MISSIONEN · 3 BOSSE',classes:'legend-career-panel'});
  careerView=createCareerExperience({container:$('overlay-root')});if(showDetails)careerView.openDetails({missionId:selectedMissionId,trigger:$('overlay-root').querySelector(`[data-mission-inspect="${CSS.escape(selectedMissionId)}"]`)});
  renderHUD();
  // Mission hints are now embedded in the small NIM guide, not a blocking dialog.
}
function weeklyTaskArt(task){const image={correct:'correct-250',cuts:'first-cut',useful:'careful-stage',streak:'combo-25',precise:'careful-stage',flow:'flow-five',runs:'runs-10'}[task.metric];return image?upgradeArt('achievement',image):adventureArt(task.metric==='openSeconds'?'open':task.metric==='study'?'study':'weekly');}
function weeklyMenu(){
  if(ui!=='weekly'&&!openMenu('weekly'))return;const week=getWeekInfo(Date.now(),game.profile.accountCalendar),tasks=getWeeklyChallenges(game.profile),reward=getWeeklyReward(game.profile),skin=reward.skin;weeklyMenuWeek=week.week;
  const ordered=[...tasks].sort((a,b)=>(a.claimed?2:a.completed?0:1)-(b.claimed?2:b.completed?0:1));
  const daily=getDailyChallenges(game.profile).sort((a,b)=>(a.claimed?2:a.completed?0:1)-(b.claimed?2:b.completed?0:1));
  const dailyCards=daily.map(task=>`<article class="weekly-card daily-task-card ${task.claimed?'is-claimed':task.completed?'is-ready':''}" data-daily-task="${task.id}"><span class="weekly-task-art">${weeklyTaskArt(task)}</span><small>${task.claimed?'BELOHNUNG GESICHERT':task.completed?'GESCHAFFT · MÜNZEN BEREIT':'DEIN TAGESZIEL'}</small><h3>${escape(task.title)}</h3><p>${escape(task.description)}</p>${progressMarkup(task.current,task.target,task.title)}<div class="weekly-task-meta"><span>${task.current} / ${task.target}</span><strong>+${task.reward} Münzen</strong></div><button class="btn ${task.completed&&!task.claimed?'primary':'ghost'}" data-daily-claim="${task.id}" ${!task.completed||task.claimed?'disabled':''}>${task.claimed?'Abgeholt ✓':task.completed?'Münzen abholen':'Noch offen'}</button></article>`).join('');
  const dailyBoard=`<section class="weekly-daily-board" aria-labelledby="daily-board-title"><header><span class="eyebrow">DEIN TAG, DEIN TEMPO</span><h3 id="daily-board-title">Deine Tagesziele</h3><p>${game.profile.accountCalendar==='utc'?'Neue Tagesziele beginnen um 00:00 UTC.':'Neue Tagesziele beginnen um Mitternacht nach der Uhr dieses Geräts.'} Training zählt nicht. Du holst Belohnungen selbst ab.</p></header><div class="weekly-grid">${dailyCards}</div></section>`;
  const cards=ordered.map(task=>`<article class="weekly-card ${task.claimed?'is-claimed':task.completed?'is-ready':''}" data-weekly-task="${task.id}"><span class="weekly-task-art">${weeklyTaskArt(task)}</span><small>${task.claimed?'BELOHNUNG GESICHERT':task.completed?'GESCHAFFT · MÜNZEN BEREIT':'DEINE WOCHENMISSION'}</small><h3>${escape(task.title)}</h3><p>${escape(task.description)}</p>${progressMarkup(task.current,task.target,task.title)}<div class="weekly-task-meta"><span>${task.current} / ${task.target}</span><strong>+${task.reward} Münzen</strong></div><button class="btn ${task.completed&&!task.claimed?'primary':'ghost'}" data-weekly-claim="${task.id}" ${!task.completed||task.claimed?'disabled':''}>${task.claimed?'Abgeholt ✓':task.completed?'Münzen abholen':'Noch offen'}</button></article>`).join('');
  dialog('Kleine Ziele. Besonderer Stil.',`<div class="weekly-period"><span>${adventureArt('weekly')}</span><div><strong>${escape(week.label)}</strong><p>Neue Aufgaben am Montag. Spiele in deinem Tempo – ohne tägliche Anwesenheitspflicht.</p></div></div><section class="weekly-skin-showcase ${reward.claimed?'is-owned':reward.ready?'is-ready':''}" style="--weekly-color:${escape(skin.color||'#b278ae')}"><div class="weekly-skin-preview">${playerPortrait(skin.id)}<span aria-hidden="true">✦</span></div><div><span class="eyebrow">DEIN WOCHEN-OUTFIT</span><h3>${escape(skin.name)}</h3><p>${escape(skin.description)}</p><small>${reward.completed} / ${reward.total} Aufgaben geschafft · Looks wechseln im Wochenrhythmus.</small><div class="weekly-skin-actions"><button class="btn ${reward.claimed?'ghost':'primary'}" data-action="claim-weekly-skin" ${!reward.ready||reward.claimed?'disabled':''}>${reward.claimed?'In deiner Garderobe ✓':reward.ready?'Outfit freischalten ✦':'Drei Aufgaben meistern'}</button>${reward.claimed?button('Outfit anziehen','profile','ghost'):''}</div></div></section><p class="weekly-fairness">Deine Karriere und freigeschalteten Looks bleiben erhalten. ${game.profile.accountCalendar==='utc'?'Neue Wochenaufgaben beginnen montags nach UTC.':'Neue Wochenaufgaben beginnen montags nach der Uhr dieses Geräts.'} Abholbereite Münzen stehen zuerst; gesicherte Aufgaben rutschen nach unten.</p><div class="weekly-grid">${cards}</div>${dailyBoard}<aside class="weekly-learning">${ninjaPortrait()}<p><strong>NIMs Tipp:</strong> Eine Runde darf enden, bevor du müde wirst. Die Aufgaben sammeln sich über mehrere Runden; Training zählt nicht.</p></aside>`,button('Zur Karrierekarte','career','ghost'),{label:'DREI WOCHENMISSIONEN · EIN BESONDERES OUTFIT',classes:'weekly-panel'});renderHUD();guideOnce('weekly',{title:'Eine Woche, drei neue Ziele!',text:'Spiele normale Runden, Open Runs oder die Karriere. Passende Ergebnisse füllen die Wochenaufgaben. Jede Münzbelohnung holst du einzeln ab. Wenn alle drei Ziele geschafft sind, kannst du das Wochen-Outfit freischalten und in deinem Profil anziehen.',animation:'achievement'});
}
function launchMission(id){
  if(accountActive()){void unlockMusic();void fullscreen.enter();void startAccountRun({kind:'mission',missionId:id,difficulty:$('difficulty-select').value,gamingLimit:Number($('gaming-limit').value)});return;}
  if(!requirePlayer())return;void unlockMusic();void fullscreen.enter();const size=renderer.getSize();game.resize(size.width,size.height);const result=game.startMission(id,{difficulty:$('difficulty-select').value,gamingLimit:Number($('gaming-limit').value)});if(!good(result)){toast(why(result));return;}selectedMissionId=id;reflectionChoice=null;reflectionReason=null;reflectionStep='choice';reflectionReward=null;sleepOfferToken=null;pushNavigation('briefing');ui='briefing';lastCoreToken='';handle(result.events||[]);sync();audio.play({type:'click'});
}
function claimAdventure(kind,id){
  const result=kind==='career'?game.claimCareerReward(id):kind==='weekly'?game.claimWeeklyReward(id):game.claimWeeklySkin();if(!good(result)){toast(why(result));return;}handle(result.events||[]);audio.play({type:kind==='skin'?'skill-unlocked':'coin-earned'});toast(kind==='skin'?'Wochen-Outfit freigeschaltet! Wähle es in deinem Profil aus.':`+${result.reward||0} Münzen gesichert!`);if(kind==='career')careerMenu();else weeklyMenu();observeProgress();renderHUD();save();
}
function bossDescriptor(){return AUTOPLAY_BOSSES.find(b=>b.id===(game.state.boss?.id||game.state.bossId));}
function bossBriefing(){
  const s=game.state,boss=bossDescriptor(),mission=getCareerMissions(game.profile).find(m=>m.id===s.missionId);scene('briefing');dialog(escape(boss?.name||boss?.title||mission?.title||'Autoplay fordert dich heraus!'),`<div class="boss-briefing-hero"><div>${adventureArt('boss')}</div><section><span class="eyebrow">DREI PHASEN · EIN KLARES ZIEL</span><h3>Durchtrenne den Endlos-Loop.</h3><p>${escape(boss?.description||'Schneide Ablenkungen und lass hilfreiche Signale passieren.')}</p></section></div><details class="briefing-how boss-phase-details"><summary>Die drei Bossphasen</summary><ol class="boss-phase-guide"><li><strong>01 · Ankommen</strong><span>Lies dein aktuelles Ziel. Die ersten Wellen geben dir Zeit.</span></li><li><strong>02 · Klar bleiben</strong><span>Wolken und Signale kündigen dichtere Wellen vorher an.</span></li><li><strong>03 · Loop brechen</strong><span>Bleib gezielt, bis die Boss-Energie leer ist.</span></li></ol></details><div class="briefing-quickinfo"><span>♥ ${s.maxLives} Herzen</span><span>✦ ${s.boss?.maxHealth||boss?.health||boss?.target||20} Boss-Energie</span><span>◷ Kein Zeitdruck</span></div><p class="briefing-rule">Das Zimmer bestimmt, was gerade hilfreich ist. Falsche Schnitte und verpasste Ablenkungen kosten ein Herz. Die Wellen warten, während du pausierst.</p>`,button('Autoplay herausfordern →','next')+button('Zur Karrierekarte','career','ghost'),{label:'DEINE KARRIERE · AUTOPLAY-BOSSKAMPF',classes:'boss-briefing-panel'});save();guideOnce('boss-intro',{title:'Autoplay möchte immer noch eine Runde!',text:'Öffne zuerst die Verteidigung: Bewahre Fokus- und Ruhe-Symbole oder schneide Glitch-Muster. Im offenen Angriffsfenster schwächen richtige Entscheidungen den Boss. Achte auf die angekündigten Phasen und Wellen. Du musst den Boss nicht anklicken. Pausen sind jederzeit möglich.',animation:'swipe'});
}
function renderBossHUD(){
  const hud=$('boss-hud'),s=game.state,b=s.boss;paintProperty(hud,'hidden',!(ui==='playing'&&['boss','boss-rush'].includes(s.mode)&&b));if(hud.hidden)return;const boss=bossDescriptor(),health=Math.max(0,Number(b.health)||0),max=Math.max(1,Number(b.maxHealth)||1),phase=Math.min(3,Math.max(1,Number(b.phase||0)+1));paintText('boss-name',boss?.name||boss?.title||'AUTOPLAY');paintText('boss-phase',`${s.mode==='boss-rush'?`Boss ${(s.bossRush?.index||0)+1} / 3 · `:''}Phase ${phase} / 3`);paintWidth($('boss-health-fill'),`${health/max*100}%`);paintAttribute($('boss-health'),'aria-valuenow',String(health));paintAttribute($('boss-health'),'aria-valuemax',String(max));paintAttribute($('boss-health'),'aria-label',`Autoplay-Energie: ${health} von ${max}`);paintProperty($('boss-cue'),'hidden',false);paintText('boss-cue',b.cueRemaining>0?'Nächste Welle angekündigt':b.mechanicVersion===1?'Richtige Entscheidungen schwächen den Boss':b.vulnerabilityRemaining>0?'Verteidigung offen · jetzt gezielt entscheiden':b.id==='guardian'?`Glitch-Muster zerteilen · ${b.patternProgress||0} / 2`:b.id==='overlord'?'Ruhe-Symbol bewahren':'Fokus-Symbol bewahren');hud.classList.toggle('is-warning',b.cueRemaining>0);
}
function roundLesson(){
  const mistake=game.state.lastMistake,context=mistake?.context||game.state.context,content=CONTENT.find(item=>item.id===mistake?.contentId),name=content?.label||'dieses Signal';
  const text=mistake?mistake.kind==='useful'?`„${name}“ war gerade hilfreich. ${context==='gaming'?'Team-Absprachen und deine Zeitgrenze unterstützen eine bewusste Gaming-Pause.':context==='sleep'?'Ruhe-Signale helfen dir, deinen digitalen Tag bewusst abzuschließen.':'Schulsachen und echte Pausen unterstützen dein Lernziel.'} Schau vor dem Wischen kurz auf die Situation.`:context==='sleep'?`„${name}“ wollte deine Aufmerksamkeit vor dem Schlafen binden. Autoplay und „noch ein Match“ machen das Aufhören schwerer. Ein bewusstes Ende schafft Platz für Ruhe.`:context==='gaming'?`„${name}“ hat deine geplante Spielzeit unterbrochen. Gaming darf Spaß machen; unnötige Unterbrechungen und endlose Verlängerungen passen trotzdem nicht zu jedem Ziel.`:`„${name}“ hat deine Lernzeit unterbrochen. Beim Wechseln zwischen Aufgabe und Benachrichtigung brauchst du Zeit, um wieder hineinzufinden. Schütze einen Fokus-Abschnitt und mach danach eine echte Pause.`:'Du hast passende Signale erkannt. Digitale Inhalte sind nicht pauschal gut oder schlecht: Entscheidend ist, ob sie gerade zu deinem Ziel passen. Behalte das auch im nächsten Raum bei.';
  return `<aside class="round-lesson"><div>${ninjaPortrait()}</div><section><small>NIMs Lernmoment</small><p>${escape(text)}</p></section></aside>`;
}
function playerMenu(){
  if(!openMenu('profile'))return;ensurePlaytime();const p=game.profile,progress=getPlayerProgress(p),skin=skinList().find(item=>item.id===p.selectedSkin);

  dialog('Dein Ninja-Profil',`
    <div class="nn-profile-identity">
      ${sceneArt('village')}
      <div class="nn-profile-portrait">${playerPortrait(p.selectedSkin)}</div>
      <div class="nn-profile-person">
        <span class="nn-profile-kicker">DEIN NINJA · DEIN ZUHAUSE</span>
        <h3 data-user-text translate="no">${escape(p.player.username||'Ninja')}</h3>
        <p>${escape(getRank(p).name)} · Level ${progress.level}</p>
        ${xpMarkup(progress)}
        <small>Ausgerüstet: ${escape(skin?.name||'Ninja Mint')}</small>${skinRarityBadge(p.selectedSkin)}${adminTest()?'<span class="admin-test-badge">Admin-Testkonto · ∞</span>':''}
      </div>
    </div>
    <div class="nn-profile-facts" aria-label="Dein Fortschritt">
      <div><strong>${progress.xp}</strong><span>XP</span></div>
      <div><strong>${moneyText()}</strong><span>Münzen</span></div>
      <div><strong>${p.totalRuns}</strong><span>Runden</span></div>
      <div><strong>${p.achievements.length} / ${ACHIEVEMENTS.length}</strong><span>Erfolge</span></div>
    </div>
    ${renderPlaytimeBadge(playtimeTracker.getSummary())}<section class="nn-profile-section" aria-labelledby="nn-wardrobe-title">
      <header><div><span class="nn-profile-kicker">NINJA-LOOK</span><h3 id="nn-wardrobe-title">Deine Garderobe</h3></div><p>Hier rüstest du bereits freigeschaltete Skins aus.</p></header>
      <div class="profile-skins">${skinList().filter(item=>p.unlockedSkins.includes(item.id)).map(item=>`<button class="profile-skin ${p.selectedSkin===item.id?'is-equipped':''}" data-profile-skin="${item.id}" aria-pressed="${p.selectedSkin===item.id}">${playerPortrait(item.id)}<strong>${escape(item.name)}</strong>${skinRarityBadge(item.id,{compact:true})}<small>${p.selectedSkin===item.id?'Ausgerüstet':'Anziehen'}</small></button>`).join('')}</div>
      <p class="nn-profile-help">Neue Looks gibt es ausschließlich im Basar der Hauptnavigation.</p>
    </section>
    <section class="nn-profile-section nn-profile-collection" aria-labelledby="nn-collection-title">
      <header><div><span class="nn-profile-kicker">DEIN FORTSCHRITT</span><h3 id="nn-collection-title">Erfolge &amp; Fähigkeiten</h3></div></header>
      <div class="nn-profile-actions">
        ${button('★ Meine Erfolge','achievements','ghost')}
        ${button('✦ Meine Fähigkeiten','abilities','ghost')}
      </div>
    </section>
    <section class="nn-profile-section nn-profile-control" aria-labelledby="nn-control-title">
      <header><div><span class="nn-profile-kicker">ALLES AN EINEM ORT</span><h3 id="nn-control-title">Konto &amp; Einstellungen</h3></div><p>Sprache, Design und Ton werden ausschließlich in den Einstellungen geändert.</p></header>
      <div class="nn-profile-actions">
        ${accountActive()?button('🔒 Konto & MFA verwalten','account','primary'):'<button type="button" class="btn primary" data-account-view="login">Anmelden / Konto verbinden</button><button type="button" class="btn ghost" data-account-view="register">Konto erstellen</button>'}
        ${button('⚙ Einstellungen','settings','ghost')}
      </div>
      ${accountActive()?'<p class="nn-profile-help">Dein Konto synchronisiert den bestätigten Fortschritt über den Server.</p>':usernameForm(true)}
    </section>
    <details class="nn-profile-manage">
      <summary>Weitere Profilaktionen</summary>
      <div class="nn-profile-actions">
        ${button('Profil exportieren','export','ghost')}
        ${button('Spiel verlassen · Homepage','exit-game','ghost')}
        ${button('Abmelden','logout','ghost')}
        ${button('Profil löschen','delete-profile','danger')}
      </div>
    </details>
  `, '',{label:'DEIN NINJA-PROFIL',classes:'profile-panel nn-profile-panel'});
  guideOnce('profile',{title:'Dein Ninja an einem Ort',text:'Deine Garderobe, Erfolge, Fähigkeiten, Konto und Einstellungen sind hier zusammengefasst. Neue Looks gibt es im Basar der Hauptnavigation.',animation:'profile'});
}
function showLanding(){
  mentorResume=false;mentor?.clear();pendingGuides.clear();game.pause();save();clear();scene('landing');document.body.classList.remove('is-flow','is-overloaded');
  const named=Boolean(game.profile.player.username);$('landing-player').hidden=!named;$('landing-player-name').textContent=game.profile.player.username;$('landing-start-label').textContent=requestedQuickContext?'Deine Alltagssituation öffnen':named?'Zurück in mein Dojo':'Direkt spielen';$('landing-ninja').innerHTML=ninjaPortrait();
}
function languageButtons(){return `<div class="language-switch" role="group" aria-label="Sprache wählen"><button type="button" data-language="de" aria-label="Deutsch" aria-pressed="${getLanguage()==='de'}" translate="no">DE</button><button type="button" data-language="en" aria-label="English" aria-pressed="${getLanguage()==='en'}" translate="no">EN</button></div>`;}
function updateLanguageControls(){for(const control of document.querySelectorAll('[data-language]'))control.setAttribute('aria-pressed',String(control.dataset.language===getLanguage()));document.documentElement.lang=getLanguage();}
function applyDisplayPreferences(){audio?.setMix?.(getPreferences());document.body.classList.toggle('calm-view',getPreferences().calmEffects===true);unlockEffects?.refresh();updateLanguageControls();}
function settingsMenu(){
  if(settingsUI){if(ui!=='settings'){if(localLoggedIn){if(!openMenu('settings'))return;}else{pushNavigation('settings');game.pause();scene('settings');}}settingsUI.show();mountPlaytimeSettings();return;}
  if(ui!=='settings'){if(localLoggedIn){if(!openMenu('settings'))return;}else{pushNavigation('settings');game.pause();scene('settings');}}
  const prefs=getPreferences();dialog('Dein Spiel. Dein Tempo.',`<section class="settings-section"><h3>Sprache</h3><p>Deutsch oder Englisch: Du kannst jederzeit wechseln. Dein Spielstand bleibt erhalten.</p>${languageButtons()}</section><section class="settings-section"><h3>Ruhige Ansicht</h3><label class="calm-toggle" for="calm-effects"><input id="calm-effects" type="checkbox" ${prefs.calmEffects?'checked':''}><span><strong>Weniger Effekte</strong><small>Weniger Bewegung und kein Kamerawackeln. Hinweise bleiben mit Text und Symbol sichtbar.</small></span></label></section><section class="settings-section"><h3>Ton</h3><p>Musik und Klänge kannst du unabhängig von der Sprache ausschalten.</p><button class="btn ghost" data-action="toggle-audio">${sound?'Musik ausschalten':'Musik einschalten'}</button></section><p class="settings-privacy">Deine Auswahl bleibt nur in diesem Browser gespeichert. Zum Spielen brauchst du keinen Namen und keine E-Mail.</p>`,button('Zurück','nav-back','ghost'),{label:'EINSTELLUNGEN · FÜR DEINEN FOKUS',classes:'settings-panel'});updateLanguageControls();
}
function launchQuick(context,{requestFullscreen=true}={}){
  if(accountActive()){if(requestFullscreen){void unlockMusic();void fullscreen.enter();}void startAccountRun({kind:'quick',context,difficulty:$('quick-difficulty').value,gamingLimit:45});return;}
  if(!['study','gaming','sleep'].includes(context))return;
  if(!requirePlayer())return;
  if(requestFullscreen){void unlockMusic();void fullscreen.enter();}
  const size=renderer.getSize();game.resize(size.width,size.height);
  const result=game.startQuickRound(context,{difficulty:$('quick-difficulty').value,gamingLimit:45});
  if(!good(result)){toast(why(result));return;}
  if(requestedQuickContext){requestedQuickContext=null;const address=new URL(location.href);address.searchParams.delete('quick');history.replaceState(history.state,'',address.pathname+address.search+address.hash);}
  reflectionChoice=null;reflectionReason=null;reflectionStep='choice';reflectionReward=null;sleepOfferToken=null;pushNavigation('briefing');ui='briefing';lastCoreToken='';handle(result.events||[]);sync();
}
function finishRound(){const result=game.finishRound();if(!good(result)){toast(why(result));return;}handle(result.events||[]);ui='briefing';lastCoreToken='';sync();save();}
const reflectionContext=()=>['study','gaming','sleep'].includes(game.state.lastMistake?.context||game.state.context)?(game.state.lastMistake?.context||game.state.context):'study';
const reflectionScope=()=>accountUserId?'account-'+accountUserId:'guest';
const reflectionStorage=()=>{try{return localStorage;}catch{return null;}};
const insightCount=()=>readReflectionSeals(reflectionStorage(),reflectionScope()).length;
function reflectionMarkup(){return renderReflectionQuest({
  context:reflectionContext(),step:reflectionStep,choice:reflectionChoice,reason:reflectionReason,
  seals:readReflectionSeals(reflectionStorage(),reflectionScope()),reward:reflectionReward
});}
function redrawReflection(){const element=$('overlay-root').querySelector('.reflection-quest');if(element)element.outerHTML=reflectionMarkup();}
function chooseReflection(value){
  if(reflectionStep!=='choice')return;const index=Number(value)-1,q=reflectionQuest(reflectionContext());
  if(!Number.isInteger(index)||index<0||index>=q.answers.length)return;
  reflectionChoice=index;reflectionReason=null;reflectionReward=null;
  reflectionStep=index===q.correct?'reason':'wrong-choice';redrawReflection();
}
function chooseReflectionReason(value){
  if(reflectionStep!=='reason')return;const index=Number(value)-1,q=reflectionQuest(reflectionContext());
  if(!Number.isInteger(index)||index<0||index>=q.reasons.length)return;
  reflectionReason=index;
  if(index!==q.reason){reflectionStep='wrong-reason';redrawReflection();return;}
  reflectionStep='success';
  reflectionReward=awardReflectionSeal(reflectionStorage(),reflectionScope(),reflectionContext());
  if(reflectionReward.earned)audio.play({type:'achievement-unlocked'});
  redrawReflection();
}
function retryReflection(){
  if(reflectionStep==='wrong-choice'){reflectionChoice=null;reflectionStep='choice';}
  else if(reflectionStep==='wrong-reason'){reflectionReason=null;reflectionStep='reason';}
  redrawReflection();
}
function showRest(){
  if(game.state.started&&!game.state.ended){const result=game.finishRound();if(!good(result)){toast(why(result));return;}handle(result.events||[]);}
  mentorResume=false;mentor.clear();pendingGuides.clear();game.pause();save();pushNavigation('rest');clear();scene('rest');audio.update({scene:'rest',ui:'rest',isMenu:false,paused:true},0);document.body.classList.remove('is-flow','is-overloaded');
  dialog('Gut gespielt. Jetzt ist Platz für dich.',`<div class="rest-portrait">${ninjaPortrait()}</div><p class="rest-copy">Deine Runde ist vorbei. Leg Maus oder Handy zur Seite, streck dich oder hol dir etwas zu trinken.</p><p class="muted">Hier läuft keine Zeit weiter. Dein gesicherter Fortschritt wartet auf dich.</p>`,button('Zum Dojo','home','ghost')+'<a class="btn primary" href="./home.html">Zur Homepage</a>',{label:'DEINE BEWUSSTE PAUSE',classes:'rest-panel'});
}

function enterDojo(){
  if(!accountActive())accountStartup?.cancel({forget:true});
  const entered=game.enterGuest();if(!good(entered)){toast(why(entered));return;}localLoggedIn=true;setSignedIn(game.storage,true);showHome();resetNavigation();
  if(requestedQuickContext){launchQuick(requestedQuickContext);return;}if(!quickstartEligible())guideOnce('welcome',{title:'Dein Fokus-Abenteuer beginnt!',text:'Ich bin NIM. Wähle Lernen, Gaming oder Schlafen. Die erste Runde braucht keinen Namen. Im Training üben wir das Wischen und bewusste Durchlassen zusammen.',animation:'wave'});
}
function exitGame(){
  const playingNow=Boolean(game?.state?.started)&&!game?.state?.ended;
  if(document.getElementById('exit-confirm'))return;
  if(!playingNow){returnToHomepage();return;}
  game.pause();save();
  const overlay=document.createElement('div');overlay.id='exit-confirm';overlay.className='exit-confirm-backdrop';
  overlay.innerHTML=`<section class="exit-confirm-card" role="dialog" aria-modal="true" aria-labelledby="exit-title"><span aria-hidden="true">忍</span><h2 id="exit-title">Spiel wirklich verlassen?</h2><p>Deine laufende Runde wird nicht als abgeschlossen gewertet. Der bisher gesicherte Stand bleibt erhalten, soweit dein Spielmodus dies unterstützt.</p><div><button type="button" class="btn ghost" data-exit-choice="stay" autofocus>Im Spiel bleiben</button><button type="button" class="btn primary" data-exit-choice="leave">Zur Homepage</button></div></section>`;
  const previousFocus=document.activeElement;
  const choose=choice=>{overlay.remove();if(choice==='leave'){returnToHomepage();}else{if(ui==='playing'&&!document.hidden)game.resume();if(previousFocus?.isConnected)previousFocus.focus({preventScroll:true});}};
  overlay.addEventListener('click',event=>{const choice=event.target.closest('[data-exit-choice]')?.dataset.exitChoice;if(choice)choose(choice);});
  overlay.addEventListener('keydown',event=>{if(event.key==='Escape'){event.preventDefault();event.stopImmediatePropagation();choose('stay');}},true);
  document.body.append(overlay);overlay.querySelector('[autofocus]')?.focus();
}
function logout(){if(accountActive()){void leaveAccount();return;}game.pause();save();localLoggedIn=false;const result=setSignedIn(game.storage,false);showLanding();resetNavigation();toast(result.ok?'Abgemeldet. Dein Fortschritt bleibt auf diesem Gerät.':'Für diese Sitzung abgemeldet. Der Browser konnte die Abmeldung nicht dauerhaft speichern.');}
function deleteProfileMenu(){
  if(accountActive()){accountUI.profile(game.profile);return;}
  if(!openMenu('delete-profile'))return;
  dialog('Dein Ninja-Profil löschen?',`<div class="delete-profile-warning"><h3>Dieser Schritt lässt sich nicht rückgängig machen.</h3><p>Dein Name, Münzen, XP, Skins, Fähigkeiten, Erfolge und der gespeicherte Run werden von diesem Gerät gelöscht. Ein alter veröffentlichter Ranglisteneintrag wird zuerst beim Dienst entfernt. Ist der Dienst nicht erreichbar, kannst du nach einem deutlichen Warnhinweis ausdrücklich nur dein lokales Gastprofil löschen. Der Online-Eintrag kann dann bestehen bleiben.</p></div><p class="muted">Du kannst vorher ${button('Dein Profil exportieren','export','ghost')}.</p><form id="delete-profile-form"><label for="delete-profile-name">Gib zur Bestätigung <strong data-user-text>${escape(game.profile.player.username)}</strong> ein.</label><input id="delete-profile-name" type="text" autocomplete="off" spellcheck="false" required><p id="delete-profile-error" role="alert"></p><label id="delete-local-only-option" class="account-check" hidden><input id="delete-local-only" type="checkbox"> Nur dieses Gastprofil löschen. Ich verstehe, dass ein alter Online-Ranglisteneintrag weiterhin öffentlich sein kann und der alte Löschzugang dafür auf diesem Gerät gespeichert bleibt.</label><button id="delete-profile-confirm" class="btn danger" type="submit">Profil endgültig löschen</button></form>`,button('Profil behalten','nav-back','ghost'),{label:'DEIN PROFIL · DAUERHAFT LÖSCHEN',classes:'delete-profile-panel'});
}
async function confirmDelete(event){
  event.preventDefault();if(deletionBusy)return;if($('delete-profile-name').value!==game.profile.player.username){$('delete-profile-error').textContent='Der Name stimmt noch nicht überein. Dein Profil wurde nicht gelöscht.';return;}
  deletionBusy=true;const button=$('delete-profile-confirm');button.disabled=true;button.textContent='Profil wird gelöscht …';
  try{
    const allowLocalOnly=$('delete-local-only')?.checked===true;
    const removed=await deleteGuestProfile({leaderboard,storage:game.storage,allowLocalOnly});
    if(!removed.ok){
      if(removed.remotePending){const fallback=$('delete-local-only-option');if(fallback)fallback.hidden=false;}
      throw new Error(removed.reason);
    }
    clearReflectionSeals(reflectionStorage(),'guest');clearLearningProgress(reflectionStorage(),'guest');clearCurrentExperienceData('guest');
    resetUnlockEffects();mentorResume=false;mentor.clear();pendingGuides.clear();localLoggedIn=false;const storage=game.storage;game=new NinjaGame({storage});knownUnlocks=currentUnlocks();knownLevel=1;mapToken='';overviewToken='';sound=true;audio.setEnabled(sound);updateSoundUI();showLanding();resetNavigation();
    if(removed.localOnly){
      dialog('Lokaler Spielstand gelöscht',`<p>Dein Gastprofil ist gelöscht. Der alte Ranglistendienst hat die Löschung nicht bestätigt. Ein früher veröffentlichter Eintrag kann weiterhin online stehen. Der alte Ranglisten-Zugang bleibt für einen späteren Löschversuch auf diesem Gerät gespeichert.</p>`,button('Zur Startseite','home','primary'),{label:'LOKALE LÖSCHUNG · ONLINE OFFEN'});
    }else toast(removed.sessionOnly?'Dein Profil dieser Sitzung wurde gelöscht.':'Dein lokales Ninja-Profil wurde gelöscht.');
  }catch(error){if($('delete-profile-error'))$('delete-profile-error').textContent=error.message;button.disabled=false;button.textContent='Profil endgültig löschen';}finally{deletionBusy=false;}
}
let leaderboardFilter='all';
let leaderboardCache={message:'Noch keine Rangliste geladen.',entries:[],own:null};
function drawLeaderboard(){
  const canPublish=accountActive()&&!adminTest()&&lastVerified?.verified&&lastVerified.mode==='open'&&lastVerified.result==='lives'&&lastVerified.ruleset==='open-v2'&&!lastVerified.published;
  dialog('Die Ninja-Rangliste',legendaryLeaderboard({
    ...leaderboardCache,filter:leaderboardFilter,canPublish,account:accountActive(),admin:adminTest(),
    published:Boolean(lastVerified?.published),busy:leaderboardBusy,
    localScore:Number(game.profile?.highScores?.open||0)
  })+renderWeeklyPodium(accountState?.podium||leaderboardCache.weekly||{},{account:accountActive(),admin:adminTest()}),'',{label:'HALLE DER LEGENDEN · SERVERGEPRÜFT',classes:'legend-leaderboard-panel'});
}
function leaderboardShell(message,entries=[],own=null,metadata={}){
  leaderboardCache={...metadata,message,entries:Array.isArray(entries)?entries:[],own:own||null};
  drawLeaderboard();
}
async function leaderboardMenu(){
  if(ui!=='leaderboard'&&!openMenu('leaderboard'))return;const request=++leaderboardRequest;leaderboardBusy=true;leaderboardShell('Rangliste wird geladen …');
  try{const result=await accounts.leaderboard({limit:100,period:leaderboardFilter==='local'?'all':leaderboardFilter});if(request!==leaderboardRequest||ui!=='leaderboard')return;leaderboardBusy=false;leaderboardShell(result.entries?.length?'Die besten geprüften Open Runs.':'Hier ist noch kein geprüfter Run veröffentlicht.',result.entries||[],result.own,{period:result.period,weekly:result.weekly});}
  catch(error){if(request===leaderboardRequest&&ui==='leaderboard'){leaderboardBusy=false;leaderboardShell(error.message);}}finally{if(request===leaderboardRequest)leaderboardBusy=false;}
}
async function submitScore(){
  if(!accountActive()||adminTest()||!lastVerified)return;
  autoRanking.enqueue(lastVerified);await autoRanking.flush();
  if(ui==='leaderboard')await leaderboardMenu();else renderAccountRunStatus();
}

function guideOnce(id,message){if(languageRefresh||game?.state.started&&!game.state.ended)return;if(!localLoggedIn||!game.profile.player.username||pendingGuides.has(id)||game.profile.player.guideSeen.includes(id))return;pendingGuides.add(id);mentor.show({id,...message},()=>{pendingGuides.delete(id);if(accountActive())void accountAction('guide.seen',id,null,{render:false});else game.markGuideSeen(id);save()});}
function unlockCatalog(type,ref){const items={skill:SKILLS,world:WORLDS,background:BACKGROUNDS,skin:skinList(),achievement:ACHIEVEMENTS};return type==='level'?{name:`Level ${ref}`,description:'Deine guten Entscheidungen lassen deinen Ninja wachsen.'}:items[type]?.find(item=>item.id===ref);}
function unlockText(type,ref){const item=unlockCatalog(type,ref);if(!item)return null;const text=type==='skill'?`${item.description} ${item.type==='super'?'Rüste diese Super im Basar unter Fähigkeiten aus. Gute Entscheidungen laden sie auf; bei 100 % tippe auf die Super-Taste.':'Die Fähigkeit wirkt ab deiner nächsten neuen Runde.'}`:type==='achievement'?`${item.description} Hol dir deine ${item.reward} Münzen bei den erreichten Erfolgen ab.`:type==='world'?`${item.description} Starte den Raum über deine Zimmerkarte.`:type==='background'?'Deine bereits gewählte Kulisse bleibt in deinem Spielstand erhalten.':type==='skin'?'Dein neuer Look ist bereit. Wähle ihn im Ninja-Basar aus; auch deine Wischspur verändert sich.':item.description;return {title: type==='achievement'?`Geschafft: ${item.name}!`:type==='level'?`${item.name} erreicht!`:`${item.name} freigeschaltet!`,text};}
function recordUnlock(type,ref){if(accountActive())return;const result=game.addNotification({type,ref});if(!good(result))return;const message=unlockText(type,ref);if(!message)return;showUnlockEffect(type,ref);celebrateUnlock(type,ref);rewardToast(message.title);guideOnce(type==='level'?'level-up':`${type}:${ref}`,{...message,animation:type==='achievement'?'achievement':'unlock',buttonLabel:type==='achievement'?'Stark!':'Weiter geht’s!'});}
function currentUnlocks(profile=game.profile){return new Set([...(profile.unlockedSkills||[]).map(id=>`skill:${id}`),...(profile.unlockedWorlds||[]).map(id=>`world:${id}`),...(profile.unlockedBackgrounds||[]).filter(id=>BACKGROUNDS.some(bg=>bg.id===id&&bg.cost>0)).map(id=>`background:${id}`),...(profile.unlockedSkins||[]).map(id=>`skin:${id}`),...(profile.achievements||[]).map(id=>`achievement:${id}`)]);}
function observeProgress(){const current=currentUnlocks(),added=[...current].filter(id=>!knownUnlocks.has(id));knownUnlocks=current;for(const key of added){const split=key.indexOf(':');recordUnlock(key.slice(0,split),key.slice(split+1));}const level=getPlayerProgress(game.profile).level;if(level>knownLevel){knownLevel=level;recordUnlock('level',String(Math.min(100000,level)));}}
function notifications(){if(ui!=='notifications'&&!openMenu('notifications'))return;const entries=(game.profile.player.notifications||[]).filter(entry=>!entry.read);dialog('Deine Freischaltungen',`<p class="muted">Hier stehen deine ungelesenen Freischaltungen. „Ansehen“ entfernt genau diese Mitteilung aus dem Posteingang; deine Freischaltung und ihre Münzbelohnung bleiben erhalten.</p><div class="notification-list">${entries.length?entries.map(entry=>{const text=unlockText(entry.type,entry.ref);if(!text)return '';return `<article class="notification-card ${entry.read?'':'is-unread'}"><div class="notification-art">${upgradeArt(entry.type,entry.ref)}</div><div><span class="eyebrow">${entry.read?'DEINE SAMMLUNG':'NEU FREIGESCHALTET'}</span><h3>${escape(text.title)}</h3><p>${escape(text.text)}</p><button class="btn ghost" data-unlock-view="${entry.type}" data-unlock-ref="${entry.ref}" data-notification-id="${escape(entry.id)}">Ansehen →</button></div></article>`}).join(''):'<div class="notification-card"><div class="notification-art">'+upgradeArt('achievement','first-cut')+'</div><p>Alles angesehen! Neue Freischaltungen erscheinen hier. Deine Sammlungen und offenen Münzbelohnungen findest du weiterhin im Dojo.</p></div>'}</div>`,button('Alle als gelesen markieren','read-notifications','ghost')+button('Zurück','close-menu','ghost'),{label:'DEIN DOJO · MITTEILUNGEN',classes:'notifications-panel'});renderHUD();}
function renderPlayerOverview(){const p=game.profile,progress=getPlayerProgress(p),unread=(p.player.notifications||[]).filter(n=>!n.read).length;paintText('player-name-label',p.player.username||tr('Dein Ninja'),{literal:true});paintText('player-level-label',`Level ${progress.level}`);const chip=$('profile-button').querySelector('.player-chip-avatar');if(chip.dataset.skin!==p.selectedSkin){chip.innerHTML=playerPortrait(p.selectedSkin);chip.dataset.skin=p.selectedSkin;}if($('notification-count')){paintProperty($('notification-count'),'hidden',!unread);paintText('notification-count',String(unread));paintAttribute($('notifications-button'),'aria-label',`Mitteilungen · ${unread} ungelesen`);}if(!$('player-overview')||ui!=='home')return;const token=[p.player.username,progress.xp,money(),p.unlockedSkills.join(),p.unlockedWorlds.join(),p.selectedSkin,unread,p.achievements.join()].join('|');if(token===overviewToken)return;overviewToken=token;const next=SKILLS.find(skill=>!p.unlockedSkills.includes(skill.id)&&skill.requires.every(id=>p.unlockedSkills.includes(id))),ready=ACHIEVEMENTS.filter(a=>p.achievements.includes(a.id)&&!p.claimedAchievements.includes(a.id)).length;$('player-overview').innerHTML=`<div class="dojo-overview"><div class="dojo-player"><div class="overview-art">${playerPortrait(p.selectedSkin)}</div><div><span class="eyebrow">DEIN DOJO</span><strong>Hey, <span data-user-text>${escape(p.player.username)}</span>!</strong><small>Level ${progress.level}</small>${xpMarkup(progress)}</div></div><div class="dojo-resources"><span><b>● ${moneyText()}</b> Münzen</span><span><b>${p.unlockedSkills.length} / ${SKILLS.length}</b> Kräfte</span><span><b>${p.unlockedWorlds.length} / ${WORLDS.length}</b> Räume</span></div><button class="dojo-next" data-overview-action="${ready?'achievements':'abilities'}"><span class="upgrade-art">${upgradeArt(ready?'achievement':'skill',ready?'first-cut':next?.id||'flow-boost')}</span><span><small>${ready?`${ready} Belohnung${ready===1?'':'en'} abholbar`:next?'Dein nächster Schritt':'Dein Baum ist komplett!'}</small><strong>${ready?'Münzen einsammeln':next?`${escape(next.name)} · ${next.cost} ●`:'Deine Supers verwalten'}</strong></span><b aria-hidden="true">→</b></button></div>`;}
function examples(context){const c=contexts[context]||contexts.study;return `<div class="briefing-items"><div><span class="item-tag is-distraction">JETZT ABWEHREN</span><p>${c.slice.map(escape).join(' · ')}</p></div><div><span class="item-tag is-useful">JETZT DURCHLASSEN</span><p>${c.pass.map(escape).join(' · ')}</p></div></div>`}
function briefing(){
  if(['boss','boss-rush'].includes(game.state.mode)){bossBriefing();return;}
  const s=game.state,c=contexts[s.context]||contexts.study;document.body.dataset.ninjaRoom=['study','gaming','sleep'].includes(s.context)?s.context:'balance';scene('briefing');const stageStats=s.metrics?.stageStats||[],previous=stageStats[stageStats.length-1];
  const example=s.context==='gaming'?'Zum Beispiel: Ein Team-Signal darf bleiben. Den endlosen Video-Feed schneidest du weg.':s.context==='sleep'?'Zum Beispiel: Ein Kissen darf bleiben. Noch ein Video schneidest du weg.':'Zum Beispiel: Dein Lernheft darf bleiben. Autoplay schneidest du weg.';
  const summary=previous?`<span class="briefing-last">Letzter Abschnitt: ${Number(previous.score??previous.scoreArcade??0).toLocaleString(getLocale())} Punkte</span>`:'';
  const rule=s.mode==='daily'?`60 Sekunden, drei Herzen und gleiche Bedingungen. ${s.dailyChallenge?.practice?'Lokale Tagesübung · ungewertet':'Serverdatum (UTC)'}: ${s.dailyChallenge?.day||''}`:s.mode==='open'?'Kein Zeitlimit: Das Tempo steigt immer weiter, bis deine Herzen aufgebraucht sind. Für einen fairen Vergleich bleiben gekaufte Fähigkeiten und Supers in diesem Modus aus.':s.isTutorial?'Ziehe mit gedrückter Maustaste oder mit dem Finger durch Ablenkungen. Lass hilfreiche Dinge bis zum oberen Rand fliegen.':s.levelIndex===1?`Dein Zeitfenster: ${s.missionId?s.duration:s.gamingLimit} Sekunden. Am Ende entscheidest du, ob du bewusst aufhörst.`:s.levelIndex===2?'Eine bewusste Pause zählt. Du kannst die Nacht früh abschließen oder einmal den Bonus ausprobieren.':'Bleib bei deinem Ziel. Das Tempo nimmt während der Runde spürbar zu.';
  dialog(s.isTutorial?'Dein erstes Ninja-Training':escape(levelName()),`<div class="room-briefing" data-briefing-world="${s.context}"><div class="briefing-scene">${previewCanvas(s.context,s.backgrounds?.[s.context],null)}<div class="briefing-player">${playerPortrait(s.skin)}</div><span class="briefing-room-badge">${escape(c.name)}</span></div><div class="briefing-copy"><p class="briefing-goal">${escape(s.mode==='open'?'Bleib im Fokus. Wie lange hältst du durch?':s.isTutorial?'Meister NIM zeigt dir deine ersten Wischer.':c.goal)}</p><div class="briefing-decision-pair"><div><span aria-hidden="true">✂</span><small>Schneiden</small><strong>${escape(c.slice[0])}</strong></div><div><span aria-hidden="true">✓</span><small>Durchlassen</small><strong>${escape(c.pass[0])}</strong></div></div><details class="briefing-how"><summary>Spielregeln</summary><p>${escape(rule)}</p></details>${s.mode==='open'?`<p class="open-ranking-note">${escape(accountActive()&&!adminTest()?'Dein geprüfter Open Run wird automatisch mit deinem Ninja-Namen eingetragen.':adminTest()?'Admin-Testkonto: ohne Ranglisteneintrag.':'Gastspiel: Für die gemeinsame Rangliste anmelden.')}</p>`:''}<div class="briefing-quickinfo"><span>♥ ${s.maxLives} Herzen</span><span>${getThrowerCount(s.difficulty)} ${getThrowerCount(s.difficulty)===1?'Ninja':'Ninjas'}</span><span>◷ ${s.mode==='open'?'Ohne Zeitlimit':`${s.duration} Sekunden`}</span><span>${s.isTutorial?'Training':escape(difficultyFor(s.difficulty).name)}</span></div>${summary}${s.missionId?`<div class="mission-briefing-goal"><strong>Dein Missionsziel</strong><p>${escape(getCareerMissions(game.profile).find(m=>m.id===s.missionId)?.description||'') }</p></div>`:''}</div></div>${s.isTutorial?`<details class="briefing-how"><summary>Weitere Beispiele</summary>${examples(s.context)}</details>`:'<p class="briefing-rule">Fehler kosten ein Herz. Ein Schild schützt dich.</p>'}`,button(s.isTutorial?'Mit NIM trainieren →':'Los geht’s! →','next')+(s.isTutorial?button('Training überspringen','skip-tutorial','ghost'):''),{label:s.isTutorial?'MEISTER NIM · DEIN TRAINING':`RAUM ${s.levelIndex+1} · ${c.time}`,classes:'briefing-panel'});drawPreviews($('overlay-root'));save();if(s.quickRound)guideOnce('quick-round',{title:'Eine Situation. Ein klares Ziel.',text:'Schneide Ablenkungen. Lass Hilfreiches hochfliegen. Pausen gehen immer.',animation:'swipe'});
}
function enterPlaying(){clear();scene('playing');if(mentor?.isOpen()){game.pause();mentorResume=!document.hidden;}else game.resume();renderHUD();save()}
function sync(){
  if(['home','landing','onboarding','practice'].includes(ui)||[...menuKinds,'paused','sleep-choice'].includes(ui))return;
  const s=game.state,token=`${s.scene}:${s.stageIndex}:${s.isTutorial}`;
  if(token===lastCoreToken)return;lastCoreToken=token;
  if(s.scene==='briefing')briefing();
  else if(s.scene==='playing')enterPlaying();
  else if(s.scene==='limit-choice')limitChoice();
  else if(s.scene==='results')results();
}
function launch(){
  if(accountActive()){void unlockMusic();void fullscreen.enter();void startAccountRun({kind:'normal',mode:$('mode-select').value,difficulty:['open','daily','boss-rush'].includes($('mode-select').value)?'normal':$('difficulty-select').value,gamingLimit:Number($('gaming-limit').value)});return;}
  if(!requirePlayer())return;
  void unlockMusic();
  const requestedMode=$('mode-select').value;void fullscreen.enter();
  const size=renderer.getSize();game.resize(size.width,size.height);
  const options={mode:requestedMode,gamingLimit:Number($('gaming-limit').value),difficulty:['open','daily','boss-rush'].includes(requestedMode)?'normal':$('difficulty-select').value,skin:game.profile?.selectedSkin};
  const r=requestedMode==='daily'?game.startDailyChallenge(options):game.start(options);
  if(!good(r)){toast(why(r));return;}reflectionChoice=null;reflectionReason=null;reflectionStep='choice';reflectionReward=null;sleepOfferToken=null;pushNavigation('briefing');ui='briefing';lastCoreToken='';handle(r.events||[]);sync();audio.play({type:'click'});
}
function launchTraining(){if(accountActive()){void startAccountRun({kind:'normal',mode:'campaign',difficulty:'easy',forceTutorial:true});return;}if(!requirePlayer())return;void unlockMusic();void fullscreen.enter();const size=renderer.getSize();game.resize(size.width,size.height);const result=game.start({mode:'campaign',difficulty:$('difficulty-select').value,gamingLimit:Number($('gaming-limit').value),forceTutorial:true});if(!good(result)){toast(why(result));return;}sleepOfferToken=null;pushNavigation('briefing');ui='briefing';lastCoreToken='';handle(result.events||[]);sync()}
function continueRun(){if(!requirePlayer())return;void unlockMusic();const r=game.resumeRun();if(!good(r)){toast(why(r));return;}pushNavigation('playing');ui='briefing';lastCoreToken='';sync()}
function next(){void unlockMusic();const r=game.nextLevel();if(!good(r)){toast(why(r));return;}handle(r.events||[]);ui='briefing';lastCoreToken='';sync()}
function limitChoice(){game.resume();scene('limit-choice');dialog(game.state.extensionUsed?'Die zusätzliche Runde ist vorbei.':'Dein Zeitfenster ist vorbei.',`<p class="muted">Deine Freunde möchten noch eine Runde. Du kannst dein gewähltes Ende einhalten und Balance sichern${game.state.extensionUsed?'. Eine weitere Verlängerung gibt es in diesem Run nicht.':' oder einmal verlängern.'}</p><div class="briefing-items"><div><span class="item-tag is-useful">PLAN EINHALTEN</span><p>Score sichern und bewusst zum nächsten Abschnitt wechseln.</p></div>${game.state.extensionUsed?'':'<div><span class="item-tag is-distraction">NOCH EINE RUNDE?</span><p>15 Sekunden zusätzlich · +15 Overload. Die Entscheidung verändert deine Balance-Wertung.</p></div>'}</div>`,button('Spielzeit beenden →','stop')+(!game.state.extensionUsed?button('Einmal 15 Sekunden weiterspielen','extend','ghost'):''),{label:'GAMING // DEINE GRENZE'});save()}
function sleepChoice(){if(game.state.context!=='sleep'||!game.state.stopAvailable)return;pushNavigation('sleep-choice');game.pause();scene('sleep-choice');dialog(game.state.sleepContinued?'Deine Nacht darf beginnen.':'Nur noch ein Bonus?',`<p class="muted">Die virtuelle Nacht kann jetzt beginnen. Deine bisherigen Punkte sind sicher.${game.state.sleepContinued?'':' Eine zusätzliche Belohnung macht Weiterspielen verlockend.'}</p><div class="insight-card">${game.state.sleepContinued?'Der einmalige Bonus ist bereits eingelöst.': 'Einmaliger Bonus: <strong>+200 Arcade-Punkte</strong>, dafür <strong>+15 Overload</strong>.'} Eine bewusste Pause zählt für deinen Balance-Score.</div>`,button('Punkte sichern & Nacht abschließen','stop')+(game.state.sleepContinued?button('Zurück zum Spielfeld','resume','ghost'):button('Bonus nehmen & weiterspielen','sleep-bonus','ghost')),{label:'SLEEP // SIMULIERTE BELOHNUNG'});save()}
function stop(){if(ui==='sleep-choice')game.resume();const r=game.requestStop();if(!good(r)){game.pause();toast(why(r));return;}handle(r.events||[]);ui='briefing';lastCoreToken='';sync()}
function extend(){const r=game.continueAfterLimit();if(!good(r)){toast(why(r));return;}handle(r.events||[]);ui='briefing';lastCoreToken='';sync();toast('15 Sekunden zusätzlich. Dein Overload ist gestiegen.')}
function sleepBonus(){game.resume();const r=game.continueSleep();if(!good(r)){game.pause();toast(why(r));return;}handle(r.events||[]);enterPlaying();lastCoreToken=`${game.state.scene}:${game.state.stageIndex}:${game.state.isTutorial}`;toast('+200 Arcade-Punkte · +15 Overload. Aufhören bleibt möglich.')}
function pauseDialog(){pushNavigation('paused');game.pause();scene('paused');dialog('Runde pausiert.',`<div class="round-pause-scene" aria-hidden="true"></div><p class="muted">Deine Runde wartet. Dein Zeitfenster läuft weiter.</p><div class="pause-primary-actions">${button('Weiterspielen','resume')+button('Runde bewusst beenden','finish-round','ghost')}</div><div class="pause-access-row">${languageButtons()}${button('Einstellungen','settings','ghost')}</div>`,button('Spiel verlassen','exit-game','ghost'),{label:'PAUSE · DU ENTSCHEIDEST',classes:'adventure-pause-panel'});updateLanguageControls();save()}
function pause(){if(ui==='paused'){resume();return;}if(running())pauseDialog()}
function resume(){void unlockMusic();if(game.state.scene==='playing')enterPlaying();else{ui='briefing';lastCoreToken='';sync()}}
function openMenu(kind){if(languageRefresh&&ui===kind)return true;if(!requirePlayer())return false;if(ui!==kind)pushNavigation(kind);if(!menuKinds.includes(ui))previousUI=ui;game.pause();scene(kind);return true;}
function closeMenu(){navigateBack();}
function help(){if(!openMenu('help'))return;dialog('Wisch los, Ninja!',`<p class="muted">Halte die Maustaste gedrückt oder wische mit dem Finger. Nur im Training zeigen WISCHEN-/BEHALTEN-Hilfen die richtige Aktion. Im Spiel entscheidest du anhand von Gegenstand und aktuellem Ziel. Falsche Schnitte und verpasste Ablenkungen kosten je ein Herz; ein Schild fängt einen Fehler ab.</p>${examples(game.state.context||'study')}<div class="insight-card">Entspannt: 5 Herzen. Normal: 4. Profi: 3. Die normalen Räume werden allmählich schneller. Open Run hat einen einzigen Modus mit drei Herzen, langsamem Einstieg und dauerhaft steigendem Tempo. Sammle Münzen für Spielwelten, Ninja-Looks und Fähigkeiten. Der Ninja-Basar zeigt Vorschauen und Freischaltbedingungen; neue Welten werden der Reihe nach freigeschaltet.</div><p class="muted">Eine Super freischalten und ausrüsten. Gute Entscheidungen laden sie auf. Bei 100% auf die Super-Taste tippen oder <kbd>Leertaste</kbd> drücken. Erfolgsbelohnungen einmalig abholen. Rundenmünzen werden am Ende gesichert.</p><p class="muted">Entspannt: ein Ninja in der Mitte. Normal: zwei, Profi: drei verteilte Ninjas. Dein Team wirft die echten Gegenstände aus der Hand ins Feld. Die Vollbild-Taste schafft mehr Platz; auf Geräten ohne Unterstützung gibt es eine große Spielansicht.</p><p class="muted"><kbd>Esc</kbd> Pause · <kbd>M</kbd> Musik. Fähigkeiten, Superwahl und Ninja-Looks gelten ab der nächsten neuen Runde.</p>`,button('Alles klar!','close-menu')+button('Training wiederholen','training','ghost'),{label:'SO SPIELST DU'})}
function skillAction(skill){
  const owned=game.profile.unlockedSkills.includes(skill.id),ready=skill.requires.every(id=>game.profile.unlockedSkills.includes(id)),equipped=game.profile.selectedSuper===skill.id;
  if(owned)return skill.type==='super'?`<button class="btn ${equipped?'ghost':'primary'}" data-super-equip="${skill.id}" ${equipped?'disabled':''}>${escape(tr(equipped?'Super ausgerüstet':'Super ausrüsten'))}</button>`:`<span class="skill-owned">✓ ${escape(tr('Ab der nächsten neuen Runde aktiv'))}</span>`;
  const label=!ready?'Zuerst den Vorgänger freischalten':money()<skill.cost?`Noch ${skill.cost-money()} Münzen`:`Freischalten · ${skill.cost} Münzen`;
  return `<button class="btn primary" data-skill-buy="${skill.id}" ${!ready||money()<skill.cost?'disabled':''}>${escape(tr(label))}</button>`;
}
function abilities(){shop('abilities');}
function achievementCard(achievement){
  const progress=getAchievementProgress(game.profile,achievement.id),{unlocked,claimed}=progress,percent=Math.min(100,100*progress.current/Math.max(1,progress.target));
  return `<article class="achievement-card ${claimed?'is-claimed':unlocked?'is-ready':'is-locked'}" data-achievement="${achievement.id}"><div class="achievement-art">${upgradeArt('achievement',achievement.id)}</div><h3>${escape(achievement.name)}</h3><p>${escape(achievement.description)}</p><div class="achievement-progress" role="progressbar" aria-label="${escape(achievement.name)}" aria-valuemin="0" aria-valuemax="${progress.target}" aria-valuenow="${Math.min(progress.target,progress.current)}"><div style="width:${percent}%"></div></div><div class="achievement-meta"><span>${progress.current} / ${progress.target}</span><strong>+${achievement.reward} Münzen</strong></div><button class="btn ${unlocked&&!claimed?'primary':'ghost'}" data-achievement-claim="${achievement.id}" ${!unlocked||claimed?'disabled':''}>${claimed?'Belohnung abgeholt':unlocked?'Münzen abholen':'Noch gesperrt'}</button></article>`;
}
function achievementMenu(){
  if(ui!=='achievements'&&!openMenu('achievements'))return;
  const pending=ACHIEVEMENTS.filter(a=>!game.profile.achievements.includes(a.id)),done=ACHIEVEMENTS.filter(a=>game.profile.achievements.includes(a.id)).sort((a,b)=>Number(game.profile.claimedAchievements.includes(a.id))-Number(game.profile.claimedAchievements.includes(b.id)));const ready=done.filter(a=>!game.profile.claimedAchievements.includes(a.id)),claimed=done.filter(a=>game.profile.claimedAchievements.includes(a.id));
  dialog('Deine Trophäensammlung',`<div class="tree-wallet"><strong>● ${moneyText()} Münzen</strong><span>${done.length} / ${ACHIEVEMENTS.length} erreicht</span></div>${ready.length?`<section class="collection-section unclaimed-rewards"><h3>🎁 Jetzt Münzen abholen · ${ready.length}</h3><div class="achievement-grid">${ready.map(achievementCard).join('')}</div></section>`:''}<section class="collection-section"><h3>Deine nächsten Herausforderungen</h3><div class="achievement-grid">${pending.length?pending.map(achievementCard).join(''):'<p>Alles gemeistert! Deine Trophäen findest du unten.</p>'}</div></section><details class="owned-collection" open><summary>Geschafft! Deine Erfolge <span class="collection-count">${claimed.length}</span></summary>${claimed.length?`<div class="achievement-grid">${claimed.map(achievementCard).join('')}</div>`:'<p class="muted">Deine erste Trophäe wartet. Jeder Erfolg hat eine einmalige Münzbelohnung.</p>'}</details>`,button('Zurück','close-menu','ghost'),{label:'NEUE ZIELE OBEN · DEINE SAMMLUNG UNTEN',classes:'achievements-panel'});renderHUD();guideOnce('achievements',{title:'Deine Trophäen haben einen Platz!',text:'Ganz oben warten abholbereite Belohnungen. Abholbereite Münzbelohnungen stehen ganz oben. Nach dem Abholen wandert die Trophäe nach unten. Dazwischen warten deine nächsten Ziele.',animation:'achievement'});
}
function activateSuper(){if(!running())return;const before=new Map(game.state.objects.map(object=>[object.id,{...object}])),result=game.activateSuper();if(!good(result)){toast(why(result));return;}handle(result.events||[],before);renderHUD();save()}
function previewCanvas(context,background,skin){return `<canvas data-preview-context="${escape(context||'study')}"${background?` data-preview-background="${escape(background)}"`:''}${skin?` data-preview-skin="${escape(skin)}"`:''} aria-label="${skin?'Ninja-Design':'Spielort-Vorschau'}"></canvas>`}
function drawPreviews(root){for(const canvas of root.querySelectorAll('canvas[data-preview-context]')){const miniature=createRenderer(canvas),selection=canvas.dataset.previewContext,context=selection==='master'?'study':selection,skin=canvas.dataset.previewSkin;miniature.render({scene:skin?'home':'briefing',shopPreview:true,context,mode:selection==='master'?'master':undefined,backgrounds:{[context]:canvas.dataset.previewBackground},skin:skin||game.profile.selectedSkin,skinData:skinList().find(item=>item.id===(skin||game.profile.selectedSkin)),objects:[],effects:{}},0);miniature.dispose()}}
function renderWorldMap(){
  if(ui!=='home')return;
  const chosenMode=$('mode-select').value;$('difficulty-select').closest('label').hidden=chosenMode==='open';$('gaming-limit').closest('label').hidden=!['campaign','gaming'].includes(chosenMode);
  const owned=game.profile.unlockedWorlds||['study'];for(const option of $('mode-select').options)if(!['campaign','open','boss-rush','daily'].includes(option.value))option.disabled=!owned.includes(option.value);if($('mode-select').selectedOptions[0]?.disabled)$('mode-select').value='campaign';
  if(ui!=='home')return;const token=`${moneyText()}:${owned.join(',')}:${JSON.stringify(game.profile.selectedBackgrounds)}`;if(token===mapToken)return;mapToken=token;
  $('world-map').innerHTML=`<div class="world-map-header"><strong>Dein Weg, Raum für Raum</strong><span>${owned.length} / ${WORLDS.length} offen</span></div><div class="world-map-track">${WORLDS.map((world,index)=>`<article class="world-node ${owned.includes(world.id)?'is-owned':'is-locked'}"><div class="world-preview">${previewCanvas(world.id,game.profile.selectedBackgrounds?.[world.id])}</div><span class="world-number">${String(index+1).padStart(2,'0')}</span><strong class="world-title">${escape(world.name)}</strong><span class="world-cost">${owned.includes(world.id)?'✓ Dein Spielort':`${world.cost} Münzen`}</span>${worldAction(world)}</article>`).join('')}</div>`;drawPreviews($('world-map'));
}
function worldAction(world){
  const owned=(game.profile.unlockedWorlds||['study']).includes(world.id),ready=(world.requires||[]).every(id=>(game.profile.unlockedWorlds||['study']).includes(id));
  if(owned)return `<button class="btn primary world-play" data-world-play="${world.id}">${escape(tr('Spielen'))} →</button>`;
  const label=!ready?'Vorgänger freischalten':money()<world.cost?`Noch ${world.cost-money()} Münzen`:`Freischalten · ${world.cost} ●`;
  return `<button class="btn world-play" data-world-buy="${world.id}" ${!ready||money()<world.cost?'disabled':''}>${escape(tr(label))}</button>`;
}
function playWorld(id){if(!(game.profile.unlockedWorlds||['study']).includes(id)){toast('Schalte diesen Spielort zuerst frei.');return;}$('mode-select').value=id;launch()}
function purchaseWorld(id){const result=game.buyWorld(id);if(!good(result)){toast(why(result));return;}audio.play({type:'skill-unlocked'});toast(`${WORLDS.find(world=>world.id===id)?.name||'Spielort'} freigeschaltet!`);mapToken='';save();if(ui==='shop')shop('worlds');else if(ui==='results')results();else renderHUD()}
function shop(tab=shopTab){
  if(ui!=='shop'&&!openMenu('shop'))return;shopTab=['worlds','skins','abilities'].includes(tab)?tab:'worlds';
  dialog('Der Ninja-Basar',renderBazaar({profile:game.profile,tab:shopTab,filter:shopFilter,selectedSkill,worldAction,skillAction,rarity:shopRarity,admin:accountActive()&&accountState?.account?.unlimitedCoins===true}),button('Zurück','close-menu','ghost'),{label:'DEIN STIL · DEINE KRÄFTE · DEIN BASAR',classes:'shop-panel'});
  applyShopFilter();renderHUD();guideOnce('shop',{title:'Willkommen im Ninja-Basar!',text:'Hier findest du Spielwelten, Ninja-Looks und Fähigkeiten. Neue Kräfte gelten für normale Runden. In Open Run, Bosskämpfen und Tages-Challenges bleiben gekaufte Vorteile aus.',animation:'coins'});
}
function applyShopFilter(){
  for(const card of $('overlay-root').querySelectorAll('.shop-card')){
    const owned=card.classList.contains('is-owned'),collection=shopFilter==='owned'&&!owned||shopFilter==='new'&&owned,rarity=card.dataset.skinRarity&&shopRarity!=='all'&&card.dataset.skinRarity!==shopRarity;card.hidden=Boolean(collection||rarity);
  }
  for(const control of $('overlay-root').querySelectorAll('[data-shop-filter]'))control.setAttribute('aria-pressed',String(control.dataset.shopFilter===shopFilter));
  const empty=$('shop-filter-empty');if(empty)empty.hidden=Boolean($('overlay-root').querySelector('.shop-card:not([hidden])'));
}

function skins(){shop('skins')}
function highscores(){if(!openMenu('highscores'))return;dialog('Deine besten Runs.',`<div class="result-list">${Object.entries(modes).map(([key,label])=>`<div><span>${label}</span><strong>${Number(game.profile.highScores[key]||0).toLocaleString(getLocale())}</strong></div>`).join('')}</div><p class="muted">${game.profile.totalRuns} abgeschlossene Runden · ${moneyText()} Münzen. <span>${accountActive()?'Bestätigte Kontorekorde werden mit deinem Konto synchronisiert.':'Highscores werden ausschließlich auf diesem Gerät gespeichert.'}</span></p><div class="insight-card">${game.profile.achievements?.length||0} Erfolge freigeschaltet. Bewusstes Aufhören kann deine Balance verbessern, auch wenn ein längerer Run mehr Arcade-Punkte bringt.</div>`,button('Zurück','close-menu','ghost'),{label:'HIGHSCORES // DEIN REKORD'})}
function results(){
  if(accountActive()&&game.state.ended&&!lastVerified&&!verifyBusy)void validateRun();
  scene('results');if(!languageRefresh&&!celebrationActive&&celebrationQueue.length)showNextCelebration();const s=game.state,m=s.metrics||{},correct=m.correctDecisions||0,wrong=(m.usefulMistakes||0)+(m.missedDistractions||0)+(m.shieldedMistakes||0);const ratio=correct+wrong?Math.round(correct/(correct+wrong)*100):0;
  const outcome=getMissionOutcome(s),nextMission=getCareerMissions(game.profile).find(item=>item.section==='main'&&item.available&&!item.completed);
   const verified=!(accountActive()&&!lastVerified),earnedCoins=verified?Math.max(0,Number(s.awardedCoins)||0):0;
   const masterySkins=SKINS.filter(skin=>skin.unlock==='mastery');
   const nextSkin=masterySkins.find(skin=>!game.profile.unlockedSkins.includes(skin.id));
   const recentSkins=masterySkins.filter(skin=>game.profile.unlockedSkins.includes(skin.id));
   const lastSkin=recentSkins.length?recentSkins[recentSkins.length-1]:null;
   const correctTotal=Math.max(0,Number(game.profile.stats?.correct)||0);
   const rewardShowcase=`<section class="nn-round-reward" aria-label="Deine Belohnung">
     <div class="nn-round-reward-coins"><span class="nn-reward-coin-art" aria-hidden="true">★</span><div><small>${verified?'DEINE RUNDENBELOHNUNG':'KONTO-PRÜFUNG'}</small><strong>${verified?'+ '+earnedCoins+' Münzen':'Wird geprüft …'}</strong><span>${s.quickRound?'1 Münze pro richtiger Entscheidung · max. 24':'Für deine Entscheidungen'}</span></div></div>
     <div class="nn-round-reward-skin">${nextSkin?`<div class="nn-reward-avatar">${playerPortrait(nextSkin.id)}</div><div><small>NÄCHSTER SKIN</small><strong>${escape(nextSkin.name)}</strong><span>${correctTotal} / ${nextSkin.requiredCorrect} richtige Entscheidungen</span><div class="nn-reward-progress"><i style="width:${Math.min(100,Math.round(correctTotal/nextSkin.requiredCorrect*100))}%"></i></div></div>`:`<div class="nn-reward-avatar">${playerPortrait(lastSkin?.id||'default')}</div><div><small>ALLE MEISTER-SKINS</small><strong>Freigeschaltet ✦</strong><span>Dein Ninja hat beide Looks verdient.</span></div>`}</div>
     </section>`;
  const mission=s.missionId?getCareerMissions(game.profile).find(item=>item.id===s.missionId):null,bossRun=['boss','boss-rush'].includes(s.mode),bossWon=Boolean(s.boss?.defeated),missionSummary=mission?`<section class="mission-result ${outcome?.passed?'is-complete':''}"><span>${missionArt(mission)}</span><div><small>${bossRun?bossWon?'AUTOPLAY BESIEGT':'DEIN FOKUS WÄCHST':outcome?.passed?'MISSION GEMEISTERT':'DEIN MISSIONSFORTSCHRITT'}</small><h3>${escape(mission.title)}</h3><p class="mission-attempt-status"><strong>${outcome?.passed?'Mission bestanden ✓':'Missionsziel in dieser Runde noch nicht erreicht'}</strong></p><p>${bossRun?bossWon?'Du hast den Endlos-Loop unterbrochen. Dein nächster Pfad wartet.':'Die drei Phasen sind eine Übung in gezielten Entscheidungen. Versuch es in deinem Tempo erneut.':escape(mission.description)}</p>${mission.completed&&!mission.claimed?`<button class="btn primary" data-career-claim="${mission.id}">+${mission.reward} Münzen abholen</button>`:''}${outcome?.passed&&nextMission?`<button class="btn primary" data-mission-start="${nextMission.id}">Nächste Mission →</button>`:''}${button('Zur Karrierekarte','career','ghost')}</div></section>`:'';
  const nextWorld=WORLDS.find(world=>world.id===s.nextLockedWorld),gate=nextWorld?`<div class="locked-world"><h3>${escape(nextWorld.name)} wartet auf dich</h3><p class="muted">Deine Münzen sind gesichert. Schalte den nächsten Spielort frei und starte ihn direkt über die Zimmerkarte.</p>${worldAction(nextWorld)}</div>`:'';
  dialog(s.result==='stopped'?'Runde bewusst beendet.':bossRun?bossWon?'Der Loop ist gebrochen!':'Autoplay ist noch im Spiel.':mission?outcome?.passed?'Dein nächster Pfad ist offen!':'Jede Runde bringt dich weiter.':s.mode==='open'?'Dein Open Run. Dein Rekord.':nextWorld?'Nächster Spielort in Sicht!':s.quickRound&&s.lives>0?'Deine Runde. Gut entschieden.':s.lives>0?'Dein digitaler Tag. Gemeistert.':'Neue Runde. Neue Chance.',`<div class="round-result-scene" aria-hidden="true">${sceneArt('rewards')}<span>${playerPortrait(game.profile.selectedSkin)}</span><i>✦</i><i>✧</i></div><div class="result-summary" aria-label="Deine Runde im Überblick"><article class="result-points"><span>Punkte</span><strong>${Number(s.scoreArcade??s.score).toLocaleString(getLocale())}</strong></article><article class="result-correct"><span>Richtig</span><strong>${correct}</strong></article><article class="result-errors"><span>Fehler</span><strong>${wrong}</strong></article></div><details class="result-coaching"><summary>Rückblick & Lerntipp</summary>${renderRoundInsights(s)}${reflectionMarkup()}</details>${rewardShowcase}<div class="result-primary-actions">${button('Neue Runde','again')+button('Beenden & Pause machen','rest','ghost')}</div>${missionSummary}${s.mode==='open'&&s.result==='lives'?`<div class="open-run-result"><strong>${Math.floor(s.elapsed/60)}:${String(Math.floor(s.elapsed%60)).padStart(2,'0')} überlebt</strong><span>Tempo ${s.speedFactor.toFixed(2)}× · Drei Herzen</span>${button('Open-Run-Rangliste','leaderboard','primary')}</div>`:''}${gate}<details class="result-extra"><summary>Mehr zu deiner Runde</summary><div class="run-rewards"><strong class="coin-reward">● ${accountActive()&&!lastVerified?'Kontobelohnung wartet auf Prüfung':`+${s.awardedCoins||0} Münzen gesichert`}</strong><span class="difficulty-tag">${s.mode==='open'?'Open Run':escape(difficultyFor(s.difficulty).name)} · ${moneyText()} Münzen im Dojo</span></div><div class="stat-grid"><div><span>ARCADE SCORE</span><strong>${Number(s.scoreArcade??s.score).toLocaleString(getLocale())}</strong></div><div><span>BALANCE SCORE</span><strong>${Math.round(s.balanceScore??s.balance)}<small>/100</small></strong></div><div><span>RICHTIGE ENTSCHEIDUNGEN</span><strong>${correct}<small>${ratio}%</small></strong></div><div><span>BESTE COMBO</span><strong>×${m.bestCombo??s.bestCombo??0}</strong></div></div>${roundLesson()}<div class="reflection"><div class="eyebrow">DEIN BALANCE-FAZIT</div><p>${s.balanceScore>=75?'Du hast passende Signale behalten und deine Ziele geschützt. Hol deine Erfolgsbelohnungen ab und baue deine nächste Super aus.':s.balanceScore>=40?'Du hast richtige Signale erkannt. Achte beim nächsten Run auf die Situation und dein selbst gewähltes Ende.':'Probier einen entspannten Run: Beachte dein Ziel oder wiederhole das Training. Ein Schild oder eine Zeitlupe kann helfen.'}</p><p class="muted">${m.flowTriggers??0}× Flow · ${m.superUses||0}× Super · ${accountActive()?lastVerified?'Bestätigte Münzen sind in deinem Konto gespeichert.':'Kontobelohnungen stehen bis zur Prüfung noch nicht zur Verfügung.':'Die Münzen sind jetzt auf deinem Gerät gespeichert.'}</p></div></details>`,button('Ninja-Basar','shop','ghost')+button('Fähigkeiten freischalten','abilities','ghost')+button('Erfolgsbelohnungen','achievements','ghost')+button('Spielverlauf exportieren','export','ghost')+button('Startmenü','home','ghost'),{label:'RUNDE BEENDET',classes:'result-panel'});renderAccountRunStatus();save()
}
function exportData(){const url=URL.createObjectURL(new Blob([JSON.stringify(game.exportData(),null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='Notification-Ninja-Spielverlauf.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
function updateSoundUI(){sound=!getPreferences().muted;const button=$('sound-toggle'),label=sound?'Ton ausschalten':'Ton einschalten';paintAttribute(button,'aria-pressed',String(sound));paintAttribute(button,'title',label);paintAttribute(button,'aria-label',label);if($('music-label'))paintText('music-label',sound?'Ton an':'Ton aus');button.classList.toggle('is-muted',!sound)}
async function unlockMusic(){sound=!getPreferences().muted;if(!sound)return;try{await audio.unlock();audio.setEnabled(true);audio.setMix?.(getPreferences());}catch{}updateSoundUI()}
async function toggleSound(){const prefs=updatePreferences({muted:!getPreferences().muted});sound=!prefs.muted;audio.setEnabled(true);audio.setMix?.(prefs);updateSoundUI();if(sound){await unlockMusic();audio.play({type:'click'})}try{localStorage.setItem('notification-ninja:music',String(sound))}catch{}if(accountActive())void accountAction('settings.update',null,prefs,{render:false});}
function reward(text,kind='score',duration=1100){const priority=kind==='bonus'?3:kind==='combo'?2:1,pop=$('combo-pop');if(priority<popPriority&&pop.classList.contains('visible'))return;popPriority=priority;paintText(pop,text);pop.classList.toggle('is-bonus',kind==='bonus');pop.classList.toggle('is-combo',kind==='combo');pop.classList.add('visible');clearTimeout(popTimer);popTimer=setTimeout(()=>{pop.classList.remove('visible');popPriority=0},duration)}
function renderHearts(state){
  const max=Math.max(1,Math.min(8,Math.floor(state.maxLives||5))),hearts=Math.max(0,Math.min(max,Math.floor(state.lives??max))),value=$('lives-value'),block=value.closest('.lives-block'),run=String(state.runSerial),key=`${run}:${hearts}:${max}`;
  if(value.dataset.key!==key){
    const lost=value.dataset.run===run&&hearts<Number(value.dataset.lives);
    value.innerHTML=Array.from({length:max},(_,index)=>`<span class="heart-icon${index>=hearts?' is-empty':''}" aria-hidden="true"><svg viewBox="0 0 24 24" focusable="false"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21.2l8.8-8.8a5.5 5.5 0 0 0 0-7.8Z"/></svg></span>`).join('')+`<span class="lives-count" aria-hidden="true">${hearts}/${max}</span>`;
    value.setAttribute('role','img');value.setAttribute('aria-label',`${hearts} von ${max} Herzen`);value.dataset.key=key;value.dataset.run=run;value.dataset.lives=String(hearts);
    block.classList.toggle('is-low',hearts===1);block.classList.remove('is-hit');clearTimeout(heartAnimationTimer);
    if(lost){void block.offsetWidth;block.classList.add('is-hit');heartAnimationTimer=setTimeout(()=>block.classList.remove('is-hit'),550);}
  }
}
function renderHUD(){
  renderLearningOverview();
  observeProgress();renderPlayerOverview();renderJourney();renderAdventureOverview();renderBossHUD();renderPlaytimeOverview();
  const s=game.state,c=contexts[s.context]||contexts.study;
  paintText('context-label',s.mode==='daily'?'Tagesherausforderung':s.isTutorial?'Dein Ninja-Training':['boss','boss-rush'].includes(s.mode)?'Autoplay-Bosskampf':c.name);paintText('level-label',s.mode==='daily'?`${s.dailyChallenge?.day||''} · ${s.dailyChallenge?.practice?'LOKALE ÜBUNG':'SERVERZEIT UTC'}`:['boss','boss-rush'].includes(s.mode)?`${c.name.toUpperCase()} · PHASE ${Number(s.boss?.phase||0)+1} / 3`:s.quickRound?'DEINE ALLTAGSRUNDE':s.missionId?`KARRIERE · ${getCareerMissions(game.profile).find(m=>m.id===s.missionId)?.title||'DEINE MISSION'}`:s.mode==='open'?'OPEN RUN · BIS ZUM LETZTEN HERZ':s.isTutorial?'GANZ ENTSPANNT ÜBEN':s.levelIndex===3?'LEVEL 4 · BUNTE BONUSRUNDE':`LEVEL ${s.levelIndex+1} VON 4 · ${c.time}`);
  paintHudNumber($('score-value'),s.score,getLocale());paintHudNumber($('combo-value'),s.combo,getLocale(),{series:true});renderHearts(s);
  paintText('wallet-value',money().toLocaleString(getLocale()));if($('quick-wallet-value'))paintText('quick-wallet-value',money().toLocaleString(getLocale()));paintText('run-coins',Number(s.runCoins||0).toLocaleString(getLocale()));paintText('speed-value',`${Number(s.speedFactor||1).toLocaleString(getLocale(),{minimumFractionDigits:1,maximumFractionDigits:1})}×`);renderWorldMap();
  const phase=$('bonus-phase-label');paintProperty(phase,'hidden',!s.bonusPhase);paintText(phase,s.bonusPhase?`${s.bonusPhase.name} · ${Math.ceil(s.bonusPhase.remaining)} s`:'');
  const superSkill=skillById(s.selectedSuper),charge=Math.round(s.superCharge||0),ready=!!superSkill&&charge>=100&&running()&&!s.isTutorial,superButton=$('super-button');paintProperty(superButton,'disabled',!ready);superButton.classList.toggle('is-ready',ready);const symbol=superButton.querySelector('.super-symbol');if(symbol&&superSkill&&symbol.dataset.skill!==superSkill.id){symbol.dataset.skill=superSkill.id;symbol.innerHTML=upgradeArt('skill',superSkill.id);}if($('super-ready-hint'))paintProperty($('super-ready-hint'),'hidden',!ready);const dock=$('super-dock');if(dock){paintProperty(dock,'hidden',!superSkill||s.isTutorial||s.mode==='open'||ui!=='playing');document.body.classList.toggle('has-super-dock',!dock.hidden);}const charged=!!superSkill&&charge>=100&&!s.isTutorial&&s.mode!=='open';if(charged&&!superWasReady&&running())toast('Super bereit',{duration:1600});superWasReady=charged;paintAttribute(superButton,'aria-label',superSkill?`${superSkill.name}: ${charge>=100?'bereit, jetzt einsetzen':`${charge} Prozent geladen`}`:'Super im Basar freischalten');paintAttribute(superButton,'title',superSkill?ready?'Super aktivieren · Leertaste':`Gute Entscheidungen laden deine Super: ${charge}%`:'Im Basar eine Super freischalten und ausrüsten');paintText('super-name',s.mode==='open'?'Open Run · ohne Supers':superSkill?`${superSkill.name} · ${charge>=100?'BEREIT!':`${charge}%`}`:'Super freischalten');paintWidth($('super-charge'),`${charge}%`);paintAttribute($('super-charge'),'aria-valuenow',String(charge));
  const pending=ACHIEVEMENTS.filter(achievement=>game.profile.achievements.includes(achievement.id)&&!(game.profile.claimedAchievements||[]).includes(achievement.id)).length;document.body.classList.toggle('has-claimable-rewards',pending>0);if($('achievements-button').dataset.ready!==String(pending))$('achievements-button').dataset.ready=String(pending);paintAttribute($('achievements-button'),'aria-label',`Erfolge · ${pending} Belohnungen abholbar`);
  for(const [id,value] of [['balance-meter',s.balance??80],['overload-meter',s.overload??0],['flow-meter',Math.min(100,(s.effects?.flow||0)/(s.skillIds?.includes('flow-boost')?7:5)*100)]]){const v=Math.round(value);paintWidth($(id),`${v}%`);paintAttribute($(id),'aria-valuenow',String(v))}
  paintText('time-value',['open','boss','boss-rush'].includes(s.mode)?'∞':`${Math.max(0,Math.ceil(s.remaining||0))} s`);paintText($('time-value').previousElementSibling,['open','boss','boss-rush'].includes(s.mode)?'Ohne Limit':'Noch');
  const stop=$('stop-button'),sleepMissionWaiting=s.missionId==='sleep-sanctuary'&&(s.metrics?.correctDecisions||0)<8;
  paintProperty(stop,'hidden',!(!['boss','boss-rush','daily'].includes(s.mode)&&!s.quickRound&&s.context==='sleep'&&s.stopAvailable&&s.scene==='playing'));paintProperty(stop,'disabled',sleepMissionWaiting);
  paintText(stop,sleepMissionWaiting?`Noch ${8-(s.metrics?.correctDecisions||0)} richtige Entscheidungen`:'Nacht beenden');
  const stopLabel=sleepMissionWaiting?'Für diese Mission erst acht richtige Entscheidungen treffen, dann ohne Bonus bewusst aufhören.':'Punkte sichern und Nacht abschließen';paintAttribute(stop,'aria-label',stopLabel);paintAttribute(stop,'title',stopLabel);
  document.body.classList.toggle('is-flow',ui==='playing'&&s.effects?.flow>0);document.body.classList.toggle('is-overloaded',ui==='playing'&&s.overload>=60);if($('arena').dataset.context!==(s.context||'study'))$('arena').dataset.context=s.context||'study';
  const legend=s.isTutorial?`<span class="legend-chip slice-chip">✂ Ablenkung? Wischen!</span><span class="legend-chip pass-chip">✓ Wichtig? Behalten!</span><small class="legend-training">${s.tutorialDecisions||0} / 6 geschafft</small>`:`<span class="context-goal">${escape({study:'Fokus: Schulaufgabe',gaming:'Fokus: dein Team',sleep:'Fokus: Nachtruhe'}[s.context]||'Dein Ziel im Blick')}</span>`;paintMarkup($('legend'),legend);
  let chips=$('power-status')||$('effect-chips');if(!chips){chips=document.createElement('div');chips.id='effect-chips';chips.className='effect-chips';$('hud').append(chips)}const effects=[s.effects?.slow>0?`◷ Zeitlupe ${Math.ceil(s.effects.slow)} s`:null,s.effects?.shield>0?`♥ Schild ×${s.effects.shield}`:null,s.effects?.multiplier>0?`★ Punkte ×2 · ${Math.ceil(s.effects.multiplier)} s`:null,s.effects?.flow>0?`✦ Super Flow ${Math.ceil(s.effects.flow)} s`:null].filter(Boolean).map(text=>`<span>${text}</span>`).join('');paintMarkup(chips,effects);
}
function announce(text){let el=$('context-announcement');if(!el){el=document.createElement('div');el.id='context-announcement';el.className='context-announcement';$('arena').append(el)}el.textContent=text;el.classList.add('visible');clearTimeout(contextTimer);contextTimer=setTimeout(()=>el.classList.remove('visible'),2800)}
function handle(events,objects=new Map()){
  if(accountActive()&&!lastVerified)events=events.filter(event=>!['daily-completed','career-completed','weekly-completed','rank-unlocked','skin-unlocked','achievement-unlocked'].includes(event.type));
  if(!events.length)return;
  updateNimCoach();nimCoach?.consume(events,{context:game.state.context,playing:running(),paused:game.state.paused});
  const progress=currentVisitProgress();
  for(const e of events){
    if(e.type==='sliced'||e.type==='useful-passed')progress.correctDecisions++;
    if(e.type==='ended'&&game.state.started&&!visitEndedRounds.has(game.state)){visitEndedRounds.add(game.state);progress.rounds++;}
    if(e.type==='level-started'&&!['boss','boss-rush','daily'].includes(game.state.mode)&&!game.state.quickRound){if(e.isTutorial){guideOnce('training-intro',{title:'Ich bin NIM. Wir üben zusammen!',text:'Die Symbole helfen dir. Danach entscheidest du selbst.',animation:'wave'});guideOnce('training-swipe',{title:'Ein Wisch, kein einzelner Tipp',text:'Zieh mit Finger oder gedrückter Maus durch Ablenkungen.',animation:'swipe'});}}
    if(e.type==='sliced'&&game.state.isTutorial)guideOnce('training-keep',{title:'Guter Schnitt! Jetzt bewusst behalten.',text:'Hilfreiches lässt du bis über den oberen Rand fliegen.',animation:'keep'});
    if(e.type==='tutorial-complete')guideOnce('training-complete',{title:'Bereit für dein Abenteuer!',text:'Wischen oder behalten: Entscheide passend zu deinem Ziel.',animation:'achievement'});
    if(e.type==='powerup'&&!game.state.quickRound)guideOnce('first-powerup',{title:'Ein kleiner Bonus für dich!',text:'Schneide goldene Power-ups. Ihre Wirkung siehst du im HUD.',animation:'super'});
    const fx={...e,object:e.object||objects.get(e.id)||game.state.objects.find(o=>o.id===e.id)};renderer.effect(fx);audio.play(e);comfortFeedback(e,{calmEffects:getPreferences().calmEffects});
    if(e.type==='sliced'&&e.combo>0&&e.combo%5===0){reward(`Combo ×${e.combo}`,'combo',1050);audio.play({type:'combo',combo:e.combo})}
    if(e.type==='flow-started'){reward('SUPER FLOW! ✦','bonus',1700);audio.play({type:'bonus'})}
    if(e.type==='useful-mistake')toast(e.protected?'Schild schützt dich.':'Hilfreich: durchlassen.',{duration:1600});
    if(e.type==='distraction-missed')toast(e.protected?'Schild schützt dich.':'Ablenkung verpasst · −1 ♥',{duration:1600});
    if(e.type==='powerup')reward({slow:'Zeitlupe ◷',shield:'Schild ♥',multiplier:'Punkte ×2 ★',coins:'Münzen ●'}[e.effect||e.powerup||e.power]||'Bonus ✦','bonus',1200);
    if(e.type==='super-used')reward(`${skillById(e.id)?.name||'SUPER'}!`,'bonus',1700);
    if(e.type==='combo-milestone')reward(`Combo ×${e.milestone} · +${e.points}`,'bonus',1500);
    if(e.type==='daily-completed'){rewardToast(`Tagesmission geschafft: ${e.title}. Münzen im Dojo abholen!`);guideOnce('daily-ready',{title:'Deine Tagesmission ist geschafft!',text:'Öffne Spielen und dann Wochenziele. Unter Tagesziele holst du deine Münzen selbst ab. Jeden Tag warten drei neue Aufgaben.',animation:'coins'});}
    if(e.type==='level-complete'&&!game.state.isTutorial&&!['open','boss','boss-rush','daily'].includes(game.state.mode)){celebrateMilestone('mission','Etappe geschafft!','Starke Entscheidungen! Dein nächster Weg wartet auf dich.',null,`stage:${game.state.startedAt}:${e.levelIndex}`);}
     if(e.type==='career-completed'){rewardToast(`Karrieremission geschafft: ${e.title||'Neuer Pfad'}. Münzen auf der Karte abholen!`);celebrateMilestone('mission','Mission geschafft!',e.title||'Dein Fokus bringt dich weiter.',null,`career:${e.id||e.title}`);}
    if(e.type==='weekly-completed')rewardToast(`Wochenmission geschafft: ${e.title||'Dein Ziel'}. Belohnung im Wochenbuch abholen!`);
    if(e.type==='boss-phase'){reward(`AUTOPLAY · PHASE ${Number(e.phase??game.state.boss?.phase??0)+1}`,'combo',1500);}
    if(e.type==='boss-defeated'){reward('AUTOPLAY BESIEGT! ✦','bonus',2300);audio.play({type:'bonus'});celebrateMilestone('boss','Boss besiegt!','Du hast die Herausforderung gemeistert.',null,`boss:${game.state.startedAt}:${game.state.boss?.id||''}`);}
    if(e.type==='skin-unlocked'){celebrateMilestone('skin',`${e.name} freigeschaltet!`,'60 oder 180 richtige Entscheidungen – dein neuer Ninja-Look wartet im Profil.',e.skin||e.id,`mastery:${e.id}`);rewardToast(`Neuer Skin: ${e.name}!`)}
     if(e.type==='rank-unlocked'){if(e.skin)game.addNotification({type:'skin',ref:e.skin});celebrateMilestone('level',`Neuer Ninja-Rang: ${e.name}!`,e.skin?'Ein neuer Skin wurde für deine Garderobe freigeschaltet.':'Deine Entscheidungen haben sich ausgezahlt.',e.skin||null,`rank:${e.id}`);rewardToast(`Neuer Ninja-Rang: ${e.name}!${e.skin?' Dein Outfit wartet in der Garderobe.':''}`);guideOnce(`rank:${e.id}`,{title:`Du bist jetzt ${e.name}!`,text:'Deine gesicherten XP haben diesen Rang freigeschaltet. Neue Rang-Outfits findest du in deiner Garderobe. Wähle einen Look für deine nächste neue Runde.',animation:'achievement'});}
    if(e.type==='achievement-unlocked')rewardToast(`Erfolg: ${ACHIEVEMENTS.find(achievement=>achievement.id===e.id)?.name||e.id}. Münzbelohnung im Erfolgsmenü abholen!`);
    if(e.type==='bonus-phase-start')announce(e.name||game.state.bonusPhase?.name||'Bonusrunde!');
    if(e.type==='second-chance'||e.type==='revived')reward('ZWEITE CHANCE! ♥','bonus',1700);
    if(e.type==='sleep-continued'){reward('BONUS! +200 ★','bonus',1700);renderer.effect({type:'powerup',effect:'multiplier',text:'+200 BONUS!'});audio.play({type:'bonus'})}
    if(e.type==='context-changing')announce('Zimmerwechsel! Gleich geht’s weiter.');
    if(e.type==='context-changed')announce(`Willkommen im ${contexts[game.state.context]?.name||'nächsten Zimmer'}!`);
  }renderHUD();
}
function localPoint(e){const r=$('world').getBoundingClientRect();return {x:e.clientX-r.left,y:e.clientY-r.top,t:performance.now()/1000}}
function movePointer(e){if(e.pointerId!==swipePointer||!running())return;const p=localPoint(e),before=new Map(game.state.objects.map(o=>[o.id,{...o}]));if(lastPoint)handle(game.swipe([lastPoint,p]),before);lastPoint=p;trail.push(p);if(trail.length>30)trail.shift();renderer.setTrail(trail)}
function wire(){
  // Observe the gesture before navigation consumes its capture event.
  // Time/language controls must not consume a one-shot gesture listener. A
  // genuine duration choice can unlock the device while the gate still owns
  // capture; the transport remains silent until the choice is accepted.
  document.addEventListener('click',event=>{
    const control=event.target.closest?.('button,a,summary,input[type=checkbox],input[type=radio]');
    if(!control||control.disabled||control.closest('[inert]')||event.target.closest('a[href="./home.html"]'))return;
    const choosesTime=control.matches('[data-session-budget-minutes],[data-session-budget-action="choose-custom"]');
    if(sessionTimeBlocked()&&!choosesTime||getPreferences().muted)return;
    const mayTap=!sessionTimeBlocked()&&ui!=='paused'&&ui!=='rest'&&ui!=='sleep-choice'&&!control.closest('#super-button,#pause-button,#launch,#continue,[data-mode-start],[data-hub-mission],[data-quick-context],[data-mission-start]');
    const audioState=audio.getStats();
    if(!audioState.unlocked||audioState.contextState!=='running'){
      if(event.isTrusted)void unlockMusic().then(()=>{if(mayTap&&!sessionTimeBlocked())audio.play({type:'nav'});});
    }else if(mayTap)audio.play({type:'nav'});
  },{capture:true});
  document.addEventListener('click',event=>{const target=event.target.closest?.('[data-dojo-exercise]');if(!target||sessionTimeBlocked())return;event.preventDefault();openDojoExercise(target.dataset.dojoExercise);});
  document.addEventListener('click',handleAccountClick,true);
  document.addEventListener('click',event=>{const theme=event.target.closest('button[data-ninja-theme]');if(theme){setTheme(theme.dataset.ninjaTheme);return;}if(event.target.closest('[data-theme-cycle]')){cycleTheme();return;}},true);
  window.addEventListener('hashchange',()=>{accountNavigationRevision++;const route=location.hash.slice(1);if(route&&routeHash(ui)!==location.hash)navigateRoute(route);});
  document.addEventListener('click',event=>{const language=event.target.closest('[data-language]');if(language){setLanguage(language.dataset.language);updateLanguageControls();return;}if(event.target.closest('[data-open-settings]')){settingsMenu();return;}if(event.target.closest('[data-quick-help]')){help();return;}const quick=event.target.closest('[data-quick-context]');if(quick){launchQuick(quick.dataset.quickContext);return;}if(event.target.closest('a[href="./home.html"]')){game.pause();save();audio.update({paused:true},0);}},{capture:true});
  $('ninja-hub')?.addEventListener('click',event=>{const play=event.target.closest('[data-hub-mission]');if(play)launchMission(play.dataset.hubMission);});
  $('hub-paths')?.addEventListener('click',event=>{const shortcut=event.target.closest('[data-hub-shortcut]');if(shortcut?.dataset.hubShortcut==='open'){$('mode-select').value='open';launch();}});
  $('legend-extras')?.addEventListener('click',event=>{const action=event.target.closest('[data-legend-action]')?.dataset.legendAction;if(action==='achievements')achievementMenu();else if(action==='daily'){weeklyMenu();requestAnimationFrame(()=>$('overlay-root').querySelector('.weekly-daily-board')?.scrollIntoView({block:'start'}));}else if(action==='weekly')weeklyMenu();});
  $('daily-challenges')?.addEventListener('click',event=>{const b=event.target.closest('[data-daily-claim]');if(b&&!b.disabled)claimDaily(b.dataset.dailyClaim);});
  $('career-button').onclick=careerMenu;$('weekly-button').onclick=weeklyMenu;$('profile-button').onclick=playerMenu;$('landing-start').onclick=enterDojo;$('landing-name').onclick=showOnboarding;$('settings-button').onclick=settingsMenu;$('leaderboard-button').onclick=leaderboardMenu;$('open-run-button').onclick=()=>{$('mode-select').value='open';launch();};if($('notifications-button'))$('notifications-button').onclick=notifications;
  $('player-overview')?.addEventListener('click',e=>{const action=e.target.closest('[data-overview-action]')?.dataset.overviewAction;if(action==='achievements')achievementMenu();else if(action==='abilities')abilities()});
  $('overlay-root').addEventListener('submit',e=>{if(e.target.id==='delete-profile-form'){void confirmDelete(e);return;}if(e.target.id!=='username-form')return;e.preventDefault();if(accountActive()){void accounts.rename($('username-input').value).then(result=>{applyAccountState(result);playerMenu();toast('Ninja-Name gespeichert.');}).catch(error=>{$('username-error').textContent=error.message;});return;}const result=game.setUsername($('username-input').value);if(!good(result)){$('username-error').textContent=why(result);$('username-input').setAttribute('aria-invalid','true');return;}overviewToken='';save();if(ui==='onboarding'){localLoggedIn=true;setSignedIn(game.storage,true);showHome();resetNavigation();guideOnce('welcome',{title:`Hey ${game.profile.player.username}, willkommen!`,text:'Ich bin NIM und begleite dich. Starte mit dem Training: Dort üben wir Wischen und bewusstes Durchlassen. In deinem Dojo findest du Münzen, Level, neue Räume und deine Kräfte.',animation:'wave',buttonLabel:'Zeig mir mein Dojo!'});}else{playerMenu();toast('Ninja-Name gespeichert.')}renderHUD();});
  $('launch').onclick=launch;$('continue').onclick=continueRun;$('pause-button').onclick=pause;$('sound-toggle').onclick=toggleSound;$('help-button').onclick=help;$('skins-button').onclick=()=>shop();$('highscores-button').onclick=highscores;$('stop-button').onclick=sleepChoice;$('skills-button').onclick=abilities;$('achievements-button').onclick=achievementMenu;$('super-button').onclick=activateSuper;$('shop-button').onclick=()=>shop();$('training-button').onclick=launchTraining;
  $('adventure-details').addEventListener('toggle',()=>{if($('adventure-details').open)drawPreviews($('world-map'));});
  $('world-map').addEventListener('click',event=>{const target=event.target.closest('button');if(!target||target.disabled)return;if(target.dataset.worldBuy)purchaseWorld(target.dataset.worldBuy);else if(target.dataset.worldPlay)playWorld(target.dataset.worldPlay)});
  $('world').addEventListener('pointerdown',e=>{if(!running()||swipePointer!==null||e.button!==0)return;e.preventDefault();swipePointer=e.pointerId;lastPoint=localPoint(e);trail=[lastPoint];$('world').setPointerCapture(e.pointerId);renderer.setTrail(trail)});
  $('world').addEventListener('pointermove',e=>{if(e.pointerId!==swipePointer)return;e.preventDefault();const samples=e.getCoalescedEvents?.();for(const p of samples?.length?samples:[e])movePointer(p)});
  $('world').addEventListener('pointerup',e=>{movePointer(e);if(e.pointerId===swipePointer){swipePointer=null;lastPoint=null}});$('world').addEventListener('pointercancel',()=>{swipePointer=null;lastPoint=null});
  $('overlay-root').addEventListener('click',e=>{const b=e.target.closest('button');if(!b||b.disabled)return;const action=b.dataset.action;if(b.dataset.dailyClaim){claimDaily(b.dataset.dailyClaim);return;}if(b.dataset.skinPreview){openDressingRoom(b.dataset.skinPreview);return;}if(b.dataset.experiencePractice){startAccessiblePractice(b.dataset.experiencePractice);return;}if(b.dataset.experienceCodex){openNotificationCodex(b.dataset.experienceCodex);return;}if(b.dataset.worldInspect){selectedIndieWorld=b.dataset.worldInspect;inspectIndieWorld(selectedIndieWorld);return;}if(b.dataset.worldEnter){worldDetailsMenu(b.dataset.worldEnter);return;}if(b.dataset.worldPractice){startAccessiblePractice(b.dataset.worldPractice);return;}if(b.dataset.modeStart){$('mode-select').value=b.dataset.modeStart;launch();return;}if(b.dataset.leaderboardFilter){leaderboardFilter=b.dataset.leaderboardFilter;void leaderboardMenu();return;}if(b.dataset.profileSkin){const result=game.selectSkin(b.dataset.profileSkin);if(!good(result))toast(why(result));else{overviewToken='';playerMenu();renderHUD();save();toast('Ninja-Look ausgewählt. In deiner nächsten neuen Runde wirft er für dich!');}return;}if(b.dataset.skillInspect){selectedSkill=b.dataset.skillInspect;shop('abilities');$('overlay-root').querySelector(`[data-shop-skill="${CSS.escape(selectedSkill)}"]`)?.scrollIntoView({block:'nearest',behavior:getPreferences().calmEffects?'auto':'smooth'});return;}if(b.dataset.treeBranch){const skill=SKILLS.find(s=>s.branch===b.dataset.treeBranch&&!game.profile.unlockedSkills.includes(s.id))||SKILLS.find(s=>s.branch===b.dataset.treeBranch);selectedSkill=skill.id;abilities();const node=$('overlay-root').querySelector(`[data-skill-inspect="${skill.id}"]`);node?.scrollIntoView({block:'nearest',inline:'center',behavior:'smooth'});return;}if(b.dataset.unlockView){if(b.dataset.notificationId){const seen=game.markNotificationRead(b.dataset.notificationId);if(!good(seen)){toast(why(seen));return;}}const type=b.dataset.unlockView;if(type==='skill'){selectedSkill=b.dataset.unlockRef;shop('abilities');$('overlay-root').querySelector(`[data-shop-skill="${CSS.escape(selectedSkill)}"]`)?.scrollIntoView({block:'nearest'});}else if(type==='achievement'){achievementMenu();$('overlay-root').querySelector(`[data-achievement="${b.dataset.unlockRef}"]`)?.scrollIntoView({block:'nearest'});}else if(type==='level')playerMenu();else shop(type==='world'?'worlds':type==='skin'?'skins':'backgrounds');return;}if(b.dataset.skin){const id=b.dataset.skin,owned=game.profile.unlockedSkins.includes(id);const r=owned?game.selectSkin(id):game.buySkin(id);if(!good(r))toast(why(r));else if(!owned){game.selectSkin(id);observeProgress();}skins();renderHUD();save();return;}
    if(b.dataset.reflectionChoice){chooseReflection(b.dataset.reflectionChoice);return;}if(b.dataset.reflectionReason){chooseReflectionReason(b.dataset.reflectionReason);return;}if(action==='reflection-retry'){retryReflection();return;}
    if(b.dataset.campaignJump){const region=document.getElementById('campaign-region-'+b.dataset.campaignJump);region?.scrollIntoView({block:'start',behavior:getPreferences().calmEffects?'instant':'smooth'});return;}if(b.dataset.missionInspect||b.dataset.missionLocked){selectedMissionId=b.dataset.missionInspect||b.dataset.missionLocked;const oldPanel=$('overlay-root').querySelector('.legend-career-panel');const oldScroll=oldPanel?.scrollTop||0;careerMenu({showDetails:true});const newPanel=$('overlay-root').querySelector('.legend-career-panel');if(newPanel)newPanel.scrollTop=oldScroll;return;}
    if(b.dataset.missionStart){launchMission(b.dataset.missionStart);return;}
    if(b.dataset.careerClaim){claimAdventure('career',b.dataset.careerClaim);return;}
    if(b.dataset.weeklyClaim){claimAdventure('weekly',b.dataset.weeklyClaim);return;}
    if(b.dataset.shopFilter){shopFilter=b.dataset.shopFilter;applyShopFilter();return;}
    if(b.dataset.shopTab){shop(b.dataset.shopTab);return;}
    if(b.dataset.worldBuy){purchaseWorld(b.dataset.worldBuy);return;}
    if(b.dataset.worldPlay){playWorld(b.dataset.worldPlay);return;}
    if(b.dataset.backgroundBuy){const result=game.buyBackground(b.dataset.backgroundBuy);if(!good(result))toast(why(result));else{audio.play({type:'skill-unlocked'});toast('Neue Kulisse gekauft. Wähle sie jetzt für deinen Raum aus.')}shop('backgrounds');save();return;}
    if(b.dataset.backgroundEquip){const result=game.selectBackground(b.dataset.backgroundEquip);if(!good(result))toast(why(result));else toast('Kulisse ausgewählt. Aktiv ab deiner nächsten neuen Runde.');mapToken='';shop('backgrounds');save();return;}
    if(b.dataset.skillBuy){const result=game.buySkill(b.dataset.skillBuy);if(!good(result))toast(why(result));else{handle(result.events||[]);audio.play({type:'skill-unlocked'});toast('Fähigkeit freigeschaltet. Aktiv ab deiner nächsten neuen Runde.');observeProgress()}abilities();save();return;}
    if(b.dataset.superEquip){const result=game.selectSuper(b.dataset.superEquip);if(!good(result))toast(why(result));else toast('Super ausgerüstet. Aktiv ab deiner nächsten neuen Runde.');abilities();save();return;}
    if(b.dataset.achievementClaim){const result=game.claimAchievement(b.dataset.achievementClaim);if(!good(result))toast(why(result));else{handle(result.events||[]);audio.play({type:'coin-earned'});toast(`+${result.reward||0} Münzen abgeholt!`);guideOnce('first-reward',{title:'Belohnung gesichert!',text:'Diese Münzen sind jetzt in deinem Dojo. Jede Erfolgsbelohnung lässt sich einmal abholen. Im Basar findest du passende Ninja-Looks und Fähigkeiten.',animation:'coins'})}achievementMenu();save();return;}
    if(action==='toggle-audio'){void toggleSound().then(()=>settingsMenu());}else if(action==='settings')settingsMenu();else if(action==='finish-round')finishRound();else if(action==='rest')showRest();else if(action==='choose-name')showOnboarding();else if(action==='next')next();else if(action==='skip-tutorial'){const r=game.skipTutorial();if(good(r)){ui='briefing';lastCoreToken='';sync()}else toast(why(r));}else if(action==='resume')resume();else if(action==='home'){showHome();resetNavigation();}else if(action==='exit-game'){exitGame();}else if(action==='close-menu'||action==='nav-back')navigateBack();else if(action==='stop')stop();else if(action==='extend')extend();else if(action==='sleep-bonus')sleepBonus();else if(action==='again'){if(game.state.missionId)launchMission(game.state.missionId);else if(game.state.quickRound)launchQuick(game.state.context);else launch();}else if(action==='career')careerMenu();else if(action==='weekly')weeklyMenu();else if(action==='claim-weekly-skin')claimAdventure('skin');else if(action==='training')launchTraining();else if(action==='skins')skins();else if(action==='shop')shop();else if(action==='abilities')abilities();else if(action==='achievements')achievementMenu();else if(action==='export')exportData();else if(action==='profile')playerMenu();else if(action==='logout')logout();else if(action==='delete-profile')deleteProfileMenu();else if(action==='leaderboard')leaderboardMenu();else if(action==='refresh-leaderboard')leaderboardMenu();else if(action==='submit-score')void submitScore();else if(action==='highscores')highscores();else if(action==='notifications')notifications();else if(action==='read-notifications'){game.markNotificationsRead();notifications();save();}
  });
  $('overlay-root').addEventListener('change',e=>{if(e.target.id==='shop-rarity-filter'){shopRarity=['common','uncommon','rare','epic','legendary'].includes(e.target.value)?e.target.value:'all';applyShopFilter();return;}if(e.target.id==='indie-campaign-limit'){$('gaming-limit').value=e.target.value;return;}if(e.target.id==='indie-world-difficulty'){$('difficulty-select').value=e.target.value;$('quick-difficulty').value=e.target.value;return;}if(e.target.id==='calm-effects'){updatePreferences({calmEffects:e.target.checked});applyDisplayPreferences();return;}if(e.target.id==='leaderboard-mode'){leaderboardMode=e.target.value;leaderboardMenu();}if(e.target.id==='leaderboard-difficulty'){leaderboardDifficulty=e.target.value;leaderboardMenu();}});
  window.addEventListener('popstate',event=>{accountNavigationRevision++;const targetRoute=location.hash.slice(1),authRoute=['login','register','recovery','account'].includes(targetRoute),leavingModal=accountModalHistory,arrivingModal=event.state?.ninjaAccountModal;
    restoringView=true;try{
      accountUI.close();dressingView?.setSuspended?.(false);accountModalHistory=null;
      if(arrivingModal?.session===navSession&&authRoute){
        accountModalHistory=arrivingModal;
        if(ui!==arrivingModal.view?.kind){restoreView(arrivingModal.view||{kind:'home'});restoringView=true;}
        game.pause();dressingView?.setSuspended?.(true);navigateRoute(targetRoute);return;
      }
      if(leavingModal?.session===navSession&&event.state?.ninjaNavigation===navSession&&event.state.depth===leavingModal.depth&&event.state.view?.kind===ui&&!authRoute&&leavingModal.revision===(accountState?.revision??null)){
        navDepth=event.state.depth||0;return;
      }
      if(authRoute){navigateRoute(targetRoute);return;}
    }finally{restoringView=false;}
    if(event.state?.ninjaNavigation===navSession){navDepth=event.state.depth||0;restoreView(event.state.view||{kind:'home'});}else if(['guest','overview','home','play','modes','worlds','dojos','dojo','campaign','career','bazaar','shop','leaderboard','settings','practice','profile','weekly','abilities','achievements','notifications','highscores','help','skins','sensei','codex','dressing'].includes(targetRoute)){
    // Native fragment entries have no app history state. Resolve their known
    // route before resetting history, so legacy world/mode links keep working.
    restoringView=true;try{navigateRoute(targetRoute,{replace:true});}finally{restoringView=false;}resetNavigation();
  }else{if(localLoggedIn)showHome();else showLanding();resetNavigation();}});
  window.addEventListener('keydown',e=>{if(sessionTimeBlocked()||quickstartView?.getState().active||dojoExerciseView?.getState().active||e.defaultPrevented||mentor?.isOpen()||ui==='practice')return;if(e.target instanceof HTMLSelectElement||e.target instanceof HTMLInputElement)return;if(e.code==='Space'&&running()&&!e.repeat&&!(e.target instanceof HTMLButtonElement)){e.preventDefault();activateSuper()}if(e.key==='Escape'){e.preventDefault();if(ui==='paused')resume();else if(running())pause();else if(menuKinds.includes(ui)||ui==='onboarding')navigateBack()}if(e.key.toLowerCase()==='m'&&!e.repeat)toggleSound()});
  window.addEventListener('blur',()=>{audioWindowActive=false;audio?.update({paused:true},0);if(running())pause()});window.addEventListener('focus',()=>{audioWindowActive=true;});document.addEventListener('visibilitychange',()=>{if(document.hidden){audio?.update({paused:true},0);unlockEffects?.hide();if(running())pause();}});window.addEventListener('pagehide',()=>{audio?.update({paused:true},0);save();});
  const resizeGame=()=>{renderer.resize();const size=renderer.getSize();game.resize(size.width,size.height)};if('ResizeObserver'in window)new ResizeObserver(resizeGame).observe($('arena'));else window.addEventListener('resize',resizeGame);
}
function frame(t){
  sessionBudgetGate?.model.tick();
  if(ui==='weekly'&&weeklyMenuWeek!==getWeekInfo(Date.now(),game.profile.accountCalendar).week)weeklyMenu();
  const dt=Math.min(.05,Math.max(0,(t-lastTime)/1000));lastTime=t;
  ensurePlaytime();maybeAutoQuickstart();updateNimCoach();
  if(!running()||document.hidden)unlockEffects?.hide();
  if(running()){playtimeTracker?.tick(game.state,dt,{hidden:document.hidden});const before=new Map(game.state.objects.map(o=>[o.id,{...o}]));handle(game.update(dt),before);saveClock+=dt;if(saveClock>=2){saveClock=0;save()}
    const s=game.state,token=`${s.startedAt}:${s.stageIndex}`;if(!['boss','boss-rush','daily'].includes(s.mode)&&!s.quickRound&&s.context==='sleep'&&s.levelIndex===2&&s.stopAvailable&&(s.missionId!=='sleep-sanctuary'||(s.metrics?.correctDecisions||0)>=8)&&sleepOfferToken!==token){sleepOfferToken=token;sleepChoice()}
  }
  sync();
  const framePreferences=getPreferences();
  renderer.render({...game.state,backgrounds:['home','landing','onboarding'].includes(ui)?game.profile.selectedBackgrounds:game.state.backgrounds,skin:['home','landing','onboarding'].includes(ui)?game.profile.selectedSkin:game.state.skin,skinData:skinList().find(s=>s.id===(['home','landing','onboarding'].includes(ui)?game.profile.selectedSkin:game.state.skin)),scene:['home','landing','onboarding'].includes(ui)?'home':game.state.scene,paused:ui!=='playing'||game.state.paused,training:game.state.isTutorial,calmEffects:framePreferences.calmEffects,screenShake:framePreferences.screenShake},t/1000);const isMenu=['home','landing','onboarding',...menuKinds,'practice','results','briefing'].includes(ui);
  const audioBlocked=sessionTimeBlocked()||document.hidden||!audioWindowActive||introView?.getState().active===true;
  audio.update({...game.state,ui,isMenu,scene:isMenu?'menu':game.state.scene,musicPaused:quickstartView?.getState().active===true,paused:audioBlocked||(!isMenu&&(ui!=='playing'||game.state.paused))},dt);
  hudClock+=dt;if(hudClock>.1){hudClock=0;renderHUD()}requestAnimationFrame(frame)
}
function loadingProgress(value,text){const progress=$('loading-progress');if(progress){progress.style.width=`${value*100}%`;progress.setAttribute('aria-valuenow',String(Math.round(value*100)));}$('loading-status').textContent=text;}
const paint=()=>new Promise(resolve=>requestAnimationFrame(()=>resolve()));
async function boot(){applyTheme();
  try{observeTranslations(document);applyComfort();applyDisplayPreferences();onLanguageChange(()=>{sessionBudgetGate?.setLanguage(getLanguage());nimCoachView?.setLanguage(getLanguage());unlockEffects?.setLanguage();dojoExerciseView?.setLanguage(getLanguage());updateLanguageControls();document.title='Notification Ninja';languageRefresh=true;try{if(ui==='results'&&game)results();if(ui==='shop'&&game)shop(shopTab);if(ui==='profile'&&game)playerMenu();}finally{languageRefresh=false;}if(game&&renderer)renderHUD();});loadingProgress(.12,'Dein Dojo wird vorbereitet …');if(document.querySelector('.experience-hub-fox'))document.querySelector('.experience-hub-fox').innerHTML=ninjaPortrait();$('landing-ninja').innerHTML=ninjaPortrait();if($('loading-ninja'))$('loading-ninja').innerHTML=ninjaPortrait();await paint();renderer=createRenderer($('world'));loadingProgress(.38,'Spielwelten und Ninja-Looks sind bereit.');await paint();audio=createAudio();try{const stored=JSON.parse(localStorage.getItem('notification-ninja:preferences:v1')||'{}');if(!Object.hasOwn(stored,'muted')&&localStorage.getItem('notification-ninja:music')==='false')updatePreferences({muted:true});}catch{}sound=!getPreferences().muted;audio.setEnabled(true);audio.setMix?.(getPreferences());updateSoundUI();const size=renderer.getSize();game=new NinjaGame({width:size.width,height:size.height});knownUnlocks=currentUnlocks();knownLevel=getPlayerProgress(game.profile).level;localLoggedIn=isSignedIn(game.storage,Boolean(game.profile.player.username));leaderboard=createLeaderboard({storage:game.storage});loadingProgress(.72,'Dein Spielstand ist bereit.');mentor=createMentor({root:$('mentor-root'),onOpen:()=>{unlockEffects?.hide();mentorResume=ui==='playing'&&game.state.scene==='playing'&&!game.state.paused;game.pause();swipePointer=null;lastPoint=null;trail=[];renderer.setTrail(trail);},onClose:()=>{if(mentorResume&&ui==='playing'&&game.state.scene==='playing'){if(document.hidden)pauseDialog();else game.resume();}mentorResume=false;renderHUD();}});if(game.state.started){$('difficulty-select').value=game.state.difficulty||'easy';if(game.state.mode!=='boss')$('mode-select').value=game.state.mode;$('gaming-limit').value=String(game.state.gamingLimit||60)}fullscreen=createFullscreen({button:$('fullscreen-button'),onChange:()=>{renderer.resize();const size=renderer.getSize();game.resize(size.width,size.height);}});fullscreen.prepare();accounts=createAccounts();accounts.subscribe(renderAccountConnection);autoRanking=createAutoRankingPublisher({accounts,storage:reflectionStorage(),getIdentity:()=>({userId:accountUserId,authenticated:accountActive(),admin:adminTest()}),onStatus:status=>{if(!accountActive()||status.userId!==accountUserId)return;autoRankingStatus=status;if(status.status==='published'&&lastVerified?.id===status.runId)lastVerified.published=true;renderAccountRunStatus();if(status.status==='published'&&ui==='leaderboard')void leaderboardMenu();}});window.addEventListener('online',()=>void autoRanking.flush());document.addEventListener('visibilitychange',()=>{if(!document.hidden)void autoRanking.flush();});accountUI=createAccountUI({accounts,toast,onDismiss:dismissAccountRoute,onViewChange:accountRouteChanged,portrait:p=>playerPortrait(p.selectedSkin||'default'),onSignedIn:acceptAccount,onGuest:()=>{accountUI.close();if(accountActive())void leaveAccount().then(()=>enterDojo());else enterDojo();},onNavigate:route=>navigateFromAccount(route==='worlds'?'home':route),onDelete:()=>{autoRanking?.clearUser(accountUserId);clearReflectionSeals(reflectionStorage(),reflectionScope());clearLearningProgress(reflectionStorage(),reflectionScope());clearCurrentExperienceData();detachAccount();},onLogout:()=>detachAccount(),onRename:applyAccountState,onRefresh:refreshAccount,onImport:async()=>{const originUser=accountUserId;const result=await accounts.action('guest.import',null,{tutorialCompleted:guestGame?.profile.tutorialCompleted===true,settings:getPreferences()});applyAccountState(result,originUser);return result;}});installModalAccessibility(document);settingsUI=createSettingsUI({dialog,button,audio,onBack:navigateBack,onPreferencesChanged:prefs=>{sound=!prefs.muted;audio.setEnabled(true);audio.setMix?.(prefs);updateSoundUI();applyDisplayPreferences();if(accountActive())void accountAction('settings.update',null,prefs,{render:false});},onPractice:()=>startAccessiblePractice(),onTraining:launchTraining,onFullscreen:()=>fullscreen.toggle(),onHelp:help,onLogout:logout,onExit:exitGame});const initialRoute=location.hash.slice(1);wire();installGuestTransfer();accountStartup=createAccountStartup({accounts,capture:()=>captureAccountStartupContext(initialRoute),canApply:canApplyAccountStartup,apply:(result,context)=>acceptAccount(result,{startupContext:context})});if(localLoggedIn)showHome();else showLanding();resetNavigation();if(initialRoute)navigateRoute(initialRoute,{replace:true});if(initialRoute==='guest')accountStartup.cancel({forget:true});setupSessionBudget(()=>{void accountStartup.start({restore:initialRoute!=='guest'}).then(renderAccountConnection);});renderAccountConnection();if(localLoggedIn&&requestedQuickContext)launchQuick(requestedQuickContext,{requestFullscreen:false});if(localLoggedIn&&game.profile.player.username&&!game.profile.player.guest&&!quickstartEligible())guideOnce('welcome',{title:`Willkommen, ${game.profile.player.username}!`,text:'Ich bin NIM. Im Training zeige ich dir das Wischen und bewusste Durchlassen. Dein Dojo sammelt Münzen, Level und neue Kräfte.',animation:'wave'});loadingProgress(1,'Bereit für deinen nächsten Wisch!');await paint();$('loading').hidden=true;requestAnimationFrame(frame);
    window.__NOTIFICATION_NINJA__=Object.freeze({getSnapshot:()=>({experience:{unlockEffects:unlockEffects?.getState()||null,quickstart:quickstartView?.getState()||null,quickstartPending:canStartQuickstart(),lastQuickstart:lastQuickstartState,dojoExercise:dojoExerciseView?.getState()||null,nimCoach:nimCoach?.getState()||null,sessionBudget:sessionBudgetGate?.getState()||null,intro:introView?.getState()||null,lastIntro:lastIntroState,playtime:playtimeTracker?.getSummary()||null,playtimeSettings:playtimeTracker?.getSettings()||null,playtimeReminder:playtimeReminder?.getState()||null,sensei:senseiView?.getState()||null,codex:codexView?.getState()||null,dressing:dressingView?.getState()||null,lastDressing:lastDressingState,career:careerView?.getState()||null,comfort:getComfort()},version:'3.19.0',language:getLanguage(),preferences:getPreferences(),translation:{...getTranslationCoverage(),missing:getMissingTranslations()},ui,fullscreen:fullscreen.getStats(),session:{signedIn:localLoggedIn,kind:accountActive()?'account':'guest',navigationDepth:navDepth},accounts:accounts.getStatus(),verifiedRun:verifiedRun?.getStatus()||null,lastVerified:lastVerified?{...lastVerified}:null,leaderboard:leaderboard.getStatus(),mentor:mentor.getStats(),playerProgress:getPlayerProgress(game.profile),state:JSON.parse(JSON.stringify(game.state)),profile:JSON.parse(JSON.stringify(game.profile)),renderer:renderer.getStats(),audio:audio.getStats(),musicEnabled:sound,storageFailed:game.storageFailed})});
    if(game.initialJourneyEvents?.length){handle(game.initialJourneyEvents);game.initialJourneyEvents=[];}
    if(location.protocol==='file:'){$('download').hidden=true;$('landing-download').hidden=true}
    if(location.protocol.startsWith('http')&&'serviceWorker'in navigator){const controlled=Boolean(navigator.serviceWorker.controller);let reloading=false;navigator.serviceWorker.addEventListener('controllerchange',()=>{if(controlled&&!reloading){reloading=true;save();location.reload()}});navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).then(registration=>registration.update()).catch(()=>{})}
  }catch(error){console.error('Notification Ninja startup failed',error);$('loading').hidden=true;dialog('Die Klinge konnte nicht starten.',`<p class="muted">${escape(error.message)}</p>`,button('Neu laden','reload'));$('overlay-root').querySelector('[data-action="reload"]').onclick=()=>location.reload()}
}
boot();
