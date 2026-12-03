// Standalone browser check: node tests/ninja-i18n-browser.cjs
// Serves current ESM sources on an ephemeral loopback port; no build or account service is needed.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const http=require('node:http');
const path=require('node:path');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..'),sourceRoot=path.join(root,'notification-ninja/src');
const helpSource=fs.readFileSync(path.join(sourceRoot,'main.js'),'utf8').split('function help(){')[1];
const bazaarHelp=helpSource.match(/<div class="insight-card">([^<]+)<\/div>/)?.[1];
const nextRoundHelp=helpSource.match(/<kbd>M<\/kbd> ([^<]+)<\/p>/)?.[1];
assert(bazaarHelp&&nextRoundHelp,'The actual help copy must be present');
const html=`<!doctype html><html lang="de"><head><meta charset="utf-8"><title>Language component acceptance</title></head><body>
<button id="english" translate="no">English</button><button id="german" translate="no">Deutsch</button>
<p id="bonus">✦ Zusatzmissionen · 0 / 5</p><p id="world">WELT 01 · Tal des Fokus</p><p id="mixed-world">WELT 02 · Valley of Focus</p>
<p id="save-status">Konto · bestätigter Fortschritt</p>
<label for="mfa">MFA-Code</label><input id="mfa" placeholder="6 Ziffern oder Wiederherstellungscode" aria-description="Authenticator-Code ungültig.">
<strong id="backup-warning">Diese zehn Codes werden nur einmal angezeigt.</strong>
<p id="backup-advice">Bewahre sie getrennt vom Passwort an einem sicheren Ort auf. Jeder Code funktioniert nur einmal.</p>
<label id="backup-consent">Ich habe die Codes sicher und privat gespeichert.</label>
<p id="bazaar-help">${bazaarHelp}</p><p id="round-help"><kbd>M</kbd> ${nextRoundHelp}</p>
<span id="player" data-user-text>WELT 01 · Ninjälino</span><input id="player-input" value="WELT 01 · Ninjälino">
<textarea id="private-literal" translate="no">synthetic-code-only</textarea><div id="dynamic"></div>
<button id="theme-cycle" data-theme-cycle aria-label="Design wechseln: Relaxed. Nächstes Design" title="Design: Relaxed · wechseln"><span data-theme-label>Relaxed</span></button>
<div id="theme-choices"><button data-ninja-theme="relaxed">Relaxed</button><button data-ninja-theme="dark">Dark</button><button data-ninja-theme="noir">Noir</button></div>
<div translate="no"><span id="no-translate" title="Zurück">Zurück</span></div>
<code id="code-literal">Zurück</code><pre id="pre-literal">Zurück</pre><span class="profile-name">Münzen</span><span class="rank-player">Zurück</span>
<span id="player-name-label">Zurück</span><span id="landing-player-name">Zurück</span><textarea id="textarea-literal">Zurück</textarea>
<style id="style-literal">/* Zurück */</style><script id="script-literal" type="application/json">{"label":"Zurück"}</script><noscript id="noscript-literal">Zurück</noscript>
<script type="module">
import {setLanguage,observeTranslations,localizeDOM,setLocalizedText,setLocalizedAttribute,getMissingTranslations} from '/src/i18n.js';
import {applyTheme,setTheme} from '/src/display-theme.js';
const untouched=JSON.stringify({coins:37,unlockedSkills:['focus-root']});
localStorage.setItem('notification-ninja:save:v1',untouched);
observeTranslations(document);
applyTheme();
document.querySelector('#english').onclick=()=>setLanguage('en');
document.querySelector('#german').onclick=()=>setLanguage('de');
window.languageAcceptance={setLanguage,localizeDOM,setLocalizedText,setLocalizedAttribute,applyTheme,setTheme,getMissingTranslations,untouched};
</script></body></html>`;

