import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {NinjaGame,SKINS} from '../notification-ninja/src/game.js';
import {SKILLS,ACHIEVEMENTS,WORLDS,BACKGROUNDS} from '../notification-ninja/src/progression.js';
import {getPlayerProgress} from '../notification-ninja/src/player.js';
import {translateForLanguage} from '../notification-ninja/src/i18n.js';

// Evaluate the actual application hooks with rendering and transport replaced by
// local observers. No browser boot, server request, or artificial reward method runs.
const source=readFileSync(new URL('../notification-ninja/src/main.js',import.meta.url),'utf8')
  .replace(/^import .*;\s*$/gmu,'').replace(/\bboot\(\);\s*$/u,'');
const copy=value=>JSON.parse(JSON.stringify(value));
function freeze(value){if(value&&typeof value==='object'){for(const item of Object.values(value))freeze(item);Object.freeze(value);}return value;}
function fixture(){
  const env={language:'de',preferences:{calmEffects:false},hidden:false,budgetBlocked:false,mentorOpen:false,accountOpen:false,session:null};
  const calls={shown:[],instances:[],milestones:[],guides:[],toasts:[],saved:0,hidden:0,destroyed:0};
  const elements=new Map();let doc;
  function element(id=''){return {id,ownerDocument:doc,dataset:{},hidden:false,innerHTML:'',style:{setProperty(){},removeProperty(){}},classList:{add(){},remove(){},toggle(){}},setAttribute(){},removeAttribute(){},replaceChildren(){},querySelector(){return null;},querySelectorAll(){return [];},remove(){elements.delete(this.id);}};}
  doc={get hidden(){return env.hidden;},documentElement:{dataset:{},lang:'de'},getElementById:id=>elements.get(id)||null,querySelector:()=>null,querySelectorAll:()=>[],createElement:()=>element(),addEventListener(){}};
  doc.body={...element(),append(node){node.ownerDocument=doc;elements.set(node.id,node);}};
  for(const id of ['world','hud','home','landing','indie-bottom-nav','nn-celebration-root','stop-button','save-indicator'])elements.set(id,element(id));
  const renderer={getStats:()=>({players:[{},{},{}]}),resize(){},getSize:()=>({width:800,height:750}),render(){},effect(){},setTrail(){}};
  const createUnlockEffects=options=>{
    let visible=false,disposed=false;
    const instance={options,show(event){if(disposed)return false;calls.shown.push(copy(event));visible=true;return true;},hide(){calls.hidden++;visible=false;},destroy(){calls.destroyed++;disposed=true;visible=false;},refresh(){return visible;},setLanguage(){return visible;},reposition(){return visible;},getState:()=>({visible,disposed,current:null,queued:[]})};
    calls.instances.push(instance);return instance;
  };
  const context=vm.createContext({document:doc,location:{search:'',protocol:'http:'},performance:{now:()=>0},URLSearchParams,URL,console,setTimeout:()=>0,clearTimeout(){},requestAnimationFrame(){},NinjaGame,SKINS,SKILLS,ACHIEVEMENTS,WORLDS,BACKGROUNDS,getPlayerProgress,createUnlockEffects,playerPortrait:()=>'<svg></svg>',ninjaPortrait:()=>'<svg></svg>',getLanguage:()=>env.language,tr:value=>translateForLanguage(value,env.language),getPreferences:()=>env.preferences,comfortFeedback:{stop(){}},__env:env,__calls:calls,__renderer:renderer});
  new vm.Script(source+`\n
    save=()=>{__calls.saved++;};renderHUD=()=>{};saveNavigation=()=>{};
    const actualCelebrateMilestone=celebrateMilestone;celebrateMilestone=(...args)=>{__calls.milestones.push(args);};
    guideOnce=(...args)=>{__calls.guides.push(args);};toast=text=>{__calls.toasts.push(text);};
    ensurePlaytime=()=>{};maybeAutoQuickstart=()=>{};updateNimCoach=()=>{};sync=()=>{};
    globalThis.hooks={
      configure({nextGame,confirmed=null,user='account-a',revision=1,sceneName='playing'}={}){
        game=nextGame;renderer=__renderer;audio={update(){},setMix(){}};ui=sceneName;localLoggedIn=true;
        accountState=confirmed?{profile:clone(confirmed),revision,account:{}}:null;accountUserId=confirmed?user:null;
        __env.session=confirmed?{user:{id:user},token:'local-test-token'}:null;
        accounts={getSession:()=>__env.session};accountUI={isOpen:()=>__env.accountOpen};
        mentor={isOpen:()=>__env.mentorOpen};sessionBudgetGate={getState:()=>({blocked:__env.budgetBlocked}),model:{tick(){}}};
        knownUnlocks=currentUnlocks();knownLevel=getPlayerProgress(game.profile).level;lastVerified=null;
      },
      showUnlockEffect,ensureUnlockEffects,resetUnlockEffects,recordUnlock,observeProgress,applyAccountState,scene,frame,handle,
      actualCelebrateMilestone,showNextCelebration,celebrations:()=>({queued:celebrationQueue.length,active:celebrationActive,html:$('nn-celebration-root').innerHTML}),
      view:()=>unlockEffects,profile:()=>game.profile,baseline:()=>({unlocks:[...knownUnlocks],level:knownLevel}),
      setUI:value=>{ui=value;},setLanguageRefresh:value=>{languageRefresh=value;}
    };`,{filename:'main-unlock-integration.js'}).runInContext(context);
  return {env,calls,doc,elements,hooks:context.hooks};
}
function playing({storage=null}={}){const game=new NinjaGame({storage,seed:'unlock-main-hooks',width:800,height:750,now:()=>100000});game.start({mode:'study',tutorial:false});game.nextLevel();return game;}
function firstCut(game){game.state.objects=[];const object=game._spawnContent('autoplay');Object.assign(object,{x:300,y:250,radius:16,age:2,launch:null});const events=game.swipe([{x:270,y:250},{x:330,y:250}]);assert(events.some(event=>event.type==='sliced'));return events;}

