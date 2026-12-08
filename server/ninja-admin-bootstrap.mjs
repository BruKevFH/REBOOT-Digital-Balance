import {prepareNinjaAccount} from './ninja-auth.mjs';
import {createNinjaGameService} from './ninja-game-service.mjs';
import {validateUsername} from '../notification-ninja/src/player.js';
import {ADMIN_TEST_BUDGET,accountAccess} from './ninja-competition.mjs';
import {SKINS} from '../notification-ninja/src/skin-catalog.js';
import {SKILLS,SUPERS,WORLDS} from '../notification-ninja/src/progression.js';

const failure=(code,message)=>Object.assign(new Error(message),{status:409,code});
/** Owner-only setup helper. It is deliberately not an HTTP registration option. */
export async function bootstrapNinjaAdmin({store,game,username,password,recoveryKey,testLoadout=false,now=()=>Date.now()}={}){
  if(!store?.db||typeof store.transaction!=='function')throw new TypeError('Admin setup requires a Ninja store.');
  const name=validateUsername(username);
  if(!name.ok)throw new TypeError('Admin setup requires a valid Ninja name.');
  if(typeof password!=='string'||!password.isWellFormed()||Array.from(password).length<20||Array.from(password).length>128||Buffer.byteLength(password)>512)throw new TypeError('Admin setup requires a password with 20 to 128 characters.');
  if(recoveryKey!==undefined&&(typeof recoveryKey!=='string'||!/^NNR-[A-Za-z0-9_-]{43}$/.test(recoveryKey)))throw new TypeError('Admin setup recovery key is invalid.');
  const key=name.username.normalize('NFKC').toLowerCase();
  async function existingAccount(){
    const existing=await store.db.prepare('SELECT id FROM users WHERE username_key=?').get(key);
    if(!existing)return null;
    const user=await store.getUser(existing.id);
    if(user.role!=='admin')throw failure('ADMIN_NAME_CONFLICT','Dieser Name gehört bereits einem normalen Konto. Es wurde nicht verändert.');
    return {created:false,user:{id:user.id,username:user.username},account:accountAccess(user)};
  }
  const existing=await existingAccount();if(existing)return existing;
  game??=createNinjaGameService(store,{now}); // Creates the same game/ledger schema used by HTTP.
  const prepared=await prepareNinjaAccount({username:name.username,password,recoveryKey,now});
  try{
    return await store.transaction(function*(){
      // One commit owns identity, role and test budget; a crash cannot leave a regular account behind.
      const current=yield store.db.prepare('SELECT id FROM users WHERE username_key=?').get(key);
      if(current){
        const user=yield store.getUser(current.id);
        if(user.role!=='admin')throw failure('ADMIN_NAME_CONFLICT','Dieser Name gehört bereits einem normalen Konto. Es wurde nicht verändert.');
        return {created:false,user:{id:user.id,username:user.username},account:accountAccess(user)};
      }
      const {id,name,passwordHash,recoveryHash,stamp,profile}=prepared;
      if(testLoadout){
        // Explicit owner test inventory, never fabricated gameplay, XP, wins or
        // weekly claims. It is created in the same private role/wallet commit.
        profile.unlockedSkins=SKINS.map(item=>item.id);
        profile.unlockedWorlds=WORLDS.map(item=>item.id);
        profile.unlockedSkills=SKILLS.map(item=>item.id);
      }
      yield store.db.prepare('INSERT INTO users(id,username,username_key,password_hash,recovery_hash,created_at,email,privacy_at) VALUES(?,?,?,?,?,?,NULL,NULL)').run(id,name.username,name.key,passwordHash,recoveryHash,stamp);
      yield store.db.prepare('INSERT INTO profiles(user_id,data,revision,run_sequence) VALUES(?,?,0,0)').run(id,JSON.stringify(profile));
      yield store.db.prepare('INSERT INTO wallets(user_id,balance) VALUES(?,?)').run(id,ADMIN_TEST_BUDGET);
      yield store.db.prepare('INSERT INTO ninja_admin_accounts(user_id,created_at) VALUES(?,?)').run(id,stamp);
      yield store.db.prepare('INSERT INTO ninja_ledger(user_id,reference,kind,delta,balance_after,created_at) VALUES(?,?,?,?,?,?)').run(id,'admin:test-budget:init','admin.test-budget',ADMIN_TEST_BUDGET,ADMIN_TEST_BUDGET,stamp);
      if(testLoadout)yield store.db.prepare('INSERT INTO ninja_ledger(user_id,reference,kind,delta,balance_after,created_at) VALUES(?,?,?,?,?,?)').run(id,'admin:test-loadout:init','admin.test-loadout',0,ADMIN_TEST_BUDGET,stamp);
      return {created:true,user:{id,username:name.username},account:{role:'admin',sandbox:true,unlimitedCoins:true},recoveryKey:prepared.recoveryKey};
    });
  }catch(error){
    // A simultaneous setup or public registration may have won the unique name.
    if(error.code==='23505'||/UNIQUE constraint failed: users\.username_key/.test(error.message||'')){
      const current=await existingAccount();if(current)return current;
    }
    throw error;
  }
}

