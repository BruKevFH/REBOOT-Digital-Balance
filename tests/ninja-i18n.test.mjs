import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {getPreferences,normalizePreferences,updatePreferences,onPreferencesChange,PREFERENCES_KEY} from '../notification-ninja/src/preferences.js';
import {tr,translateForLanguage,setLanguage,getLanguage,getLocale,getMissingTranslations} from '../notification-ninja/src/i18n.js';
import {CONTENT} from '../notification-ninja/src/game.js';
import {SKILLS,ACHIEVEMENTS} from '../notification-ninja/src/progression.js';

const store=()=>{const values=new Map();return {values,getItem:key=>values.get(key)??null,setItem:(key,value)=>values.set(key,value)};};

test('device preferences retain only safe display and audio fields, without touching a player save',()=>{
  const storage=store();storage.setItem('notification-ninja:save:v1','original-player');
  updatePreferences({language:'en',calmEffects:true,username:'Private Name',email:'not-saved'}, {storage});
  assert.deepEqual(getPreferences(storage),{language:'en',calmEffects:true,musicVolume:.4,effectsVolume:.5,muted:false,screenShake:true});
  assert.equal(storage.getItem('notification-ninja:save:v1'),'original-player');
  assert.deepEqual(JSON.parse(storage.getItem(PREFERENCES_KEY)),{language:'en',calmEffects:true,musicVolume:.4,effectsVolume:.5,muted:false,screenShake:true});
});

test('unknown languages and malformed preference data are bounded to supported values',()=>{
  assert.equal(normalizePreferences({language:'fr',calmEffects:true}).language,'de');
  const storage=store();storage.setItem(PREFERENCES_KEY,'not JSON');assert.equal(getPreferences(storage).language,'de');
  updatePreferences({language:'en',calmEffects:false},{storage});
  updatePreferences({language:'invalid',calmEffects:'yes'},{storage});assert.deepEqual(getPreferences(storage),{language:'en',calmEffects:false,musicVolume:.4,effectsVolume:.5,muted:false,screenShake:true});
});

test('unchanged normalized preferences neither write storage nor notify subscribers',()=>{
  const storage=store(),changes=[];let writes=0;
  const write=storage.setItem;storage.setItem=(key,value)=>{writes++;write(key,value);};
  const stop=onPreferencesChange(value=>changes.push(value));
  try{
    updatePreferences({language:'en',musicVolume:1},{storage});
    assert.equal(writes,1);assert.equal(changes.length,1);
    const same=updatePreferences({language:'en',musicVolume:2,coins:900},{storage});
    updatePreferences({language:'invalid',screenShake:'yes'},{storage});
    assert.equal(writes,1);assert.equal(changes.length,1);
    same.language='de';assert.equal(getPreferences(storage).language,'en');
    updatePreferences({effectsVolume:.2},{storage});
    assert.equal(writes,2);assert.equal(changes.length,2);
  }finally{stop();}
});

test('an unchanged patch still migrates an old stored shape without notifying listeners',()=>{
  const storage=store(),changes=[];storage.setItem(PREFERENCES_KEY,JSON.stringify({language:'en',calmEffects:false,username:'Discard me'}));
  const stop=onPreferencesChange(value=>changes.push(value));
  try{
    const result=updatePreferences({language:'en'},{storage});
    assert.deepEqual(JSON.parse(storage.getItem(PREFERENCES_KEY)),result);
    assert.equal('username'in JSON.parse(storage.getItem(PREFERENCES_KEY)),false);
    assert.deepEqual(changes,[]);
  }finally{stop();}
});

test('blocked storage still allows a calm English session without losing the preference immediately',()=>{
  const storage={getItem:()=>null,setItem:()=>{throw new Error('quota');}};
  assert.doesNotThrow(()=>updatePreferences({language:'en',calmEffects:true,musicVolume:.4,effectsVolume:.5,muted:false,screenShake:true},{storage}));
  assert.deepEqual(getPreferences(storage),{language:'en',calmEffects:true,musicVolume:.4,effectsVolume:.5,muted:false,screenShake:true});
});