test('a genuine local first cut reports its new unlock once and retains the existing notification contract',()=>{
  const f=fixture(),game=playing();f.hooks.configure({nextGame:game});firstCut(game);assert(game.profile.achievements.includes('first-cut'));
  const expected=copy(game.profile),control=new NinjaGame({storage:null,now:()=>100000});control.profile=expected;assert.equal(control.addNotification({type:'achievement',ref:'first-cut'}).ok,true);
  f.hooks.observeProgress();assert.deepEqual(f.calls.shown.map(item=>[item.type,item.id]),[['achievement','first-cut']]);assert.deepEqual(copy(game.profile),copy(control.profile));
  f.hooks.observeProgress();assert.equal(f.calls.shown.length,1);assert.equal(f.calls.milestones.length,1);
  assert.equal(f.calls.instances.length,1);assert.equal(f.calls.instances[0].options.getActors().length,3);
});

test('a public mid-round skin purchase animates its real unlock without another debit, grant or equipment change',()=>{
  const values=new Map(),storage={getItem:key=>values.get(key)??null,setItem:(key,value)=>values.set(key,String(value))};
  const f=fixture(),game=playing({storage});game.profile.coins=120;game.save();f.hooks.configure({nextGame:game});const skin=SKINS.find(item=>item.id==='solar'),equipped=game.profile.selectedSkin,arenaSkin=game.state.skin;
  const bought=game.buySkin(skin.id);assert.equal(bought.ok,true);assert.equal(game.profile.coins,120-skin.cost);assert(game.profile.unlockedSkins.includes(skin.id));
  const purchasedProfile=copy(game.profile),purchasedState=JSON.stringify(game.state),control=new NinjaGame({storage:null,now:()=>100000});control.profile=copy(purchasedProfile);assert.equal(control.addNotification({type:'skin',ref:skin.id}).ok,true);
  f.hooks.observeProgress();assert.deepEqual(f.calls.shown.map(item=>[item.type,item.id,item.skinId]),[['skin',skin.id,skin.id]]);assert.deepEqual(copy(game.profile),copy(control.profile));assert.equal(game.profile.coins,120-skin.cost);assert.equal(game.profile.selectedSkin,equipped);assert.equal(game.state.skin,arenaSkin);assert.equal(JSON.stringify(game.state),purchasedState);
  const after=JSON.stringify(game.profile);assert.equal(game.buySkin(skin.id).ok,false);f.hooks.observeProgress();assert.equal(f.calls.shown.length,1);assert.equal(JSON.stringify(game.profile),after);assert.equal(JSON.parse([...values.values()][0]).profile.coins,120-skin.cost);
});

test('restored ownership becomes the baseline and invalid local notification requests never animate',()=>{
  const f=fixture(),game=playing();game.profile.unlockedSkins.push('mint');game.profile.achievements.push('first-cut');game.profile.stats.correct=80;f.hooks.configure({nextGame:game});
  const before=JSON.stringify(game.profile);f.hooks.observeProgress();assert.equal(f.calls.shown.length,0);assert.equal(JSON.stringify(game.profile),before);
  f.hooks.recordUnlock('skin','made-up-outfit');assert.equal(f.calls.shown.length,0);assert.equal(JSON.stringify(game.profile),before);
});

