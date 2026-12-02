/**
 * Original, cosmetic-only character direction. The same backpiece geometry is
 * drawn by Canvas in a round and SVG in the collection; nothing changes a
 * thrower's hand point, collision geometry, inventory or earning rules.
 */
const freeze=value=>{if(value&&typeof value==='object'){for(const child of Object.values(value))freeze(child);Object.freeze(value);}return value;};
const poly=(points,fill='hood',stroke='ink',width=4)=>({type:'poly',points,fill,stroke,width});
const line=(points,stroke='light',width=3)=>({type:'line',points,stroke,width});
const oval=(x,y,rx,ry,fill='hood',stroke='ink',rotation=0)=>({type:'oval',x,y,rx,ry,fill,stroke,rotation,width:4});
const entry=(pose,de,en,base,spread,period,sway,shapes)=>({pose,de,en,base,spread,period,sway,shapes});

/** Each outline remains recognisable in a single flat colour. */
export const SKIN_MOTION=freeze({
  default:entry('ready','Bereit zum Schnitt','Ready to slice',0,0,3.8,1.5,[
    poly([[-32,-100],[-69,-119],[-63,-98],[-87,-87],[-59,-79],[-74,-57],[-36,-76]],'scarf'),
    line([[-43,-92],[-63,-87],[-55,-77]],'light',3)
  ]),
  solar:entry('sun-guard','Sonnenwache','Sun guard',9,0,4.2,1.2,[
    poly([[-29,-164],[-65,-181],[-87,-151],[-78,-125],[-63,-126],[-61,-109],[-42,-114],[-32,-99],[0,-126],[32,-99],[42,-114],[61,-109],[63,-126],[78,-125],[87,-151],[65,-181],[29,-164]],'body'),
    line([[-72,-151],[-53,-151],[-45,-129]],'light',5),line([[72,-151],[53,-151],[45,-129]],'light',5)
  ]),
  mint:entry('ice-edge','Klarer Stand','Clear stance',3,6,5.1,.7,[
    poly([[-35,-127],[-64,-99],[-58,-57],[-74,-24],[-40,-35],[-28,-12],[-12,-64],[11,-48],[25,-15],[52,-35],[64,-73],[47,-126]],'hood'),
    poly([[-53,-91],[-49,-47],[-38,-53],[-29,-92]],'light'),
    poly([[37,-94],[53,-77],[43,-41],[30,-33]],'arm')
  ]),
  neon:entry('pulse-step','Leichter Puls','Light pulse',15,4,3.5,1.8,[
    poly([[-39,-184],[-59,-210],[-81,-197],[-70,-174],[-94,-158],[-70,-148],[-58,-126],[-32,-141]],'dark'),
    poly([[39,-184],[59,-210],[81,-197],[70,-174],[94,-158],[70,-148],[58,-126],[32,-141]],'dark'),
    line([[-61,-198],[-70,-181],[-57,-163],[-69,-151]],'scarf',5),line([[61,-198],[70,-181],[57,-163],[69,-151]],'light',5)
  ]),
  dawn:entry('fan-salute','Gruß am Morgen','Morning salute',20,-2,4.9,1.1,[
    poly([[-23,-111],[-98,-100],[-112,-123],[-110,-148],[-96,-170],[-75,-181],[-54,-179],[-19,-122]],'scarf'),
    line([[-26,-116],[-100,-121]],'light'),line([[-26,-116],[-100,-143]],'light'),line([[-26,-116],[-83,-166]],'light'),line([[-26,-116],[-61,-167]],'light')
  ]),
  shadow:entry('feather-guard','Leise Wache','Quiet guard',-4,9,6.1,.8,[
    poly([[-24,-176],[-59,-190],[-84,-175],[-67,-168],[-90,-143],[-66,-149],[-82,-117],[-58,-128],[-62,-94],[-26,-121],[26,-121],[62,-94],[58,-128],[82,-117],[66,-149],[90,-143],[67,-168],[84,-175],[59,-190],[24,-176]],'dark'),
    line([[-60,-171],[-49,-151],[-53,-126]],'scarf',3),line([[60,-171],[49,-151],[53,-126]],'arm',3)
  ]),
  grandmaster:entry('royal-bow','Ruhiger Meister','Calm master',12,-3,6.8,.5,[
    poly([[-33,-181],[-67,-178],[-77,-155],[-66,-146],[-71,-63],[-51,-48],[-35,-62],[-37,-140],[37,-140],[35,-62],[51,-48],[71,-63],[66,-146],[77,-155],[67,-178],[33,-181]],'light'),
    line([[-58,-158],[-58,-71],[-50,-63]],'scarf',4),line([[58,-158],[58,-71],[50,-63]],'body',4)
  ]),
  'focus-fox':entry('fox-listen','Wachsamer Fuchs','Watchful fox',6,10,4.3,1.6,[
    poly([[23,-100],[49,-121],[78,-112],[101,-89],[111,-56],[98,-29],[76,-16],[48,-18],[34,-38],[50,-34],[67,-45],[75,-61],[60,-73],[43,-69]],'body'),
    poly([[78,-112],[101,-89],[111,-56],[98,-29],[76,-16],[67,-35],[85,-52],[88,-72],[72,-87]],'light'),
    line([[51,-104],[72,-99],[85,-83]],'scarf',3)
  ]),
  'night-guardian':entry('moon-watch','Mondwache','Moon watch',-7,-3,7.2,.6,[
    poly([[-28,-176],[-61,-176],[-73,-146],[-67,-103],[-83,-63],[-72,-26],[-47,-35],[-22,-21],[0,-34],[22,-21],[47,-35],[72,-26],[83,-63],[67,-103],[73,-146],[61,-176],[28,-176]],'hood'),
    line([[-60,-147],[-53,-99],[-67,-60],[-57,-43]],'light',3),line([[60,-147],[53,-99],[67,-60],[57,-43]],'arm',3),
    oval(56,-76,5,7,'light',null),oval(-57,-57,3,4,'light',null)
  ]),
  lotus:entry('petal-poise','Blütenbalance','Petal balance',17,-6,5.8,1,[
    poly([[-31,-118],[-59,-101],[-69,-64],[-53,-38],[-31,-57],[-12,-28],[0,-52],[18,-29],[34,-56],[57,-40],[69,-69],[53,-104],[31,-118]],'scarf'),
    line([[-47,-99],[-50,-66],[-39,-57]],'light',3),line([[44,-98],[49,-72],[40,-59]],'light',3)
  ]),
  ember:entry('ember-crouch','Glut bereit','Ember ready',-10,13,3.9,1.2,[
    poly([[-32,-108],[-62,-128],[-67,-103],[-91,-117],[-84,-87],[-116,-93],[-104,-68],[-82,-47],[-91,-29],[-56,-35],[-35,-57],[-22,-83]],'scarf'),
    poly([[-62,-101],[-64,-79],[-91,-81],[-71,-64],[-55,-64],[-47,-45],[-35,-63],[-35,-84]],'light')
  ]),
  tide:entry('wave-turn','Fließender Stand','Flowing stance',4,-9,6.4,1.7,[
    poly([[26,-160],[59,-159],[84,-140],[108,-136],[97,-113],[77,-105],[86,-81],[111,-77],[94,-57],[69,-60],[55,-82],[57,-112],[36,-127]],'arm'),
    poly([[25,-143],[50,-120],[43,-98],[49,-68],[73,-46],[80,-24],[51,-31],[29,-53],[21,-87]],'scarf'),
    line([[49,-145],[72,-132],[87,-132]],'light',4),line([[35,-115],[36,-79],[57,-47]],'light',3)
  ])
});

