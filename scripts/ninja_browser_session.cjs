// General browser suites choose time through the same visible control as a player.
// Dedicated session-budget tests deliberately do not use this helper.
async function chooseSessionBudget(page,{minutes=30}={}){
 const dialog=page.locator('[data-session-budget-dialog]');
 if(!await dialog.count()||!await dialog.isVisible())return false;
 const choice=dialog.locator('[data-session-budget-minutes="'+minutes+'"]');
 const touch=await page.evaluate(()=>navigator.maxTouchPoints>0);
 if(touch)await choice.tap();else await choice.click();
 await dialog.waitFor({state:'hidden'});
 await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
 return true;
}
module.exports={chooseSessionBudget};