test('language changes are explicit and invalid values cannot replace an active language',()=>{
  assert.equal(setLanguage('en'),true);assert.equal(getLanguage(),'en');assert.equal(getLocale(),'en-GB');
  assert.equal(setLanguage('fr'),false);assert.equal(getLanguage(),'en');
  setLanguage('de');assert.equal(getLocale(),'de-DE');
});

test('German is preserved verbatim, including numbers, punctuation and whitespace',()=>{
  setLanguage('de');for(const source of ['  Lernen  ','+14 Münzen','Neuer Ninja-Rang: Schatten-Ninja!','Ninja_42','  '])assert.equal(tr(source),source);
});

test('English covers gameplay decisions, contextual objects, skill names and achievement descriptions',()=>{
  setLanguage('en');assert.equal(tr('Lernen'),'Study');assert.equal(tr('Zurück'),'Back');
  for(const id of ['homework','gaming-invite','quiet','autoplay']){
    const item=CONTENT.find(value=>value.id===id);assert.notEqual(tr(item.label),item.label);assert.notEqual(tr(item.text),item.text);
  }
  for(const skill of SKILLS)assert.notEqual(tr(skill.description),skill.description);
  for(const achievement of ACHIEVEMENTS)assert.notEqual(tr(achievement.description),achievement.description);
  setLanguage('de');
});

test('English preserves unsupported literal text and never interprets markup or player names as HTML',()=>{
  setLanguage('en');for(const source of ['Player_42','<img src=x onerror=alert(1)>','https://example.test/','123456'])assert.equal(tr(source),source);
  setLanguage('de');
});

test('a language switch reverses authored labels without changing the source objects',()=>{
  const item=CONTENT.find(value=>value.id==='autoplay'),before=JSON.stringify(item);
  setLanguage('en');const english=tr(item.text);assert.notEqual(english,item.text);
  setLanguage('de');assert.equal(tr(item.text),item.text);assert.equal(JSON.stringify(item),before);
});

test('English explains expired, unverified and oversized account runs without losing the no-reward warning',()=>{
  setLanguage('en');
  for(const [source,expected]of [
    ['Dieser Run bleibt eine ungewertete Übung.','This run stays an unranked practice round.'],
    ['Das Prüfprotokoll ist voll. Dein Kontoguthaben bleibt unverändert.','The verification log is full. Your account balance stays unchanged.'],
    ['Als Übung abschließen · ohne Kontobelohnung','Finish as practice · no account reward'],
    ['Fortschritt aktualisieren','Refresh progress'],
    ['Neue Wochenaufgaben beginnen montags nach UTC.','New weekly tasks start on Mondays in UTC.']
  ])assert.equal(tr(source),expected);
  setLanguage('de');
});


test('English gaming briefings use the authored duration for every campaign and ordinary window',()=>{
  setLanguage('en');
  for(const seconds of [30,35,40,45,50,60,90])assert.equal(tr(`Dein Zeitfenster: ${seconds} Sekunden. Am Ende entscheidest du, ob du bewusst aufhörst.`),`Your time window: ${seconds} seconds. At the end, you decide whether to stop deliberately.`);
  setLanguage('de');
});


test('English account feedback covers network throttling, wallet rejection and failed replay validation',()=>{
  setLanguage('en');
  for(const source of ['Dafür fehlen Münzen.','Zu viele Anfragen. Bitte versuche es später erneut.','Diese Runde ist abgelaufen. Dein lokales Übungsergebnis bleibt erhalten.','Dieses Ergebnis konnte nicht geprüft werden.','Der Dienst konnte die Anfrage gerade nicht bearbeiten. Bitte versuche es erneut.'])assert.notEqual(tr(source),source);
  setLanguage('de');
});