test('only confirmed account additions animate, including an addition already present in a provisional client profile',()=>{
  const f=fixture(),game=playing(),confirmed=copy(game.profile);f.hooks.configure({nextGame:game,confirmed,revision:7});
  game.profile.unlockedSkins.push('mint');game.profile.stats.correct=80;f.hooks.observeProgress();f.hooks.handle([{type:'skin-unlocked',id:'mint'},{type:'achievement-unlocked',id:'first-cut'}]);assert.equal(f.calls.shown.length,0,'Provisional observations and raw events cannot claim a verified unlock');
  const accepted=copy(confirmed);accepted.unlockedSkins.push('mint');accepted.stats.correct=80;const response=freeze({profile:accepted,revision:8});const before=JSON.stringify(response);
  f.hooks.applyAccountState(response,'account-a');assert.deepEqual(f.calls.shown.map(item=>[item.type,item.id]),[['skin','mint'],['level',String(getPlayerProgress(accepted).level)]]);assert.equal(JSON.stringify(response),before);assert.deepEqual(copy(f.hooks.profile()),copy(accepted));
  f.hooks.applyAccountState(response,'account-a');assert.equal(f.calls.shown.length,2,'A repeated accepted snapshot has no new ownership');
  const newer=copy(accepted);newer.unlockedSkins.push('neon');f.hooks.applyAccountState({profile:newer,revision:6},'account-a');f.hooks.applyAccountState({profile:newer,revision:9},'another-user');assert.equal(f.calls.shown.length,2);assert.deepEqual(copy(f.hooks.profile()),copy(accepted));
});

test('compact presentation observes frozen profiles and obeys live interaction gates',()=>{
  const f=fixture(),game=playing();game.profile.unlockedSkins.push('mint');freeze(game.profile);f.hooks.configure({nextGame:game});const before=JSON.stringify(game.profile);
  f.env.language='en';f.hooks.showUnlockEffect('skill','focus-root');assert.equal(f.calls.shown.length,1);assert.equal(f.calls.shown[0].title,translateForLanguage(SKILLS.find(item=>item.id==='focus-root').name,'en'));assert.equal(JSON.stringify(game.profile),before);
  const resolver=f.calls.instances[0].options.getTitle;assert.equal(typeof resolver,'function');assert.equal(resolver({type:'skill',id:'focus-root',title:'Klarer Kopf',language:'de'}),translateForLanguage(SKILLS.find(item=>item.id==='focus-root').name,'en'));assert.equal(resolver({type:'skill',id:'focus-root',title:'Already localized title',language:'en'}),'Already localized title');f.env.language='de';assert.equal(resolver({type:'skill',id:'focus-root',title:'Clear head',language:'en'}),SKILLS.find(item=>item.id==='focus-root').name);
  for(const [object,key,value] of [[f.env,'hidden',true],[f.env,'budgetBlocked',true],[f.env,'mentorOpen',true],[f.env,'accountOpen',true],[game.state,'paused',true]]){object[key]=value;f.hooks.showUnlockEffect('world','gaming');object[key]=false;}
  f.hooks.setLanguageRefresh(true);f.hooks.showUnlockEffect('skin','mint');f.hooks.setLanguageRefresh(false);f.hooks.setUI('shop');f.hooks.showUnlockEffect('skin','mint');assert.equal(f.calls.shown.length,1);assert.equal(JSON.stringify(game.profile),before);
});

test('pauses and profile replacement clear presentation while a new profile receives its own dedupe lifetime',()=>{
  const f=fixture(),game=playing();f.hooks.configure({nextGame:game});f.hooks.showUnlockEffect('achievement','first-cut');assert.equal(f.hooks.view().getState().visible,true);
  f.hooks.scene('paused');assert.equal(f.hooks.view().getState().visible,false);f.hooks.setUI('playing');f.hooks.showUnlockEffect('skill','focus-root');game.state.paused=true;f.hooks.frame(100);assert.equal(f.hooks.view().getState().visible,false);
  f.hooks.resetUnlockEffects();assert.equal(f.calls.destroyed,1);assert.equal(f.hooks.view(),null);assert.equal(f.elements.has('unlock-effects-host'),false);
  const next=playing();f.hooks.configure({nextGame:next});f.hooks.showUnlockEffect('achievement','first-cut');assert.equal(f.calls.instances.length,2);assert.equal(f.hooks.view().getState().visible,true);assert.equal(f.calls.shown.at(-1).id,'first-cut');
});


test('large unlock cards wait through active play and pauses, then appear after the real round ends',()=>{
  const f=fixture(),game=playing();game.profile.unlockedSkins.push('mint');f.hooks.configure({nextGame:game});const before=JSON.stringify(game.profile);
  f.hooks.actualCelebrateMilestone('skin','Arctic Focus unlocked','Your outfit is ready.','mint','unlock:skin:mint');assert.deepEqual(copy(f.hooks.celebrations()),{queued:1,active:false,html:''});
  game.pause();f.hooks.showNextCelebration();assert.equal(f.hooks.celebrations().active,false);assert.equal(f.hooks.celebrations().queued,1);
  game.state.ended=true;f.hooks.showNextCelebration();assert.equal(f.hooks.celebrations().active,true);assert.equal(f.hooks.celebrations().queued,0);assert.match(f.hooks.celebrations().html,/Arctic Focus unlocked/);assert.equal(JSON.stringify(game.profile),before);
});
