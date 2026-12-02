/* Local view-module checks. This is not a physical-device or teenage playtest. */
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const {existsSync}=require('node:fs');
const path=require('node:path');
const http=require('node:http');
const os=require('node:os');
const {chromium}=require('playwright');

const repo=path.resolve(__dirname,'..');
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.svg':'image/svg+xml','.woff2':'font/woff2'};
const luminance=value=>{const values=value.match(/[\d.]+/g).slice(0,3).map(Number).map(channel=>{const c=channel/255;return c<=.04045?c/12.92:((c+.055)/1.055)**2.4;});return values[0]*.2126+values[1]*.7152+values[2]*.0722;};
const contrast=(a,b)=>{const first=luminance(a),second=luminance(b);return (Math.max(first,second)+.05)/(Math.min(first,second)+.05);};
(async()=>{
 const output=await fs.mkdtemp(path.join(os.tmpdir(),'ninja-skin-motion-'));
 const index=await fs.readFile(path.join(repo,'notification-ninja/index.html'),'utf8');
 const css=[...new Set([...index.matchAll(/<link[^>]+rel="stylesheet"[^>]+href="\.\/([^"]+)"/g)].map(match=>match[1]).concat('skin-motion.css'))];
 const fixture=`<!doctype html><html lang="de"><head><base href="/notification-ninja/"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">${css.map(file=>`<link rel="stylesheet" href="/notification-ninja/${file}">`).join('')}<style>body{display:block;min-width:0;margin:0;padding:16px;background:var(--iv-bg,#fff4df)}#fixture{max-width:1180px;margin:auto}.dressing-room{width:100%}*{box-sizing:border-box}</style></head><body><main id="fixture"></main><script type="module">
 import {createDressingRoom} from '/notification-ninja/src/dressing-room.js';
 import {setLanguage,getMissingTranslations} from '/notification-ninja/src/i18n.js';
 const profile=Object.freeze({coins:57,selectedSkin:'mint',unlockedSkins:Object.freeze(['default','mint']),stats:Object.freeze({correct:62}),totalRuns:2});
 window.mountSkinFixture=({language,theme,calm})=>{window.skinFixture?.destroy();setLanguage(language);document.documentElement.lang=language;document.documentElement.dataset.ninjaTheme=theme;document.body.classList.toggle('calm-view',calm);window.skinFixture=createDressingRoom({container:document.getElementById('fixture'),profile,calmEffects:calm}).show();return window.skinFixture.getState();};
 window.skinFixtureMissing=getMissingTranslations;window.skinFixtureProfile=profile;
 </script></body></html>`;
 const server=http.createServer(async(req,res)=>{
   try{const pathname=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname);if(pathname==='/__skin_fixture__'){res.writeHead(200,{'Content-Type':'text/html'}).end(fixture);return;}
     const file=path.resolve(repo,'.'+pathname);if(!file.startsWith(repo+path.sep)){res.writeHead(403).end();return;}
     const data=await fs.readFile(file);res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream'}).end(data);
   }catch{res.writeHead(404).end();}
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const origin=`http://127.0.0.1:${server.address().port}`,browser=await chromium.launch({executablePath:process.env.NINJA_CHROMIUM||process.env.CHROMIUM_PATH||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined),headless:true,args:['--no-sandbox']});
 const results=[],errors=[];
 try{
   for(const width of [320,1280]){
     const context=await browser.newContext({viewport:{width,height:900}}),page=await context.newPage();
     await context.route('**/*',route=>route.request().url().startsWith(origin+'/')?route.continue():route.abort());
     page.on('pageerror',error=>errors.push(String(error)));await page.goto(origin+'/__skin_fixture__');await page.waitForFunction(()=>typeof window.mountSkinFixture==='function');
     for(const language of ['de','en'])for(const theme of ['relaxed','dark','noir'])for(const calm of [false,true]){
       await page.emulateMedia({reducedMotion:calm?'reduce':'no-preference'});
       await page.evaluate(options=>window.mountSkinFixture(options),{language,theme,calm});
       await page.waitForFunction(()=>window.skinFixture.getState().renderer?.backgroundArt==='illustrated-dojo');
       const profileBefore=await page.evaluate(()=>JSON.stringify(window.skinFixtureProfile));
       const ids=await page.locator('[data-dressing-skin]').evaluateAll(nodes=>nodes.map(node=>node.dataset.dressingSkin));assert.equal(ids.length,12);
       for(const id of ids){await page.locator(`[data-dressing-skin="${id}"]`).click();await page.waitForFunction(expected=>window.skinFixture.getState().renderer.playerSkin===expected,id);const state=await page.evaluate(()=>window.skinFixture.getState());assert.equal(state.presentation.id,id);assert.equal(state.renderer.calmEffects,calm);assert.equal(state.animationRunning,!calm);}
       await page.locator('[data-dressing-skin="focus-fox"]').click();
       const snapshot=await page.evaluate(()=>({overflow:document.documentElement.scrollWidth>innerWidth,missing:window.skinFixtureMissing(),profile:JSON.stringify(window.skinFixtureProfile),poses:[...document.querySelectorAll('[data-skin-pose]')].map(node=>node.dataset.skinPose),motion:[...document.querySelectorAll('.player-avatar-body')].map(node=>getComputedStyle(node).animationName),statusColor:getComputedStyle(document.querySelector('.dressing-room-status>strong')).color,statusBackground:getComputedStyle(document.querySelector('.dressing-room-status')).backgroundColor,smallButtons:[...document.querySelectorAll('.dressing-room button')].map(node=>({w:node.getBoundingClientRect().width,h:node.getBoundingClientRect().height})).filter(size=>size.w<44||size.h<44),state:window.skinFixture.getState()}));
       assert.equal(snapshot.overflow,false,`No horizontal scroll: ${width} ${language} ${theme}`);assert.deepEqual(snapshot.missing,[]);assert.equal(snapshot.profile,profileBefore);assert.deepEqual(snapshot.smallButtons,[]);assert.equal(new Set(snapshot.poses).size,12);if(calm)assert(snapshot.motion.every(name=>name==='none'));
       const statusContrast=contrast(snapshot.statusColor,snapshot.statusBackground);assert(statusContrast>=4.5,`Readable status: ${width} ${language} ${theme} (${statusContrast})`);
       const row={width,language,theme,calm,skins:ids.length,animationRunning:snapshot.state.animationRunning,profileUnchanged:true,horizontalOverflow:false,statusContrast};results.push(row);
       if((width===320&&language==='de'&&theme==='relaxed'&&!calm)||(width===1280&&language==='en'&&theme==='dark'&&!calm)||(width===320&&language==='en'&&theme==='noir'&&calm)){
         const file=`wardrobe-${width}-${language}-${theme}-${calm?'calm':'motion'}.png`;await page.screenshot({path:path.join(output,file),fullPage:true});row.screenshot=file;
       }
     }
     await context.close();
   }
   assert.deepEqual(errors,[]);await fs.writeFile(path.join(output,'results.json'),JSON.stringify({fixtureOnly:true,physicalDeviceTest:false,teenageParticipants:0,states:results.length,renderedOutfits:results.reduce((sum,row)=>sum+row.skins,0),errors,results},null,2));
   console.log(JSON.stringify({ok:true,states:results.length,renderedOutfits:results.reduce((sum,row)=>sum+row.skins,0),output}));
 }finally{await browser.close();await new Promise(resolve=>server.close(resolve));}
})().catch(error=>{console.error(error);process.exitCode=1;});