test('career mission labels, rewards and record links translate with their authored titles',()=>{
  setLanguage('en');
  assert.equal(tr('Zuerst abschließen: Ein klarer Anfang'),'Complete first: A clear beginning');
  assert.equal(tr('Zuerst abschließen: Ein klarer Anfang · Deine ruhige Serie'),'Complete first: A clear beginning · Your calm streak');
  assert.equal(tr('Mission 3: Platz für Wichtiges, Gesperrt'),'Mission 3: Room for what matters, Locked');
  assert.equal(tr('Details zu Mission Deine ruhige Serie ansehen'),'View details for mission Your calm streak');
  assert.equal(tr('✦ +3 Münzen'),'✦ +3 coins');
  assert.equal(tr('✦ Wähle ein leuchtendes Level.'),'✦ Choose a glowing level.');
  assert.equal(tr('Meine Rekorde ansehen →'),'View my records →');
  setLanguage('de');
});

test('career chapter and bonus counters translate complete and already mixed labels without changing numbers',()=>{
  setLanguage('en');
  for(const [source,expected]of [
    ['✦ Zusatzmissionen · 0 / 5','✦ Bonus missions · 0 / 5'],
    ['✦ Zusatzmissionen · 4 / 5','✦ Bonus missions · 4 / 5'],
    ['WELT 01 · Valley of Focus','WORLD 01 · Valley of Focus'],
    ['WELT 02 · Tal des Fokus','WORLD 02 · Valley of Focus'],
    ['WELT 3','WORLD 3']
  ])assert.equal(tr(source),expected);
  setLanguage('de');
  assert.equal(tr('✦ Zusatzmissionen · 4 / 5'),'✦ Zusatzmissionen · 4 / 5');
  assert.equal(tr('WELT 01 · Tal des Fokus'),'WELT 01 · Tal des Fokus');
});

test('English translates MFA recovery placeholders, one-time-code instructions and server feedback',()=>{
  setLanguage('en');
  for(const [source,expected]of [
    ['6 Ziffern oder Wiederherstellungscode','6 digits or recovery code'],
    ['Diese zehn Codes werden nur einmal angezeigt.','These ten codes are shown only once.'],
    ['Bewahre sie getrennt vom Passwort an einem sicheren Ort auf. Jeder Code funktioniert nur einmal.','Keep them somewhere safe, separate from your password. Each code works only once.'],
    ['Ich habe die Codes sicher und privat gespeichert.','I have saved the codes somewhere safe and private.'],
    ['✓ MFA-Anmeldung bestätigt.','✓ MFA sign-in confirmed.'],
    ['Authenticator-Code ungültig.','Invalid authenticator code.'],
    ['MFA-Code ungültig oder abgelaufen.','MFA code invalid or expired.'],
    ['Einrichtung abgelaufen. Bitte erneut beginnen.','Setup expired. Please start again.']
  ])assert.equal(tr(source),expected);
  setLanguage('de');
});

test('translation coverage records an untranslated German part even when another part was translated',()=>{
  setLanguage('de');setLanguage('en');
  const unknown='Weitere Zusatzmissionen sind noch nicht bereit.';
  assert.equal(tr(`Münzen · ${unknown}`),`Coins · ${unknown}`);
  assert(getMissingTranslations().includes(unknown),'The untranslated part must not disappear behind the translated prefix');
  assert.equal(tr('Coins · Next step'),'Coins · Next step');
  assert(!getMissingTranslations().includes('Next step'),'Ordinary English is not missing German copy');
  setLanguage('de');setLanguage('en');
  assert.equal(tr('WELT 01 · Valley of Focus'),'WORLD 01 · Valley of Focus');
  assert.equal(tr('✦ Zusatzmissionen · 0 / 5'),'✦ Bonus missions · 0 / 5');
  assert.deepEqual(getMissingTranslations(),[]);
  setLanguage('de');
});

