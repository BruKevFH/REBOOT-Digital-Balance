import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID,randomBytes} from 'node:crypto';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {Pool} from 'pg';
import {createNinjaStore} from '../server/ninja-store.mjs';
import {createPostgresNinjaStore,postgresConnectionOptions} from '../server/ninja-postgres-store.mjs';
import {createNinjaAuth} from '../server/ninja-auth.mjs';
import {createNinjaGameService} from '../server/ninja-game-service.mjs';
import {bootstrapNinjaAdminFromEnv,verifyNinjaAdminCredentials} from '../server/ninja-admin-bootstrap.mjs';
import {ADMIN_TEST_BUDGET} from '../server/ninja-competition.mjs';
import {SKINS} from '../notification-ninja/src/skin-catalog.js';
import {SKILLS,SUPERS,WORLDS} from '../notification-ninja/src/progression.js';

const database=process.env.TEST_DATABASE_URL,password='Synthetic owner password for startup 318!';
async function fixture(t,dialect){
 const directory=await mkdtemp(path.join(tmpdir(),'ninja-admin-startup-')),schema='adminstart_'+randomUUID().replaceAll('-','');
 let pool,store,url;
 if(dialect==='postgres'){
  url=new URL(database);assert(['localhost','127.0.0.1','[::1]'].includes(url.hostname),'Only isolated local PostgreSQL');
  for(const name of ['host','hostaddr','port','dbname','user','password'])assert(!url.searchParams.has(name),'No database target override');
  pool=new Pool(postgresConnectionOptions(database));await pool.query(`CREATE SCHEMA ${schema}`);url.searchParams.set('options','-csearch_path='+schema);
 }
 store=dialect==='postgres'?await createPostgresNinjaStore({databaseURL:url.href}):createNinjaStore({databasePath:path.join(directory,'accounts.sqlite')});
 const now=()=>Date.UTC(2026,11,6,12),auth=createNinjaAuth(store,{now}),game=createNinjaGameService(store,{now});
 t.after(async()=>{await store.close();if(pool){await pool.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);await pool.end();}await rm(directory,{force:true,recursive:true});});
 const env={NINJA_ADMIN_BOOTSTRAP_USERNAME:'Startup Admin',NINJA_ADMIN_BOOTSTRAP_PASSWORD:password,NINJA_ADMIN_BOOTSTRAP_RECOVERY_KEY:'NNR-'+randomBytes(32).toString('base64url')};
 return {store,auth,game,env,now,count:async table=>Number((await store.db.prepare('SELECT count(*) AS n FROM '+table).get()).n)};
}
for(const dialect of ['sqlite','postgres']){
 const options={skip:dialect==='postgres'&&!database};
 test(`${dialect}: startup checks the actual private admin password, role and billion-coin wallet then revokes its session`,options,async t=>{
  const f=await fixture(t,dialect),result=await bootstrapNinjaAdminFromEnv({...f,verifyCredentials:true});
  assert.equal(result.created,true);assert.deepEqual(result.verification,{verified:true,passwordVerified:true,roleVerified:true,walletVerified:true,budget:ADMIN_TEST_BUDGET,unlimitedCoins:true,rankingEligible:false,testSkins:1,testWorlds:1,testSkills:0,testSupers:0,temporarySessionRevoked:true});
  assert.equal(await f.count('sessions'),0);assert.equal(await f.count('users'),1);assert.equal(await f.count('ninja_ledger'),1);
  const safe=JSON.stringify({event:'admin_bootstrap',created:result.created,userId:result.user.id,verification:result.verification});
  for(const secret of [password,f.env.NINJA_ADMIN_BOOTSTRAP_RECOVERY_KEY,f.env.NINJA_ADMIN_BOOTSTRAP_USERNAME])assert.equal(safe.includes(secret),false,'No credential material in diagnostics');
  const before=await f.store.getProfile(result.user.id),again=await bootstrapNinjaAdminFromEnv({...f,verifyCredentials:true});
  assert.equal(again.created,false);assert.equal(again.verification.verified,true);assert.deepEqual(await f.store.getProfile(result.user.id),before);assert.equal(await f.count('sessions'),0);assert.equal(await f.count('ninja_ledger'),1);
 });
 test(`${dialect}: fresh private test inventory owns the real catalogs while keeping XP, stats, weekly rewards and career untouched`,options,async t=>{
  const f=await fixture(t,dialect),baseline=await f.auth.register({username:'Ordinary Player',password});await f.auth.logout(baseline.token);
  const result=await bootstrapNinjaAdminFromEnv({...f,verifyCredentials:true,testLoadout:true}),state=await f.store.getProfile(result.user.id);
  assert.deepEqual(state.profile.unlockedSkins,SKINS.map(item=>item.id));assert.deepEqual(state.profile.unlockedWorlds,WORLDS.map(item=>item.id));assert.deepEqual(state.profile.unlockedSkills,SKILLS.map(item=>item.id));
  assert.deepEqual({skins:result.verification.testSkins,worlds:result.verification.testWorlds,skills:result.verification.testSkills,supers:result.verification.testSupers},{skins:12,worlds:4,skills:18,supers:SUPERS.length});
  for(const key of ['totalRuns','highScores','stats','journey','adventure'])assert.deepEqual(state.profile[key],baseline.profile[key],key+' was not fabricated by the test inventory');
  const ordinary=await f.store.getProfile(baseline.user.id);assert.deepEqual(ordinary.profile.unlockedSkins,['default']);assert.equal(ordinary.profile.coins,0);assert.equal((await f.store.getUser(baseline.user.id)).role,'player');
  const receipt=await f.store.db.prepare("SELECT delta,balance_after FROM ninja_ledger WHERE user_id=? AND kind='admin.test-loadout'").get(result.user.id);assert.deepEqual({...receipt},{delta:0,balance_after:ADMIN_TEST_BUDGET});assert.equal(await f.count('sessions'),0);
 });
 test(`${dialect}: requesting a new test loadout never overwrites an already existing admin's inventory or progress`,options,async t=>{
  const f=await fixture(t,dialect),first=await bootstrapNinjaAdminFromEnv({...f,verifyCredentials:true}),before=await f.store.getProfile(first.user.id);
  const retry=await bootstrapNinjaAdminFromEnv({...f,verifyCredentials:true,testLoadout:true});assert.equal(retry.created,false);assert.equal(retry.verification.testSkins,1);assert.deepEqual(await f.store.getProfile(first.user.id),before);assert.equal(await f.count('ninja_ledger'),1);assert.equal(await f.count('sessions'),0);
 });
 test(`${dialect}: an incorrect bootstrap password fails verification without changing the existing admin`,options,async t=>{
  const f=await fixture(t,dialect),created=await bootstrapNinjaAdminFromEnv({...f,verifyCredentials:true});
  const before=await f.store.getProfile(created.user.id);
  await assert.rejects(bootstrapNinjaAdminFromEnv({...f,verifyCredentials:true,env:{...f.env,NINJA_ADMIN_BOOTSTRAP_PASSWORD:'Incorrect synthetic admin startup password!'}}),error=>error.code==='INVALID_CREDENTIALS');
  assert.deepEqual(await f.store.getProfile(created.user.id),before);assert.equal(await f.count('sessions'),0);
  const valid=await f.auth.login({username:f.env.NINJA_ADMIN_BOOTSTRAP_USERNAME,password});assert.equal(valid.account.role,'admin');await f.auth.logout(valid.token);assert.equal(await f.count('sessions'),0);
 });
 test(`${dialect}: a post-login verification failure revokes only the new verification session`,options,async t=>{
  const f=await fixture(t,dialect),created=await bootstrapNinjaAdminFromEnv({...f,verifyCredentials:true});
  const active=await f.auth.login({username:f.env.NINJA_ADMIN_BOOTSTRAP_USERNAME,password}),before=await f.store.getProfile(created.user.id);
  const auth={...f.auth,authenticate:async token=>({...await f.auth.authenticate(token),role:'player'})};
  await assert.rejects(verifyNinjaAdminCredentials({store:f.store,auth,userId:created.user.id,username:f.env.NINJA_ADMIN_BOOTSTRAP_USERNAME,password,initialBudget:true}),error=>error.code==='ADMIN_VERIFICATION_FAILED');
  assert.equal(await f.count('sessions'),1);assert.equal((await f.auth.authenticate(active.token)).id,created.user.id);assert.deepEqual(await f.store.getProfile(created.user.id),before);await f.auth.logout(active.token);assert.equal(await f.count('sessions'),0);
 });
 test(`${dialect}: ordinary startup stays disabled and verification is rejected before provisioning if auth is missing`,options,async t=>{
  const f=await fixture(t,dialect);assert.deepEqual(await bootstrapNinjaAdminFromEnv({store:f.store,env:{},verifyCredentials:true}),{enabled:false});
  await assert.rejects(bootstrapNinjaAdminFromEnv({store:f.store,env:f.env,verifyCredentials:true}),/existing authentication service/);
  assert.equal(await f.count('users'),0);assert.equal(await f.count('sessions'),0);assert.equal(await f.count('ninja_admin_accounts'),0);
 });
}