/** Verify the new owner's real password/role/wallet, without an HTTP backdoor.
 * The short-lived login is revoked even when a later assertion fails. The safe
 * result contains no password, recovery key, username, or session token.
 */
export async function verifyNinjaAdminCredentials({store,auth,userId,username,password,initialBudget=false,expectedTestLoadout=false}={}){
  if(!store?.getProfile||!auth?.login||!auth?.authenticate||!auth?.logout)throw new TypeError('Admin verification requires the existing store and authentication service.');
  let token;
  try{
    const login=await auth.login({username,password});token=login?.token;
    if(typeof token!=='string')throw failure('ADMIN_VERIFICATION_FAILED','Das Admin-Testkonto konnte nicht vollständig angemeldet werden.');
    const user=await auth.authenticate(token),state=await store.getProfile(userId);
    const wallet=await store.db.prepare('SELECT balance FROM wallets WHERE user_id=?').get(userId);
    if(user.id!==userId||user.role!=='admin'||login.user?.id!==userId||login.account?.role!=='admin'||login.account?.sandbox!==true||login.account?.unlimitedCoins!==true||state.profile?.adminSandbox!==true||!Number.isSafeInteger(wallet?.balance)||wallet.balance<0||state.profile.coins!==wallet.balance||login.profile?.coins!==wallet.balance||initialBudget&&wallet.balance!==ADMIN_TEST_BUDGET)throw failure('ADMIN_VERIFICATION_FAILED','Admin-Rolle oder Testbudget konnten nicht bestätigt werden.');
    const owned={testSkins:SKINS.filter(item=>state.profile.unlockedSkins.includes(item.id)).length,testWorlds:WORLDS.filter(item=>state.profile.unlockedWorlds.includes(item.id)).length,testSkills:SKILLS.filter(item=>state.profile.unlockedSkills.includes(item.id)).length,testSupers:SUPERS.filter(item=>state.profile.unlockedSkills.includes(item.id)).length};
    if(expectedTestLoadout&&(owned.testSkins!==SKINS.length||owned.testWorlds!==WORLDS.length||owned.testSkills!==SKILLS.length))throw failure('ADMIN_VERIFICATION_FAILED','Das Admin-Testinventar konnte nicht vollständig bestätigt werden.');
    return {verified:true,passwordVerified:true,roleVerified:true,walletVerified:true,budget:wallet.balance,unlimitedCoins:true,rankingEligible:false,...owned,temporarySessionRevoked:true};
  }finally{if(typeof token==='string')await auth.logout(token);}
}

/** Production startup may set these private variables once, then remove them. */
export async function bootstrapNinjaAdminFromEnv({env=process.env,verifyCredentials=false,...options}={}){
  const username=env.NINJA_ADMIN_BOOTSTRAP_USERNAME,password=env.NINJA_ADMIN_BOOTSTRAP_PASSWORD,recoveryKey=env.NINJA_ADMIN_BOOTSTRAP_RECOVERY_KEY;
  if(username===undefined&&password===undefined&&recoveryKey===undefined)return {enabled:false};
  if(typeof username!=='string'||!username||typeof password!=='string'||!password)throw new TypeError('Both private admin bootstrap variables must be set.');
  if(verifyCredentials&&(!options.auth?.login||!options.auth?.authenticate||!options.auth?.logout))throw new TypeError('Admin startup verification requires the existing authentication service.');
  const result=await bootstrapNinjaAdmin({...options,username,password,...(recoveryKey!==undefined?{recoveryKey}:{})});
  const verification=verifyCredentials?await verifyNinjaAdminCredentials({...options,userId:result.user.id,username,password,initialBudget:result.created,expectedTestLoadout:options.testLoadout===true&&result.created}):undefined;
  // Startup diagnostics must never return or log a recovery key or session token.
  return {enabled:true,created:result.created,user:result.user,account:result.account,...(verification?{verification}:{})};
}