const safeId=id=>typeof id==='string'&&Object.hasOwn(SKIN_MOTION,id)?id:'default';
const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));

/** All temporal values are presentational and are zeroed by either comfort setting. */
export function skinMotion(skinId,{time=0,reducedMotion=false,calmEffects=false}={}){
  const id=safeId(skinId),direction=SKIN_MOTION[id],quiet=reducedMotion===true||calmEffects===true;
  const clock=!quiet&&Number.isFinite(time)?Math.max(0,time):0;
  const phase=clock*Math.PI*2/direction.period,wave=quiet?0:Math.sin(phase),breath=quiet?0:(1-Math.cos(phase))*.5;
  return {id,pose:direction.pose,supportLift:direction.base+wave*2,supportSpread:direction.spread,supportAngle:clamp(direction.base*.35,-8,9),capeTurn:wave*direction.sway*Math.PI/180,scarfPhase:phase,scarfAmplitude:quiet?0:5+direction.sway*2,breath,animated:!quiet,period:direction.period};
}

export function skinPoseLabel(skinId,language='de'){return SKIN_MOTION[safeId(skinId)][language==='en'?'en':'de'];}
export function skinSilhouette(skinId){return SKIN_MOTION[safeId(skinId)].shapes;}

const color=(token,palette)=>token===null?'none':token==='ink'?'#092b35':palette[token]||'#092b35';
/** Shared original geometry in the renderer's local player coordinates. */
export function skinSilhouetteSVG(skinId,palette,{monochrome=false}={}){
  const id=safeId(skinId),resolve=token=>monochrome&&token!==null?'#092b35':color(token,palette);
  return `<g class="player-avatar-silhouette" data-skin-silhouette="${id}">${skinSilhouette(id).map(shape=>{
    const style=`fill="${shape.type==='line'?'none':resolve(shape.fill)}" stroke="${resolve(shape.stroke)}" stroke-width="${shape.width}" stroke-linejoin="round" stroke-linecap="round"`;
    return shape.type==='oval'?`<ellipse cx="${shape.x}" cy="${shape.y}" rx="${shape.rx}" ry="${shape.ry}" transform="rotate(${shape.rotation*180/Math.PI} ${shape.x} ${shape.y})" ${style}/>`:`<${shape.type==='line'?'polyline':'polygon'} points="${shape.points.map(point=>point.join(',')).join(' ')}" ${style}/>`;
  }).join('')}</g>`;
}

export function drawSkinSilhouette(ctx,skinId,palette,options={}){
  const motion=skinMotion(skinId,options);ctx.save();ctx.translate(0,-140);ctx.rotate(motion.capeTurn);ctx.translate(0,140);
  for(const shape of skinSilhouette(motion.id)){
    ctx.beginPath();ctx.lineJoin='round';ctx.lineCap='round';ctx.lineWidth=shape.width;
    if(shape.type==='oval')ctx.ellipse(shape.x,shape.y,shape.rx,shape.ry,shape.rotation,0,Math.PI*2);
    else {shape.points.forEach((point,index)=>index?ctx.lineTo(...point):ctx.moveTo(...point));if(shape.type==='poly')ctx.closePath();}
    if(shape.type!=='line'){ctx.fillStyle=color(shape.fill,palette);ctx.fill();}
    if(shape.stroke!==null){ctx.strokeStyle=color(shape.stroke,palette);ctx.stroke();}
  }
  ctx.restore();return motion;
}
