const RESTORABLE_ACCOUNT_MENUS=new Set(['landing','home','account','modes','world-detail','career','weekly','profile','abilities','achievements','notifications','shop','skins','highscores','leaderboard','settings','help','sensei','codex','dressing']);
/** Unsupported initial bookmarks fall back safely without reviving a guest result or round. */
export function resolveAccountStartupTarget(requested,currentKind,{activeRound=false}={}){
  if(RESTORABLE_ACCOUNT_MENUS.has(requested))return requested;
  return !activeRound&&['landing','home'].includes(currentKind)?'home':requested;
}

/** Only unchanged, non-destructive initial menus may receive background account state. */
export function canRestoreAccountMenu(initial,current){
  if(!initial||!current||!RESTORABLE_ACCOUNT_MENUS.has(initial.targetKind)||initial.activeRound||current.activeRound)return false;
  return initial.session===current.session&&initial.depth===current.depth&&initial.navigation===current.navigation&&initial.game===current.game&&initial.modal===current.modal&&initial.viewKey===current.viewKey;
}

/** Restore online state in the background without replacing an intervening guest run. */
export function createAccountStartup({accounts,capture=()=>null,canApply=()=>true,apply=()=>{},onError=()=>{}}={}){
  if(!accounts)throw new TypeError('Account startup needs a client.');
  let generation=0,controller=null,ready=null;
  const identity=()=>{const session=accounts.getSession();return {id:session?.user?.id,token:session?.token};};
  const same=origin=>{const current=identity();return current.id===origin.id&&current.token===origin.token;};
  function cancel({forget=false}={}){generation++;controller?.abort();controller=null;ready=null;if(forget)accounts.forget();}
  async function start({restore=true}={}){
    cancel();const own=++generation,origin=identity(),context=capture(),abort=new AbortController();controller=abort;
    const current=()=>generation===own&&!abort.signal.aborted&&same(origin);
    try{
      const configured=await accounts.init();
      if(!current()||!restore||!origin.id||configured.configured===false)return null;
      const connection=await accounts.warmup({signal:abort.signal});
      if(!current()||!connection.online)return null;
      const result=await accounts.restore({signal:abort.signal});
      if(!current()||!result?.user?.id||result.user.id!==origin.id)return null;
      if(canApply(context)){
        const accepted=await apply(result,context);
        if(accepted!==false)return result;
        if(!current())return null;
      }
      ready={origin,result};return null;
    }catch(error){if(generation===own&&!abort.signal.aborted&&error.code!=='STALE_SESSION')onError(error);return null;}
    finally{if(controller===abort)controller=null;}
  }
  function takeReady(){const value=ready;ready=null;return value&&same(value.origin)?value.result:null;}
  return Object.freeze({start,cancel,takeReady});
}
