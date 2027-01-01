import assert from 'node:assert/strict';
import {createProgress,flatten,expand,makeBackup,readBackup,reconcile} from './progress-sync.mjs';
const storage=()=>{const d=new Map();return {getItem(k){return d.get(k)??null},setItem(k,v){d.set(k,String(v))},removeItem(k){d.delete(k)}}};
const DATE='2027-01-01', ot='ot:Genesis 1–2',run='run:Optional shakeout1',ps='psalm:Psalm 1',key=DATE+'|';
assert.deepEqual(expand(flatten({[DATE]:[ot,run]})),{[DATE]:[ot,run]});
assert.throws(()=>readBackup({app:'other',version:1,year:2027,records:{}}));
assert.throws(()=>flatten({'2027-02-30':[ot]}));
assert.deepEqual(readBackup(makeBackup({[DATE]:[ot]})),{[key+ot]:true});
let remote={};let reject=false;let hold=null;let called=0;
const auth={access_token:'token',refresh_token:'refresh',expires_in:3600,user:{id:'owner',email:'owner@example.test'}};
const response=data=>({ok:true,status:200,json:async()=>structuredClone(data)});
async function fetchMock(url,opts){
 if(url.endsWith('/auth/v1/verify'))return response(auth);
 if(url.endsWith('/auth/v1/user'))return response(auth.user);
 if(url.endsWith('/auth/v1/otp'))return response({});
 if(url.endsWith('/auth/v1/logout?scope=local'))return response({});
 if(url.endsWith('/rest/v1/rpc/daily_plan_sync')){
  called++;if(reject)throw Error('simulated offline');
  const edits=JSON.parse(opts.body).changes;
  remote={...remote,...edits};const saved={...remote};
  if(hold)await hold;
  return response({marks:saved})
 }
 throw Error('Unknown URL '+url)
}
const a=storage(),b=storage();a.setItem('daily-plan-checkmarks-2027',JSON.stringify({[DATE]:[ot]}));
let statusA,statusB;
const dev=(s,report)=>createProgress({storage:s,requestFetch:fetchMock,online:()=>true,lock:(n,f)=>f(),onRecords:()=>{},onStatus:report});
const A=dev(a,s=>statusA=s),B=dev(b,s=>statusB=s);
assert.deepEqual(A.records(),{[DATE]:[ot]});
await A.signIn('owner@example.test','123456');assert.equal(remote[key+ot],true);assert.equal(statusA.kind,'ok');
await B.signIn('owner@example.test','123456');assert.deepEqual(B.records(),{[DATE]:[ot]});
A.toggle(DATE,run,true);B.toggle(DATE,ps,true);await A.sync();await B.sync();await A.sync();
assert.deepEqual(new Set(A.records()[DATE]),new Set([ot,run,ps]));
B.toggle(DATE,ot,false);await B.sync();await A.sync();assert.equal(A.records()[DATE].includes(ot),false);
reject=true;A.toggle(DATE,ot,true);await A.sync();assert.equal(statusA.kind,'error');assert.equal(A.records()[DATE].includes(ot),true);
reject=false;await A.sync();await B.sync();assert.equal(B.records()[DATE].includes(ot),true);
let resolve;hold=new Promise(r=>resolve=r);A.toggle(DATE,run,false);const inflight=A.sync();await new Promise(r=>setTimeout(r,30));A.toggle(DATE,run,true);resolve();hold=null;await inflight;assert.equal(A.records()[DATE].includes(run),true);await A.sync();assert.equal(remote[key+run],true);
await A.signOut();assert.deepEqual(A.records(),{[DATE]:[ot]});await A.signIn('owner@example.test','123456');assert.equal(A.records()[DATE].includes(ps),true);
const C=dev(storage(),()=>{});C.importBackup(B.exportBackup());assert.equal(C.records()[DATE].includes(ps),true);
assert.ok(called>8);
console.log('Passed: local migration, two device restore, independent changes, uncheck, failed sync retry, edits during sync, signout isolation, import/export.');