async function run(){
 const server=http.createServer((request,response)=>{
  if(request.method!=='GET'){response.writeHead(405);return response.end();}
  const pathname=new URL(request.url,'http://localhost').pathname;
  if(pathname==='/'){response.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});return response.end(html);}
  const file=path.resolve(sourceRoot,pathname.slice('/src/'.length));
  if(!pathname.startsWith('/src/')||!file.startsWith(sourceRoot+path.sep)||!file.endsWith('.js')){response.writeHead(404);return response.end();}
  try{response.writeHead(200,{'Content-Type':'text/javascript; charset=utf-8'});response.end(fs.readFileSync(file));}catch{response.writeHead(404);response.end();}
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 let browser;
 const errors=[],report={kind:'Current-source native DOM translation acceptance; isolated loopback only',checks:[],errors};
 try{
  browser=await chromium.launch({executablePath:process.env.NINJA_CHROMIUM||(fs.existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined),headless:true,args:['--no-sandbox']});
  const page=await browser.newPage({viewport:{width:844,height:390}});
  page.on('pageerror',error=>errors.push(error.message));
  await page.goto(`http://127.0.0.1:${server.address().port}/`);
  await page.waitForFunction(()=>Boolean(window.languageAcceptance));
  await page.locator('#english').click();
  assert.equal(await page.locator('html').getAttribute('lang'),'en');
  assert.equal(await page.locator('#bonus').innerText(),'✦ Bonus missions · 0 / 5');
  assert.equal(await page.locator('#world').innerText(),'WORLD 01 · Valley of Focus');
  assert.equal(await page.locator('#mixed-world').innerText(),'WORLD 02 · Valley of Focus');
  assert.equal(await page.locator('#save-status').innerText(),'Account · verified progress');
  assert.equal(await page.locator('#mfa').getAttribute('placeholder'),'6 digits or recovery code');
  assert.equal(await page.locator('#mfa').getAttribute('aria-description'),'Invalid authenticator code.');
  assert.equal(await page.locator('#backup-warning').innerText(),'These ten codes are shown only once.');
  assert.match(await page.locator('#backup-advice').innerText(),/separate from your password/);
  assert.equal(await page.locator('#backup-consent').innerText(),'I have saved the codes somewhere safe and private.');
  assert.match(await page.locator('#bazaar-help').innerText(),/game worlds, ninja looks and abilities/);
  assert.match(await page.locator('#round-help').innerText(),/ninja looks apply from the next new round/);
  assert.deepEqual(await page.evaluate(()=>window.languageAcceptance.getMissingTranslations()),[]);
  report.checks.push('career_counter_and_mixed_chapter_labels','mfa_placeholder_aria_and_backup_instructions','actual_help_offers_and_next_round_copy');

  await page.evaluate(()=>{document.querySelector('#dynamic').innerHTML='<span id="later">✦ Zusatzmissionen · 4 / 5</span><input id="later-mfa" placeholder="6 Ziffern oder Wiederherstellungscode">';});
  await page.waitForFunction(()=>document.querySelector('#later')?.textContent==='✦ Bonus missions · 4 / 5');
  assert.equal(await page.locator('#later-mfa').getAttribute('placeholder'),'6 digits or recovery code');
  await page.locator('#german').click();
  assert.equal(await page.locator('#bonus').innerText(),'✦ Zusatzmissionen · 0 / 5');
  assert.equal(await page.locator('#world').innerText(),'WELT 01 · Tal des Fokus');
  assert.equal(await page.locator('#mfa').getAttribute('placeholder'),'6 Ziffern oder Wiederherstellungscode');
  assert.equal(await page.locator('#mfa').getAttribute('aria-description'),'Authenticator-Code ungültig.');
  assert.equal(await page.locator('#backup-consent').innerText(),'Ich habe die Codes sicher und privat gespeichert.');
  assert.equal(await page.locator('#later').innerText(),'✦ Zusatzmissionen · 4 / 5');
  await page.locator('#english').click();
  assert.equal(await page.locator('#later').innerText(),'✦ Bonus missions · 4 / 5');
  report.checks.push('dynamic_nodes_and_attributes_observed','english_german_english_switch_reversible');

  // Existing translated elements can acquire new authored attributes or text.
  // Neither operation may be mistaken for an earlier translation's own write.
  await page.evaluate(()=>{
   const label=document.querySelector('#later');
   label.firstChild.nodeValue='Zurück';
   label.setAttribute('aria-label','Münzen');
   label.setAttribute('title','Lernen');
   document.querySelector('meta[name="description"]')?.remove();
   const description=document.createElement('meta');description.name='description';description.content='Lernen';document.head.append(description);
  });
  await page.waitForFunction(()=>document.querySelector('#later')?.textContent==='Back');
  assert.equal(await page.locator('#later').getAttribute('aria-label'),'Coins');
  assert.equal(await page.locator('#later').getAttribute('title'),'Study');
  assert.equal(await page.locator('meta[name="description"]').getAttribute('content'),'Study');
  await page.evaluate(()=>{
   const label=document.querySelector('#later');label.removeAttribute('title');
   document.querySelector('meta[name="description"]').content='Zurück';
  });
  await page.waitForFunction(()=>document.querySelector('meta[name="description"]').content==='Back');
  await page.evaluate(()=>document.querySelector('#later').setAttribute('title','Münzen'));
  await page.waitForFunction(()=>document.querySelector('#later').title==='Coins');
  await page.locator('#german').click();
  assert.equal(await page.locator('#later').innerText(),'Zurück');
  assert.equal(await page.locator('#later').getAttribute('aria-label'),'Münzen');
  assert.equal(await page.locator('#later').getAttribute('title'),'Münzen');
  assert.equal(await page.locator('meta[name="description"]').getAttribute('content'),'Zurück');
  await page.locator('#english').click();
  report.checks.push('external_text_replacement_new_removed_and_changed_attributes_reversible','dynamic_meta_description_observed');

  // Count actual tree walks: translation writes must not schedule another pass,
  // and nested additions in one batch must be traversed only from their root.
  const traversal=await page.evaluate(async()=>{
   const original=document.createTreeWalker;let walks=0;
   document.createTreeWalker=function(...args){walks++;return original.apply(this,args);};
   const settle=()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
   try{
    window.languageAcceptance.setLanguage('de');await settle();const languageWalks=walks;walks=0;
    window.languageAcceptance.setLanguage('en');await settle();const reverseWalks=walks;walks=0;
    const ancestor=document.createElement('section'),child=document.createElement('div');
    document.querySelector('#dynamic').append(ancestor);ancestor.append(child);child.innerHTML='<span id="nested-label" title="Zurück">Lernen</span>';
    await settle();const nestedWalks=walks;walks=0;
    document.querySelector('#nested-label').setAttribute('title','Münzen');await settle();
    return {languageWalks,reverseWalks,nestedWalks,attributeWalks:walks};
   }finally{document.createTreeWalker=original;}
  });
  assert.deepEqual(traversal,{languageWalks:1,reverseWalks:1,nestedWalks:1,attributeWalks:0});
  report.traversal=traversal;
  report.checks.push('own_translation_writes_do_not_rewalk_dom','nested_pending_roots_deduplicated','attribute_change_does_not_walk_descendants');

  const directCopy=await page.evaluate(()=>{
   const api=window.languageAcceptance,label=document.createElement('span'),literal=document.createElement('span'),user=document.createElement('span');
   label.id='direct-copy';label.textContent='Study';label.title='Back';literal.id='direct-literal';user.dataset.userText='';
   document.querySelector('#dynamic').append(label,literal,user);
   api.setLocalizedText(label,'Lernen');api.setLocalizedAttribute(label,'title','Zurück');
   api.setLocalizedText(literal,'Lernen',{literal:true});api.setLocalizedText(user,'Zurück');
   const textNode=label.firstChild,read=()=>({text:label.textContent,title:label.title,literal:literal.textContent,user:user.textContent,sameNode:label.firstChild===textNode});
   const initialEnglish=read();api.setLanguage('de');const immediateGerman=read();
   api.setLanguage('en');const immediateEnglish=read();
   return {initialEnglish,immediateGerman,immediateEnglish};
  });
  assert.deepEqual(directCopy.initialEnglish,{text:'Study',title:'Back',literal:'Lernen',user:'Zurück',sameNode:true});
  assert.deepEqual(directCopy.immediateGerman,{text:'Lernen',title:'Zurück',literal:'Lernen',user:'Zurück',sameNode:true});
  assert.deepEqual(directCopy.immediateEnglish,directCopy.initialEnglish);
  report.checks.push('initial_english_authored_text_and_attributes_reverse_synchronously','authored_text_keeps_node_identity_and_explicit_literals');

  for(const theme of ['relaxed','dark','noir']){
   await page.evaluate(theme=>window.languageAcceptance.setTheme(theme),theme);
   assert.equal(await page.locator('#theme-cycle').getAttribute('aria-label'),`Change theme: ${theme[0].toUpperCase()+theme.slice(1)}. Next theme`);
   await page.locator('#german').click();
   assert.equal(await page.locator('#theme-cycle').getAttribute('aria-label'),`Design wechseln: ${theme[0].toUpperCase()+theme.slice(1)}. Nächstes Design`);
   await page.locator('#english').click();
  }
  const unchanged=await page.evaluate(async()=>{
   let count=0;const observer=new MutationObserver(records=>count+=records.length);
   observer.observe(document,{subtree:true,childList:true,characterData:true,attributes:true});
   for(let i=0;i<5;i++){window.languageAcceptance.applyTheme();window.languageAcceptance.setLocalizedText(document.querySelector('#direct-copy'),'Lernen');window.languageAcceptance.setLocalizedAttribute(document.querySelector('#direct-copy'),'title','Zurück');window.languageAcceptance.localizeDOM(document);window.languageAcceptance.setLanguage('en');}
   await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));observer.disconnect();return count;
  });
  assert.equal(unchanged,0);report.unchangedMutationRecords=unchanged;
  report.checks.push('all_themes_localize_directly_and_reverse','unchanged_theme_language_and_localization_create_no_mutations');

  await page.evaluate(()=>{document.querySelector('#save-status').textContent='Konto · Run wird am Ende geprüft';});
  await page.waitForFunction(()=>document.querySelector('#save-status')?.textContent==='Account · run verification at the end');
  assert.deepEqual(await page.evaluate(()=>window.languageAcceptance.getMissingTranslations()),[]);
  await page.locator('#german').click();
  assert.equal(await page.locator('#save-status').innerText(),'Konto · Run wird am Ende geprüft');
  await page.locator('#english').click();
  assert.equal(await page.locator('#save-status').innerText(),'Account · run verification at the end');
  report.checks.push('confirmed_and_pending_account_save_status_reversible');

  await page.evaluate(()=>{document.querySelector('#dynamic').textContent='Münzen · Weitere Zusatzmissionen sind noch nicht bereit.';});
  await page.waitForFunction(()=>window.languageAcceptance.getMissingTranslations().includes('Weitere Zusatzmissionen sind noch nicht bereit.'));
  assert.equal(await page.locator('#dynamic').innerText(),'Coins · Weitere Zusatzmissionen sind noch nicht bereit.');
  assert.equal(await page.locator('#player').innerText(),'WELT 01 · Ninjälino');
  assert.equal(await page.locator('#player-input').inputValue(),'WELT 01 · Ninjälino');
  assert.equal(await page.locator('#private-literal').inputValue(),'synthetic-code-only');
  for(const id of ['no-translate','code-literal','pre-literal'])assert.equal(await page.locator('#'+id).innerText(),'Zurück');
  assert.equal(await page.locator('#no-translate').getAttribute('title'),'Zurück');
  assert.equal(await page.locator('.profile-name').innerText(),'Münzen');
  assert.equal(await page.locator('.rank-player').innerText(),'Zurück');
  for(const id of ['player-name-label','landing-player-name','textarea-literal','noscript-literal'])assert.equal(await page.locator('#'+id).textContent(),'Zurück');
  assert.equal(await page.locator('#style-literal').textContent(),'/* Zurück */');
  assert.equal(await page.locator('#script-literal').textContent(),'{"label":"Zurück"}');
  assert.equal(await page.evaluate(()=>localStorage.getItem('notification-ninja:save:v1')),await page.evaluate(()=>window.languageAcceptance.untouched));
  report.checks.push('mixed_label_missing_part_reported','user_names_codes_and_game_save_untouched');
  assert.deepEqual(errors,[]);report.ok=true;
 }finally{
  await browser?.close();await new Promise(resolve=>server.close(resolve));
  const output=path.resolve(process.env.NINJA_TEST_OUTPUT||'/tmp/ninja-i18n-browser');fs.mkdirSync(output,{recursive:true});fs.writeFileSync(path.join(output,'report.json'),JSON.stringify(report,null,2)+'\n');
 }
 console.log(JSON.stringify(report,null,2));
}
run().catch(error=>{console.error(error.stack);process.exitCode=1;});
