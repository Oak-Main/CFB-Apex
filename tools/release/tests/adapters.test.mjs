import assert from 'node:assert/strict';
import test from 'node:test';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { inventory, verifyBundle } from '../bundle.mjs';
import { github } from '../github.mjs';
import { ACCOUNT, REPOSITORY_ID, assertRecoveryResolution, canonical, hash, providerCompletion, verifyCertificate, verifyIntentLink } from '../policy.mjs';
import { assertPromotionReady } from '../promotion-guard.mjs';
import { assertSourceFreshness } from '../freshness.mjs';

const sha = 'a'.repeat(40), root = 'b'.repeat(40), digest = 'c'.repeat(64);
const ids = ['11111111-1111-4111-8111-111111111111','22222222-2222-4222-8222-222222222222'];
const temporary = t => {const dir=mkdtempSync(join(tmpdir(),'cfb-test-')); t.after(()=>rmSync(dir,{recursive:true,force:true})); return dir;};
function bundle(t, target='site') {
  const dir=temporary(t), put=(path,contents)=>{mkdirSync(join(dir,path,'..'),{recursive:true});writeFileSync(join(dir,path),contents);};
  if(target==='site') {
    put('dist/server/index.js','export default {}'); put('dist/client/assets/app.js','void 0'); put('dist/client/assets/app.css','body{}');
    put('evidence/gameday.json',JSON.stringify({current:{revision:digest},weeks:[{selectedWeek:15}]}));
    put('evidence/snapshot.json',JSON.stringify({playedGames:[],board_weeks:[]})); put('evidence/source-receipt.json','{}');
  } else {
    put('dist/index.js','export default {}'); put('public/_headers','/v1/*');
    put('public/v1/index.json',JSON.stringify({datasets:{core:{counts:{teams:138}}}}));
    put('public/v1/teams.json',JSON.stringify({teams:Array.from({length:138},(_,i)=>({slug:`team-${i}`}))})); put('public/v1/conferences.json','[]');
  }
  const context={target,sourceSha:sha,inputSha256:digest,configSha256:digest,sourceConfigSha256:digest};
  const manifest=()=>{const files=inventory(dir);return {schema:'cfb-apex-build/v1',...context,files,payloadSha256:hash(canonical(files))};};
  return {dir,put,context,manifest};
}
for(const target of ['site','data-api']) test(`${target} complete bundle validates and mutation fails`,t=>{
  const f=bundle(t,target), m=f.manifest(); assert.equal(verifyBundle(f.dir,m,f.context),m);
  f.put(target==='site'?'dist/server/index.js':'dist/index.js','changed'); assert.throws(()=>verifyBundle(f.dir,m,f.context),/BUNDLE_DIGEST/);
});
for(const path of ['evidence/gameday.json','evidence/snapshot.json','evidence/source-receipt.json','dist/client/assets/app.css','dist/client/assets/app.js']) test(`site refuses incomplete payload ${path} even with matching hashes`,t=>{
  const f=bundle(t); rmSync(join(f.dir,path)); assert.throws(()=>verifyBundle(f.dir,f.manifest(),f.context),/HOLD_/);
});
test('payload rejects unlisted files, changed config, wrong source, and symlinks',t=>{
  const f=bundle(t), m=f.manifest();
  assert.throws(()=>verifyBundle(f.dir,m,{...f.context,sourceConfigSha256:'d'.repeat(64)}),/BUILD_INPUTS/);
  assert.throws(()=>verifyBundle(f.dir,m,{...f.context,sourceSha:root}),/BUILD_SCOPE/);
  f.put('evil.mjs','export default {}'); assert.throws(()=>verifyBundle(f.dir,f.manifest(),f.context),/EXTRA_FILE/);
  rmSync(join(f.dir,'evil.mjs')); symlinkSync(join(f.dir,'dist/server/index.js'),join(f.dir,'dist/server/link.js'));
  assert.throws(()=>f.manifest(),/SYMLINK/);
});
for(const [name,entries] of [
  ['valid',[['manifest.json','{}'],['payload/dist/server/index.js','ok']]],
  ['traversal',[['payload/../escape','bad']]], ['absolute',[['/payload/file','bad']]],
  ['backslash',[['payload\\escape','bad']]], ['case collision',[['payload/A','one'],['payload/a','two']]],
  ['unlisted root',[['script.sh','bad']]], ['symlink',[['payload/link','target','link']]],
]) test(`ZIP ${name}`,t=>{
  const dir=temporary(t), archive=join(dir,'bundle.zip');
  execFileSync('python3',['-c',`import json,sys,zipfile\nwith zipfile.ZipFile(sys.argv[1],'w') as z:\n for item in json.load(sys.stdin):\n  info=zipfile.ZipInfo(item[0]);info.external_attr=((0o120777 if len(item)>2 else 0o100644)<<16);z.writestr(info,item[1])`,archive],{input:JSON.stringify(entries)});
  const extract=()=>execFileSync('python3',[new URL('../unzip.py',import.meta.url).pathname,archive,join(dir,'out')],{stdio:'pipe'});
  if(name==='valid'){assert.doesNotThrow(extract);assert.equal(readFileSync(join(dir,'out/payload/dist/server/index.js'),'utf8'),'ok');}
  else assert.throws(extract);
});
const response=(body,status=200)=>new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json'}});
test('actual Git adapter permits one competing child and never force-updates',async t=>{
  const dir=temporary(t); let head=root,n=0; const parents=new Map(),patches=[];
  const fetcher=async(url,options)=>{
    const path=new URL(url).pathname.replace('/repos/Oak-Main/CFB-Apex','');
    const body=options.body&&JSON.parse(options.body);
    if(path.startsWith('/git/ref/')) return response({object:{sha:head}});
    if(path==='/git/blobs'||path==='/git/trees') return response({sha:(++n).toString(16).padStart(40,'0')});
    if(path==='/git/commits'){const id=(++n).toString(16).padStart(40,'0');parents.set(id,body.parents[0]);return response({sha:id});}
    if(path.startsWith('/git/refs/')){patches.push(body);if(parents.get(body.sha)!==head)return response({},422);head=body.sha;return response({object:{sha:head}});}
    throw new Error(path);
  };
  const gh=github('test-credential-only',fetcher);
  for(const label of ['a','b']) {writeFileSync(join(dir,label+'.json'),JSON.stringify({ledgerParentSha:root,kind:'promotion-intent',operationId:label}));}
  writeFileSync(join(dir,'bundle.json'),'{}');
  const result=await Promise.allSettled(['a','b'].map(label=>gh.appendLedger('site',root,join(dir,label+'.json'),join(dir,'bundle.json'))));
  assert.equal(result.filter(r=>r.status==='fulfilled').length,1);assert.equal(result.filter(r=>r.status==='rejected').length,1);
  assert.equal(patches.length,2);assert.ok(patches.every(p=>p.force===false));
});
test('artifact adapter binds exact attempt and hash, never forwards token to storage',async t=>{
  const dir=temporary(t), bytes=Buffer.from('tested archive'),context={target:'site',runId:'123',runAttempt:2,sourceSha:sha};
  let corrupt=false,wrongAttempt=false,storageCalls=0;
  const fetcher=async(url,options)=>{
    if(String(url).includes('storage.example')){storageCalls++;assert.equal(options.headers,undefined);return new Response(corrupt?'wrong':bytes);}
    assert.equal(options.headers.Authorization,'Bearer test-credential-only');
    if(String(url).endsWith('/zip'))return new Response(null,{status:302,headers:{location:'https://storage.example/signed'}});
    return response({id:1,name:`cfb-build-site-123-${wrongAttempt?1:2}`,expired:false,workflow_run:{id:123,head_sha:sha},size_in_bytes:bytes.length,digest:`sha256:${hash(bytes)}`});
  };
  const gh=github('test-credential-only',fetcher);
  await gh.downloadArtifact('1',context,join(dir,'build.zip'));assert.deepEqual(readFileSync(join(dir,'build.zip')),bytes);
  corrupt=true;await assert.rejects(gh.downloadArtifact('1',context,join(dir,'bad.zip')),/ARTIFACT_DIGEST/);
  wrongAttempt=true;await assert.rejects(gh.downloadArtifact('1',context,join(dir,'wrong.zip')),/ARTIFACT_METADATA/);assert.equal(storageCalls,2);
});
test('verified certificate binds numeric repository, owner, run and attempt',()=>{
  const record={runId:'123',runAttempt:2};
  const cert={sourceRepositoryIdentifier:String(REPOSITORY_ID),sourceRepositoryOwnerIdentifier:'305854005',runInvocationURI:'https://github.com/Oak-Main/CFB-Apex/actions/runs/123/attempts/2'};
  const result=certificate=>[{verificationResult:{signature:{certificate}}}];
  assert.equal(verifyCertificate(result(cert),record),true);
  for(const change of [{sourceRepositoryIdentifier:'1'},{sourceRepositoryOwnerIdentifier:'1'},{runInvocationURI:cert.runInvocationURI.replace('/2','/1')}]) assert.throws(()=>verifyCertificate(result({...cert,...change}),record),/HOLD_/);
  assert.throws(()=>verifyCertificate([],record));
});
test('receipt binds actual intent bytes and every promotion identity field',()=>{
  const intent={kind:'promotion-intent',sourceSha:sha,before:{deploymentId:ids[0],versionId:ids[1]},candidateVersionId:ids[1]};
  const bytes=Buffer.from(JSON.stringify(intent)),receipt={...intent,kind:'verified-release',intentSha256:hash(bytes)};
  assert.doesNotThrow(()=>verifyIntentLink(receipt,intent,bytes));
  assert.throws(()=>verifyIntentLink({...receipt,candidateVersionId:ids[0]},intent,bytes),/INTENT_LINK/);
  assert.throws(()=>verifyIntentLink(receipt,intent,Buffer.from('{}')),/INTENT_LINK/);
});
test('source evidence expiry is strict; unchanged data exemption is exact',()=>{
  const now=Date.parse('2026-12-14T12:00:00Z'),expected={current:{revision:digest}},snapshot={refresh_log:[{evidence_checked_at:'2026-12-14T11:00:00Z'}]},receipt={checkedAt:'2026-12-14T11:00:00Z',sources:[{checkedAt:'2026-12-14T11:00:00Z'}]};
  assert.equal(assertSourceFreshness(expected,snapshot,receipt,'d'.repeat(64),now).mode,'FRESH_DATA');
  assert.throws(()=>assertSourceFreshness(expected,snapshot,receipt,null,now+3600000),/EXPIRED/);
  assert.equal(assertSourceFreshness(expected,snapshot,receipt,digest,now+86400000).mode,'UNCHANGED_DATA');
});
function promotionFixture() {
  let now=Date.parse('2026-12-14T12:00:00Z');
  const authorization={leaseSha256:'a'.repeat(64),ledgerRulesetWitnessSha256:'b'.repeat(64)};
  const intent={kind:'promotion-intent',authorization};const bytes=Buffer.from(JSON.stringify(intent));
  const c={sourceSha:sha,intent,intentCommit:root,intentSha256:hash(bytes),before:{deploymentId:ids[0],versionId:ids[1]}};
  const io={authority:async()=>({leaseExpiresAt:now+1000,authorization}),readIntent:async()=>({head:root,bytes,record:intent}),freshness:async()=>({mode:'UNCHANGED_DATA'}),current:async()=>({id:ids[0],strategy:'percentage',created_on:'2026-12-14T11:00:00Z',versions:[{version_id:ids[1],percentage:100}]}),main:async()=>sha,now:()=>now,advance:ms=>{now+=ms;}};
  return {c,io};
}
test('actual pre-POST guard catches lease expiry during final read',async()=>{
  const {c,io}=promotionFixture();io.main=async()=>{io.advance(1000);return sha;};
  await assert.rejects(assertPromotionReady(c,io),/LEASE_EXPIRED/);
});
test('actual pre-POST guard catches source expiry during final read',async()=>{
  const {c,io}=promotionFixture();io.freshness=async()=>({expiresAt:io.now()+1});io.main=async()=>{io.advance(2);return sha;};
  await assert.rejects(assertPromotionReady(c,io),/SOURCE_EVIDENCE_EXPIRED/);
});
test('actual pre-POST guard rechecks exact transition digest and expiry',async()=>{
  const {c,io}=promotionFixture();const manifest={schema:'cfb-apex-transition/v1',mode:'bootstrap',target:'site',accountId:ACCOUNT,worker:'cfb-apex',repositoryId:REPOSITORY_ID,ledgerHead:root,candidateInputSha256:digest,reason:'Reviewed controlled bootstrap transition.',operationId:'bootstrap-test-123',expiresAt:'2026-12-14T12:00:00.500Z',expected:c.before,predecessorSourceSha:root};
  const bytes=Buffer.from(JSON.stringify(manifest));c.transition={sha256:hash(bytes),validation:{target:'site',inputSha256:digest,ledgerHead:root}};io.readTransition=()=>bytes;
  await assert.doesNotReject(assertPromotionReady(c,io));io.main=async()=>{io.advance(500);return sha;};
  await assert.rejects(assertPromotionReady(c,io),/TRANSITION_EXPIRED/);
});
test('terminal producer alone cannot resolve a possibly pending provider write',()=>{
  const previous={kind:'promotion-intent',sourceSha:sha,evidence:{sourceSha:root},before:{deploymentId:ids[0],versionId:ids[1]},candidateVersionId:ids[1]},m={mode:'reconcile',predecessorSourceSha:root,expected:previous.before,resolution:'not-sent'};
  assert.throws(()=>assertRecoveryResolution(m,previous,null),/IN_FLIGHT_UNRESOLVED/);
  assert.doesNotThrow(()=>assertRecoveryResolution(m,previous,{resolution:'not-sent'}));
  assert.throws(()=>assertRecoveryResolution({...m,expected:{deploymentId:ids[1],versionId:ids[1]}},previous,{resolution:'not-sent'}),/IDENTITY/);
});

test('committed provider proof requires the exact intent annotation and one 100 percent candidate',()=>{
  const record={operationId:'123:1:site',candidateVersionId:ids[1]};
  const active={id:ids[0],strategy:'percentage',created_on:'2026-12-14T12:00:00Z',versions:[{version_id:ids[1],percentage:100}],annotations:{'workers/message':`CFB Apex 123:1:site intent:${root}`}};
  assert.equal(providerCompletion(record,root,active).deploymentId,ids[0]);
  assert.throws(()=>providerCompletion(record,sha,active),/IN_FLIGHT_UNRESOLVED/);
  assert.throws(()=>providerCompletion(record,root,{...active,annotations:{}}),/IN_FLIGHT_UNRESOLVED/);
  assert.throws(()=>providerCompletion(record,root,{...active,versions:[{version_id:ids[1],percentage:50},{version_id:ids[0],percentage:50}]}),/SPLIT_TRAFFIC/);
});
