/* Isolated native-browser component check. This is not a physical-device or teen test. */
const {chromium}=require('playwright');
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
const moduleSource=fs.readFileSync(path.join(root,'notification-ninja/src/nim-coach.js'),'utf8');
const css=fs.readFileSync(path.join(root,'notification-ninja/nim-coach.css'),'utf8');

(async()=>{
  const browser=await chromium.launch({executablePath:process.env.NINJA_CHROMIUM||process.env.CHROMIUM_PATH||(fs.existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined),headless:true,args:['--no-sandbox']});
  let cases=0,minContrast=Infinity;
  try{
    for(const viewport of [{width:320,height:640},{width:768,height:1024},{width:1440,height:900},{width:720,height:360}]){
      const page=await browser.newPage({viewport,reducedMotion:'reduce'});
      await page.route('http://nim-coach.test/**',route=>{
        if(route.request().url().endsWith('/coach.js'))return route.fulfill({contentType:'text/javascript',body:moduleSource+'\nwindow.coachAPI={createNimCoachView,getNimCoachLine};'});
        return route.fulfill({contentType:'text/html',body:`<!doctype html><html data-ninja-theme="relaxed"><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body{margin:0;width:100%;height:100%;background:#fff4df}#target{position:fixed;inset:0;width:100%;height:100%;border:0;background:transparent;color:transparent}${css}</style></head><body><button id="target" aria-label="Game target">Play</button><div id="coach"></div><script type="module" src="/coach.js"></script></body></html>`});
      });
      await page.goto('http://nim-coach.test/');await page.waitForFunction(()=>window.coachAPI);
      for(const language of ['de','en'])for(const theme of ['relaxed','dark','noir']){
        const result=await page.evaluate(({language,theme})=>{
          window.component?.destroy();window.lang=language;document.documentElement.dataset.ninjaTheme=theme;
          let expire;window.component=window.coachAPI.createNimCoachView({container:document.getElementById('coach'),getLanguage:()=>window.lang,setTimer:fn=>(expire=fn,1),clearTimer:()=>{}});
          document.getElementById('target').focus();
          window.component.show(window.coachAPI.getNimCoachLine('world-study',{language}));
          const node=document.querySelector('.nim-coach'),rect=node.getBoundingClientRect(),style=getComputedStyle(node);
          const rgb=value=>value.match(/[\d.]+/g).slice(0,3).map(Number),luminance=rgb=>rgb.map(v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4;}).reduce((sum,v,i)=>sum+v*[.2126,.7152,.0722][i],0),a=luminance(rgb(style.color)),b=luminance(rgb(style.backgroundColor));
          const result={text:node.textContent,lang:node.lang,visible:!node.hidden,role:node.getAttribute('role'),live:node.getAttribute('aria-live'),focus:document.activeElement.id,left:rect.left,right:rect.right,top:rect.top,bottom:rect.bottom,contrast:(Math.max(a,b)+.05)/(Math.min(a,b)+.05),center:{x:rect.x+rect.width/2,y:rect.y+rect.height/2},wide:document.documentElement.scrollWidth>innerWidth};
          window.lang=language==='en'?'de':'en';window.component.setLanguage();result.changedLang=node.lang;
          window.expireCoach=expire;return result;
        },{language,theme});
        assert(result.visible);assert.equal(result.lang,language);assert.equal(result.role,'status');assert.equal(result.live,'polite');assert.equal(result.focus,'target');
        assert.equal(result.changedLang,language==='en'?'de':'en');assert(result.left>=0&&result.right<=viewport.width&&result.top>=0&&result.bottom<=viewport.height);assert(!result.wide);assert(result.contrast>=4.5);
        await page.evaluate(()=>{window.clicks=0;document.getElementById('target').onclick=()=>window.clicks++;});
        await page.mouse.click(result.center.x,result.center.y);assert.equal(await page.evaluate(()=>window.clicks),1);
        assert.equal(await page.evaluate(()=>{window.expireCoach();return window.component.getState().visible;}),false);
        minContrast=Math.min(minContrast,result.contrast);cases++;
      }
      await page.close();
    }
    process.stdout.write(JSON.stringify({kind:'isolated-browser-component',cases,minimumTextContrast:Number(minContrast.toFixed(3)),physicalDevicesTested:false,teenParticipantsTested:0})+'\n');
  }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