test('help describes the current bazaar offers and next-round effects in both languages',()=>{
  const source=readFileSync(new URL('../notification-ninja/src/main.js',import.meta.url),'utf8');
  const help=source.slice(source.indexOf('function help(){'),source.indexOf('function help(){')+5000);
  const bazaarCopy=help.match(/<div class="insight-card">([^<]+)<\/div>/)?.[1];
  const nextRoundCopy=help.match(/<kbd>M<\/kbd> ([^<]+)<\/p>/)?.[1];
  assert(bazaarCopy?.includes('Spielwelten, Ninja-Looks und Fähigkeiten'));
  assert(nextRoundCopy?.includes('Ninja-Looks gelten ab der nächsten neuen Runde'));
  assert(!bazaarCopy.includes('Hintergründe'));
  assert(!nextRoundCopy.includes('Hintergründe'));
  setLanguage('en');
  assert.match(tr(bazaarCopy),/Earn coins for game worlds, ninja looks and abilities\./);
  assert.match(tr(bazaarCopy),/previews and unlock requirements/);
  assert.equal(tr(nextRoundCopy),'Music. Abilities, your selected Super and ninja looks apply from the next new round.');
  setLanguage('de');
  assert.equal(tr(bazaarCopy),bazaarCopy);
  assert.equal(tr(nextRoundCopy),nextRoundCopy);
});

test('account save indicators translate confirmed and pending progress without hiding unknown parts',()=>{
  setLanguage('de');setLanguage('en');
  for(const [source,expected]of [
    ['Konto · bestätigter Fortschritt','Account · verified progress'],
    ['Konto · Run wird am Ende geprüft','Account · run verification at the end'],
    ['Online-Konto · bestätigter Fortschritt','Online account · verified progress'],
    ['Speicherung blockiert · Sitzung spielbar','Saving blocked · this session is still playable'],
    ['Lokal gespeichert','Saved on this device']
  ])assert.equal(tr(source),expected);
  assert.deepEqual(getMissingTranslations(),[]);
  const unknown='Dieser Fortschritt braucht eine unbekannte Prüfung.';
  assert.equal(tr(`Konto · ${unknown}`),`Account · ${unknown}`);
  assert(getMissingTranslations().includes(unknown),'A translated account prefix must not suppress a genuine missing status');
  setLanguage('de');
  assert.equal(tr('Konto · bestätigter Fortschritt'),'Konto · bestätigter Fortschritt');
  assert.equal(tr('Konto · Run wird am Ende geprüft'),'Konto · Run wird am Ende geprüft');
});


test('career chapter counters and navigation labels translate at every completion count',()=>{
  setLanguage('en');
  for(const count of [0,3,6]){
    assert.equal(tr(`${count} von 6 Missionen`),`${count} of 6 missions`);
    assert.equal(tr(`${count}/6 Missionen`),`${count} / 6 missions`);
    assert.equal(tr(`Lern-Dojo, ${count} von 6 Missionen geschafft`),`Study Dojo, ${count} of 6 missions completed`);
  }
  assert.equal(tr('Missionspfad Lern-Dojo'),'Mission path: Study Dojo');
  setLanguage('de');assert.equal(tr('3 von 6 Missionen'),'3 von 6 Missionen');
});


test('the separate static game description translates when English is selected',()=>{
  setLanguage('en');
  assert.equal(tr('Dein persönliches Notification-Ninja-Dojo: Spiele als Gast oder mit deinem Konto.'),'Your personal Notification Ninja dojo: play as a guest or with your account.');
  setLanguage('de');
});

// Layout may prepare another locale without changing a player's language.
test('intrinsic bilingual layout translation never changes preferences or active language',()=>{
 setLanguage('de');const before=getLanguage();
 assert.equal(translateForLanguage('Konto erstellen','en'),'Create account');
 assert.equal(translateForLanguage('Konto erstellen','de'),'Konto erstellen');
 assert.equal(getLanguage(),before);assert.equal(tr('Konto erstellen'),'Konto erstellen');
 setLanguage('en');assert.equal(translateForLanguage('Konto erstellen','de'),'Konto erstellen');assert.equal(getLanguage(),'en');setLanguage('de');
});
