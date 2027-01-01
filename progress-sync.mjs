import {cloudConfig} from './cloud-config.mjs';
export const GUEST='daily-plan-checkmarks-2027';
const SESSION='daily-plan-cloud-session-v1', ACCOUNT='daily-plan-cloud-account-v1', ACCOUNT_PREFIX='daily-plan-progress-v1:';
const validKey=k=>typeof k==='string'&&k.length<=512&&/^2027-\d\d-\d\d\|(ot|proverbs|psalm|nt|ames|run|workout):.+/.test(k);
export function flatten(records){
 if(!records||typeof records!=='object'||Array.isArray(records))throw Error('Invalid progress backup.');
 const marks={};
 for(const [date,ids] of Object.entries(records)){
  if(!/^2027-\d\d-\d\d$/.test(date)||!Array.isArray(ids))throw Error('Invalid progress backup.');
  const parsed=new Date(date+'T00:00:00Z');if(!Number.isFinite(+parsed)||parsed.toISOString().slice(0,10)!==date)throw Error('Invalid date in backup.');
  for(const id of ids){const k=date+'|'+id;if(typeof id!=='string'||!validKey(k))throw Error('Invalid checkmark in backup.');marks[k]=true;}
 }
 return marks;
}
export function expand(marks){const r={};for(const [k,v] of Object.entries(marks||{})){if(v===true&&validKey(k)){const d=k.slice(0,10);(r[d]??=[]).push(k.slice(11))}}return r}
export function validateRemote(value){
 if(!value||typeof value!=='object'||Array.isArray(value)||Object.entries(value).some(([k,v])=>!validKey(k)||typeof v!=='boolean'))throw Error('Invalid cloud progress.');
 return value;
}
export function reconcile(remote, latest, sent){
 const pending={...latest.pending};
 for(const [k,op] of Object.entries(sent))if(pending[k]?.id===op.id)delete pending[k];
 const marks={...validateRemote(remote)};for(const [k,op] of Object.entries(pending))marks[k]=op.value;
 return {marks,pending};
}
export function makeBackup(records){return {app:'daily-plan',version:1,year:2027,exportedAt:new Date().toISOString(),records}}
export function readBackup(value){if(value?.app!=='daily-plan'||value.version!==1||value.year!==2027)throw Error('Choose a Daily Plan 2027 JSON backup.');return flatten(value.records)}
const expired=e=>['refresh_token_not_found','refresh_token_already_used','session_not_found','session_expired','invalid_grant'].includes(e.code)||/invalid refresh token/i.test(e.message);
const REAUTH='Sign in again to sync. Progress is still saved locally.';
export function createProgress({onRecords,onStatus,storage=localStorage,requestFetch=fetch,online=()=>navigator.onLine,lock=(name,fn)=>globalThis.navigator?.locks?.request?navigator.locks.request(name,fn):fn()}){
 const get=(key,fallback)=>{try{return JSON.parse(storage.getItem(key)||'null')??fallback}catch{return fallback}};
 const put=(key,value)=>storage.setItem(key,JSON.stringify(value));
 let session=get(SESSION,null),account=get(ACCOUNT,null),running=null,timer=null,again=false,generation=0,refreshing=null;
 if(session?.user?.id!==account)session=null;
 const accountKey=id=>ACCOUNT_PREFIX+id;
 const local=(id=account)=>get(accountKey(id),{marks:{},pending:{}});
 const guest=()=>get(GUEST,{});
 const records=()=>account?expand(local().marks):guest();
 const report=(message,kind='normal')=>onStatus({message,kind,account,email:session?.user?.email||'',signedIn:!!session&&!session.needsReauth});
 const publish=()=>onRecords(records());
 function queue(){clearTimeout(timer);timer=setTimeout(sync,600)}
 function op(value){return {value,id:globalThis.crypto?.randomUUID?.()||Math.random().toString(36)+Date.now()}}
 function changeMany(changes){
  if(account){const current=local();for(const [k,value] of Object.entries(changes)){if(!validKey(k)||typeof value!=='boolean')throw Error('Invalid checkmark.');if(current.marks[k]===value)continue;current.marks[k]=value;current.pending[k]=op(value)}
   put(accountKey(account),current);report(session&&!session.needsReauth?'Changes waiting to sync':REAUTH, 'pending');queue();
  }else{const marks=flatten(guest());for(const [k,value] of Object.entries(changes)){if(!validKey(k)||typeof value!=='boolean')throw Error('Invalid checkmark.');marks[k]=value}put(GUEST,expand(marks));report('On this device only. Sign in to enable backup.','pending')}
  publish();
 }
 async function request(path,body,token,method='POST'){
  const response=await requestFetch(cloudConfig.url+path,{method,headers:{apikey:cloudConfig.key,'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},...(body===undefined?{}:{body:JSON.stringify(body)}),...(typeof AbortSignal!=='undefined'&&AbortSignal.timeout?{signal:AbortSignal.timeout(20000)}:{})});
  let data;try{data=await response.json()}catch{throw Error('Cloud service returned an unexpected response.')}
  if(!response.ok){const e=Error(data?.msg||data?.message||data?.error_description||'Cloud request failed.');e.code=data?.error_code||data?.code;throw e;}return data;
 }
 function normalize(value,user){if(!value?.access_token||!value?.refresh_token||!user?.id)throw Error('Sign-in was incomplete. Try again.');return {...value,user,expires_at:value.expires_at||Math.floor(Date.now()/1000)+(value.expires_in||3600)}}
 function active(id,g){return account===id&&generation===g&&get(ACCOUNT,null)===id}
 async function token(id,g){
  if(refreshing)return refreshing;
  refreshing=lock('daily-plan-auth-refresh',async()=>{
   if(!active(id,g))throw Error('Account changed.');
   const saved=get(SESSION,null);
   if(saved?.user?.id!==id||saved.needsReauth)throw Error(REAUTH);
   session=saved;if(saved.expires_at*1000>Date.now()+60000)return saved.access_token;
   try{const value=await request('/auth/v1/token?grant_type=refresh_token',{refresh_token:saved.refresh_token});if(!active(id,g))throw Error('Account changed.');const next=normalize(value,value.user||saved.user);if(next.user.id!==id)throw Error('Account changed.');put(SESSION,next);session=next;return next.access_token}
   catch(e){if(expired(e)&&active(id,g)){session={user:saved.user,needsReauth:true};put(SESSION,session);throw Error(REAUTH)}throw e}
  }).finally(()=>{refreshing=null});return refreshing;
 }
 async function sync(){
  if(!account||!session||session.needsReauth)return;
  if(running){again=true;return running}
  const id=account,g=generation;again=false;
  running=lock('daily-plan-sync:'+id,async()=>{
   if(!active(id,g))return;
   if(!online()){report('Offline · progress saved on this device.','pending');return}
   report('Syncing…','pending');
   const access=await token(id,g);if(!active(id,g))return;
   const snapshot=local(id),sent={...snapshot.pending},changes=Object.fromEntries(Object.entries(sent).map(([k,o])=>[k,o.value]));
   const response=await request('/rest/v1/rpc/daily_plan_sync',{changes},access);
   if(!active(id,g))return;
   const latest=local(id),merged=reconcile(response?.marks,latest,sent);
   put(accountKey(id),merged);publish();
   if(Object.keys(merged.pending).length){again=true;report('Changes waiting to sync','pending')}
   else report('Synced · '+new Date().toLocaleTimeString(undefined,{hour:'numeric',minute:'2-digit'}),'ok');
  }).catch(e=>{if(active(id,g))report('Not synced · '+e.message,'error')}).finally(()=>{running=null;if(again){again=false;queue()}});return running;
 }
 async function signIn(email,code){
  if(!/^\d{6,10}$/.test(code.trim()))throw Error('Enter the numeric code from your email.');
  const value=await request('/auth/v1/verify',{email:email.trim(),token:code.trim(),type:'email'});
  const user=await request('/auth/v1/user',undefined,value.access_token,'GET'), next=normalize(value,user);
  if(account&&account!==user.id)throw Error('Sign in with the same account to protect this device’s progress. Sign out before switching accounts.');
  generation++;
  // Never overwrite an existing account's local records on reauthentication.
  if(!get(accountKey(user.id),null)){const marks=flatten(guest()),pending=Object.fromEntries(Object.entries(marks).map(([k,v])=>[k,op(v)]));put(accountKey(user.id),{marks,pending})}
  put(SESSION,next);put(ACCOUNT,user.id);account=user.id;session=next;publish();report('Changes waiting to sync','pending');await sync();
 }
 async function sendCode(email){
  if(!email.trim())throw Error('Enter the email you use for Daily.');
  await request('/auth/v1/otp',{email:email.trim(),create_user:false});
 }
 async function signOut(){
  const old=session;generation++;session=null;account=null;storage.removeItem(SESSION);storage.removeItem(ACCOUNT);
  publish();report('On this device only. Sign in to enable backup.','pending');
  if(old?.access_token)request('/auth/v1/logout?scope=local',{},old.access_token).catch(()=>{});
 }
 function refreshLocal(){
  const newAccount=get(ACCOUNT,null),newSession=get(SESSION,null);
  if(newAccount!==account){generation++;account=newAccount;session=newSession?.user?.id===account?newSession:null;publish();start()}
  else if(account){session=newSession?.user?.id===account?newSession:null;publish()}
  else publish();
 }
 function start(){
  publish();if(!account){report('On this device only. Sign in to enable backup.','pending');return}
  if(!session||session.needsReauth){report(REAUTH,'error');return}sync();
 }
 return {records,start,refreshLocal,sendCode,signIn,signOut,sync,toggle(date,id,value){changeMany({[date+'|'+id]:value})},importBackup(value){const marks=readBackup(value);changeMany(marks);return Object.keys(marks).length},exportBackup(){return makeBackup(records())}};
}
