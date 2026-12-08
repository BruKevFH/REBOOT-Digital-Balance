// Original illustrated arcade art. This renderer only draws; game state belongs to the model.
import { CONTENT } from './game.js';
import {skinPresentation} from './skin-presentation.js';
import {skinMotion,skinSilhouetteSVG,drawSkinSilhouette,SKIN_MOTION} from './skin-motion.js';
import {SKIN_SIGNATURES,signatureFrame,drawSkinSignature,skinSignatureSVG,skinSignatureArmSVG} from './skin-signatures.js';
import {createImpactFeedback} from './impact-feedback.js';
import {ninjaGrounding,NINJA_SOLE_Y} from './ninja-grounding.js';
import { tr } from './i18n.js';
import { getThrowerLayout, getThrowerPose, getThrowScale, isThrowReady, THROW_RECOVERY } from './throwers.js';
const CONTENT_LOOKUP=new Map(CONTENT.map(content=>[content.id,content]));
const TAU=Math.PI*2,INK='#092b35',PAPER='#fff9ed',CORAL='#fb8574',GREEN='#37b79b',GOLD='#ffce72';
const THEMES={study:{wall:'#fff0d2',bottom:'#f7d59e'},gaming:{wall:'#eadff6',bottom:'#c8b2da'},sleep:{wall:'#a9a0ce',bottom:'#8982b3'},home:{wall:'#ffedd1',bottom:'#f4c59c'}};
const SKINS={default:'#78e1b6',classic:'#78e1b6',mint:'#78b7c5',neon:'#b88bd1',solar:'#ecad43',gold:'#ecad43',dawn:'#eaaa65',shadow:'#72b9b0',grandmaster:'#e4bc61',lotus:'#b278ae',ember:'#ef8b5d',tide:'#6ca9bc','focus-fox':'#ffc77d','night-guardian':'#96a9ff'};
const PLAYER_PALETTES={default:{body:'#13ba91',hood:'#16c59f',dark:'#073440',arm:'#32d4ad',scarf:'#ff7044',light:'#b0f4d5'},solar:{body:'#d29a4b',hood:'#a86842',dark:'#876449',arm:'#e3b065',scarf:'#e87544',light:'#ffe0a0'},mint:{body:'#82b5ca',hood:'#5f91ad',dark:'#4b6e8e',arm:'#b1dce4',scarf:'#b0d8ec',light:'#e3f9fc'},neon:{body:'#a786c2',hood:'#7d639e',dark:'#5f4c7c',arm:'#c7a6df',scarf:'#e798bd',light:'#e8d2ef'},dawn:{body:'#d59976',hood:'#b66f61',dark:'#986057',arm:'#e8b58b',scarf:'#efb65e',light:'#ffe3b1'},shadow:{body:'#626b8b',hood:'#434d72',dark:'#343e5a',arm:'#7d90a9',scarf:'#7dc3b8',light:'#c3e1d7'},grandmaster:{body:'#eee3c6',hood:'#e1cc9c',dark:'#9a7659',arm:'#fff0cf',scarf:'#c56859',light:'#fff7e2'},lotus:{body:'#a5bba1',hood:'#698d7a',dark:'#507268',arm:'#c4d4b2',scarf:'#d88ba3',light:'#f4e4c4'},ember:{body:'#c7815b',hood:'#975c48',dark:'#784938',arm:'#e5a573',scarf:'#efc06c',light:'#ffe2a6'},tide:{body:'#79a6aa',hood:'#4e7c8a',dark:'#3f6673',arm:'#a4ccd0',scarf:'#f1d8a6',light:'#ddede4'},'focus-fox':{body:'#d18b53',hood:'#a86848',dark:'#794e42',arm:'#efc078',scarf:'#ffdb83',light:'#fff1ca'},'night-guardian':{body:'#7183ba',hood:'#445884',dark:'#303e68',arm:'#9ca8d4',scarf:'#d4c7f1',light:'#eff2ff'}};
const THROW_STYLES={default:'ribbon',solar:'flame',mint:'crystal',neon:'comic-stars',dawn:'sunrise-fan',shadow:'shadow-feathers',grandmaster:'golden-lotus',lotus:'lotus-petals',ember:'ember-koi',tide:'tidal-curls','focus-fox':'fox-sparks','night-guardian':'moon-stars'};
const ROOM_ART_FILES={classroom:'indie-worlds.png','game-room':'indie-worlds.png',bedroom:'indie-worlds.png'};
const ROOM_ART_REGIONS={study:[1,0],gaming:[0,0],sleep:[0,1],master:[1,1]};
const roomArtPools=new Map();
function roomArtPool(document){
  // Resolve from the actual game document so the hosted game and extracted ZIP
  // use the same relative files. No import.meta dependency in the IIFE bundle.
  const uri=document?.baseURI;if(!uri||typeof Image==='undefined')return new Map();
  const base=new URL('./',uri).href;
  if(roomArtPools.has(base))return roomArtPools.get(base);
  const assets=new Map();roomArtPools.set(base,assets);
  for(const [id,file]of Object.entries(ROOM_ART_FILES)){
    const image=new Image(),asset={image,status:'loading',revision:0};assets.set(id,asset);
    image.decoding='async';
    image.onload=()=>{asset.status=image.naturalWidth>0&&image.naturalHeight>0?'ready':'error';asset.revision++;};
    image.onerror=()=>{asset.status='error';asset.revision++;};
    image.src=new URL(`./assets/${file}`,base).href;
  }
  return assets;
}
const localizedContexts=new WeakSet();
function localizeCanvasContext(context){
  if(!context||localizedContexts.has(context))return context;
  // Drawing and measuring use the same translated string; hitboxes remain model coordinates.
  for(const method of ['fillText','strokeText','measureText']){
    const native=context[method].bind(context);
    context[method]=(value,...args)=>native(tr(String(value)),...args);
  }
  localizedContexts.add(context);return context;
}
const playerSkin=value=>Object.prototype.hasOwnProperty.call(PLAYER_PALETTES,value)?value:'default';

/** Presentation clocks never feed the deterministic game or shared throw pose. */
export const ACTOR_COSMETIC_PHASES=Object.freeze([0,.37,.71]);
export function ninjaCosmeticClock(skinId,time=0,index=0,{quiet=false}={}){
  if(quiet)return 0;
  const id=playerSkin(skinId),clock=Number.isFinite(time)?Math.max(0,time):0;
  const role=Number.isInteger(index)&&index>=0?index%ACTOR_COSMETIC_PHASES.length:0;
  return clock+SKIN_MOTION[id].period*ACTOR_COSMETIC_PHASES[role];
}


// Each outfit uses the same authored tailoring shapes in portraits and the moving player.
// Small cloth seams, faceted plates and embroidery add material depth without image downloads.
function costumeShapes(id,p){
  const shapes=[],poly=(points,fill,stroke=p.dark,width=2,alpha=1)=>shapes.push({type:'poly',points,fill,stroke,width,alpha}),seam=(points,color=p.light,width=2,alpha=1)=>shapes.push({type:'line',points,stroke:color,width,alpha}),gem=(x,y,rx,ry,fill,stroke=p.dark,alpha=1)=>shapes.push({type:'oval',x,y,rx,ry,fill,stroke,width:2,alpha});
  poly([[-33,-153],[-8,-137],[-22,-101],[-40,-110]],p.hood,null,0,.43);
  poly([[9,-137],[31,-153],[39,-110],[23,-101]],p.light,null,0,.2);
  seam([[-29,-145],[-13,-135],[-25,-108]],p.light,1.5,.65);
  seam([[15,-134],[28,-143],[33,-113]],p.dark,1.5,.38);
  for(let y=-123;y<=-106;y+=8)seam([[-34,y],[-28,y+2]],p.light,1.3,.45);
  if(['solar','ember','grandmaster'].includes(id)){
    const metal=id==='ember'?'#e6a16b':id==='grandmaster'?'#f1d18b':'#eac47a';
    for(const side of[-1,1]){
      poly([[side*26,-158],[side*47,-158],[side*55,-144],[side*39,-135],[side*25,-144]],metal,INK,3);
      seam([[side*30,-153],[side*44,-153],[side*48,-146]],'#fff0bd',2.8,.9);
      for(let row=0;row<3;row++){const y=-137+row*12;poly([[side*7,y],[side*30,y-3],[side*34,y+6],[side*9,y+10]],row===1?p.hood:metal,p.dark,1.8);seam([[side*13,y+2],[side*27,y]],'#fff0cf',1.8,.75);}
    }
  }else if(id==='mint'){
    for(const side of[-1,1]){poly([[side*5,-146],[side*27,-155],[side*39,-130],[side*14,-116]],'#a9dbe8',p.dark,2.3);poly([[side*5,-146],[side*14,-116],[side*21,-138]],'#e4faf4',null,0,.86);seam([[side*27,-155],[side*21,-138],[side*39,-130]],'#5487b2',1.6);}
    poly([[-11,-111],[0,-126],[11,-111],[0,-100]],'#d8f3f0',p.dark,2);
  }else if(id==='neon'){
    for(const side of[-1,1]){poly([[side*8,-145],[side*30,-153],[side*38,-119],[side*16,-109]],'#493766',p.dark,2);seam([[side*29,-146],[side*18,-140],[side*23,-125],[side*33,-121]],'#f0b4ed',3);gem(side*23,-125,3,3,'#e5d9ff',null);}
    poly([[0,-133],[9,-121],[0,-109],[-9,-121]],'#dbc9ff','#4f386c',2.4);poly([[0,-130],[0,-113],[-6,-121]],'#f7e5f5',null);
  }else if(id==='shadow'){
    for(const side of[-1,1])for(let i=0;i<3;i++){const x=side*(23+i*7),y=-153+i*7;poly([[x,y-8],[x+side*15,y-2],[x+side*7,y+14],[x-side*2,y+5]],i===1?'#a0ccc1':'#60978f',p.dark,2);seam([[x,y-3],[x+side*7,y+7]],'#cce5d3',1.5,.8);}
    seam([[-18,-125],[0,-114],[18,-125]],'#acd0c9',3);seam([[-17,-115],[0,-104],[17,-115]],'#7da8aa',2);
  }else if(id==='lotus'){
    for(const [x,y,rx,ry,color]of[[-25,-148,16,24,'#d6a3ad'],[25,-148,16,24,'#d6a3ad'],[0,-143,15,25,'#f0c4ce'],[-14,-123,12,19,'#8faa8c'],[14,-123,12,19,'#8faa8c']]){gem(x,y,rx,ry,color,p.dark);seam([[x,y-ry*.7],[x,y+ry*.65]],'#ffe8d0',1.7,.8);}
    gem(0,-137,7,9,'#f7d084',p.dark);
  }else if(id==='tide'){
    for(let row=0;row<3;row++){const y=-149+row*15;poly([[-34,y],[-17,y+5],[0,y],[17,y+5],[34,y],[30,y+12],[14,y+17],[0,y+12],[-14,y+17],[-30,y+12]],row===1?'#b8dcd3':'#7aaeb5',p.dark,1.8);seam([[-27,y+4],[-13,y+9],[0,y+4],[13,y+9],[27,y+4]],'#f6edcd',2.2,.9);}
    gem(0,-134,6,8,'#f2dba8',p.dark);
  }else if(id==='night-guardian'){
    poly([[-34,-155],[-16,-145],[0,-151],[16,-145],[34,-155],[41,-127],[23,-118],[0,-126],[-23,-118],[-41,-127]],'#627aa9',p.dark,2.5);
    for(const [x,y]of[[-26,-140],[-12,-129],[3,-139],[20,-130],[29,-146]])gem(x,y,2,2,'#fff1c9',null);
    seam([[-26,-140],[-12,-129],[3,-139],[20,-130],[29,-146]],'#c4d4ea',1.2,.8);
    gem(0,-143,10,12,'#fff0c6',null);gem(5,-147,9,11,'#627aa9',null);
    seam([[-23,-109],[-8,-102],[8,-102],[23,-109]],'#c3d4ec',2.3);
  }else if(id==='focus-fox'){
    for(const side of[-1,1]){poly([[side*9,-143],[side*30,-153],[side*36,-119],[side*16,-108]],'#e8bc71',p.dark,2);for(let row=0;row<3;row++){const y=-140+row*10;poly([[side*22,y-4],[side*27,y],[side*22,y+4],[side*17,y]],'#fff0be',null,0,.85);}}
    poly([[-12,-143],[-12,-157],[0,-149],[12,-157],[12,-143],[0,-130]],'#ffebaf',p.dark,2.3);seam([[-7,-143],[0,-139],[7,-143]],'#ad6b3f',2.2);
  }else if(id==='dawn'){
    poly([[-34,-149],[0,-136],[34,-149],[28,-116],[0,-106],[-28,-116]],'#c78763',p.dark,2);
    for(let i=0;i<5;i++){const x=-22+i*11;seam([[0,-113],[x,-139]],'#f5d49a',2.5,.95);}gem(0,-113,5,5,'#ffdf9d',p.dark);
  }else{
    poly([[-27,-151],[-4,-137],[-18,-109],[-36,-119]],'#3ad8af',p.dark,1.6,.8);
    seam([[-24,-142],[-12,-135],[-24,-116]],'#c4f6d5',2);
    for(let i=0;i<3;i++)seam([[16+i*5,-131],[12+i*5,-119]],p.light,1.4,.55);
  }
  return shapes;
}
const COSTUME_SHAPES=Object.fromEntries(Object.entries(PLAYER_PALETTES).map(([id,p])=>[id,costumeShapes(id,p)]));
function portraitTailoring(id){
  const shapes=COSTUME_SHAPES[id]||COSTUME_SHAPES.default;
  return `<g class="player-avatar-tailoring" data-skin-tailoring="${id}" transform="translate(90 191) scale(.72 .48)" stroke-linecap="round" stroke-linejoin="round">${shapes.map(shape=>{const style=`fill="${shape.fill||'none'}" stroke="${shape.stroke||'none'}" stroke-width="${shape.width||0}" opacity="${shape.alpha??1}"`;return shape.type==='oval'?`<ellipse cx="${shape.x}" cy="${shape.y}" rx="${shape.rx}" ry="${shape.ry}" ${style}/>`:`<${shape.type==='poly'?'polygon':'polyline'} points="${shape.points.map(point=>point.join(',')).join(' ')}" ${style}/>`;}).join('')}</g>`;
}
function canvasTailoring(c,id){
  c.save();
  for(const shape of COSTUME_SHAPES[id]||COSTUME_SHAPES.default){c.globalAlpha=shape.alpha??1;c.lineWidth=shape.width||1;
    if(shape.type==='oval')oval(c,shape.x,shape.y,shape.rx,shape.ry,shape.fill,shape.stroke);
    else if(shape.type==='poly')polygon(c,shape.points,shape.fill,shape.stroke);
    else line(c,shape.points,shape.stroke,shape.width);
  }
  c.restore();
}

