// General browser suites choose time through the same visible control as a player.
// Dedicated session-budget tests choose their durations separately.
async function completeNinjaQuickstart(page,{advanceTime}={}){
 const state=()=>page.evaluate(()=>window.__NOTIFICATION_NINJA__?.getSnapshot().experience?.quickstart||null);
 const initial=await state();if(!initial?.active)return false;
 const touch=await page.evaluate(()=>navigator.maxTouchPoints>0);
 for(let moves=0;moves<16;moves++){
  const current=await state();if(!current?.active)return true;
  if(current.finished){
   const finish=page.locator('[data-quickstart-finish]');if(touch)await finish.tap();else await finish.click();
   await page.waitForFunction(()=>!window.__NOTIFICATION_NINJA__.getSnapshot().experience.quickstart?.active);
   return true;
  }
  if(current.blocked||current.paused)throw Error('The three-move lesson cannot run while its time allowance is blocked or paused');
  if(current.phase==='ready'){
   // These are the visible accessible alternatives offered to every player.
   // Each combo card needs a separate accepted cut; no saved/model progress is set.
   const button=page.locator(current.stepId==='keep'?'[data-quickstart-keep]':'[data-quickstart-cut]');
   if(touch)await button.tap();else await button.click();
   continue;
  }
  if(advanceTime){
   await advanceTime(800);
  }else await page.waitForFunction(previous=>{
   const next=window.__NOTIFICATION_NINJA__.getSnapshot().experience.quickstart;
   return !next?.active||next.finished||next.stepId!==previous.stepId||next.phase!==previous.phase;
  },{stepId:current.stepId,phase:current.phase});
 }
 throw Error('The native three-move lesson did not finish through its visible controls');
}
async function chooseSessionBudget(page,{minutes=30}={}){
 const dialog=page.locator('[data-session-budget-dialog]');
 let chosen=false;
 if(await dialog.count()&&await dialog.isVisible()){
  const choice=dialog.locator('[data-session-budget-minutes="'+minutes+'"]');
  const touch=await page.evaluate(()=>navigator.maxTouchPoints>0);
  if(touch)await choice.tap();else await choice.click();
  await dialog.waitFor({state:'hidden'});chosen=true;
 }
 await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
 await page.waitForFunction(()=>window.__NOTIFICATION_NINJA__?.getSnapshot().experience?.quickstartPending!==true);
 const learned=await completeNinjaQuickstart(page);
 return chosen||learned;
}
module.exports={chooseSessionBudget,completeNinjaQuickstart};