/** A safe, authored portrait of the equipped player. The mint tutorial guide is a separate character. */
export function playerPortrait(skinId='default'){
  const id=playerSkin(skinId),p=PLAYER_PALETTES[id],direction=SKIN_MOTION[id],acting=skinMotion(id),stroke='stroke="#092b35" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"';
  const rankGear={dawn:`<path d="M56 46q33-35 67 0" fill="#f6c475" ${stroke}/><path d="m61 40-4-13m18 5-1-16m16 13V10m16 23 4-16m8 25 9-12" fill="none" stroke="#f6c475" stroke-width="5" stroke-linecap="round"/><path d="M60 46h62" stroke="#ffe7ac" stroke-width="6"/>`,shadow:`<path d="m89 10 10 22 23-2-14 17-19 8-19-8-14-17 23 2Z" fill="#7dc3b8" ${stroke}/><path d="m89 20 5 16 12 1-17 11-17-11 12-1Z" fill="#d6e8d3"/><path d="m56 51-22-10 10 22-17 13 29-9" fill="#505c7d" ${stroke}/>`,grandmaster:`<path d="m57 47 5-28 18 12 10-27 11 27 18-12 5 28Z" fill="#ebc05f" ${stroke}/><path d="m74 41 16-23 15 23Z" fill="#fff4ca"/><circle cx="90" cy="36" r="6" fill="#cf7860" ${stroke}/><path d="m64 49-9 12m63-12 9 12" stroke="#ebc05f" stroke-width="5" stroke-linecap="round"/>`};
  const weeklyGear={
    lotus:`<path d="M54 47q17-31 36-8 19-23 37 8-35 20-73 0Z" fill="#dd9eae" ${stroke}/><path d="M72 45q-6-25 18-37 25 14 17 37Z" fill="#f1beca" ${stroke}/><path d="M80 44q-2-15 10-23 13 9 10 23Z" fill="#ffe3ca"/><path d="M58 106q5-15 18-4l13 11 13-11q13-11 21 4l-14 14H73Z" fill="#df9fae" ${stroke}/><circle cx="90" cy="112" r="6" fill="#f8d886" ${stroke}/>`,
    ember:`<path d="m54 50 4-35 23 18 10-15 9 15 22-18 5 36Z" fill="#e4a067" ${stroke}/><path d="m64 38-1-13 12 12m30 1 13-12 2 13m-37 5 7-15 7 15Z" fill="#ffe0a0"/><path d="M57 104q33-17 65 0l-5 23-11-8-9 11-10-10-11 8-8-9-11 3Z" fill="#bd7252" ${stroke}/><path d="m76 107 7 8 8-9 8 9 9-8" fill="none" stroke="#f4c680" stroke-width="4"/><path d="m119 89 16 4 10-10-2 14 12 7-28 7" fill="#f2ca7a" ${stroke}/>`,
    tide:`<path d="M56 48q-6-32 25-32-10 8-4 18 17-29 36-14-20 0-13 22 22-17 29 2l-12 10Z" fill="#a8d5d4" ${stroke}/><path d="M67 43q-5-13 8-18m20 17q-3-13 9-17" fill="none" stroke="#eef1d4" stroke-width="4" stroke-linecap="round"/><path d="m65 105 14-9 10 16 10-16 15 9-5 16H71Z" fill="#efdbb1" ${stroke}/><path d="m90 104-8 13 8 8 8-8Z" fill="#8cbfc4" ${stroke}/><path d="m116 94 33-8-10 13 19 8-39 2" fill="#bcdcd8" ${stroke}/>`
  };
  const masteryGear={
     'focus-fox':`<path d="M53 51 44 14l33 17 14-22 14 22 32-17-11 37Z" fill="#ecb463" ${stroke}/><path d="m56 29 14 9 12-10m17 0 12 10 15-10" fill="none" stroke="#fff0bd" stroke-width="6"/><path d="M67 111q23-12 47 0l-11 17-13-7-13 7Z" fill="#f4dc98" ${stroke}/>`,
     'night-guardian':`<path d="M55 45q35-61 69 0-35 26-69 0Z" fill="#7287c4" ${stroke}/><circle cx="91" cy="26" r="19" fill="#ffedbd"/><circle cx="100" cy="19" r="18" fill="#7287c4"/><path d="M56 111q33-27 67 0l-9 16-23-12-23 12Z" fill="#a3b8dd" ${stroke}/><path d="m48 60-8-8-8 8 8 8Z" fill="#f1e5bf"/>`
   };
   const gear=masteryGear[id]||weeklyGear[id]||rankGear[id]||(id==='solar'?`<path d="m65 46 2-24 13 13 9-29 10 28 13-15 5 27Z" fill="#f4b354" ${stroke}/><path d="m80 36 9-18 8 20Z" fill="#ffdf91"/>`:id==='mint'?`<path d="m58 45-1-20 17 10L89 9l13 25 18-11-3 24Z" fill="#c8eef1" ${stroke}/><path d="m89 12-2 31 14-9Z" fill="#92c9df"/>`:id==='neon'?`<path d="m89 8 7 17 18 2-13 12 4 19-16-10-17 10 4-19-13-12 19-2Z" fill="#d0b2e5" ${stroke}/><path d="m89 19 4 12 11 1-9 8 2 11-8-7-9 7 2-11-8-8 11-1Z" fill="#f0d0e3"/>`:`<path d="m42 48-15-12 4 20-14 10 29-4" fill="${p.hood}" ${stroke}/><path d="m90 33 5 10 11 2-8 8 2 11-10-6-10 6 2-11-8-8 11-2Z" fill="#ffd66d" ${stroke}/><path d="m90 40 3 7 7 1-6 5 1 7-5-4Z" fill="#fff1ad"/>`);
  const portraitSignature=markup=>`<g transform="translate(90 191) scale(.58 .48)">${markup}</g>`;
  return `<svg class="player-ninja-avatar player-ninja--${id}" data-player-skin="${id}" data-skin-pose="${acting.pose}" data-skin-signature="${SKIN_SIGNATURES[id].name}" style="--skin-period:${direction.period}s;--skin-sway:${-2-direction.sway}deg;--skin-cape:${direction.sway}deg" viewBox="0 0 180 200" aria-hidden="true" focusable="false"><ellipse cx="90" cy="188" rx="48" ry="8" fill="#092b35" opacity=".15"/><ellipse cx="90" cy="187" rx="34" ry="4" fill="#092b35" opacity=".12"/><g class="player-avatar-body"><g transform="translate(90 187) scale(.52)">${skinSilhouetteSVG(id,p,{finishSpread:1.5})}</g>${portraitSignature(skinSignatureSVG(id,p,{layer:'back'}))}<path d="M62 148q-9 10-9 30 1 10 17 9 12 0 13-13l8-18 8 18q2 14 16 12 13-1 12-11l-9-29Z" fill="${p.dark}" ${stroke}/><path d="m60 160-3 13m48-14 5 13" fill="none" stroke="${p.arm}" stroke-width="5" opacity=".55" stroke-linecap="round"/><path d="M56 176q-7 8-2 12 12 7 27-2v-8m20 0v10q18 5 28-2 3-7-6-11" fill="${p.dark}" ${stroke}/><path d="m58 181 17-1m31 1 15-1" stroke="${p.light}" stroke-width="4" stroke-linecap="round"/><path class="player-avatar-scarf" d="M118 103q25 2 42-20l-2 22 14 13q-29 8-54-2Z" fill="${p.scarf}" ${stroke}/><path d="M126 108q17 1 30-12" fill="none" stroke="#fff0cb" stroke-width="3" opacity=".6"/>${portraitSignature(skinSignatureArmSVG(id,p,{part:'upper'}))}<path d="M116 112l18 17 13-17-12-10-15 10" fill="${p.arm}" ${stroke}/><path d="M66 111q24-13 49 0l12 35q0 18-37 19-35-2-35-20Z" fill="${p.body}" ${stroke}/><path d="M62 124q25-11 54-2l6 22q-29 12-62 0Z" fill="${p.arm}" opacity=".58"/>${portraitTailoring(id)}<path d="m78 118 12 9 13-9m-13 9v20" fill="none" stroke="${p.dark}" stroke-width="4" stroke-linejoin="round"/><path d="M62 143q29 6 59-1v11q-30 9-60 0Z" fill="${p.dark}" ${stroke}/><rect x="81" y="143" width="20" height="14" rx="4" fill="#f9d478" ${stroke}/><path d="M86 147h10v5H86Z" fill="#fff2b9"/><circle cx="141" cy="114" r="12" fill="${p.dark}" ${stroke}/><path d="m136 109 8 2m-8 3 8 2" stroke="${p.light}" stroke-width="2.5" stroke-linecap="round"/><path d="M31 69q0-43 59-44 58 1 59 44l-4 29q-12 32-55 33-45-1-56-34Z" fill="${p.hood}" ${stroke}/><path d="M39 61q5-28 43-30-24 10-28 32Z" fill="${p.light}" opacity=".45"/><path d="M137 64q9 37-21 54 22-7 26-29Z" fill="${p.dark}" opacity=".32"/><path d="M39 62q-6 33 10 54m88-54q8 31-9 53" fill="none" stroke="${p.light}" stroke-width="1.7" opacity=".5"/><path d="M37 65q52-17 106 0l-3 30q-49 21-100 0Z" fill="#ffe6bf" ${stroke}/><path d="M39 64q52-15 102 0" fill="none" stroke="${p.dark}" stroke-width="14"/><path d="M44 60q43-11 92 0" fill="none" stroke="${p.arm}" stroke-width="3" stroke-linecap="round"/>${gear}<g class="player-avatar-eyes"><path d="M55 81q9-11 18 0m34 0q9-11 18 0" fill="none" stroke="#092b35" stroke-width="5.5" stroke-linecap="round"/><path d="m54 90 7 2m59-2 7-2" stroke="#edb7a0" stroke-width="4" stroke-linecap="round"/></g><path d="M38 89q52 16 104 0l-4 20q-17 22-48 23-32-1-48-23Z" fill="${p.dark}" ${stroke}/><path d="M49 101q41 18 83 0-7 19-42 20-32-1-41-20Z" fill="${p.hood}" opacity=".18"/><path d="M74 111q16 6 32 0" fill="none" stroke="${p.light}" stroke-width="2.5" stroke-linecap="round" opacity=".65"/><path d="m49 101 4 1m-3 5 4 1m-1 5 4 1m61-12-14 6" fill="none" stroke="${p.light}" stroke-width="1.7" stroke-linecap="round" opacity=".7"/><path d="M64 124q27 9 51-1l2 10q-26 14-54 0Z" fill="${p.scarf}" ${stroke}/><path d="M70 128q22 7 40 0" fill="none" stroke="#fff0cb" stroke-width="2.5" opacity=".6"/>${portraitSignature(skinSignatureArmSVG(id,p,{part:'forearm'}))}${portraitSignature(skinSignatureArmSVG(id,p,{part:'glove'}))}${portraitSignature(skinSignatureSVG(id,p,{layer:'front'}))}</g></svg>`;
}
const COMPACT={streak:'STREAK','urgent-school':'SCHULE',homework:'AUFGABE',gameclip:'GAME-CLIP','gaming-invite':'TEAM-INVITE',break:'PAUSE',quiet:'RUHEZEIT','scary-lure':'KLICK-ALARM',safety:'ECHTE WARNUNG',update:'UPDATE',notebook:'NOTIZBUCH',pencil:'STIFT',assignment:'AUFGABE',controller:'CONTROLLER',loot:'SCHATZ',energy:'ENERGIE',pillow:'KISSEN',teddy:'TEDDY',moon:'GUTE NACHT',video:'VIDEO'};
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v)),finite=(v,fallback=0)=>Number.isFinite(v)?v:fallback;
function rgba(color,alpha=1){const m=/^#([0-9a-f]{6})$/i.exec(color);return m?`rgba(${parseInt(m[1].slice(0,2),16)},${parseInt(m[1].slice(2,4),16)},${parseInt(m[1].slice(4,6),16)},${clamp(alpha,0,1)})`:color;}
function rounded(c,x,y,w,h,r=8){r=Math.max(0,Math.min(r,w/2,h/2));c.beginPath();c.moveTo(x+r,y);c.lineTo(x+w-r,y);c.quadraticCurveTo(x+w,y,x+w,y+r);c.lineTo(x+w,y+h-r);c.quadraticCurveTo(x+w,y+h,x+w-r,y+h);c.lineTo(x+r,y+h);c.quadraticCurveTo(x,y+h,x,y+h-r);c.lineTo(x,y+r);c.quadraticCurveTo(x,y,x+r,y);c.closePath();}
function rect(c,x,y,w,h,color,stroke=null,r=8){rounded(c,x,y,w,h,r);c.fillStyle=color;c.fill();if(stroke){c.strokeStyle=stroke;c.stroke();}}
function oval(c,x,y,rx,ry,color,stroke=null,a=0){c.beginPath();c.ellipse(x,y,rx,ry,a,0,TAU);c.fillStyle=color;c.fill();if(stroke){c.strokeStyle=stroke;c.stroke();}}
function polygon(c,points,color,stroke=null){c.beginPath();points.forEach((p,i)=>i?c.lineTo(...p):c.moveTo(...p));c.closePath();c.fillStyle=color;c.fill();if(stroke){c.strokeStyle=stroke;c.stroke();}}
function line(c,points,color,w=2){c.beginPath();points.forEach((p,i)=>i?c.lineTo(...p):c.moveTo(...p));c.strokeStyle=color;c.lineWidth=w;c.stroke();}
function star(c,x,y,r,color,n=5,a=-Math.PI/2){const p=[];for(let i=0;i<n*2;i++){const d=i%2?r*.47:r,t=a+i*Math.PI/n;p.push([x+Math.cos(t)*d,y+Math.sin(t)*d]);}polygon(c,p,color);}
function modeOf(s){const raw=String(s.context?.id||s.context||s.level?.id||s.level||s.mode||'study').toLowerCase();return /gam/.test(raw)?'gaming':/sleep|schlaf/.test(raw)?'sleep':'study';}
function isPower(o){return o.kind==='powerup'||o.type==='powerup'||Boolean(o.powerup||o.power);}
function contentOf(o){const c=CONTENT_LOOKUP.get(o.contentId)||{};return o.content&&typeof o.content==='object'?{...c,...o.content}:c;}
function identityOf(o){return String(contentOf(o).id||o.contentId||o.label||'signal');}
function colorOf(o){const color=o.color||contentOf(o).color;return typeof color==='string'&&/^#[0-9a-f]{6}$/i.test(color)?color:'#8cadce';}
function visualOf(o){const c=contentOf(o);return String(o.visual||c.visual||({'urgent-school':'assignment',homework:'notebook','gaming-invite':'controller',gameclip:'gameclip',break:'energy',quiet:'pillow',safety:'shield','power-slow':'clock','power-shield':'shield','power-multiplier':'star','power-coins':'coin'})[identityOf(o)]||'phone');}
function iconOf(o){return String(contentOf(o).icon||o.icon||visualOf(o));}

export function createRenderer(canvas){
  const ctx=localizeCanvasContext(canvas?.getContext?.('2d',{alpha:false}));if(!ctx)throw new Error('Die 2D-Zeichenfläche konnte nicht gestartet werden.');
  let width=1,height=1,dpr=1,disposed=false,frames=0,lastTime=null,lastState={},currentMode='study',currentBackground='classroom',backgroundArt='vector-fallback',lastObjectStyles=[],drawMilliseconds=0;
  let particles=[],fragments=[],rings=[],captions=[],coinBursts=[],superBursts=[],comboBursts=[],comboCelebrations=0,worldStage=0,throwAnimations=0,players=[],activeThrows=[],poseRecords=new Map(),lastSimulationTime=null,trail=[],trailSeen=0,trailKey='',shake=0,stopRemaining=0,seed=673409;
  let wasGameplayScene=false,wasPaused=false,cameraOffset={x:0,y:0},effectsResets=0;
  let bossBursts=[],bossVisual=null,bossEvents=0,lastBossEvent=null,bossHits=0;
  const impact=createImpactFeedback();
  const motionQuery=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
  let reducedMotion=motionQuery?.matches===true;
  const roomAssets=roomArtPool(canvas.ownerDocument||globalThis.document);
  const caches=new Map(),random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  function resize(){const b=canvas.getBoundingClientRect?.(),w=Math.max(1,Math.round(canvas.clientWidth||b?.width||800)),h=Math.max(1,Math.round(canvas.clientHeight||b?.height||600)),ratio=Math.min(globalThis.devicePixelRatio||1,2);if(w!==width||h!==height||ratio!==dpr){width=w;height=h;dpr=ratio;canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);caches.clear();}return{width,height};}
  function cloud(c,x,y,s,color='#fff9e9'){oval(c,x,y,s*.7,s*.23,color);oval(c,x-s*.3,y-s*.14,s*.3,s*.25,color);oval(c,x+s*.2,y-s*.18,s*.36,s*.3,color);}
  function plant(c,x,y,size){c.save();c.translate(x,y);c.scale(size/100,size/100);c.lineWidth=3;c.lineCap='round';line(c,[[0,0],[-2,-59]],'#50876c',4);for(const [px,py,a]of[[-17,-24,-.6],[15,-36,.55],[-14,-49,-.5],[5,-67,.1]])oval(c,px,py,12,23,'#7aaf76',null,a);polygon(c,[[-22,-5],[22,-5],[15,28],[-15,28]],'#d48868');rect(c,-24,-8,48,10,'#edb495',null,3);c.restore();}
  function book(c,x,y,w,h,color){rect(c,x,y,w,h,color,null,3);rect(c,x+3,y+3,w-6,h-6,'#fff0d2',null,2);rect(c,x,y,w,Math.max(3,h*.22),color,null,2);}
  function windowFrame(c,x,y,w,h,night=false){
    rect(c,x-7,y-7,w+14,h+14,night?'#786d9c':'#dfab79',null,12);rect(c,x,y,w,h,night?'#625c91':'#b8e4e5',null,7);
    c.save();rounded(c,x,y,w,h,6);c.clip();
    if(night){oval(c,x+w*.65,y+h*.27,h*.15,h*.15,'#f4df9c');oval(c,x+w*.72,y+h*.22,h*.14,h*.14,'#625c91');for(let i=0;i<8;i++)star(c,x+w*(.08+(i*.173)%.86),y+h*(.1+(i*.267)%.75),3,'#f8edc8');}
    else{oval(c,x+w*.73,y+h*.26,h*.13,h*.13,'#f8d274');cloud(c,x+w*.27,y+h*.25,w*.17);cloud(c,x+w*.72,y+h*.53,w*.17);oval(c,x+w*.35,y+h*1.12,w*.53,h*.45,'#a5c997');oval(c,x+w*.85,y+h*1.12,w*.54,h*.4,'#8fbc9a');}
    line(c,[[x+w*.5,y],[x+w*.5,y+h]],night?'#a29bc1':'#fff3d8',7);line(c,[[x,y+h*.54],[x+w,y+h*.54]],night?'#a29bc1':'#fff3d8',7);c.restore();rect(c,x-10,y+h,w+20,10,night?'#b1a1c6':'#f8d8ac',null,4);
  }
  function roomShell(c,mode){
    const night=mode==='sleep',wood=night?'#83675f':'#b48662',shade=night?'#705e63':'#987153',paper=night?'#b9acc9':mode==='gaming'?'#e7dddf':'#f8e9ca';
    // Structural lines stay at the room edges, leaving the moving objects easy to read.
    rect(c,width*.018,height*.045,width*.964,height*.74,paper,null,0);
    for(let i=1;i<6;i++)line(c,[[width*(.02+i*.16),height*.07],[width*(.02+i*.16),height*.78]],rgba(shade,.11),1);
    line(c,[[0,height*.76],[width,height*.76]],wood,Math.max(5,height*.014));
    const ceiling=c.createLinearGradient(0,0,0,height*.09);ceiling.addColorStop(0,night?'#6e5960':'#9b735a');ceiling.addColorStop(1,night?'#a0857b':'#ceaa83');c.fillStyle=ceiling;c.fillRect(0,0,width,height*.08);
    for(let i=0;i<7;i++)line(c,[[width*(i/6),0],[width*(.07+i*.145),height*.075]],shade,Math.max(2,height*.007));
    rect(c,0,height*.055,width,height*.026,wood,null,0);line(c,[[0,height*.081],[width,height*.081]],shade,Math.max(1,height*.004));
    for(const x of [.015,.964]){rect(c,width*x,height*.045,width*.023,height*.75,wood,null,2);line(c,[[width*(x+.006),height*.095],[width*(x+.006),height*.76]],rgba('#f8ddad',night?.16:.3),Math.max(1,width*.002));}
    // Low wainscoting echoes the paper-and-wood rooms from the concept sketches.
    rect(c,width*.036,height*.64,width*.928,height*.13,night?'#a28a93':'#dbc09d',null,0);
    for(let i=0;i<12;i++)line(c,[[width*(.04+i*.08),height*.65],[width*(.04+i*.08),height*.765]],rgba(shade,.16),1);
  }
  function woodFloor(c,horizon,mode){
    const night=mode==='sleep',top=height*horizon,floor=c.createLinearGradient(0,top,0,height);
    floor.addColorStop(0,night?'#9e858f':mode==='gaming'?'#d9b59c':'#e0b38b');floor.addColorStop(1,night?'#b39aa3':'#f0cca2');c.fillStyle=floor;c.fillRect(0,top,width,height-top);
    line(c,[[0,top],[width,top]],night?'#816d7f':'#b58a68',Math.max(2,height*.004));
    for(let row=1;row<5;row++){const y=top+(height-top)*(row/5)**1.3;line(c,[[0,y],[width,y]],rgba(night?'#7d6f86':'#a77b5d',.23),1);}
    for(let i=-5;i<11;i++){const x=width*i/6;line(c,[[width*.5+(x-width*.5)*.68,top],[x,height]],rgba(night?'#7d6f86':'#a77b5d',.19),1);}
    // A few subtle wood knots add texture without moving or competing with signals.
    c.save();c.globalAlpha=.13;for(let i=0;i<8;i++){const x=width*(.075+(i*.173)%.87),y=top+(height-top)*(.24+(i%3)*.25);oval(c,x,y,Math.max(3,width*.009),1.2,night?'#756879':'#a37c61');}c.restore();
  }
  function paperLantern(c,x,y,size,night=false){
    line(c,[[x,0],[x,y-size*.48]],night?'#7a6174':'#a67d59',2);
    if(night){const glow=c.createRadialGradient(x,y,0,x,y,size*1.8);glow.addColorStop(0,rgba('#ffe3a5',.3));glow.addColorStop(1,rgba('#ffe3a5',0));c.fillStyle=glow;c.fillRect(x-size*1.8,y-size*1.8,size*3.6,size*3.6);}
    oval(c,x,y,size*.36,size*.5,night?'#edc88f':'#f1d09b',night?'#92738a':'#b48a60');
    c.save();c.globalAlpha=.4;for(let i=-2;i<=2;i++)line(c,[[x-size*.31,y+i*size*.14],[x+size*.31,y+i*size*.14]],night?'#b18b7f':'#d1a46d',1);c.restore();
    rect(c,x-size*.16,y-size*.49,size*.32,size*.07,night?'#8b7185':'#a17c59',null,2);rect(c,x-size*.16,y+size*.44,size*.32,size*.07,night?'#8b7185':'#a17c59',null,2);
    line(c,[[x,y+size*.51],[x,y+size*.7]],night?'#c49b95':'#d9aa73',2);
  }
  function lowShelf(c,x,y,w,h,night=false){
    const wood=night?'#967b8d':'#b78964';rect(c,x,y,w,h,wood,null,4);rect(c,x+w*.035,y+h*.06,w*.93,h*.83,night?'#a991a0':'#e2c6a3',null,2);
    const colors=night?['#a6aec2','#c2b0c6','#c7ad91','#9ab6b0']:['#86b09b','#c59bae','#d8b57d','#8fa9b8'];
    for(let i=0;i<5;i++){const bw=w*.12,bh=h*(.36+(i%3)*.08),bx=x+w*(.1+i*.15),by=y+h*.78-bh;rect(c,bx,by,bw,bh,colors[i%4],null,2);line(c,[[bx+bw*.3,by+bh*.15],[bx+bw*.3,by+bh*.7]],rgba('#fff5db',.65),1);}
    rect(c,x-w*.025,y+h*.83,w*1.05,h*.1,wood,null,2);for(const foot of [.04,.88])rect(c,x+w*foot,y+h*.94,w*.07,h*.12,wood,null,1);
  }
  function roomDetails(c,mode){
    const night=mode==='sleep';paperLantern(c,width*(mode==='study'?.934:.875),height*(night?.165:.16),Math.min(width*.055,height*.13),night);
    if(mode==='study'){
      lowShelf(c,width*.75,height*.53,width*.19,height*.22);plant(c,width*.77,height*.52,Math.min(width*.055,height*.13));
      rect(c,width*.425,height*.16,width*.055,height*.3,'#e8d9bc',null,2);line(c,[[width*.42,height*.16],[width*.485,height*.16]],'#b78b62',3);line(c,[[width*.42,height*.46],[width*.485,height*.46]],'#b78b62',3);
      // An abstract bamboo drawing avoids unreadable decorative lettering.
      line(c,[[width*.453,height*.21],[width*.453,height*.405]],'#8eaa88',2);for(let i=0;i<3;i++){line(c,[[width*.453,height*(.25+i*.05)],[width*.438,height*(.23+i*.05)]],'#8eaa88',2);line(c,[[width*.453,height*(.27+i*.05)],[width*.468,height*(.25+i*.05)]],'#8eaa88',2);}
    }else if(mode==='gaming'){
      lowShelf(c,width*.82,height*.43,width*.135,height*.23);book(c,width*.827,height*.42,width*.077,height*.025,'#a28db4');book(c,width*.841,height*.397,width*.08,height*.023,'#91ad9d');
      line(c,[[width*.45,height*.535],[width*.71,height*.535]],'#b98c76',5);for(const x of[.47,.57,.66]){rect(c,width*x,height*.49,width*.027,height*.035,'#d9b084',null,2);oval(c,width*(x+.014),height*.483,width*.018,height*.011,'#edcb8e');}
    }else{
      rect(c,width*.365,height*.145,width*.15,height*.26,'#c8b1bd',null,4);rect(c,width*.374,height*.155,width*.132,height*.235,'#e0cbd0',null,2);
      const moonRadius=Math.min(width*.045,height*.04);oval(c,width*.435,height*.245,moonRadius,moonRadius,'#e8ce99');oval(c,width*.448,height*.234,moonRadius*.91,moonRadius*.91,'#e0cbd0');
      for(const x of[.395,.477])star(c,width*x,height*.33,Math.min(width,height)*.008,'#b79da9',4,Math.PI/4);
      book(c,width*.728,height*.728,width*.055,height*.018,'#8ea8b2');book(c,width*.734,height*.71,width*.052,height*.018,'#d3aa96');oval(c,width*.813,height*.73,Math.max(2,width*.01),height*.012,'#e5d8ce');
    }
    // Cached sunlight/lamplight is static: warm depth without an extra moving effect.
    const light=c.createRadialGradient(width*(night?.78:.18),height*.22,0,width*.5,height*.45,Math.max(width,height)*.78);light.addColorStop(0,rgba(night?'#ffe2b0':'#fff4d2',night?.045:.12));light.addColorStop(.64,rgba('#fff5db',0));light.addColorStop(1,rgba(night?'#423956':'#86644e',night?.11:.08));c.fillStyle=light;c.fillRect(0,0,width,height);
  }
  function classroom(c){
    windowFrame(c,width*.065,height*.075,width*.31,height*.48);rect(c,width*.5,height*.11,width*.36,height*.32,'#c49c73',null,10);rect(c,width*.515,height*.13,width*.33,height*.27,'#6d9c89',null,7);
    for(let i=0;i<3;i++)line(c,[[width*(.55+i*.075),height*.2],[width*(.59+i*.075),height*.2]],'#dfebd3',2);c.font=`600 ${Math.max(14,Math.min(28,height*.044))}px system-ui,sans-serif`;c.fillStyle='#e8f2d8';c.textAlign='center';c.fillText('1 + 1 = 2',width*.675,height*.32,width*.27);star(c,width*.82,height*.17,Math.min(width,height)*.019,'#f1dc92');
    woodFloor(c,.78,'study');rect(c,width*.02,height*.86,width*.96,height*.16,'#dca778',null,8);rect(c,width*.005,height*.85,width*.99,height*.055,'#ecc299',null,8);
    for(let i=0;i<3;i++)book(c,width*.04+i*2,height*.85-8-i*10,width*.12,11,['#7a9dbc','#e99d81','#94b994'][i]);const px=width*.74,py=height*.86;rect(c,px,py-height*.075,width*.09,height*.075,'#f5e7c9',null,8);line(c,[[px+width*.02,py-height*.074],[px+width*.012,py-height*.17]],'#e7b45c',5);line(c,[[px+width*.05,py-height*.074],[px+width*.062,py-height*.15]],'#8faabc',5);plant(c,width*.92,height*.85,Math.min(width*.13,height*.27));rect(c,width*.43,height*.745,width*.26,height*.035,'#c79770',null,5);for(const x of[.45,.655])rect(c,width*x,height*.775,width*.018,height*.08,'#b48a67',null,2);book(c,width*.465,height*.713,width*.07,height*.029,'#88aaa3');rect(c,width*.555,height*.704,width*.07,height*.035,'#d7b280',null,3);
  }
  function gameRoom(c){
    windowFrame(c,width*.075,height*.09,width*.2,height*.34);rect(c,width*.38,height*.12,width*.4,height*.32,'#6d6591',null,13);rect(c,width*.396,height*.139,width*.368,height*.28,'#abc4c8',null,8);polygon(c,[[width*.4,height*.38],[width*.48,height*.23],[width*.56,height*.36],[width*.65,height*.2],[width*.75,height*.38]],'#83a6a8');rect(c,width*.48,height*.35,width*.18,height*.028,'#789a75',null,2);star(c,width*.7,height*.22,Math.min(width,height)*.032,'#ffe2a0');
    const u=Math.min(width,height)*.014;c.fillStyle='#fae1af';for(const[dx,dy]of[[0,0],[1,0],[2,0],[0,1],[2,1],[0,2],[1,2],[2,2]])c.fillRect(width*.55+dx*u,height*.21+dy*u,u,u);rect(c,width*.52,height*.44,width*.12,height*.017,'#6d6591',null,3);rect(c,width*.46,height*.457,width*.24,height*.035,'#bd91a8',null,4);
    woodFloor(c,.81,'gaming');rect(c,width*.105,height*.64,width*.68,height*.18,'#ad83ad',null,20);rect(c,width*.14,height*.58,width*.6,height*.17,'#c59bbd',null,18);rect(c,width*.12,height*.75,width*.65,height*.08,'#bb91b4',null,15);for(const x of[.13,.72])rect(c,width*x,height*.68,width*.065,height*.16,'#a878a7',null,12);rect(c,width*.2,height*.62,width*.12,height*.13,'#f1b89a',null,10);rect(c,width*.58,height*.63,width*.11,height*.12,'#8eb7b5',null,10);oval(c,width*.51,height*.9,width*.26,height*.065,'#edcea5');rect(c,width*.35,height*.84,width*.24,height*.055,'#b6bac8',null,10);rect(c,width*.365,height*.85,width*.13,height*.02,'#707c98',null,5);oval(c,width*.56,height*.863,3,3,'#f8dd9e');plant(c,width*.89,height*.79,Math.min(width*.14,height*.29));
  }
  function bedroom(c){
    windowFrame(c,width*.64,height*.055,width*.26,height*.4,true);for(const x of[.605,.915]){polygon(c,[[width*x,height*.045],[width*(x+.055),height*.045],[width*(x+.02),height*.47],[width*(x-.025),height*.47]],'#c89fb5');line(c,[[width*x,height*.28],[width*(x+.034),height*.28]],'#e2b7c8',4);}woodFloor(c,.82,'sleep');
    rect(c,width*.08,height*.5,width*.19,height*.29,'#c5a0ad',null,16);rect(c,width*.11,height*.63,width*.56,height*.17,'#c4b5cf',null,18);rect(c,width*.11,height*.7,width*.56,height*.14,'#a99cc5',null,14);rect(c,width*.145,height*.62,width*.17,height*.085,'#f6ddc9',null,14);rect(c,width*.36,height*.67,width*.26,height*.16,'#9ab3c9',null,14);for(let i=0;i<8;i++)star(c,width*(.38+(i%4)*.058),height*(.7+Math.floor(i/4)*.075),Math.min(width,height)*.013,'#e1e2d5');
    rect(c,width*.72,height*.75,width*.12,height*.14,'#b998ad',null,8);rect(c,width*.715,height*.74,width*.13,height*.03,'#dfbbbd',null,5);line(c,[[width*.779,height*.74],[width*.779,height*.57]],'#cfbaad',4);polygon(c,[[width*.72,height*.6],[width*.742,height*.48],[width*.816,height*.48],[width*.84,height*.6]],'#f3d2ab');c.save();c.translate(width*.26,height*.69);const scale=Math.min(width*.1,height*.19)/100;c.scale(scale,scale);illustration(c,'teddy','#d9ad84',{});c.restore();for(let i=0;i<6;i++)star(c,width*(.08+i*.079),height*(.11+(i%2)*.09),4,'#d9cbe6');oval(c,width*.88,height*.935,width*.09,height*.034,'#b8a4c1');
  }
  function dojo(c){
    c.fillStyle='#f2c19b';c.fillRect(0,height*.77,width,height*.23);line(c,[[0,height*.77],[width,height*.77]],'#c89675',4);for(let i=0;i<4;i++)cloud(c,width*(.11+i*.23),height*(.13+(i%2)*.08),width*.055,'#fff8df');polygon(c,[[width*.53,height*.5],[width*.7,height*.23],[width*.86,height*.51]],'#d3c49b');polygon(c,[[width*.68,height*.55],[width*.9,height*.25],[width*1.13,height*.56]],'#b7b897');rect(c,width*.63,height*.43,width*.34,height*.35,'#ead0a6',null,8);polygon(c,[[width*.57,height*.45],[width*.8,height*.27],[width*1.02,height*.45]],'#b78272');polygon(c,[[width*.6,height*.44],[width*.8,height*.31],[width*.99,height*.44]],'#d29a7d');for(const x of[.64,.92])rect(c,width*x,height*.46,width*.03,height*.32,'#c18e75',null,3);rect(c,width*.73,height*.47,width*.14,height*.26,'#f7e8ca',null,4);line(c,[[width*.8,height*.47],[width*.8,height*.73]],'#d6b896',2);line(c,[[width*.91,height*.02],[width*.97,height*.26],[width*.85,height*.21]],'#b38671',7);for(let i=0;i<10;i++){oval(c,width*(.85+(i*.027)%.16),height*(.09+(i*.039)%.2),8,5,'#e7a7a1',null,i*.6);}plant(c,width*.94,height*.81,Math.min(width*.12,height*.22));
  }
  function flower(c,x,y,size,color){
    line(c,[[x,y+size],[x,y-size*.4]],'#789f70',Math.max(2,size*.12));for(let i=0;i<5;i++){const a=i*TAU/5;oval(c,x+Math.cos(a)*size*.42,y+Math.sin(a)*size*.42,size*.31,size*.31,color);}oval(c,x,y,size*.23,size*.23,'#f8d174');
  }
  function paperGarden(c){
    c.fillStyle='#dcebe5';c.fillRect(0,0,width,height);cloud(c,width*.24,height*.15,width*.11);cloud(c,width*.72,height*.1,width*.08);oval(c,width*.83,height*.2,Math.min(width,height)*.07,Math.min(width,height)*.07,'#f8d486');
    oval(c,width*.28,height*.77,width*.8,height*.43,'#b9cfa4');oval(c,width*.86,height*.77,width*.56,height*.38,'#a4c49c');c.fillStyle='#c4d8aa';c.fillRect(0,height*.68,width,height*.32);
    polygon(c,[[width*.42,height*.57],[width*.55,height*.57],[width*.81,height],[width*.31,height]],'#edcf9f');for(let i=0;i<7;i++)oval(c,width*(.49+i*.017),height*(.62+i*.055),width*(.018+i*.005),height*.012,'#dbb88f');
    for(const [x,y,s]of[[.08,.42,.2],[.94,.38,.24]]){line(c,[[width*x,height*(y+.22)],[width*x,height*(y-.05)]],'#ae8d6f',width*.027);oval(c,width*x,height*y,width*s*.52,height*.16,'#a9c296');oval(c,width*(x-.045),height*(y-.07),width*s*.39,height*.13,'#bed1aa');for(let i=0;i<7;i++)flower(c,width*(x-.06+i*.02),height*(y-.1+(i%3)*.035),Math.min(width,height)*.013,'#edb8b1');}
    c.save();c.translate(width*.24,height*.81);c.rotate(-.1);rect(c,-width*.13,-height*.055,width*.26,height*.11,'#f1b9a7',null,7);for(let i=0;i<6;i++)line(c,[[-width*.115+i*width*.045,-height*.047],[-width*.115+i*width*.045,height*.047]],'#f7dfc6',2);book(c,-width*.075,-height*.043,width*.09,height*.045,'#7ba4b5');book(c,-width*.017,-height*.017,width*.11,height*.04,'#dca36d');c.restore();
    for(let i=0;i<14;i++)flower(c,width*(.035+(i*.179)%.94),height*(.8+(i%3)*.065),Math.min(width,height)*(.014+(i%3)*.003),['#e6a49e','#f4d596','#c0afcf'][i%3]);
  }
  function pixelPalm(c,x,y,size){
    const unit=size/12;c.fillStyle='#be9777';for(let i=0;i<9;i++)c.fillRect(x+(i>4?unit*.6:0),y-i*unit,unit*1.3,unit*1.1);for(let side of[-1,1])for(let i=0;i<5;i++){c.fillStyle=i%2?'#75a68b':'#92bb8e';c.fillRect(x+side*i*unit*1.4,y-unit*(9-i*.65),unit*2,unit*1.25);c.fillRect(x+side*i*unit*1.05,y-unit*(9+i*.27),unit*1.7,unit*1.15);}oval(c,x+unit*.7,y-unit*8,unit*.75,unit*.7,'#d6ae7e');
  }
  function pixelCove(c){
    const sky=c.createLinearGradient(0,0,0,height);sky.addColorStop(0,'#d8e8e6');sky.addColorStop(1,'#f8dbb1');c.fillStyle=sky;c.fillRect(0,0,width,height);oval(c,width*.22,height*.17,height*.07,height*.07,'#ffda91');cloud(c,width*.53,height*.13,width*.09);cloud(c,width*.87,height*.23,width*.08);
    c.fillStyle='#8fc7c4';c.fillRect(0,height*.44,width,height*.33);for(let i=0;i<5;i++){line(c,[[0,height*(.48+i*.052)],[width,height*(.48+i*.052)]],i%2?'#b7ddcc':'#a5d5cb',height*.012);}polygon(c,[[width*.04,height*.47],[width*.18,height*.33],[width*.29,height*.47]],'#afbf9e');c.fillStyle='#efd1a0';c.fillRect(0,height*.76,width,height*.24);oval(c,width*.52,height*.77,width*.68,height*.045,'#f7dfb6');
    pixelPalm(c,width*.08,height*.77,Math.min(width,height)*.43);pixelPalm(c,width*.87,height*.75,Math.min(width,height)*.37);
    rect(c,width*.47,height*.45,width*.28,height*.26,'#e6b58c',null,8);for(const x of[.48,.71])rect(c,width*x,height*.38,width*.025,height*.39,'#bc9477',null,3);polygon(c,[[width*.43,height*.43],[width*.57,height*.29],[width*.79,height*.43]],'#dba2a8');polygon(c,[[width*.57,height*.29],[width*.57,height*.43],[width*.79,height*.43]],'#eed3ad');rect(c,width*.53,height*.48,width*.16,height*.13,'#6f7a93',null,5);rect(c,width*.542,height*.49,width*.136,height*.095,'#9dcbbe',null,3);const u=width*.011;c.fillStyle='#e7c775';for(const [px,py]of[[0,0],[2,0],[1,1],[0,2],[2,2]])c.fillRect(width*.59+px*u,height*.51+py*u,u,u);rect(c,width*.5,height*.63,width*.23,height*.028,'#c48e77',null,3);
    oval(c,width*.44,height*.87,width*.17,height*.053,'#cbafa7');c.save();c.translate(width*.43,height*.85);c.scale(Math.min(width,height)*.0011,Math.min(width,height)*.0011);illustration(c,'controller','#aa95c8',{});c.restore();for(let i=0;i<7;i++)star(c,width*(.2+i*.11),height*(.95-(i%2)*.015),3,'#d5af84',4,i);
  }
  function moonIsles(c){
    const sky=c.createLinearGradient(0,0,0,height);sky.addColorStop(0,'#a79bc4');sky.addColorStop(1,'#d0bdd0');c.fillStyle=sky;c.fillRect(0,0,width,height);oval(c,width*.78,height*.17,height*.095,height*.095,'#f6d997');oval(c,width*.815,height*.14,height*.087,height*.087,'#a99dc5');
    for(let i=0;i<11;i++){const x=width*(.055+i*.089),y=height*(.07+(i%3)*.055);line(c,[[x,0],[x,y]],'#cfc0d7',1);star(c,x,y,Math.min(width,height)*(.012+(i%3)*.003),'#f5e1b3',5,i*.3);}
    for(const [x,y,s]of[[.16,.42,.21],[.81,.53,.21],[.48,.84,.35]]){cloud(c,width*x,height*y,width*s,'#e9dce0');oval(c,width*x,height*(y-.02),width*s*.72,height*.035,'#c3c1ce');polygon(c,[[width*(x-s*.42),height*(y+.015)],[width*(x+s*.37),height*(y+.015)],[width*(x+s*.12),height*(y+.18)],[width*(x-s*.18),height*(y+.135)]],'#b4a4c2');cloud(c,width*x,height*(y+.035),width*s*.8,'#e6d9df');}
    const ax=width*.22,bx=width*.65,y=height*.62;line(c,[[ax,y+height*.15],[ax,y-height*.14]],'#ae8a98',5);line(c,[[bx,y+height*.15],[bx,y-height*.13]],'#ae8a98',5);c.beginPath();c.moveTo(ax,y-height*.1);c.quadraticCurveTo(width*.43,y+height*.24,bx,y-height*.1);c.quadraticCurveTo(width*.42,y+height*.14,ax,y-height*.1);c.fillStyle='#d6b6bd';c.fill();c.strokeStyle='#a889a4';c.lineWidth=2;c.stroke();c.save();c.translate(width*.44,y+height*.065);c.scale(Math.min(width,height)*.001,Math.min(width,height)*.001);c.rotate(.14);illustration(c,'teddy','#dfb78c',{});c.restore();for(let i=0;i<5;i++)cloud(c,width*(.08+i*.24),height*(.95+(i%2)*.025),width*.08,'#e8dbe0');
  }
  function drawNinjaGround(ground,state){
    const mode=state.mode==='master'||state.levelIndex===3?'master':modeOf(state);
    const light={study:{x:-88,y:54,ink:'#132d32',opacity:.34},gaming:{x:-72,y:50,ink:'#171c3a',opacity:.42},sleep:{x:-62,y:40,ink:'#17182e',opacity:.4},master:{x:-53,y:40,ink:'#18362c',opacity:.32}}[mode]||{x:-62,y:42,ink:'#1a3335',opacity:.32};
    // Lighting belongs to the room: actors facing each other cast the same way.
    // Project the head, torso and two legs onto the existing painted floor.
    ctx.save();ctx.translate(ground.x,ground.groundY);ctx.scale(ground.scale,ground.scale);ctx.globalCompositeOperation='multiply';
    ctx.save();ctx.transform(1,0,light.x/300,light.y/300,0,0);
    const cast=ctx.createLinearGradient(0,0,0,310);cast.addColorStop(0,rgba(light.ink,light.opacity));cast.addColorStop(.38,rgba(light.ink,light.opacity*.85));cast.addColorStop(1,rgba(light.ink,0));
    ctx.fillStyle=cast;ctx.filter=`blur(${3*ground.scale}px)`;
    ctx.beginPath();ctx.moveTo(-49,0);ctx.lineTo(-43,28);ctx.lineTo(-30,84);ctx.quadraticCurveTo(-52,99,-43,161);ctx.lineTo(-36,184);ctx.bezierCurveTo(-82,204,-79,293,0,298);ctx.bezierCurveTo(79,293,82,204,36,184);ctx.lineTo(31,161);ctx.quadraticCurveTo(50,99,28,84);ctx.lineTo(42,28);ctx.lineTo(50,0);ctx.lineTo(9,0);ctx.lineTo(0,53);ctx.lineTo(-8,0);ctx.closePath();ctx.fill();ctx.restore();
    // A soft penumbra reaches beyond each boot; the narrow, denser contact
    // ribbon remains visible below its flat sole, including on small phones.
    for(const center of [-28.5*ground.facing,29.5*ground.facing]){
      ctx.save();ctx.translate(center,2.4);ctx.scale(1,.24);const penumbra=ctx.createRadialGradient(0,0,5,0,0,28);penumbra.addColorStop(0,rgba(light.ink,.48));penumbra.addColorStop(.55,rgba(light.ink,.3));penumbra.addColorStop(1,rgba(light.ink,0));oval(ctx,0,0,28,28,penumbra);ctx.restore();
      oval(ctx,center,1.1,21.5,2.9,rgba(light.ink,.7));
    }
    ctx.restore();
  }
  function drawNinjaBoot(x,top,palette){
    const bottom=top+30;
    // Rounded uppers meet a broad, flat rubber sole rather than a round toe.
    ctx.beginPath();ctx.moveTo(x+12,top);ctx.lineTo(x+29,top);ctx.quadraticCurveTo(x+41,top,x+41,top+12);ctx.lineTo(x+41,bottom-5);ctx.quadraticCurveTo(x+41,bottom,x+36,bottom);ctx.lineTo(x+5,bottom);ctx.quadraticCurveTo(x,bottom,x,bottom-5);ctx.lineTo(x,top+12);ctx.quadraticCurveTo(x,top,x+12,top);ctx.closePath();ctx.fillStyle=palette.dark;ctx.fill();ctx.strokeStyle=INK;ctx.stroke();
    line(ctx,[[x+5,bottom-7],[x+36,bottom-7]],rgba(palette.arm,.27),2);
  }
  function ninja(time,state={},actor=null,pose=null){
    const id=playerSkin(typeof state.skin==='string'?state.skin:state.skin?.id),palette=PLAYER_PALETTES[id],arena=Boolean(actor);
    const cosmeticTime=ninjaCosmeticClock(id,time,arena?actor.index:0,{quiet:reducedMotion||state.calmEffects===true});
    const acting=skinMotion(id,{time:cosmeticTime,reducedMotion,calmEffects:state.calmEffects===true});
    const signatureOptions={time:cosmeticTime,reducedMotion,calmEffects:state.calmEffects===true,actionWeight:1};
    const signature=signatureFrame(id,signatureOptions);
    const celebration=arena?comboBursts.at(-1):null,celebrate=celebration?(reducedMotion?.65:Math.sin(clamp((1-celebration.life/celebration.total)*1.6,0,1)*Math.PI)):0;
    if(reducedMotion)time=0;
    const scale=arena?actor.scale:state.previewStudio?Math.min(width*.78,height*.64)/310:state.shopPreview?Math.min(width*.78,height*.86)/310:Math.min(width*.33,height*.72)/310,x=arena?actor.x:state.shopPreview?width*.5:width<600?width*.83:width*.79,y=arena?actor.y:state.previewStudio?height*.84:state.shopPreview?height*.94:height*.81;
    const ground=ninjaGrounding({x,y,scale,facing:arena?actor.facing:1},arena?pose.crouch:0),feet=ground.feetOffset;
    drawNinjaGround(ground,state);
    ctx.save();ctx.translate(x,y+ground.bodyOffset*scale);ctx.scale(scale*(arena?actor.facing:1),scale);ctx.lineJoin='round';ctx.lineCap='round';ctx.lineWidth=5;
    if(celebration){
      ctx.save();ctx.globalAlpha=.12+celebrate*.18;const aura=celebration.milestone===50?GOLD:celebration.milestone===25?'#84bdb3':CORAL;
      for(let i=0;i<(celebration.milestone===50?8:5);i++){const angle=i*TAU/(celebration.milestone===50?8:5)+(reducedMotion?0:time*.35),rx=85+celebrate*18,ry=116+celebrate*12;star(ctx,Math.cos(angle)*rx,-157+Math.sin(angle)*ry,9+celebrate*5,aura,4,angle);}ctx.restore();
    }
    // Authored backpieces and acting are identical in the wardrobe and the arena.
    drawSkinSilhouette(ctx,id,palette,{time:cosmeticTime,reducedMotion,calmEffects:state.calmEffects===true});
    drawSkinSignature(ctx,id,palette,{...signatureOptions,layer:'back'});
    // Compact cloth trousers and soft boots keep the large hood unmistakably chibi.
    // Hips keep the shared throwing pose; flexible knees meet stationary boots.
    ctx.beginPath();ctx.moveTo(-31,-91);ctx.quadraticCurveTo(-45,-65+feet*.4,-45,-27+feet);ctx.quadraticCurveTo(-42,-10+feet,-22,-14+feet);ctx.lineTo(-3,-62);ctx.lineTo(14,-17+feet);ctx.quadraticCurveTo(37,-9+feet,42,-28+feet);ctx.lineTo(28,-92);ctx.closePath();ctx.fillStyle=palette.dark;ctx.fill();ctx.strokeStyle=INK;ctx.stroke();
    line(ctx,[[-30,-73],[-33,-39+feet]],rgba(palette.arm,.7),5);line(ctx,[[21,-70],[29,-40+feet]],rgba(palette.arm,.7),5);
    drawNinjaBoot(-49,ground.bootTop,palette);drawNinjaBoot(9,ground.bootTop,palette);line(ctx,[[-40,-18+feet],[-19,-18+feet]],palette.light,4);line(ctx,[[19,-18+feet],[40,-18+feet]],palette.light,4);
    const cloth=ctx.createLinearGradient(-32,-171,32,-77);cloth.addColorStop(0,palette.arm);cloth.addColorStop(.55,palette.body);cloth.addColorStop(1,palette.hood);
    ctx.beginPath();ctx.moveTo(-34,-167);ctx.quadraticCurveTo(-56,-139,-45,-86);ctx.quadraticCurveTo(-1,-55,44,-86);ctx.quadraticCurveTo(53,-139,31,-167);ctx.closePath();ctx.fillStyle=cloth;ctx.fill();ctx.strokeStyle=INK;ctx.stroke();
    canvasTailoring(ctx,id);
    line(ctx,[[-22,-150],[-2,-133],[20,-150]],palette.dark,5);line(ctx,[[-2,-133],[-2,-107]],rgba(palette.dark,.75),4);line(ctx,[[-32,-140],[-35,-113]],rgba(palette.light,.6),5);
    ctx.beginPath();ctx.moveTo(-44,-95);ctx.quadraticCurveTo(0,-85,44,-95);ctx.lineTo(43,-81);ctx.quadraticCurveTo(0,-70,-43,-81);ctx.closePath();ctx.fillStyle=palette.dark;ctx.fill();ctx.strokeStyle=INK;ctx.stroke();
    rect(ctx,-12,-95,24,21,'#f8d075',INK,5);rect(ctx,-5,-89,10,8,'#fff0b4',null,2);
    // The support arm opens during the wind-up; the other glove is the shared physical launch point.
    // Only the free arm celebrates. The throwing glove remains at the shared physical hand point.
    const lift=acting.supportLift+(arena&&pose.phase!=='idle'?Math.sin(pose.progress*Math.PI)*12:0)+celebrate*(celebration?.milestone===50?86:celebration?.milestone===25?68:47),spread=acting.supportSpread;
    line(ctx,[[-36,-153],[-65-lift-spread,-135-lift],[-55-lift-spread,-109-lift]],INK,27);line(ctx,[[-36,-153],[-65-lift-spread,-135-lift],[-55-lift-spread,-109-lift]],palette.arm,19);oval(ctx,-53-lift-spread,-108-lift,16,16,palette.dark,INK);line(ctx,[[-59-lift-spread,-112-lift],[-50-lift-spread,-114-lift]],palette.light,3);
    if(arena){
      const hand=pose.hand,elbow=pose.elbow;
      line(ctx,[[35,-157],[elbow.x,elbow.y],[hand.x,hand.y]],INK,24);line(ctx,[[35,-157],[elbow.x,elbow.y],[hand.x,hand.y]],palette.arm,17);oval(ctx,hand.x,hand.y,15,15,palette.light,INK);
    }else{
      line(ctx,[[35,-157],[51,-149],[47,-153]],INK,24);line(ctx,[[35,-157],[51,-149],[47,-153]],palette.arm,17);oval(ctx,47,-153,15,15,palette.light,INK);
    }
    const hood=ctx.createLinearGradient(-48,-270,43,-163);hood.addColorStop(0,palette.arm);hood.addColorStop(.42,palette.hood);hood.addColorStop(1,palette.body);
    oval(ctx,0,-216,67,62,hood,INK);
    ctx.save();ctx.globalAlpha=.35;ctx.beginPath();ctx.moveTo(-54,-229);ctx.quadraticCurveTo(-52,-264,-12,-270);ctx.quadraticCurveTo(-39,-253,-41,-225);ctx.closePath();ctx.fillStyle=palette.light;ctx.fill();ctx.restore();
    line(ctx,[[-51,-242],[-56,-220],[-49,-190]],rgba(palette.light,.45),2);line(ctx,[[49,-239],[56,-220],[49,-191]],rgba(palette.dark,.38),3);
    ctx.beginPath();ctx.moveTo(-56,-235);ctx.quadraticCurveTo(0,-249,56,-235);ctx.lineTo(53,-200);ctx.quadraticCurveTo(0,-177,-53,-200);ctx.closePath();ctx.fillStyle='#ffe4b9';ctx.fill();ctx.strokeStyle=INK;ctx.stroke();
    ctx.beginPath();ctx.moveTo(-62,-248);ctx.quadraticCurveTo(0,-269,62,-248);ctx.lineTo(58,-233);ctx.quadraticCurveTo(0,-250,-58,-233);ctx.closePath();ctx.fillStyle=palette.dark;ctx.fill();ctx.strokeStyle=INK;ctx.stroke();
    line(ctx,[[-49,-249],[-22,-254],[21,-254],[48,-248]],palette.arm,3);
    ctx.fillStyle=palette.scarf;ctx.beginPath();ctx.moveTo(-20,-178);ctx.bezierCurveTo(-70,-206,-102,-167+(Math.sin(acting.scarfPhase)*acting.scarfAmplitude+celebrate*19),-151-celebrate*15,-185-celebrate*8);ctx.lineTo(-122,-157);ctx.bezierCurveTo(-87,-148,-41,-176,-4,-162);ctx.closePath();ctx.fill();ctx.strokeStyle=INK;ctx.lineWidth=3;ctx.stroke();ctx.beginPath();ctx.moveTo(-34,-176);ctx.bezierCurveTo(-76,-184,-101,-164+Math.sin(acting.scarfPhase)*acting.scarfAmplitude*.78,-130,-177);ctx.strokeStyle=rgba('#fff0ca',.52);ctx.lineWidth=2.5;ctx.stroke();
    for(const ex of[-24,24]){if(celebration?.milestone===50)star(ctx,ex,-217,10,'#bd8b31',4,Math.PI/4);else if(celebrate>.2){ctx.beginPath();ctx.arc(ex,-214,10,Math.PI*1.15,Math.PI*1.85);ctx.strokeStyle=INK;ctx.lineWidth=5;ctx.stroke();}else{const eyeOpen=acting.eyeOpen??1;oval(ctx,ex,-218,10,13*eyeOpen,INK);if(eyeOpen>.55){oval(ctx,ex+3,-223,3.5,4.5,'#fffdf0');oval(ctx,ex-2,-213,1.5,2,palette.light);}}}
    line(ctx,[[-44,-210],[-37,-208]],'#edb39a',4);line(ctx,[[37,-208],[44,-210]],'#edb39a',4);
    ctx.beginPath();ctx.moveTo(-57,-207);ctx.quadraticCurveTo(0,-190,57,-207);ctx.lineTo(50,-181);ctx.quadraticCurveTo(0,-147,-50,-181);ctx.closePath();ctx.fillStyle=palette.dark;ctx.fill();ctx.strokeStyle=INK;ctx.lineWidth=5;ctx.stroke();
    ctx.save();ctx.globalAlpha=.15;ctx.beginPath();ctx.moveTo(-43,-193);ctx.quadraticCurveTo(0,-172,43,-193);ctx.quadraticCurveTo(0,-155,-43,-193);ctx.fillStyle=palette.light;ctx.fill();ctx.restore();line(ctx,[[-16,-178],[0,-173],[16,-178]],rgba(palette.light,.7),2.5);
    for(const y of[-192,-186,-180])line(ctx,[[-41,y],[-35,y+2]],rgba(palette.light,.7),1.5);line(ctx,[[38,-192],[25,-183],[12,-180]],rgba(palette.hood,.55),3);
    // The tied scarf reads separately from the mask and keeps its soft highlight.
    ctx.beginPath();ctx.moveTo(-35,-169);ctx.quadraticCurveTo(0,-156,35,-169);ctx.lineTo(32,-157);ctx.quadraticCurveTo(0,-141,-32,-157);ctx.closePath();ctx.fillStyle=palette.scarf;ctx.fill();ctx.strokeStyle=INK;ctx.stroke();line(ctx,[[-24,-160],[0,-154],[23,-160]],rgba('#fff0ca',.65),3);
    if(id==='solar'){polygon(ctx,[[-37,-264],[-34,-288],[-16,-277],[0,-307],[12,-278],[31,-294],[37,-263]],'#f0aa50',INK);polygon(ctx,[[-15,-270],[0,-293],[13,-269]],'#ffe49b');}
    else if(id==='mint'){polygon(ctx,[[-36,-263],[-34,-289],[-15,-277],[0,-304],[14,-278],[34,-290],[36,-262]],'#c8eef1',INK);polygon(ctx,[[-1,-300],[-6,-266],[14,-278]],'#91c6de');}
    else if(id==='neon'){star(ctx,0,-277,24,'#c7a4dd',5,-Math.PI/2);star(ctx,0,-278,14,'#f0cae0');}
    else if(id==='dawn'){ctx.save();ctx.strokeStyle='#f2c374';ctx.lineWidth=5;for(let i=0;i<5;i++){const angle=Math.PI+i*Math.PI/4;line(ctx,[[Math.cos(angle)*32,-260+Math.sin(angle)*32],[Math.cos(angle)*47,-260+Math.sin(angle)*47]],'#f2c374',5);}ctx.restore();ctx.beginPath();ctx.arc(0,-259,33,Math.PI,TAU);ctx.fillStyle='#efb65e';ctx.fill();line(ctx,[[-36,-258],[36,-258]],'#ffe4a6',7);}
    else if(id==='shadow'){polygon(ctx,[[0,-305],[13,-281],[36,-284],[23,-265],[0,-255],[-23,-265],[-36,-284],[-13,-281]],'#7dc3b8',INK);polygon(ctx,[[0,-292],[6,-275],[19,-274],[0,-263],[-19,-274],[-6,-275]],'#d6e8d3');}
    else if(id==='grandmaster'){polygon(ctx,[[-38,-261],[-32,-291],[-12,-278],[0,-310],[13,-278],[32,-291],[38,-261]],'#ebc05f',INK);polygon(ctx,[[-16,-267],[0,-294],[16,-267]],'#fff4ca');oval(ctx,0,-274,6,6,'#cf7860',INK);}
    else if(id==='lotus'){
      // A layered flower crown and leaf collar, with a broad petal silhouette.
      for(const side of[-1,1]){ctx.save();ctx.translate(side*22,-269);ctx.rotate(side*.65);oval(ctx,0,0,17,32,'#d995ad',INK);ctx.restore();}
      oval(ctx,0,-280,18,35,'#efb7cb',INK);oval(ctx,0,-274,9,22,'#ffe2c5');
      line(ctx,[[-36,-260],[0,-252],[36,-260]],'#e9bc8d',6);
    }
    else if(id==='ember'){
      // Fox ears and a central flame tuft distinguish Glutfuchs from the other outfits.
      polygon(ctx,[[-43,-254],[-42,-299],[-14,-276],[0,-293],[14,-276],[42,-299],[44,-254]],'#d58c5a',INK);
      polygon(ctx,[[-34,-273],[-34,-285],[-23,-274]],'#ffdbad');polygon(ctx,[[23,-274],[34,-285],[35,-273]],'#ffdbad');
      polygon(ctx,[[-9,-265],[0,-282],[8,-268],[4,-254]],'#ffe0a0');
    }
    else if(id==='tide'){
      ctx.beginPath();ctx.moveTo(-43,-257);ctx.bezierCurveTo(-57,-290,-19,-307,-11,-293);ctx.bezierCurveTo(-38,-293,-30,-266,-12,-272);ctx.bezierCurveTo(-8,-303,24,-309,34,-288);ctx.bezierCurveTo(10,-298,9,-269,25,-274);ctx.bezierCurveTo(47,-295,61,-270,39,-255);ctx.closePath();ctx.fillStyle='#acd4d5';ctx.fill();ctx.strokeStyle=INK;ctx.stroke();
      line(ctx,[[-35,-263],[-14,-257],[9,-263],[30,-258]],'#edf0d0',5);
    }
    else if(id==='focus-fox'){polygon(ctx,[[-45,-258],[-48,-298],[-16,-278],[0,-301],[16,-278],[48,-298],[45,-258]],'#efb96b',INK);polygon(ctx,[[-38,-278],[-39,-288],[-26,-278]],'#ffedbb');polygon(ctx,[[26,-278],[39,-288],[38,-278]],'#ffedbb');star(ctx,0,-260,12,'#ffe4a2',5,-Math.PI/2);}
    else if(id==='night-guardian'){oval(ctx,0,-272,33,24,'#7287c4',INK);oval(ctx,0,-280,19,19,'#ffedbd');oval(ctx,9,-287,18,18,'#7287c4');star(ctx,-49,-246,7,'#ffe7ae',4,Math.PI/4);}
    else{star(ctx,0,-249,20,'#ffd369',5,-Math.PI/2);ctx.strokeStyle=INK;ctx.lineWidth=4;ctx.stroke();star(ctx,0,-252,10,'#fff1b5',5,-Math.PI/2);polygon(ctx,[[-61,-247],[-83,-260],[-76,-241],[-88,-230],[-62,-233]],palette.hood,INK);}
    drawSkinSignature(ctx,id,palette,{...signatureOptions,layer:'front',hand:{x:-53-lift-spread,y:-108-lift}});
    // The elbow winds behind the hood; the glove stays in front to hold the one real object.
    if(arena)oval(ctx,pose.hand.x,pose.hand.y,15,15,palette.light,INK);else oval(ctx,47,-153,15,15,palette.light,INK);
    if(id==='solar'){polygon(ctx,[[-76,-116],[-86,-137],[-79,-133],[-79,-147],[-65,-129],[-66,-114]],'#ffda7b');}
    else if(id==='mint'){polygon(ctx,[[61,-169],[69,-183],[77,-169],[69,-155]],'#d7f7fa',palette.hood);}
    else if(id==='neon'){for(const [sx,sy,r]of[[-77,-232,10],[66,-115,8],[114,-181,6]])star(ctx,sx,sy,r,'#f0c5e6',4,time*.2);}
    else if(id==='dawn'){line(ctx,[[-39,-144],[-19,-127],[4,-146]],'#f9d697',4);star(ctx,-65,-124,8,'#f5cf8c',4,time*.2);}
    else if(id==='shadow'){polygon(ctx,[[-45,-161],[-65,-182],[-64,-157],[-83,-166],[-66,-142]],'#a6d6c9',palette.hood);line(ctx,[[-40,-123],[-21,-135],[-12,-123]],palette.scarf,3);}
    else if(id==='grandmaster'){for(const side of[-1,1])polygon(ctx,[[side*36,-157],[side*57,-164],[side*61,-145],[side*39,-135]],'#e5bd65',INK);star(ctx,0,-138,10,'#dba647',4,Math.PI/4);}
    else if(id==='lotus'){
      for(const side of[-1,1]){ctx.save();ctx.translate(side*24,-165);ctx.rotate(side*.55);oval(ctx,0,0,16,25,'#dea3b5',INK);ctx.restore();}
      oval(ctx,0,-154,10,13,'#f9d68d',INK);line(ctx,[[-35,-123],[-20,-133],[-5,-123]],'#e7cab0',3);
    }
    else if(id==='ember'){
      for(const side of[-1,1]){polygon(ctx,[[side*13,-179],[side*29,-196],[side*35,-183],[side*44,-189],[side*33,-168]],'#edbe83');polygon(ctx,[[side*27,-156],[side*51,-169],[side*61,-143],[side*46,-145],[side*41,-131]],'#b36a4d',INK);}
      line(ctx,[[-28,-148],[-15,-138],[0,-150],[15,-138],[28,-148]],'#f7cb85',4);
    }
    else if(id==='tide'){
      for(const side of[-1,1])polygon(ctx,[[side*7,-171],[side*26,-189],[side*43,-161],[side*31,-148]],'#e9d6b0',INK);
      polygon(ctx,[[0,-169],[11,-151],[0,-139],[-11,-151]],'#acd4d5',INK);
      for(const side of[-1,1]){ctx.beginPath();ctx.arc(side*25,-119,11,Math.PI*.12,Math.PI*1.1);ctx.strokeStyle='#d0e3d7';ctx.lineWidth=3;ctx.stroke();}
    }
    ctx.restore();return {...ground,cosmeticTime,signatureId:SKIN_SIGNATURES[id].name,signatureBeat:signature.beat,signatureStory:signature.story,freeHand:{x:-53-lift-spread,y:-108-lift}};
  }
  function rememberThrow(object){
    if(!object?.launch||!Number.isInteger(object.launch.throwerIndex)||typeof object.id!=='string')return;
    const existing=poseRecords.get(object.id);
    if(!existing)poseRecords.set(object.id,{id:object.id,launch:{...object.launch},age:finite(object.age)});
    else {existing.age=finite(object.age,existing.age);existing.launch={...object.launch};}
    if(poseRecords.size>18)poseRecords.delete(poseRecords.keys().next().value);
  }
  function prepareSquad(state){
    players=[];activeThrows=[];
    const clock=finite(state.elapsed),elapsedDelta=lastSimulationTime===null?0:clamp(clock-lastSimulationTime,0,.1);lastSimulationTime=clock;
    if(state.scene!=='playing'||state.isHome||state.previewStudio||state.started===false){poseRecords.clear();return;}
    const slow=finite(state.effects?.slow)>0||finite(state.effects?.flow)>0?.5:1;
    for(const record of poseRecords.values())if(!state.paused)record.age+=elapsedDelta*slow;
    for(const object of Array.isArray(state.objects)?state.objects:[])if(object.launch)rememberThrow(object);
    for(const [id,record]of poseRecords){if(record.age>record.launch.windup+THROW_RECOVERY+.02)poseRecords.delete(id);}
    const skin=playerSkin(typeof state.skin==='string'?state.skin:state.skin?.id),actors=getThrowerLayout(width,height,state.difficulty);
    for(const actor of actors){
      const candidates=[...poseRecords.values()].filter(record=>record.launch.throwerIndex===actor.index&&record.age<record.launch.windup+THROW_RECOVERY);
      candidates.sort((a,b)=>a.age-b.age);const record=candidates[0],pose=getThrowerPose(actor,record?record.age:Infinity,record?.launch.windup);
      players.push({actor,pose,skin,objectId:record?.id||null});
    }
    activeThrows=(Array.isArray(state.objects)?state.objects:[]).filter(object=>object.launch&&!object.cut&&!object.removed).map(object=>({id:object.id,throwerIndex:object.launch.throwerIndex,age:object.age,phase:getThrowerPose(actors[object.launch.throwerIndex]||actors[0],object.age,object.launch.windup).phase,ready:isThrowReady(object),scale:getThrowScale(object),x:object.x,y:object.y}));
  }
  function drawPreviewStand(state,time){
    const id=playerSkin(typeof state.skin==='string'?state.skin:state.skin?.id),presentation=skinPresentation(id),p=PLAYER_PALETTES[id],cx=width*.5,cy=height*.53,radius=Math.min(width*.43,height*.36);
    ctx.save();const halo=ctx.createRadialGradient(cx,cy,10,cx,cy,radius);halo.addColorStop(0,rgba(p.light,.3));halo.addColorStop(.65,rgba(presentation.color,.12));halo.addColorStop(1,rgba(presentation.color,0));ctx.fillStyle=halo;ctx.fillRect(0,0,width,height);
    ctx.strokeStyle=rgba(presentation.color,.7);ctx.lineWidth=1.5;ctx.beginPath();ctx.ellipse(cx,cy,radius*.8,radius*.9,0,0,TAU);ctx.stroke();
    ctx.strokeStyle=rgba('#fff3d5',.27);ctx.beginPath();ctx.ellipse(cx,cy,radius*.86,radius*.96,0,0,TAU);ctx.stroke();
    oval(ctx,cx,height*.858,Math.min(width*.28,120),height*.032,rgba(INK,.5));oval(ctx,cx,height*.85,Math.min(width*.29,124),height*.026,'#53776b','#b6d2ae');oval(ctx,cx,height*.845,Math.min(width*.245,105),height*.016,'#8eab8d');
    if(presentation.rank>=3){const marks=presentation.rank-2;for(let i=0;i<marks;i++){const phase=-Math.PI*.82+i*.45+(reducedMotion?0:Math.sin(time*.25)*.025),x=cx+Math.cos(phase)*radius*.84,y=cy+Math.sin(phase)*radius*.91;if(presentation.rank===3)polygon(ctx,[[x,y-6],[x+4,y],[x,y+6],[x-4,y]],rgba(presentation.color,.86));else star(ctx,x,y,presentation.rank===5?6:5,rgba(presentation.color,.86),4,Math.PI/4);}}
    ctx.restore();
  }
  // These are traces from the one real glove, never extra payloads or hitboxes.
  // Each school has a different release motif, and it yields to reduced motion.
  function drawThrowReaction(player,time){
    const {actor,pose,skin}=player;if(reducedMotion||pose.phase==='idle')return;
    const p=PLAYER_PALETTES[skin],windup=pose.phase==='windup',release=pose.phase==='release';
    const charge=windup?Math.sin(pose.progress*Math.PI*.5):release?1-pose.progress*.55:Math.max(0,1-pose.progress)*.65;
    if(charge<=0)return;
    const x=pose.hand.x,y=pose.hand.y,spread=windup?12+charge*9:23+pose.progress*18;
    ctx.save();ctx.translate(actor.x,actor.y+pose.crouch*actor.scale);ctx.scale(actor.scale*actor.facing,actor.scale);ctx.translate(x,y);ctx.globalAlpha=(windup?.35:.72)*charge;ctx.lineWidth=3.4;ctx.lineCap='round';ctx.lineJoin='round';
    if(skin==='default'){
      // A single, deliberate katana crescent with a sharp mint edge.
      ctx.beginPath();ctx.arc(-10,6,spread,-Math.PI*.88,-Math.PI*.05);ctx.strokeStyle=p.light;ctx.stroke();
      ctx.beginPath();ctx.arc(-10,6,spread+7,-Math.PI*.77,-Math.PI*.18);ctx.strokeStyle=p.hood;ctx.lineWidth=5;ctx.stroke();
      polygon(ctx,[[spread-6,-4],[spread+5,-1],[spread-7,4]],'#efffce');
    }else if(skin==='solar'){
      // A radiant sun-guard opens like a shield rather than a sword trail.
      const radius=spread*.62;oval(ctx,0,0,radius,radius,'#f4c568',p.dark);oval(ctx,0,0,radius*.5,radius*.5,'#fff2b2');
      for(let i=0;i<8;i++){const a=i*TAU/8+(windup?-.15:.15);line(ctx,[[Math.cos(a)*(radius+4),Math.sin(a)*(radius+4)],[Math.cos(a)*(radius+12),Math.sin(a)*(radius+12)]],'#ffe5a0',3);}
    }else if(skin==='mint'){
      // Three growing frost facets form an angled ice wall.
      for(let i=0;i<3;i++){const px=-18+i*17,py=5-i*7,h=(17+i*7)*charge;polygon(ctx,[[px-6,py],[px-3,py-h],[px+3,py-h-7],[px+8,py-5],[px+3,py+6]],i%2?'#efffff':'#9bdde9',p.dark);line(ctx,[[px+3,py-h-3],[px+2,py+1]],'#e4ffff',2);}
    }else if(skin==='neon'){
      // Two offset hard-light chevrons echo the real wrist without fake objects.
      for(let i=0;i<2;i++){const shift=i*13-9;line(ctx,[[-21+shift,15],[3+shift,-9],[17+shift,2],[31+shift,-12]],i?'#86efff':'#ffc2ef',5-i);}
      rect(ctx,-7,-13,13,9,'#f0d7ff',null,2);
    }else if(skin==='dawn'){
      // A five-rib fan makes an unmistakable sweeping gust.
      for(let i=0;i<5;i++){const a=-Math.PI*.95+i*.3,r=spread+7;line(ctx,[[0,7],[Math.cos(a)*r,7+Math.sin(a)*r]],i%2?'#fff2b9':'#f1ae62',3.5);}
      ctx.beginPath();ctx.arc(0,7,spread+7,-Math.PI*.95,Math.PI*.25);ctx.strokeStyle='#ffe2a2';ctx.stroke();
    }else if(skin==='shadow'){
      // A raven wing separates into long swept feathers.
      for(let i=0;i<4;i++){const px=-26+i*15,py=-13+i*5;polygon(ctx,[[px-7,py+13],[px+6,py-19-i*2],[px+11,py-5],[px+5,py+18],[px-2,py+24]],i%2?'#8bcec4':'#506280',p.dark);}
    }else if(skin==='grandmaster'){
      // The master stamps a square calligraphy seal into the release.
      ctx.save();ctx.rotate(-.16+pose.progress*.2);ctx.strokeStyle='#f7d88e';ctx.lineWidth=4;ctx.strokeRect(-19,-20,38,38);line(ctx,[[-9,-9],[8,-9],[0,-9],[0,9],[-10,9],[10,9]],'#fff3bd',3);line(ctx,[[-26,-14],[-26,14]],'#e0ad4a',2);ctx.restore();
    }else if(skin==='focus-fox'){
      // Two fox ears and a curling tail flare, instead of an orbiting sparkle.
      polygon(ctx,[[-21,7],[-24,-18],[-8,-7],[0,-13],[9,-7],[24,-18],[21,7],[9,17],[0,21],[-9,17]],'#ffd390',p.dark);
      line(ctx,[[-10,0],[-4,3],[4,3],[10,0]],'#a76d49',3);line(ctx,[[0,7],[0,12]],'#f7f0c5',3);
    }else if(skin==='night-guardian'){
      // A crescent, bow string and arrow-like star pulse stay at the real hand.
      ctx.beginPath();ctx.arc(-2,0,spread*.8,-Math.PI*.68,Math.PI*.68);ctx.strokeStyle='#d5d7ff';ctx.lineWidth=6;ctx.stroke();line(ctx,[[-12,-spread*.66],[-4,0],[-12,spread*.66]],'#fff1c8',2);star(ctx,12,-2,10,'#fff0c1',4,Math.PI/4);
    }else if(skin==='lotus'){
      // A lotus opens into five soft petals, distinct from the dawn fan ribs.
      for(let i=0;i<5;i++){const a=-Math.PI+i*Math.PI/4;ctx.save();ctx.translate(Math.cos(a)*11,Math.sin(a)*11);ctx.rotate(a+Math.PI*.5);oval(ctx,0,0,7,14+i%2*4,i%2?'#efb3cb':'#f5d9c5',p.dark);ctx.restore();}oval(ctx,0,3,7,7,'#ffe3a1');
    }else if(skin==='ember'){
      // Three hooked fire-claw slashes, without a shared circular orbit.
      for(let i=0;i<3;i++){const px=-21+i*16;ctx.beginPath();ctx.moveTo(px+9,-25+i*5);ctx.bezierCurveTo(px-13,-15,px-9,3,px+13,17+i*2);ctx.strokeStyle=i===1?'#fff1a7':'#f6a15f';ctx.lineWidth=5-i*.6;ctx.stroke();}
    }else if(skin==='tide'){
      // A water-whip curls once, ending in three unmistakable droplets.
      ctx.beginPath();ctx.moveTo(-29,13);ctx.bezierCurveTo(-6,28,30,-21,8,-22);ctx.bezierCurveTo(-7,-23,-10,-6,9,-7);ctx.strokeStyle='#b8f1ee';ctx.lineWidth=6;ctx.stroke();
      for(const [dx,dy,r]of [[-25,-8,4],[25,8,5],[14,-30,3]])oval(ctx,dx,dy,r,r*1.35,'#d7f6ec',p.hood);
    }
    ctx.restore();
  }
  function drawSquad(state){
    const time=finite(state.elapsed);
    for(const player of players){
      player.ground=ninja(time,state,player.actor,player.pose);
      drawThrowReaction(player,time);
    }
  }
  function bossLayout(){
    const scale=Math.min(.95,width*.69/300,height*.235/160);
    return {x:width*.5,y:Math.max(86,Math.min(height*.17,130)),scale,width:300*scale,height:160*scale};
  }
  function drawBoss(state){
    const b=['boss','boss-rush'].includes(state.mode)&&state.scene==='playing'&&!state.isHome?state.boss:null;
    bossVisual=null;if(!b||typeof b!=='object')return;
    const layout=bossLayout(),phase=clamp(Math.trunc(finite(b.phase)),0,2),t=reducedMotion?0:finite(state.elapsed),cue=finite(b.cueRemaining)>0,burst=finite(b.burstRemaining)>0;
    const newest=kind=>bossBursts.filter(effect=>effect.type===kind).at(-1),hit=newest('boss-hit'),transform=newest('boss-phase'),defeat=newest('boss-defeated');
    const hitAmount=hit?clamp(hit.life/.3,0,1):0,phaseAmount=transform?Math.sin((1-transform.life/transform.total)*Math.PI):0;
    const colors=b.id==='overlord'?{paper:'#c3b5cc',fold:'#8d789e',mask:'#574960',accent:'#e7be78'}:b.id==='guardian'?{paper:'#c2d4bd',fold:'#81a895',mask:'#4b766b',accent:'#efbc79'}:{paper:'#f0c3a3',fold:'#d38c70',mask:'#965c55',accent:'#f3cc88'};
    const bob=reducedMotion?0:Math.sin(t*1.4)*3,flap=reducedMotion?0:Math.sin(t*(burst?5.5:2.1))*(phase?7:3),recoil=reducedMotion?0:hitAmount*7;
    ctx.save();ctx.translate(layout.x,layout.y+bob-recoil*layout.scale);ctx.scale(layout.scale,layout.scale);ctx.lineJoin='round';ctx.lineCap='round';ctx.lineWidth=3;
    // Each permanent encounter has a distinct silhouette and a visible defense state.
    if(b.id==='guardian'&&b.mechanicVersion===2){
      for(let mirror=0;mirror<Math.min(2,finite(b.mirrorsRemaining));mirror++){
        const side=mirror===0?-1:1;ctx.save();ctx.globalAlpha=.35;ctx.translate(side*111,(reducedMotion?0:Math.sin(t*2+mirror)*5));
        rect(ctx,-25,-30,50,65,'#afa6ee','#6175b5',8);polygon(ctx,[[-35,-26],[0,-51],[35,-26]],'#88d9ed','#6175b5');
        line(ctx,[[-14,-4],[-5,-4]],'#e3fcff',4);line(ctx,[[5,-4],[14,-4]],'#e3fcff',4);ctx.restore();
      }
    }
    // The autoplay creature is made from folded notification paper, not a swipe target.
    // Its compact upper-center silhouette stays behind all real flying objects.
    if(cue||phaseAmount){ctx.save();ctx.globalAlpha=cue?.22:.16*phaseAmount;oval(ctx,0,14,126+phaseAmount*13,65,colors.accent);ctx.restore();}
    for(const side of[-1,1]){
      const spread=phase===0?69:phase===1?103:133;
      const wingTip=side*spread,wingTop=-26-flap-(phase===2?23:0);
      polygon(ctx,[[side*26,-17],[wingTip,wingTop],[side*(spread-12),15],[side*(spread+5),37],[side*35,22]],colors.paper,INK);
      polygon(ctx,[[side*32,-11],[wingTip,wingTop],[side*(spread-12),15]],colors.fold);
      line(ctx,[[side*43,9],[side*(spread-19),13]],colors.mask,2);
      if(phase>=1){line(ctx,[[side*56,-2],[side*(spread-14),wingTop+12]],'#fff0d0',3);polygon(ctx,[[side*39,25],[side*66,44],[side*43,51],[side*19,30]],colors.fold,INK);}
      if(phase===2){polygon(ctx,[[side*38,-25],[side*67,-57],[side*76,-28]],colors.accent,INK);line(ctx,[[side*67,-48],[side*65,-31]],'#fff1cc',3);}
      // A curled scroll tail reads clearly even at the smallest phone size.
      ctx.beginPath();ctx.moveTo(side*37,28);ctx.bezierCurveTo(side*90,20,side*110,65,side*70,65);ctx.bezierCurveTo(side*50,65,side*55,45,side*71,49);ctx.strokeStyle=INK;ctx.lineWidth=14;ctx.stroke();ctx.strokeStyle=colors.accent;ctx.lineWidth=8;ctx.stroke();
    }
    rect(ctx,-38,-39,76,91,colors.fold,INK,13);rect(ctx,-29,-31,58,70,hitAmount>.05?'#fff1d9':colors.mask,INK,8);
    // Paper brows and eyes react to hits, telegraphs and the final transformation.
    const eyeY=phase===2?-13:-11;
    for(const side of[-1,1]){
      if(b.defeated||finite(b.health,1)<=0){line(ctx,[[side*13-5,eyeY-5],[side*13+5,eyeY+5]],colors.paper,3);line(ctx,[[side*13+5,eyeY-5],[side*13-5,eyeY+5]],colors.paper,3);}
      else if(hitAmount>.2){line(ctx,[[side*13-6,eyeY+1],[side*13,eyeY-4],[side*13+6,eyeY+1]],colors.paper,3);}
      else{oval(ctx,side*13,eyeY,phase===2?7:6,cue?8:7,'#fff6df');oval(ctx,side*13+(burst?side*1:0),eyeY+1,2.5,cue?5:3.5,colors.mask);}
      line(ctx,[[side*7,-23],[side*23,-26+(phase===2?7:0)]],colors.accent,4);
    }
    polygon(ctx,[[-8,4],[10,14],[-8,24]],cue?'#ffe09c':colors.paper);
    rect(ctx,-16,43,32,5,colors.accent,null,3);oval(ctx,0,-34,3,2,colors.accent);
    if(phase>=1){for(const side of[-1,1])polygon(ctx,[[side*28,18],[side*46,9],[side*42,26],[side*27,31]],colors.accent,INK);}
    if(phase===2){polygon(ctx,[[-24,-42],[-29,-58],[-11,-50],[0,-66],[11,-50],[29,-58],[24,-42]],colors.accent,INK);oval(ctx,0,-49,4,5,colors.paper);}
    if(b.id==='scout'){
      polygon(ctx,[[-56,-34],[0,-72],[56,-34]],'#edd494',INK);line(ctx,[[-52,-34],[52,-34]],'#a77c52',5);
      for(let i=0;i<3;i++)line(ctx,[[-18+i*18,-44],[-15+i*15,-57]],'#b6925e',2);
    }else if(b.id==='guardian'){
      polygon(ctx,[[-36,-32],[-44,-62],[-19,-47],[0,-67],[19,-47],[44,-62],[36,-32]],'#7e8fce',INK);
      line(ctx,[[-24,-30],[24,-30]],'#9decff',4);
    }else if(b.id==='overlord'){
      for(const side of[-1,1])polygon(ctx,[[side*23,-30],[side*39,-75],[side*43,-38]],'#c8b6ec',INK);
      for(const side of[-1,1])polygon(ctx,[[side*8,22],[side*18,9],[side*19,26]],'#fbecdc',INK);
    }
    if(b.mechanicVersion===2&&!b.defeated){
      const exposed=finite(b.vulnerabilityRemaining)>0;
      ctx.beginPath();ctx.ellipse(0,8,53,68,0,0,TAU);ctx.strokeStyle=exposed?'#b5f4c9':'#b8b6df';ctx.lineWidth=exposed?3:6;ctx.globalAlpha=exposed?.5:.8;ctx.stroke();ctx.globalAlpha=1;
      ctx.font='900 20px system-ui,sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle=exposed?'#cff9d3':colors.accent;
      ctx.fillText(exposed?'✦':b.id==='scout'?'◎':b.id==='guardian'?'⌁':'☾',0,85);
    }
    if(cue){
      const pulse=reducedMotion?1:.7+.3*Math.sin(t*8);ctx.globalAlpha=.6+pulse*.4;
      for(const side of[-1,1]){line(ctx,[[side*48,-24],[side*59,-33]],colors.mask,4);line(ctx,[[side*53,-9],[side*67,-10]],colors.mask,4);}
      ctx.globalAlpha=1;star(ctx,0,70,6,colors.accent,4,Math.PI/4);
    }
    if(burst){for(const side of[-1,1]){polygon(ctx,[[side*45,8],[side*62,1],[side*57,18]],colors.paper,INK);}}
    if(defeat){ctx.save();ctx.globalAlpha=clamp(defeat.life/.3,0,1);for(let i=0;i<6;i++){const a=i*TAU/6+(reducedMotion?0:(1-defeat.life/defeat.total)*.5);star(ctx,Math.cos(a)*95,Math.sin(a)*64,7,colors.accent,4,a);}ctx.restore();}
    ctx.restore();
    bossVisual={visible:true,id:String(b.id||'scout'),encounter:b.id==='scout'?'chaos-sensei':b.id==='guardian'?'glitch-shogun':'nightmare-oni',defenseOpen:finite(b.vulnerabilityRemaining)>0,mirrors:finite(b.mirrorsRemaining),phase,health:finite(b.health),maxHealth:finite(b.maxHealth),cue,burst,hitFlash:hitAmount>0,transforming:phaseAmount>0,x:layout.x,y:layout.y,width:layout.width,height:layout.height,design:['folded-mask','scroll-wyvern','paper-dragon'][phase]};
  }
  function bossEffect(e){
    if(!['boss-hit','boss-phase','boss-cue','boss-telegraph','boss-wave','boss-defeated'].includes(e.type))return false;
    bossEvents=Math.min(Number.MAX_SAFE_INTEGER,bossEvents+1);lastBossEvent=e.type;
    if(lastState.paused===true)return true;
    if(e.type==='boss-hit')bossHits=Math.min(Number.MAX_SAFE_INTEGER,bossHits+1);
    const type=e.type==='boss-telegraph'?'boss-cue':e.type,total=type==='boss-hit'?.3:type==='boss-defeated'?1.2:type==='boss-phase'?1:Math.min(3,Math.max(.3,finite(e.duration,1.35)));
    if(!reducedMotion){bossBursts.push({type,life:total,total});bossBursts=bossBursts.slice(-8);}
    // Local paper sparks never move the camera; all are removed on pause or scene exit.
    if(!reducedMotion&&(type==='boss-hit'||type==='boss-defeated')){
      const layout=bossLayout(),count=type==='boss-defeated'?24:7;
      for(let i=0;i<count;i++){const angle=random()*TAU,speed=22+random()*(type==='boss-defeated'?82:35);particles.push({x:layout.x,y:layout.y,vx:Math.cos(angle)*speed,vy:Math.sin(angle)*speed-25,life:type==='boss-defeated'?1:.45,total:1,size:2+random()*3,color:[GOLD,'#ecd6bc','#a9c6b2','#d5a4b4'][i%4],spin:random()*3,angle,star:i%3===0,bossEffect:true});}
      particles=particles.slice(-260);
    }
    return true;
  }
  function drawWorldAmbience(state,time,scene,illustrated=false){
    const elapsed=state.scene==='playing'&&!state.isHome?Math.max(0,finite(state.elapsed)):0;
    worldStage=elapsed>=180?4:elapsed>=120?3:elapsed>=60?2:elapsed>=30?1:0;
    if(!worldStage)return;
    const cloudAmount=clamp((elapsed-30)/12,0,1),templeAmount=clamp((elapsed-60)/16,0,1),glowAmount=clamp((elapsed-120)/20,0,1),petalAmount=clamp((elapsed-180)/15,0,1),t=reducedMotion?0:elapsed;
    const windowBounds=illustrated?null:scene==='classroom'?[.065,.075,.31,.48]:scene==='game-room'?[.075,.09,.2,.34]:scene==='bedroom'?[.64,.055,.26,.4]:null;
    const bounds=illustrated?[.03,.02,.94,.3]:windowBounds||[.08,.07,.84,.46],wx=width*bounds[0],wy=height*bounds[1],ww=width*bounds[2],wh=height*bounds[3],night=currentMode==='sleep';
    ctx.save();rounded(ctx,wx+2,wy+2,ww-4,wh-4,5);ctx.clip();
    if(cloudAmount){ctx.globalAlpha=cloudAmount*(illustrated?.15:night?.32:.68);for(let i=0;i<3;i++){const cx=wx+((i*.39+t*.006)%1.35-.18)*ww,cy=wy+wh*(.18+(i%2)*.2);cloud(ctx,cx,cy,ww*(.18+(i%2)*.035),night?'#bfc1da':'#fff9e9');}}
    if(templeAmount){
      const tx=wx+ww*.66,base=wy+wh*.97,tw=ww*.47,th=Math.min(wh*.6,tw*.75),rise=(1-templeAmount)*th*.4;
      ctx.globalAlpha=templeAmount*(illustrated?.15:windowBounds?.82:.5);ctx.save();ctx.translate(tx,base+rise);
      const walls=night?'#8986ab':'#a3b9a2',roof=night?'#686991':'#7e9a91';
      rect(ctx,-tw*.31,-th*.62,tw*.62,th*.63,walls,null,2);rect(ctx,-tw*.22,-th,tw*.44,th*.45,walls,null,2);
      for(const [roofY,roofW]of[[-th*.58,tw],[-th*.98,tw*.72]])polygon(ctx,[[-roofW*.53,roofY+th*.04],[-roofW*.39,roofY-th*.02],[0,roofY-th*.28],[roofW*.39,roofY-th*.02],[roofW*.53,roofY+th*.04]],roof);
      line(ctx,[[0,-th*1.27],[0,-th*1.43]],roof,2);oval(ctx,0,-th*1.47,2,2,roof);
      const lampColor=glowAmount?'#ffe6a0':night?'#b8b3cc':'#d5dfbf';for(const lx of[-.18,0,.18])rect(ctx,tw*lx-tw*.04,-th*.37,tw*.08,th*.18,lampColor,null,1);
      if(glowAmount){ctx.globalAlpha=glowAmount*.3;const halo=ctx.createRadialGradient(0,-th*.32,0,0,-th*.32,tw*.65);halo.addColorStop(0,'#ffe4a3');halo.addColorStop(1,rgba('#ffe4a3',0));ctx.fillStyle=halo;ctx.fillRect(-tw*.7,-th*1.2,tw*1.4,th*1.4);}
      ctx.restore();
    }
    if(glowAmount){ctx.globalAlpha=glowAmount*.14;polygon(ctx,[[wx+ww*.7,wy],[wx+ww,wy],[wx+ww*.4,wy+wh],[wx,wy+wh]],'#ffe5ac');}
    ctx.restore();
    // Window bars and the room silhouette remain in front of the new view.
    if(windowBounds){ctx.save();ctx.globalAlpha=1;line(ctx,[[wx+ww*.5,wy],[wx+ww*.5,wy+wh]],night?'#a29bc1':'#fff3d8',7);line(ctx,[[wx,wy+wh*.54],[wx+ww,wy+wh*.54]],night?'#a29bc1':'#fff3d8',7);ctx.restore();}
    if(glowAmount){ctx.save();ctx.globalAlpha=glowAmount*.08;ctx.fillStyle=night?'#f5d1a3':'#f1c87d';ctx.fillRect(0,0,width,height);ctx.restore();}
    // Late-run petals stay at the edges, outside the principal swipe lanes.
    if(petalAmount&&!reducedMotion){ctx.save();ctx.globalAlpha=petalAmount*.58;for(let i=0;i<10;i++){const side=i%2?-1:1,px=side>0?width*(.012+(i%3)*.012):width*(.988-(i%3)*.012),py=height*((i*.127+t*.018)%1);oval(ctx,px+Math.sin(t*.6+i)*4,py,4.5,2.3,i%3?'#edbcaf':'#efcf8f',null,time*.5+i);}ctx.restore();}
  }
  function drawAttentionAtmosphere(state,time,mode){
    // Ambient distraction motifs stay in the outer 8% of the arena; objects and swipes remain clear.
    if(reducedMotion||state.scene!=='playing'||state.paused||state.shopPreview)return;
    const overload=clamp(finite(state.overload,0)/100,0,1);
    const t=time*.55,xEdge=width*.028,ySize=height*.72;
    ctx.save();ctx.textAlign='center';ctx.textBaseline='middle';
    if(mode==='gaming'){
      // Fast, glitchy notification pings at the screen edges, increasing with overload.
      for(let i=0;i<5;i++){
        const side=i%2?-1:1,px=side>0?width*.94:width*.06,py=height*(.19+(i*.19+time*.023)% .65);
        const pulse=.2+.14*Math.sin(t*3+i*2)+overload*.28;
        ctx.globalAlpha=clamp(pulse,.07,.62);ctx.save();ctx.translate(px,py);
        rect(ctx,-14,-17,28,34,i%2?'#a36de6':'#44dae5',null,7);
        rect(ctx,-9,-12,18,18,'#272253','#b8f6ff',4);
        ctx.fillStyle='#ffe6a9';ctx.font='900 15px system-ui';ctx.fillText(i%3===0?'!':'✦',0,-2);
        oval(ctx,7,10,3,3,'#f1b7ff');ctx.restore();
      }
      if(overload>.24){
        ctx.globalAlpha=overload*.18;ctx.strokeStyle='#f289ff';ctx.lineWidth=3;
        for(let i=0;i<4;i++){const y=(height*(i+.5)/4+time*17)%height;ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(width*.06,y);ctx.moveTo(width*.94,y);ctx.lineTo(width,y);ctx.stroke();}
      }
    }else if(mode==='study'){
      // Calm focus fragments and blossoms drifting past, with distraction alerts only at the edge.
      for(let i=0;i<11;i++){
        const x=i%2?width*.025:width*.975,py=(height*(i*.107+.09)+time*(5+i%3*2))%height;
        const dx=Math.sin(t+i*2)*7;
        ctx.globalAlpha=.21+Math.sin(time*.8+i)*.09;
        oval(ctx,x+dx,py,4+i%3,2.5,i%3?'#ffd4c7':'#f8f0b5',null,i*.8+t);
      }
      if(overload>.25){ctx.globalAlpha=overload*.28;ctx.fillStyle='#eaa67d';
        for(let i=0;i<3;i++){const y=height*(.24+i*.2)+Math.sin(t*2+i)*9;rect(ctx,width*.014,y,6,33,'#f08f75',null,2);}}
    }else if(mode==='sleep'){
      // DND moon, slow fireflies and notifications dissolving into starlight.
      for(let i=0;i<14;i++){
        const x=i%2?width*.027:width*.973,py=height*((i*.091+time*.004)%1);
        ctx.globalAlpha=.26+.18*(Math.sin(time*.63+i)+1)*.5;
        star(ctx,x+Math.sin(t*.8+i)*5,py,2.4+i%2,'#ffefb8',4,time*.08+i);
      }
      if(overload>.3){ctx.globalAlpha=overload*.3;ctx.fillStyle='#ebafd9';ctx.font='700 19px system-ui';
        ctx.fillText('…',width*.055,height*.25+Math.sin(t)*10);}
    }
    ctx.restore();
  }
  function drawRoomArtwork(c,image,mode,balance=false){
    // Cover-crop keeps the painted room undistorted on portrait phones and
    // wide desktops. A slightly lower focal point preserves the usable floor.
    const [column,row]=ROOM_ART_REGIONS[balance?'master':mode]||ROOM_ART_REGIONS.study;
    const sourceWidth=image.naturalWidth/2,sourceHeight=image.naturalHeight/2;
    const scale=Math.max(width/sourceWidth,height/sourceHeight);
    const paintedWidth=sourceWidth*scale,paintedHeight=sourceHeight*scale;
    c.save();c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';
    const focalX=balance?.5:mode==='sleep'?.72:mode==='gaming'?.58:.5;
    const left=clamp(width*.5-paintedWidth*focalX,width-paintedWidth,0);
    c.drawImage(image,column*sourceWidth,row*sourceHeight,sourceWidth,sourceHeight,left,(height-paintedHeight)*.57,paintedWidth,paintedHeight);
    const shade=c.createLinearGradient(0,height*.6,0,height);
    shade.addColorStop(0,rgba('#322e43',0));shade.addColorStop(1,rgba('#322e43',mode==='sleep'?.12:.07));
    c.fillStyle=shade;c.fillRect(0,height*.6,width,height*.4);c.restore();
  }
  function drawMasterForecourt(c){
    // The atlas ends in water. A continuous stone terrace at the frame edge
    // provides the same fixed standing plane as the three indoor floors.
    const top=height*.845,floor=c.createLinearGradient(0,top,0,height);
    floor.addColorStop(0,'#477568');floor.addColorStop(1,'#234c43');c.fillStyle=floor;c.fillRect(0,top,width,height-top);
    line(c,[[0,top],[width,top]],rgba('#c3cdb1',.48),Math.max(1,height*.003));
    // Grout lines converge in the painted room's perspective, with a quiet
    // grain that keeps this a continuous floor rather than a floating stage.
    const vanishingY=height*.35,vanishingX=width*.5;
    for(let i=0;i<9;i++){const bottom=width*(i/8),start=vanishingX+(bottom-vanishingX)*(top-vanishingY)/(height-vanishingY);line(c,[[start,top],[bottom,height]],rgba('#133e36',.35),Math.max(1,height*.002));}
    for(const row of [.876,.958]){line(c,[[0,height*row],[width,height*row]],rgba('#133e36',.25),Math.max(1,height*.002));line(c,[[0,height*row+1.5],[width,height*row+1.5]],rgba('#b5c7aa',.12),1);}
    for(let i=0;i<38;i++){const x=((i*.173+.031)%1)*width,y=top+(height-top)*((i*.317+.12)%1);line(c,[[x,y],[Math.min(width,x+width*(.008+i%3*.004)),y+.4]],rgba(i%2?'#c6ceb1':'#133e36',.08),1);}
  }
  function background(state,time){
    const home=state.isHome||state.scene==='home'||state.phase==='home';
    const mode=home?'home':modeOf(state),theme=THEMES[mode];
    const defaults={study:'classroom',gaming:'game-room',sleep:'bedroom',home:'dojo'};
    const allowed={study:['classroom','paper-garden'],gaming:['game-room','pixel-cove'],sleep:['bedroom','moon-isles']};
    const requested=state.backgrounds?.[mode],scene=home?'dojo':allowed[mode]?.includes(requested)?requested:defaults[mode];
    const asset=roomAssets.get(scene)||roomAssets.get(defaults[mode]),illustrated=asset?.status==='ready';
    // A load/error changes the key, invalidating a cached fallback on the next
    // frame without an animation loop, delayed screenshot or layout change.
    const balance=state.mode==='master'||state.levelIndex===3;
    const forecourt=balance&&!home&&!state.previewStudio;
    const cacheKey=`${mode}:${scene}:${asset?.status||'vector'}:${asset?.revision||0}:${balance?'balance':'world'}:${forecourt?'forecourt':'scene'}`;
    currentMode=mode;currentBackground=scene;backgroundArt=illustrated?'illustrated-dojo':'vector-fallback';
    let image=caches.get(cacheKey);
    if(!image){
      for(const key of caches.keys())if(key.startsWith(`${mode}:${scene}:`))caches.delete(key);
      image=document.createElement('canvas');image.width=Math.round(width*(illustrated?dpr:1));image.height=Math.round(height*(illustrated?dpr:1));
      const c=localizeCanvasContext(image.getContext('2d'));if(illustrated)c.setTransform(dpr,0,0,dpr,0,0);
      const wall=c.createLinearGradient(0,0,0,height);
      wall.addColorStop(0,theme.wall);wall.addColorStop(1,theme.bottom);c.fillStyle=wall;c.fillRect(0,0,width,height);c.lineJoin='round';c.lineCap='round';
      if(illustrated)drawRoomArtwork(c,asset.image,mode,balance);
      else if(mode==='home')dojo(c);
      else if(scene==='paper-garden')paperGarden(c);
      else if(scene==='pixel-cove')pixelCove(c);
      else if(scene==='moon-isles')moonIsles(c);
      else{roomShell(c,mode);if(mode==='study')classroom(c);else if(mode==='gaming')gameRoom(c);else bedroom(c);roomDetails(c,mode);}
      if(forecourt)drawMasterForecourt(c);
      caches.set(cacheKey,image);
    }
    ctx.drawImage(image,0,0,width,height);
    drawWorldAmbience(state,time,scene,illustrated);drawAttentionAtmosphere(state,time,mode);
    ctx.save();ctx.globalAlpha=mode==='sleep'?.18:.13;for(let i=0;i<(reducedMotion?0:15);i++){const ambientTime=reducedMotion?0:time,x=((i*.183*width+Math.sin(ambientTime*.27+i)*13)%width+width)%width,y=(i*.263*height-ambientTime*(mode==='sleep'?2:4))%height;oval(ctx,x,y<0?y+height:y,1.8,1.8,mode==='sleep'?'#fff2c4':'#ffffff');}ctx.restore();
    drawBonusAccents(state,time);if(!reducedMotion&&(finite(state.effects?.flow)>0||state.flow||finite(state.flowRemaining)>0)){ctx.save();ctx.strokeStyle=rgba(GOLD,.32);ctx.lineWidth=4;for(let i=0;i<3;i++){ctx.beginPath();for(let x=0;x<=width;x+=30){const y=height*(.25+i*.27)+Math.sin(x/width*TAU+time*.75+i)*height*.025;x?ctx.lineTo(x,y):ctx.moveTo(x,y);}ctx.stroke();}ctx.restore();}if(finite(state.effects?.shield)>0){ctx.strokeStyle=rgba(GREEN,.28);ctx.lineWidth=5;rounded(ctx,7,7,width-14,height-14,16);ctx.stroke();}if(finite(state.overload)>50){ctx.fillStyle=rgba(CORAL,(state.overload-50)/800);ctx.fillRect(0,0,width,10);ctx.fillRect(0,height-10,width,10);}if(state.previewStudio){drawPreviewStand(state,time);ninja(time,state);}else if(home)ninja(time,state);else drawSquad(state);
  }
  function miniIcon(c,type,x,y,size,color=INK){c.save();c.translate(x,y);c.scale(size/24,size/24);c.lineWidth=2.5;c.lineCap='round';c.lineJoin='round';if(type==='shield'){polygon(c,[[0,-10],[9,-6],[7,4],[0,11],[-7,4],[-9,-6]],color);line(c,[[-4,0],[-1,3],[5,-4]],'#ffffff',2);}else if(type==='scissors'){oval(c,-5,5,3,3,color);oval(c,5,5,3,3,color);line(c,[[-5,5],[7,-10]],color,2.5);line(c,[[5,5],[-7,-10]],color,2.5);}else if(type==='clock'){oval(c,0,0,10,10,'#ffefc3',color);line(c,[[0,-6],[0,0],[5,3]],color,2.5);}else if(type==='star')star(c,0,0,11,color);else if(type==='flame'||type==='🔥')polygon(c,[[0,-11],[8,0],[6,9],[-6,9],[-9,1],[-3,-6],[-2,0]],color);else if(type==='video'||type==='▶')polygon(c,[[-6,-8],[9,0],[-6,8]],color);else if(type==='alert'||type==='!'||type==='△'){polygon(c,[[0,-11],[11,9],[-11,9]],'#ffcf7e',color);line(c,[[0,-4],[0,2]],color,2.5);oval(c,0,6,1.2,1.2,color);}else{rect(c,-10,-8,20,16,color,null,4);for(const x of[-5,0,5])oval(c,x,0,1.3,1.3,'#ffffff');}c.restore();}
  function illustration(c,visual,color,object){
    c.lineWidth=3;c.lineJoin='round';c.lineCap='round';
    if(visual==='notebook'||visual==='book'){polygon(c,[[-32,-35],[31,-38],[36,23],[-28,28]],'#fff2d0',INK);polygon(c,[[-34,-38],[26,-42],[32,20],[-30,24]],'#76a9c4',INK);rect(c,-20,-26,38,27,'#e6f0e4',INK,5);star(c,-1,-12,9,'#e7b869');for(let i=0;i<5;i++)oval(c,-32,-26+i*10,5,3,'#f3d9ae',INK);line(c,[[-15,7],[18,4]],'#3b6f90',2);}
    else if(visual==='pencil'||visual==='tool'){c.save();c.rotate(-.46);rect(c,-8,-43,16,60,'#f3c25b',INK,3);rect(c,-8,-43,16,13,'#f49e9a',INK,3);rect(c,-8,-31,16,6,'#eee0c4',INK,2);polygon(c,[[-8,17],[8,17],[0,37]],'#f0d4a8',INK);polygon(c,[[-3,29],[3,29],[0,37]],INK);line(c,[[-2,-22],[-2,16]],'#fbe2a0',2);c.restore();c.save();c.rotate(.3);rect(c,8,-22,17,54,'#9cc7c6',INK,4);for(let i=0;i<6;i++)line(c,[[9,-15+i*8],[17,-15+i*8]],'#57787c',1.5);c.restore();}
    else if(visual==='assignment'){polygon(c,[[-28,-37],[23,-37],[34,-26],[34,25],[-28,25]],'#fff8df',INK);polygon(c,[[23,-37],[23,-26],[34,-26]],'#e9d8b6',INK);rect(c,-13,-44,27,12,CORAL,INK,4);for(let i=0;i<3;i++){line(c,[[-10,-14+i*12],[21,-14+i*12]],'#b6bdb9',2);line(c,[[-21,-14+i*12],[-18,-11+i*12],[-14,-18+i*12]],GREEN,2.5);}}
    else if(visual==='controller'||visual==='game'){c.beginPath();c.moveTo(-22,-23);c.bezierCurveTo(-44,-25,-50,25,-35,27);c.quadraticCurveTo(-25,27,-17,12);c.lineTo(17,12);c.quadraticCurveTo(25,27,35,27);c.bezierCurveTo(50,25,44,-25,22,-23);c.closePath();c.fillStyle='#aa95c8';c.fill();c.strokeStyle=INK;c.stroke();line(c,[[-28,-8],[-28,7]],INK,5);line(c,[[-36,-1],[-21,-1]],INK,5);oval(c,23,-7,4,4,CORAL,INK);oval(c,33,3,4,4,'#f2cc77',INK);oval(c,-7,4,5,5,'#766a95',INK);oval(c,7,4,5,5,'#766a95',INK);}
    else if(visual==='gameclip'){polygon(c,[[-31,-33],[31,-33],[31,21],[-31,21]],'#dba875',INK);rect(c,-24,-23,48,30,'#b9d2c3',INK,4);miniIcon(c,'video',0,-8,19,'#678d8d');rect(c,-18,13,36,11,'#8e76aa',INK,2);for(let i=0;i<4;i++)rect(c,-12+i*7,15,4,8,'#f5deab',null,0);}
    else if(visual==='loot'){rect(c,-34,-11,68,36,'#bf8557',INK,5);c.beginPath();c.moveTo(-34,-10);c.quadraticCurveTo(-35,-39,0,-39);c.quadraticCurveTo(35,-39,34,-10);c.closePath();c.fillStyle='#dea05f';c.fill();c.strokeStyle=INK;c.stroke();line(c,[[-31,-9],[31,-9]],INK,3);rect(c,-24,-33,8,57,'#f8cc68',INK,2);rect(c,16,-33,8,57,'#f8cc68',INK,2);rect(c,-7,-6,14,17,'#ffdf7e',INK,4);oval(c,0,1,2,3,INK);star(c,31,-37,7,'#ffe8a8');}
    else if(visual==='energy'||visual==='drop'){polygon(c,[[-24,-26],[23,-26],[16,27],[-17,27]],'#a6cfb7',INK);rect(c,-27,-31,54,8,'#e9f0d0',INK,4);line(c,[[9,-29],[15,-44],[31,-44]],'#dc986d',4);oval(c,0,1,17,17,'#fff1c4',INK);star(c,0,1,11,'#e5ae4b');}
    else if(visual==='pillow'||visual==='soft'){c.beginPath();c.moveTo(-35,-26);c.quadraticCurveTo(-4,-32,34,-25);c.quadraticCurveTo(26,0,36,23);c.quadraticCurveTo(0,31,-35,24);c.quadraticCurveTo(-27,0,-35,-26);c.closePath();c.fillStyle='#b3ccd0';c.fill();c.strokeStyle=INK;c.stroke();line(c,[[-27,-18],[24,-18]],'#e4ece0',2);line(c,[[-14,0],[-8,3],[-2,0]],'#708c9a',2);line(c,[[9,0],[15,3],[21,0]],'#708c9a',2);oval(c,3,12,3,2,'#7b93a0');}
    else if(visual==='teddy'){oval(c,-23,-29,13,13,'#c99f76',INK);oval(c,23,-29,13,13,'#c99f76',INK);oval(c,-27,9,13,19,'#c99f76',INK,-.4);oval(c,27,9,13,19,'#c99f76',INK,.4);oval(c,0,6,23,27,'#dfb78c',INK);oval(c,-17,28,14,11,'#d6aa7e',INK);oval(c,17,28,14,11,'#d6aa7e',INK);oval(c,0,-18,29,25,'#dfb78c',INK);oval(c,0,-9,17,12,'#f3d6ae');for(const x of[-11,11])oval(c,x,-22,2.8,3.3,INK);oval(c,0,-12,5,3.5,INK);line(c,[[0,-10],[0,-5],[-4,-2]],INK,1.8);polygon(c,[[-13,7],[0,13],[13,7],[13,20],[0,14],[-13,20]],CORAL);oval(c,0,14,4,4,'#f3c178');}
    else if(visual==='moon'){c.save();c.rotate(-.15);c.beginPath();c.moveTo(12,-39);c.bezierCurveTo(-45,-43,-48,24,-1,31);c.bezierCurveTo(16,33,27,21,30,15);c.bezierCurveTo(-4,29,-22,-13,12,-39);c.closePath();c.fillStyle='#f8d478';c.fill();c.strokeStyle=INK;c.stroke();line(c,[[-24,-1],[-19,2],[-14,-1]],'#a38151',2);oval(c,-5,18,3,2,'#e7b75f');c.restore();star(c,29,-25,10,'#f5d789');}
    else if(visual==='shield'){polygon(c,[[0,-39],[31,-26],[25,12],[0,30],[-25,12],[-31,-26]],'#7db494',INK);polygon(c,[[0,-30],[23,-20],[17,10],[0,22],[-17,10],[-23,-20]],'#c2dcc0');line(c,[[-14,-4],[-4,7],[15,-14]],'#538a71',6);}
    else if(visual==='clock'){oval(c,0,-5,33,33,'#f5c15a',INK);oval(c,0,-5,25,25,'#fff6d5',INK);line(c,[[0,-22],[0,-5],[15,4]],'#8f7560',4);oval(c,0,-5,3,3,CORAL);line(c,[[-20,25],[-25,34]],INK,5);line(c,[[20,25],[25,34]],INK,5);oval(c,-22,-33,14,7,CORAL,INK,-.5);oval(c,22,-33,14,7,CORAL,INK,.5);}
    else if(visual==='coin'){coin(c,0,-5,35,0);star(c,34,-29,7,'#fff4b9',4);star(c,-32,22,5,'#ffe2a0',4);}
    else if(visual==='star'){star(c,0,-4,41,'#e4a348');star(c,0,-7,35,'#ffd76d');for(const x of[-10,10])oval(c,x,-8,2.7,4,INK);line(c,[[-7,5],[0,9],[7,5]],'#ad8248',2);}
    else if(visual==='ad'){polygon(c,[[-30,-31],[8,-40],[30,-23],[29,22],[-28,25]],'#f5ba77',INK);star(c,-1,-8,23,'#ffedbe',8);miniIcon(c,'alert',0,-8,27,CORAL);line(c,[[-18,17],[19,17]],'#ba775f',3);}
    else{rect(c,-26,-42,52,74,'#5c6078',INK,10);rect(c,-20,-33,40,52,visual==='video'?'#b9a0cd':'#efc5b9',null,5);rect(c,-9,-38,18,3,'#343d55',null,2);oval(c,0,25,3,3,'#a6afbd');miniIcon(c,visual==='video'?'video':identityOf(object)==='streak'?'flame':identityOf(object)==='scary-lure'?'alert':iconOf(object),0,-11,25,visual==='video'?'#735688':CORAL);rect(c,10,-40,22,17,'#f8d878',INK,8);c.fillStyle=INK;c.textAlign='center';c.textBaseline='middle';c.font='800 11px system-ui,sans-serif';c.fillText('!',21,-31);}
  }
  function coin(c,x,y,r,spin=0){
    c.save();c.translate(x,y);const squash=.42+.58*Math.abs(Math.cos(spin));c.scale(squash,1);c.lineWidth=Math.max(1.5,r*.07);oval(c,3,1,r,r,'#d99632',INK);oval(c,0,-1,r,r,'#f8c955',INK);oval(c,0,-1,r*.76,r*.76,'#ffe391','#dfa43d');
    star(c,0,-2,r*.49,'#d89732');star(c,-1,-4,r*.4,'#f6bd4b');line(c,[[-r*.43,-r*.51],[-r*.15,-r*.65]],'#fff9d2',Math.max(2,r*.09));c.restore();
  }
  function bonusId(state){return typeof state.bonusPhase==='string'?state.bonusPhase:state.bonusPhase?.id;}
  function drawBonusAccents(state,time){
    const id=bonusId(state);if(!id||reducedMotion)return;ctx.save();
    // Leave the swipe lane and object instructions clear: the phase lives at the room edges.
    if(id==='coin-rush'){ctx.globalAlpha=.28;for(let i=0;i<6;i++){const x=i%2?width-18:18,y=height*(.15+Math.floor(i/2)*.29)+Math.sin(time*1.6+i)*8;coin(ctx,x,y,8,time+i);}ctx.strokeStyle=rgba(GOLD,.4);}
    else if(id==='combo-party'){ctx.globalAlpha=.24;for(let i=0;i<10;i++){const x=i%2?width-14:14,y=(i*.137*height+time*12)%height;star(ctx,x,y,5,[CORAL,GOLD,GREEN,'#b497cb'][i%4],4,time*.4+i);}ctx.strokeStyle=rgba(CORAL,.35);}
    else {ctx.globalAlpha=.25;for(const x of[10,width-10]){ctx.beginPath();for(let y=0;y<=height;y+=16){const px=x+Math.sin(y/height*TAU+time*1.4)*5;y?ctx.lineTo(px,y):ctx.moveTo(px,y);}ctx.strokeStyle=GREEN;ctx.lineWidth=3;ctx.stroke();}ctx.strokeStyle=rgba(GREEN,.3);}
    ctx.globalAlpha=1;ctx.lineWidth=3;rounded(ctx,3,3,width-6,height-6,14);ctx.stroke();ctx.restore();
  }
  function progressionEffect(e){
    const type=e.type,object=e.object,x=clamp(finite(e.x,finite(object?.x,width*.5)),16,width-16),y=clamp(finite(e.y,finite(object?.y,height*.32)),20,height-20);
    if(type==='combo-milestone'){
      const milestone=Number(e.milestone);if(![10,25,50].includes(milestone))return true;
      const total=milestone===50?2.35:milestone===25?2:1.7,points=Math.round(clamp(finite(e.points,({10:250,25:750,50:2000})[milestone]),0,1e7));
      comboBursts.push({milestone,points,life:total,total});comboBursts=comboBursts.slice(-3);comboCelebrations=Math.min(Number.MAX_SAFE_INTEGER,comboCelebrations+1);
      if(!reducedMotion){const count=milestone===50?46:milestone===25?32:22;for(let i=0;i<count;i++){const angle=random()*TAU,speed=45+random()*125;particles.push({x:width*.5,y:height*.2,vx:Math.cos(angle)*speed,vy:Math.sin(angle)*speed-35,life:.7+random()*.55,total:1.3,size:2+random()*3,color:[GOLD,'#e99d8f','#8dbba7','#c2a6ce'][i%4],spin:random()*4,angle,star:i%3===0});}particles=particles.slice(-260);}
      return true;
    }
    if(type==='coin-earned'){
      const amount=Math.max(1,Math.floor(finite(e.amount,1))),count=Math.min(5,Math.max(1,Math.ceil(amount/2)));
      for(let i=0;i<count;i++)coinBursts.push({x:x+(i-(count-1)/2)*12,y:y+i%2*6,life:.85+i*.055,total:.85+i*.055,spin:random()*TAU,offset:i});
      captions.push({text:`+${amount} MÜNZ${amount===1?'E':'EN'}`,x,y:Math.max(24,y-46),life:.85,total:.85,color:'#a96f24',size:17,big:false});coinBursts=coinBursts.slice(-24);captions=captions.slice(-18);return true;
    }
    if(type==='super-used'){
      const id=e.id||e.skillId,duration=id==='sweep-super'?1.05:1.4;
      superBursts.push({id,x:width/2,y:height*.5,life:duration,total:duration});superBursts=superBursts.slice(-3);
      return true;
    }
    if(type==='bonus-phase-start'||type==='bonus-phase-end'||type==='achievement-unlocked'||type==='skill-unlocked'||type==='second-chance'){
      const id=e.id||e.phase?.id||e.phase,phase=({'coin-rush':'MÜNZREGEN','combo-party':'KOMBO-PARTY','focus-wave':'FOKUS-WELLE'})[id]||'BONUSRUNDE';
      const text=type==='bonus-phase-start'?`${phase}!`:type==='bonus-phase-end'?'BONUS GESCHAFFT!':type==='achievement-unlocked'?'ERFOLG FREIGESCHALTET!':type==='second-chance'?'ZWEITE CHANCE!':'NEUE FÄHIGKEIT!';
      if(type!=='bonus-phase-start')captions.push({text,x:width*.5,y:height*.15,life:type==='bonus-phase-end'?.85:1.3,total:type==='bonus-phase-end'?.85:1.3,color:GOLD,size:clamp(width*.027,17,26),big:true});captions=captions.slice(-18);
      if(type!=='bonus-phase-end')for(let i=0;i<20;i++){const angle=random()*TAU;particles.push({x:width*.5,y:height*.15,vx:Math.cos(angle)*(40+random()*80),vy:Math.sin(angle)*70-40,life:.75,total:.75,size:2+random()*2,color:[GOLD,CORAL,GREEN][i%3],spin:random()*3,angle,star:true});}particles=particles.slice(-260);return true;
    }
    return false;
  }
  function drawSuperEffects(time){
    for(const burst of superBursts){const progress=1-burst.life/burst.total,fade=Math.sin(progress*Math.PI),span=Math.max(width,height);ctx.save();
      if(burst.id==='slow-super'){
        ctx.fillStyle=rgba('#a9d9e7',fade*.1);ctx.fillRect(0,0,width,height);ctx.strokeStyle=rgba('#7bb4c6',fade*.5);ctx.lineWidth=3;
        for(let i=0;i<3;i++){ctx.beginPath();const radius=span*(progress*.9+i*.22);ctx.ellipse(width*.5,height*.5,radius,radius*.58,0,0,TAU);ctx.stroke();}
      }else if(burst.id==='shield-super'){
        ctx.strokeStyle=rgba(GREEN,fade*.55);ctx.lineWidth=6;rounded(ctx,9+progress*9,9+progress*9,width-18-progress*18,height-18-progress*18,24);ctx.stroke();
        for(let i=0;i<6;i++){const angle=time+i*TAU/6;star(ctx,width*.5+Math.cos(angle)*width*.43,height*.5+Math.sin(angle)*height*.42,6*fade,'#81b997',4,angle);}
      }else if(burst.id==='zen-super'){
        for(let i=0;i<4;i++){const radius=span*(.12+progress*.5+i*.055);ctx.beginPath();ctx.strokeStyle=rgba(i%2?'#c0a8e7':'#91e4c6',fade*(.65-i*.09));ctx.lineWidth=i%2?3:5;ctx.ellipse(width*.5,height*.5,radius,radius*.47,-.2+i*.1,time*.5+i*.8,time*.5+i*.8+Math.PI*1.2);ctx.stroke();}
        for(const side of[-1,1]){ctx.beginPath();ctx.moveTo(width*.5,height*.53);ctx.bezierCurveTo(width*(.5+side*.12),height*.22,width*(.5+side*.32),height*.76,width*(.5+side*.46*progress),height*.5);ctx.strokeStyle=rgba('#d5f5dc',fade*.52);ctx.lineWidth=3;ctx.stroke();}
      }else if(burst.id==='lotus-super'){
        const radius=span*(.1+progress*.36);ctx.strokeStyle=rgba('#e5b3d1',fade*.72);ctx.lineWidth=3;
        for(let i=0;i<3;i++){ctx.save();ctx.translate(width*.5,height*.52);ctx.rotate(i*TAU/3+progress*.2);oval(ctx,0,-radius*.36,radius*.34,radius*.72,rgba(i%2?'#a8ddc2':'#e6bbd4',fade*.11),rgba('#f2d5e4',fade*.62));ctx.restore();}
        ctx.strokeStyle=rgba('#b9e7cc',fade*.7);ctx.beginPath();ctx.ellipse(width*.5,height*.52,radius*.69,radius*.69,0,0,TAU);ctx.stroke();
      }else if(burst.id==='star-super'){
        const radius=span*(.07+progress*.37),points=[];for(let i=0;i<8;i++){const angle=-Math.PI*.5+i*TAU/8+progress*.25;points.push([width*.5+Math.cos(angle)*radius,height*.47+Math.sin(angle)*radius*.62]);}
        ctx.strokeStyle=rgba('#f5d18c',fade*.57);ctx.lineWidth=2;ctx.beginPath();points.forEach((point,index)=>index?ctx.lineTo(...point):ctx.moveTo(...point));ctx.closePath();ctx.stroke();
        for(let i=0;i<points.length;i++)star(ctx,points[i][0],points[i][1],(i%2?7:11)*fade,'#ffe3a1',4,Math.PI/4+progress*.3);
        star(ctx,width*.5,height*.47,clamp(span*.055,18,42)*fade,'#f9ce6c',5,-Math.PI/2+progress*.2);star(ctx,width*.5,height*.47,clamp(span*.027,8,20)*fade,'#fff3c9',5,-Math.PI/2+progress*.2);
      }else {
        const colors=[CORAL,GOLD,'#81bca4','#b69aca'];ctx.lineWidth=4;
        for(let i=0;i<4;i++){const start=progress*TAU*1.1+i*TAU/4,radius=span*(.06+progress*.72);ctx.beginPath();ctx.strokeStyle=rgba(colors[i],fade*.65);ctx.ellipse(width*.5,height*.5,radius,radius*.65,0,start,start+1.4);ctx.stroke();}
      }ctx.restore();
    }
  }
  function drawCoinBursts(){
    for(const burst of coinBursts){const progress=1-burst.life/burst.total,ease=progress*progress,x=burst.x+(width-28-burst.x)*ease,y=burst.y+(20-burst.y)*ease-Math.sin(progress*Math.PI)*35;ctx.save();ctx.globalAlpha=clamp(burst.life/.18,0,1);coin(ctx,x,y,9+(1-progress)*2,burst.spin+progress*7);ctx.restore();}
  }
  function drawComboCelebration(){
    const burst=comboBursts.at(-1);if(!burst)return;
    const progress=1-burst.life/burst.total,enter=reducedMotion?1:clamp(progress*7,0,1),fade=clamp(burst.life/.3,0,1),scale=reducedMotion?1:.86+enter*.14+Math.sin(enter*Math.PI)*.05,w=Math.min(width*.87,540),h=width<500?82:96,cx=width*.5,cy=clamp(height*.19,61,125),colors=burst.milestone===50?['#f8d477','#bd883b']:burst.milestone===25?['#b8dbca','#558d7c']:['#f3b3a0','#b36752'];
    ctx.save();ctx.translate(cx,cy);ctx.scale(scale,scale);ctx.globalAlpha=fade;
    // A compact paper scroll gives milestone scores their own shape and clear hierarchy.
    polygon(ctx,[[-w*.5,-h*.31],[-w*.57,-h*.4],[-w*.54,0],[-w*.57,h*.39],[-w*.45,h*.28]],colors[0],INK);
    polygon(ctx,[[w*.5,-h*.31],[w*.57,-h*.4],[w*.54,0],[w*.57,h*.39],[w*.45,h*.28]],colors[0],INK);
    ctx.lineWidth=2.5;rect(ctx,-w*.5+3,-h*.5+5,w,h,'#706153',null,17);rect(ctx,-w*.5,-h*.5,w,h,PAPER,INK,17);
    ctx.save();ctx.globalAlpha*=.3;for(let i=0;i<7;i++){const px=(i-3)*w*.13;line(ctx,[[px,-h*.43],[px+9,h*.43]],colors[0],1);}ctx.restore();
    const title=burst.milestone===50?'50 · NINJA-LEGENDE!':burst.milestone===25?'25 · SCHATTEN-FLOW!':'10 · NINJA-KOMBO!';
    ctx.textAlign='center';ctx.textBaseline='middle';ctx.font=`950 ${clamp(width*.05,16,26)}px system-ui,Segoe UI,sans-serif`;ctx.fillStyle=INK;ctx.fillText(title,0,-h*.22,w*.9);
    ctx.font=`950 ${clamp(width*.084,28,43)}px system-ui,Segoe UI,sans-serif`;ctx.strokeStyle=colors[0];ctx.lineWidth=5;ctx.strokeText(`+${burst.points}`,0,h*.19,w*.65);ctx.fillStyle=colors[1];ctx.fillText(`+${burst.points}`,0,h*.19,w*.65);
    for(const side of[-1,1])star(ctx,side*w*.4,h*.17,clamp(width*.025,8,16),colors[0],burst.milestone===50?8:4,reducedMotion?0:progress*.8*side);
    ctx.restore();
  }
  function labelFor(o){const c=contentOf(o);return String(o.shortLabel||c.shortLabel||COMPACT[identityOf(o)]||COMPACT[visualOf(o)]||o.label||c.label||identityOf(o)).toUpperCase();}
  function objectLocal(o,state,fragment=false){
    const r=clamp(finite(o.radius,48),20,110),scale=r/50,power=isPower(o),keep=o.kind==='useful'||o.kind==='important';
    ctx.save();ctx.scale(scale,scale);ctx.lineWidth=3;ctx.shadowColor=rgba('#786b71',.22);ctx.shadowOffsetY=4;ctx.shadowBlur=5;
    if(power){star(ctx,0,-3,47,'#fff0b7',12);ctx.shadowBlur=0;}
    illustration(ctx,visualOf(o),colorOf(o),o);ctx.restore();
    if(fragment||!isThrowReady(o))return;
    // Keep the instructions at a readable CSS size, including on short, wide screens.
    // Labels sit outside the illustration; the action remains inside the swipe radius.
    const training=state.isTutorial===true,action=power?'BONUS':keep?'BEHALTEN':'WISCHEN',fill=power?'#fff0b7':keep?'#d9efdd':'#ffe0d6',ink=power?'#805b1c':keep?'#286343':'#973e39',badgeWidth=Math.max(92,r*1.92),actionY=r*.7,labelY=actionY+(training?22:1);
    ctx.save();ctx.lineWidth=1;ctx.textAlign='center';ctx.textBaseline='middle';
    if(training){rect(ctx,-badgeWidth/2,actionY-10,badgeWidth,20,fill,rgba(ink,.28),10);miniIcon(ctx,power?'star':keep?'shield':'scissors',-badgeWidth/2+12,actionY,12,ink);ctx.font='850 12px system-ui,Segoe UI,sans-serif';ctx.fillStyle=ink;ctx.fillText(action,6,actionY,badgeWidth-30);}
    rect(ctx,-badgeWidth/2-3,labelY-9,badgeWidth+6,18,PAPER,null,8);ctx.font='800 12px system-ui,Segoe UI,sans-serif';ctx.fillStyle=INK;ctx.fillText(labelFor(o),0,labelY,badgeWidth-6);ctx.restore();
  }
  function drawObject(o,state,time){if(o.cut||o.removed||!Number.isFinite(o.x)||!Number.isFinite(o.y))return;const r=finite(o.radius,48);if(o.y<-r*3||o.y>height+r*4||o.x<-r*4||o.x>width+r*4)return;ctx.save();ctx.translate(o.x,o.y);const throwScale=getThrowScale(o);ctx.scale(throwScale,throwScale);ctx.rotate(clamp(finite(o.angle),-.16,.16)+(reducedMotion?0:Math.sin(finite(o.age,time)*2.3)*.035));objectLocal(o,state);ctx.restore();lastObjectStyles.push({id:o.id,contentId:identityOf(o),brand:o.category||contentOf(o).category||contentOf(o).brand||'signal',color:colorOf(o),icon:iconOf(o),visual:visualOf(o),action:state.isTutorial&&isThrowReady(o)?(isPower(o)?'bonus':o.kind==='useful'?'keep':'slice'):null,ready:isThrowReady(o),throwScale:getThrowScale(o),throwerIndex:o.launch?.throwerIndex??null});}
  function bladeColor(s){if(finite(s.effects?.flow)>0)return GOLD;const skin=typeof s.skin==='string'?s.skin:s.skin?.id,color=s.skinData?.trailColor||s.skinData?.color||SKINS[skin]||SKINS.default;return/^#[0-9a-f]{6}$/i.test(color)?color:SKINS.default;}
  function setTrail(points=[]){if(!Array.isArray(points)||!points.length)return;const accepted=points.slice(-72).filter(p=>Number.isFinite(p.x)&&Number.isFinite(p.y));if(!accepted.length)return;const last=accepted[accepted.length-1],key=[last.x,last.y,last.t,accepted.length].join(':');if(key===trailKey)return;trailKey=key;const end=finite(last.t),scale=end>Math.max(10,(lastTime||0)*5)?1/1000:1;trail=accepted.map(p=>({x:p.x,y:p.y,age:Math.max(0,(end-finite(p.t,end))*scale)}));trailSeen=lastTime??performance.now()/1000;}
  function drawTrail(s,time){const points=trail.filter(p=>time-trailSeen+p.age<.28);if(points.length<2)return;const color=bladeColor(s),flow=finite(s.effects?.flow)>0,left=[],right=[];for(let i=0;i<points.length;i++){const p=points[i],a=points[Math.max(0,i-1)],b=points[Math.min(points.length-1,i+1)],dx=b.x-a.x,dy=b.y-a.y,length=Math.max(.01,Math.hypot(dx,dy)),fresh=1-clamp((time-trailSeen+p.age)/.28,0,1),wide=(flow?11:8)*(.15+.85*i/(points.length-1))*fresh;left.push({x:p.x-dy/length*wide,y:p.y+dx/length*wide});right.push({x:p.x+dy/length*wide,y:p.y-dx/length*wide});}ctx.save();ctx.fillStyle=rgba(color,.72);ctx.beginPath();left.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));right.reverse().forEach(p=>ctx.lineTo(p.x,p.y));ctx.closePath();ctx.fill();ctx.strokeStyle='#fffaf0';ctx.lineWidth=3;ctx.lineCap='round';ctx.lineJoin='round';ctx.beginPath();points.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.stroke();const skin=typeof s.skin==='string'?s.skin:s.skin?.id||'default';
    // Unlocked blades keep their own personality even during the golden Flow mode.
    for(let i=2;!reducedMotion&&i<points.length;i+=3){const p=points[i],fresh=1-clamp((time-trailSeen+p.age)/.28,0,1),size=(3+i/points.length*3)*fresh;ctx.globalAlpha=fresh*.85;
      if(skin==='solar')polygon(ctx,[[p.x-size,p.y+size*.5],[p.x,p.y-size*1.8],[p.x+size,p.y+size*.6]],i%2?'#f39a51':'#ffe09a');
      else if(skin==='mint')polygon(ctx,[[p.x,p.y-size*1.5],[p.x+size,p.y],[p.x,p.y+size*1.5],[p.x-size,p.y]],'#d0f4fc','#78b9d0');
      else if(skin==='neon')star(ctx,p.x,p.y,size*1.4,i%2?'#d3b0ed':'#efaec9',4,time+i);
      else if(skin==='dawn')polygon(ctx,[[p.x-size,p.y+size],[p.x-size*.4,p.y-size],[p.x+size,p.y-size*.2],[p.x+size*.6,p.y+size]],i%2?'#f3bd7a':'#f4d79f');
      else if(skin==='shadow')polygon(ctx,[[p.x-size*1.5,p.y],[p.x+size*.5,p.y-size],[p.x+size,p.y+size*.4],[p.x-size,p.y+size]],i%2?'#99cfc3':'#707d9b');
      else if(skin==='grandmaster'){star(ctx,p.x,p.y,size*1.5,'#e4bd61',4,Math.PI/4);star(ctx,p.x,p.y,size*.65,'#fff4c9',4,Math.PI/4);}
      else if(skin==='lotus')oval(ctx,p.x,p.y,size*.7,size*1.5,i%2?'#e6b0c5':'#f4d7bd',null,time*.2+i*.6);
      else if(skin==='ember')polygon(ctx,[[p.x-size*1.3,p.y+size],[p.x+size*.4,p.y-size*1.7],[p.x+size*.9,p.y+size*.3],[p.x,p.y]],i%2?'#ec9464':'#ffde94');
      else if(skin==='focus-fox'){star(ctx,p.x,p.y,size*1.6,i%2?'#fff0b3':'#f5b763',5,time);}
      else if(skin==='night-guardian'){ctx.beginPath();ctx.arc(p.x,p.y,size*1.4,time+i,time+i+Math.PI*1.65);ctx.strokeStyle='#c7d9ff';ctx.lineWidth=2;ctx.stroke();star(ctx,p.x,p.y,size*.7,'#fff0bd',4);}
      else if(skin==='tide'){ctx.beginPath();ctx.arc(p.x,p.y,size*1.2,time+i,time+i+Math.PI*1.65);ctx.strokeStyle=i%2?'#c1e0de':'#8fc4cd';ctx.lineWidth=2;ctx.stroke();}
    }ctx.globalAlpha=1;const tip=points[points.length-1];if(!reducedMotion)star(ctx,tip.x,tip.y,skin==='neon'?8:5,skin==='mint'?'#d8f9ff':skin==='solar'?'#ffe09a':skin==='neon'?'#e8c5f4':'#fff1b8',4,time);ctx.restore();}
  function clippedHalf(f){const r=finite(f.object.radius,48)*1.45,nx=Math.cos(f.cutNormal)*f.side,ny=Math.sin(f.cutNormal)*f.side,v=[[-r,-r],[r,-r],[r,r],[-r,r]],p=[];for(let i=0;i<v.length;i++){const a=v[i],b=v[(i+1)%v.length],da=a[0]*nx+a[1]*ny,db=b[0]*nx+b[1]*ny;if(da>=0)p.push(a);if((da>=0)!==(db>=0)){const t=da/(da-db);p.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]);}}ctx.beginPath();p.forEach((a,i)=>i?ctx.lineTo(a[0],a[1]):ctx.moveTo(a[0],a[1]));ctx.closePath();ctx.clip();}
  function quietFeedback(e){
    const type=e.type,amount=Math.max(1,Math.floor(finite(e.amount,1)));
    if(type==='combo-milestone'&&[10,25,50].includes(Number(e.milestone)))comboCelebrations=Math.min(Number.MAX_SAFE_INTEGER,comboCelebrations+1);
    const text=type==='coin-earned'?`+${amount} MÜNZ${amount===1?'E':'EN'}`:
      type==='combo-milestone'?`+${Math.round(finite(e.points))}`:
      type==='sliced'?`+${Math.round(finite(e.points))}`:
      type==='useful-passed'?'GUT BEHALTEN!':
      type==='useful-mistake'?(e.protected?'GUT GESCHÜTZT!':'DAS DARF BLEIBEN'):
      type==='distraction-missed'?(e.protected?'GUT GESCHÜTZT!':'NÄCHSTES MAL!'):
      type==='flow-started'?'SUPER FLOW!':
      type==='powerup'||type==='super-used'?({slow:'ZEITLUPE!',shield:'SCHILD!',multiplier:'BONUS ×2!',coins:'MÜNZEN!','slow-super':'ZEITLUPE!','shield-super':'SCHILD!','sweep-super':'GESCHAFFT!'})[e.effect||e.id]||'BONUS!':
      type==='achievement-unlocked'?'ERFOLG FREIGESCHALTET!':type==='skill-unlocked'?'NEUE FÄHIGKEIT!':type==='healthy-stop'?'GUTER SCHLUSS!':type==='level-complete'?'GESCHAFFT!':null;
    if(text)captions=[{text,x:width*.5,y:Math.max(24,height*.15),life:.85,total:.85,color:INK,size:17,big:false,quiet:true}];
  }
  function effect(e={}){
    if(disposed)return;impact.setCalm(reducedMotion);impact.consume(e,trail);if(e.type==='spawned'){const object=e.object||e;throwAnimations=Math.min(Number.MAX_SAFE_INTEGER,throwAnimations+1);rememberThrow(object);return;}if(reducedMotion){if(!bossEffect(e))quietFeedback(e);return;}if(bossEffect(e)||progressionEffect(e))return;const aliases={sliced:'slice','useful-mistake':'mistake','distraction-missed':'miss',powerup:'power','flow-started':'flow','useful-passed':'pass','level-started':'level','level-complete':'level','context-changed':'level','healthy-stop':'level'},original=String(e.type||'slice'),type=aliases[original]||original;if(!['slice','mistake','miss','power','flow','pass','level','stop'].includes(type))return;if(type==='stop'){stopRemaining=Math.max(stopRemaining,Math.min(.1,finite(e.duration,.055)));return;}
    const object=e.object,x=clamp(finite(e.x,finite(object?.x,width/2)),16,width-16),y=clamp(finite(e.y,finite(object?.y,height*.28)),20,height-20),protectedHit=Boolean(e.protected),bad=(type==='mistake'||type==='miss'||e.correct===false)&&!protectedHit,color=protectedHit?GREEN:bad?CORAL:type==='power'||type==='flow'?GOLD:type==='pass'?GREEN:object?colorOf(object):GOLD;
    if((type==='slice'||type==='mistake')&&object){const p=Array.isArray(e.points)?e.points:Array.isArray(e.swipePoints)?e.swipePoints:trail,a=Number.isFinite(e.angle)?e.angle:p.length>1?Math.atan2(p[p.length-1].y-p[0].y,p[p.length-1].x-p[0].x):-.45;for(const side of[-1,1]){const n=a+Math.PI/2;fragments.push({object:{...object,content:{...contentOf(object)}},x,y,vx:Math.cos(n)*side*(70+random()*65)+finite(object.vx)*.15,vy:Math.sin(n)*side*(65+random()*55)-75,angle:finite(object.angle),spin:side*(1+random()*1.5),cutNormal:n-finite(object.angle),side,life:.9,total:.9,bounced:false});}shake=Math.max(shake,bad?2:1);}
    const count=type==='power'||type==='flow'?34:type==='slice'?20:bad?8:10,palette=[GOLD,CORAL,'#86baab','#9c93c3','#efce86'];for(let i=0;i<count;i++){const a=random()*TAU,speed=55+random()*170;particles.push({x,y,vx:Math.cos(a)*speed,vy:Math.sin(a)*speed-75,life:.55+random()*.45,total:1,size:2+random()*4,color:bad?CORAL:palette[i%palette.length],spin:random()*5,angle:random()*TAU,star:i%4===0});}rings.push({x,y,radius:5,life:type==='flow'||type==='power'?.75:.45,total:type==='flow'||type==='power'?.75:.45,color,power:type==='power'||type==='flow'});
    let text=typeof e.text==='string'?e.text:'';if(protectedHit)text='GUT GESCHÜTZT!';else if(!text&&typeof e.points==='number'&&e.points>0)text=`+${Math.round(e.points)}`;if(!text)text=type==='flow'?'SUPER FLOW!':type==='power'?({slow:'ZEITLUPE!',shield:'SCHILD!',multiplier:'BONUS ×2!',coins:'MÜNZEN!'})[e.effect||e.powerup||e.power]||'BONUS!':type==='mistake'?'DAS DARF BLEIBEN':type==='miss'?'NÄCHSTES MAL!':type==='pass'?'GUT BEHALTEN!':original==='healthy-stop'?'GUTER SCHLUSS!':original==='level-complete'?'GESCHAFFT!':original==='context-changed'?'NEUES ZIEL!':'LOS GEHT’S!';const big=type==='flow'||type==='power'||type==='level';captions.push({text,x:big?width*.5:clamp(x,Math.min(112,width/2),Math.max(width-112,width/2)),y:big?height*.18:clamp(y-finite(object?.radius,45)-24,24,height-24),life:big?1.25:.85,total:big?1.25:.85,color:bad?CORAL:type==='pass'?GREEN:GOLD,size:big?clamp(width*.03,20,30):18,big});particles=particles.slice(-260);fragments=fragments.slice(-48);rings=rings.slice(-16);captions=captions.slice(-18);
  }
  function animateEffects(dt){const debrisHold=Math.max(stopRemaining,impact.getDebrisHold());impact.advance(dt);for(const b of bossBursts)b.life-=dt;bossBursts=bossBursts.filter(b=>b.life>0);for(const b of comboBursts)b.life-=dt;comboBursts=comboBursts.filter(b=>b.life>0);for(const b of coinBursts)b.life-=dt;coinBursts=coinBursts.filter(b=>b.life>0);for(const b of superBursts)b.life-=dt;superBursts=superBursts.filter(b=>b.life>0);stopRemaining=Math.max(0,stopRemaining-dt);const step=debrisHold>0?Math.max(0,dt-Math.min(dt,debrisHold))*.85+dt*.15:dt;for(const f of fragments){f.life-=step;f.vy+=420*step;f.x+=f.vx*step;f.y+=f.vy*step;f.angle+=f.spin*step;if(f.y>height-12&&f.vy>0&&!f.bounced){f.y=height-12;f.vy*=-.32;f.bounced=true;}}fragments=fragments.filter(f=>f.life>0);for(const p of particles){p.life-=step;p.vy+=155*step;p.x+=p.vx*step;p.y+=p.vy*step;p.vx*=Math.exp(-step);p.angle+=p.spin*step;}particles=particles.filter(p=>p.life>0);for(const r of rings){r.life-=dt;r.radius+=dt*(r.power?140:105);}rings=rings.filter(r=>r.life>0);for(const c of captions){c.life-=dt;if(!c.quiet)c.y-=dt*17;}captions=captions.filter(c=>c.life>0);shake=Math.max(0,shake-dt*15);}
  // The cut itself stays pinned to the accepted contact point. Only detached
  // fragments use the tiny impact hold; targets and input always move in real time.
  function drawImpactMark(mark){
    const fresh=clamp(mark.life/mark.total,0,1),span=mark.radius*(1.15+(1-fresh)*.35),wide=3+mark.tier*.65,color=bladeColor(lastState);
    ctx.save();ctx.translate(mark.x,mark.y);ctx.rotate(mark.angle);ctx.globalAlpha=fresh*fresh*.88;ctx.lineCap='round';
    ctx.beginPath();ctx.moveTo(-span,0);ctx.lineTo(span,0);ctx.strokeStyle=INK;ctx.lineWidth=wide+6;ctx.stroke();
    ctx.strokeStyle=color;ctx.lineWidth=wide+3;ctx.stroke();ctx.strokeStyle=PAPER;ctx.lineWidth=wide;ctx.stroke();
    // Two short, asymmetric edges make the contact readable without a full-screen flash.
    ctx.strokeStyle=color;ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(-span*.5,-7);ctx.lineTo(span*.16,-12);ctx.moveTo(-span*.1,11);ctx.lineTo(span*.66,7);ctx.stroke();
    if(mark.tier){ctx.strokeStyle=PAPER;ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(-7,-17);ctx.lineTo(-11,-24-mark.tier*2);ctx.moveTo(9,17);ctx.lineTo(13,25+mark.tier*2);ctx.stroke();}
    ctx.restore();
  }
  function drawEffects(state){
    for(const f of fragments){ctx.save();ctx.globalAlpha=clamp(f.life/f.total*2,0,1);ctx.translate(f.x,f.y);ctx.rotate(f.angle);clippedHalf(f);objectLocal(f.object,state,true);ctx.restore();}for(const r of rings){ctx.save();ctx.globalAlpha=r.life/r.total*.4;ctx.strokeStyle=r.color;ctx.lineWidth=r.power?4:2;ctx.beginPath();ctx.arc(r.x,r.y,r.radius,0,TAU);ctx.stroke();if(r.power)for(let i=0;i<10;i++){const a=i*TAU/10;star(ctx,r.x+Math.cos(a)*r.radius,r.y+Math.sin(a)*r.radius,4,r.color,4,a);}ctx.restore();}for(const p of particles){ctx.save();ctx.globalAlpha=clamp(p.life/.2,0,1);ctx.translate(p.x,p.y);ctx.rotate(p.angle);if(p.star)star(ctx,0,0,p.size*1.3,p.color);else rect(ctx,-p.size,-p.size*.5,p.size*2,p.size,p.color,null,1);ctx.restore();}
    drawCoinBursts();for(const c of captions){const t=1-c.life/c.total,bounce=c.quiet?1:1+Math.sin(clamp(t*4,0,1)*Math.PI)*.09;ctx.save();ctx.globalAlpha=clamp(c.life/.2,0,1);ctx.translate(c.x,c.y);ctx.scale(bounce,bounce);ctx.font=`900 ${c.size}px system-ui,Segoe UI,sans-serif`;ctx.textAlign='center';ctx.textBaseline='middle';const w=Math.min(width*.85,ctx.measureText(c.text).width+28);if(c.quiet){ctx.lineWidth=1;rect(ctx,-w*.5,-15,w,30,PAPER,rgba('#8b7862',.3),9);}if(c.big)polygon(ctx,[[-w*.55,-8],[-w*.49,-20],[-w*.3,-15],[-w*.09,-24],[w*.12,-16],[w*.36,-22],[w*.47,-10],[w*.55,2],[w*.44,15],[w*.19,16],[-w*.08,24],[-w*.29,15],[-w*.5,18]],'#fff0ba',rgba('#a78147',.32));ctx.strokeStyle=PAPER;ctx.lineWidth=5;ctx.strokeText(c.text,0,0,w-12);ctx.fillStyle=c.big?INK:c.color;ctx.fillText(c.text,0,0,w-12);ctx.restore();}
  }
  function clearTransientEffects(){impact.clear();bossBursts=[];bossVisual=null;particles=[];fragments=[];rings=[];captions=[];coinBursts=[];superBursts=[];comboBursts=[];poseRecords.clear();lastSimulationTime=null;players=[];activeThrows=[];trail=[];trailSeen=0;trailKey='';shake=0;stopRemaining=0;cameraOffset={x:0,y:0};}
  function render(state={},time=performance.now()/1000){
    if(disposed)return;const began=performance.now();resize();time=finite(time,performance.now()/1000);const dt=lastTime==null?0:clamp(time-lastTime,0,.05);lastTime=time;lastState=state||{};
    const quiet=motionQuery?.matches===true||lastState.calmEffects===true;
    if(quiet&&!reducedMotion){particles=[];fragments=[];rings=[];coinBursts=[];superBursts=[];comboBursts=[];bossBursts=[];captions=[];shake=0;stopRemaining=0;}reducedMotion=quiet;impact.setCalm(quiet);
    const gameplayScene=lastState.scene==='playing'&&!lastState.isHome&&lastState.phase!=='home'&&lastState.started!==false;
    // A finished run leaves no frozen hit, slash or celebration behind the Dojo.
    if(wasGameplayScene&&!gameplayScene){clearTransientEffects();effectsResets++;}
    if(lastState.paused&&!wasPaused){impact.clear();bossBursts=[];particles=particles.filter(particle=>!particle.bossEffect);}wasPaused=lastState.paused===true;wasGameplayScene=gameplayScene;
    prepareSquad(lastState);animateEffects(lastState.paused?0:dt);
    const cameraActive=gameplayScene&&!lastState.paused&&!reducedMotion&&lastState.screenShake!==false;
    cameraOffset={x:cameraActive?Math.sin(time*29)*shake:0,y:cameraActive?Math.cos(time*23)*shake*.5:0};
    ctx.setTransform(dpr,0,0,dpr,0,0);ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';ctx.clearRect(0,0,width,height);ctx.save();ctx.translate(cameraOffset.x,cameraOffset.y);background(lastState,time);drawBoss(lastState);drawSuperEffects(time);lastObjectStyles=[];for(const o of Array.isArray(lastState.objects)?lastState.objects:[])drawObject(o,lastState,time);drawEffects(lastState);impact.forEachMark(drawImpactMark);drawComboCelebration();drawTrail(lastState,time);ctx.restore();frames++;drawMilliseconds=performance.now()-began;
  }
  function dispose(){disposed=true;caches.clear();clearTransientEffects();}
  resize();return{resize,getSize:()=>({width,height}),render,setTrail,effect,dispose,getStats:()=>({renderedFrames:frames,width,height,dpr,canvas2d:true,artDirection:'illustrated-cartoon',context:currentMode,backgroundId:currentBackground,backgroundArt,roomAssets:Object.fromEntries([...roomAssets].map(([id,asset])=>[id,{status:asset.status,width:asset.image.naturalWidth||0,height:asset.image.naturalHeight||0}])),skin:typeof lastState.skin==='string'?lastState.skin:lastState.skin?.id||'default',trailPattern:THROW_STYLES[playerSkin(typeof lastState.skin==='string'?lastState.skin:lastState.skin?.id)],skinPose:skinMotion(playerSkin(typeof lastState.skin==='string'?lastState.skin:lastState.skin?.id)).pose,skinMotionReduced:reducedMotion,trainingActions:lastState.isTutorial===true,playerVisible:lastState.scene==='playing'&&!lastState.isHome&&lastState.started!==false,playerSkin:playerSkin(typeof lastState.skin==='string'?lastState.skin:lastState.skin?.id),worldStage,worldStageName:['Morgenruhe','Wolken ziehen auf','Tempel am Horizont','Tempellichter','Blütenwind'][worldStage],comboCelebrations,boss:bossVisual?{...bossVisual}:null,bossEvents,lastBossEvent,bossHits,bossEffects:bossBursts.length,bossParticles:particles.filter(particle=>particle.bossEffect).length,cameraShake:shake,cameraOffset:{...cameraOffset},hitstop:Math.max(stopRemaining,impact.getDebrisHold()),impact:impact.getState(),effectsResets,activeMilestone:comboBursts.at(-1)?.milestone||null,comboEffects:comboBursts.length,reducedMotion,calmEffects:reducedMotion,roomStyle:'sakura-indie-dojo',throwStyle:THROW_STYLES[playerSkin(typeof lastState.skin==='string'?lastState.skin:lastState.skin?.id)],throwAnimations,throwPose:players.find(player=>player.pose.phase!=='idle')?.pose.phase||'idle',throwRemaining:Math.max(0,...[...poseRecords.values()].map(record=>record.launch.windup+THROW_RECOVERY-record.age)),launches:activeThrows.filter(object=>!object.ready).length,playerCount:players.length,players:players.map(player=>({index:player.actor.index,x:player.actor.x,y:player.actor.y,height:player.actor.height,skin:player.skin,phase:player.pose.phase,cosmeticTime:player.ground?.cosmeticTime,signatureId:player.ground?.signatureId,signatureBeat:player.ground?.signatureBeat,signatureStory:player.ground?.signatureStory,freeHand:player.ground?.freeHand?{...player.ground.freeHand}:null,handX:player.pose.handX,handY:player.pose.handY,groundY:player.ground?.groundY,soleY:player.actor.y+(player.ground.bodyOffset+player.ground.bootTop+player.ground.bootHeight+NINJA_SOLE_Y)*player.actor.scale,grounded:true,objectId:player.objectId})),activeThrows:activeThrows.map(object=>({...object})),activeObjects:lastObjectStyles.length,particles:particles.length,fragments:fragments.length,rings:rings.length,captions:captions.length,coinBursts:coinBursts.length,superBursts:superBursts.length,bonusPhase:typeof lastState.bonusPhase==='string'?lastState.bonusPhase:lastState.bonusPhase?.id||null,trailPoints:trail.length,drawMilliseconds,objectStyles:lastObjectStyles.map(style=>({...style}))})};
}
