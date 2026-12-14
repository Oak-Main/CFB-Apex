/** Actual authority and final promotion helpers; injected API replies, no network or OIDC proof claimed. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { verifyAuthority } from '../github.mjs';
import { assertPromotionReady } from '../promotion-guard.mjs';
import { ACCOUNT, ENVIRONMENT, OWNER_ID, REPOSITORY, REPOSITORY_ID, canonical, hash, targetFor, verifyIntentLink } from '../policy.mjs';
import { LEDGER_RULESET_ID, rulesetProjection, rulesetRevision } from '../ruleset.mjs';

function fixture(t, target = 'site') {
  t.mock.method(globalThis, 'fetch', async () => { throw new Error('UNEXPECTED_NETWORK'); });
  const previous = process.env.CFB_WRITER_LEASE;
  t.after(() => { if (previous === undefined) delete process.env.CFB_WRITER_LEASE; else process.env.CFB_WRITER_LEASE = previous; });
  const context = {target, sourceSha:'a'.repeat(40), controllerSha:'b'.repeat(40), runId:'12345', runAttempt:2, inputSha256:'c'.repeat(64)};
  const protection = {id:LEDGER_RULESET_ID, name:'cfb-apex-release-ledgers', target:'branch', source_type:'Repository', source:REPOSITORY, enforcement:'active', conditions:{ref_name:{include:['refs/heads/release-state/cfb-apex','refs/heads/release-state/cfb-apex-data'],exclude:[]}}, rules:[{type:'deletion'},{type:'non_fast_forward'}], updated_at:'2026-12-14T13:24:15.803Z'};
  const witness = {schema:'cfb-apex-ruleset-witness/v1', rulesetId:LEDGER_RULESET_ID, observedAt:'2026-12-14T14:09:00Z', updatedAt:protection.updated_at, visibleSha256:hash(canonical(rulesetProjection(protection))), bypassActors:[]};
  const lease = {schema:'cfb-apex-writer-lease/v1',repositoryId:REPOSITORY_ID,accountId:ACCOUNT,target,runId:context.runId,runAttempt:context.runAttempt,sourceSha:context.sourceSha,controllerSha:context.controllerSha,operatorId:OWNER_ID,expiresAt:'2026-12-14T14:40:00Z',preflightEvidenceCommit:'d'.repeat(40),candidateInputSha256:context.inputSha256,releaseProtectionChangesPaused:true,ledgerRulesetWitness:witness};
  const run = {repository:{id:REPOSITORY_ID,full_name:REPOSITORY},head_repository:{id:REPOSITORY_ID},head_branch:'main',head_sha:context.sourceSha,event:'workflow_dispatch',path:targetFor(target).workflow,run_attempt:context.runAttempt,status:'in_progress',run_started_at:'2026-12-14T14:00:00Z'};
  const state = {now:Date.parse('2026-12-14T14:10:00Z'), ancestry:true, requests:[], protection, lease, witness, run, context};
  const gh = {
    run:async(id,attempt)=>{assert.equal(id,context.runId);assert.equal(attempt,context.runAttempt);return run;},
    currentMain:async()=>context.sourceSha,
    ancestor:async()=>state.ancestry,
    api:async path=>{
      state.requests.push(path);
      if(path==='/branches/main') return {protected:true};
      if(path===`/environments/${ENVIRONMENT}`) return {id:12,deployment_branch_policy:{custom_branch_policies:true},protection_rules:[{type:'required_reviewers',reviewers:[{type:'User',reviewer:{id:OWNER_ID}}]}]};
      if(path===`/environments/${ENVIRONMENT}/deployment-branch-policies`) return {branch_policies:[{name:'main',type:'branch'}]};
      if(path===`/actions/runs/${context.runId}/approvals`) return [{state:'approved',user:{id:OWNER_ID},environments:[{id:12}]}];
      if(path===`/commits/${context.sourceSha}/pulls`) return [{merged_at:'2026-12-14T13:50:00Z',merge_commit_sha:context.sourceSha,base:{ref:'main',repo:{id:REPOSITORY_ID}}}];
      if(path===`/rulesets/${LEDGER_RULESET_ID}`) return state.protection;
      throw new Error(`UNEXPECTED_API ${path}`);
    },
  };
  state.verify = async()=>{process.env.CFB_WRITER_LEASE=JSON.stringify(state.lease);return verifyAuthority(gh,context,{checkOidc:false,now:()=>state.now});};
  return state;
}

for (const target of ['site','data-api']) test(`${target} authority accepts redacted bypass only with exact fresh protected witness`, {concurrency:false}, async t=>{
  const f=fixture(t,target);const authority=await f.verify();
  assert.equal(authority.authorization.leaseSha256,hash(canonical(f.lease)));
  assert.equal(authority.authorization.ledgerRulesetWitnessSha256,hash(canonical(f.witness)));
  assert.deepEqual(f.requests.filter(path=>path.includes('rulesets')), [`/rulesets/${LEDGER_RULESET_ID}`]);
});
test('explicit empty bypass response and equivalent timestamp offset pass', {concurrency:false}, async t=>{
  const f=fixture(t);f.protection.bypass_actors=[];f.protection.updated_at='2026-12-14T05:24:15.803-08:00';
  await assert.doesNotReject(f.verify());
});
for (const [name,value] of [['nonempty',[{actor_type:'OrganizationAdmin'}]],['null',null],['string',''],['array-shaped object',{length:0}],['boolean',false]]) {
  test(`visible ${name} bypass value cannot be overridden by the owner witness`, {concurrency:false}, async t=>{
    const f=fixture(t);f.protection.bypass_actors=value;await assert.rejects(f.verify(),/HOLD_LEDGER_BYPASS/);
  });
}
for (const [name,change,reason] of [
  ['missing witness',f=>{delete f.lease.ledgerRulesetWitness;},'RULESET_WITNESS'],
  ['missing admin bypass proof',f=>{delete f.witness.bypassActors;},'RULESET_WITNESS'],
  ['nonempty admin bypass proof',f=>{f.witness.bypassActors=[{}];},'RULESET_WITNESS'],
  ['array-shaped admin proof',f=>{f.witness.bypassActors={length:0};},'RULESET_WITNESS'],
  ['wrong repository',f=>{f.lease.repositoryId++;},'UNCONTROLLED_WRITER'],
  ['wrong account',f=>{f.lease.accountId='wrong';},'UNCONTROLLED_WRITER'],
  ['wrong run',f=>{f.lease.runId='12346';},'UNCONTROLLED_WRITER'],
  ['wrong attempt',f=>{f.lease.runAttempt=1;},'UNCONTROLLED_WRITER'],
  ['wrong source',f=>{f.lease.sourceSha='e'.repeat(40);},'UNCONTROLLED_WRITER'],
  ['wrong controller',f=>{f.lease.controllerSha='e'.repeat(40);},'UNCONTROLLED_WRITER'],
  ['wrong target',f=>{f.lease.target='data-api';},'UNCONTROLLED_WRITER'],
  ['wrong operator',f=>{f.lease.operatorId++;},'UNCONTROLLED_WRITER'],
  ['wrong actual input',f=>{f.context.inputSha256='e'.repeat(64);},'WRITER_EVIDENCE'],
  ['unreviewed preflight ancestry',f=>{f.ancestry=false;},'WRITER_EVIDENCE'],
  ['unpaused protection writers',f=>{f.lease.releaseProtectionChangesPaused=false;},'UNCONTROLLED_PROTECTION'],
  ['future witness',f=>{f.witness.observedAt='2026-12-14T14:11:00Z';},'RULESET_WITNESS_EXPIRED'],
  ['witness from an earlier attempt',f=>{f.witness.observedAt='2026-12-14T13:59:59Z';},'RULESET_WITNESS_EXPIRED'],
  ['stale witness',f=>{f.run.run_started_at='2026-12-14T13:00:00Z';f.witness.observedAt='2026-12-14T13:10:00Z';},'RULESET_WITNESS_EXPIRED'],
  ['lease exceeds witness lifetime',f=>{f.lease.expiresAt='2026-12-14T15:10:00Z';},'RULESET_WITNESS_EXPIRED'],
  ['expired lease',f=>{f.lease.expiresAt='2026-12-14T14:10:00Z';},'WRITER_LEASE_EXPIRED'],
  ['new ruleset timestamp',f=>{f.protection.updated_at='2026-12-14T14:10:00Z';},'RULESET_CHANGED'],
  ['same-name replacement ruleset',f=>{f.protection.id++;},'LEDGER_UNPROTECTED'],
  ['wrong ruleset source',f=>{f.protection.source='Other/Repository';},'LEDGER_UNPROTECTED'],
  ['disabled protection',f=>{f.protection.enforcement='disabled';},'LEDGER_UNPROTECTED'],
  ['excluded ledger',f=>{f.protection.conditions.ref_name.exclude.push('refs/heads/release-state/cfb-apex');},'LEDGER_UNPROTECTED'],
  ['missing data ledger',f=>{f.protection.conditions.ref_name.include.pop();},'LEDGER_UNPROTECTED'],
  ['missing no-force rule',f=>{f.protection.rules.pop();},'LEDGER_UNPROTECTED'],
  ['changed rule parameters',f=>{f.protection.rules[0].parameters={changed:true};},'RULESET_CHANGED'],
]) test(`authority rejects ${name}`, {concurrency:false}, async t=>{
  const f=fixture(t);change(f);await assert.rejects(f.verify(),new RegExp(`HOLD_${reason}`));
});

async function promotionFixture(t) {
  const f=fixture(t);const authority=await f.verify();
  const intent={kind:'promotion-intent',authorization:authority.authorization};const bytes=Buffer.from(canonical(intent));
  const before={deploymentId:'11111111-1111-4111-8111-111111111111',versionId:'22222222-2222-4222-8222-222222222222'};
  const context={...f.context,intent,intentCommit:'f'.repeat(40),intentSha256:hash(bytes),before};
  const io={authority:f.verify,readIntent:async()=>({head:context.intentCommit,bytes,record:intent}),freshness:async()=>({mode:'UNCHANGED_DATA'}),current:async()=>({id:before.deploymentId,strategy:'percentage',created_on:'2026-12-14T13:00:00Z',versions:[{version_id:before.versionId,percentage:100}]}),main:async()=>context.sourceSha,now:()=>f.now};
  return {f,context,io};
}
test('ruleset change after preparation blocks actual promotion helper before any POST', {concurrency:false}, async t=>{
  const {f,context,io}=await promotionFixture(t);f.protection.updated_at='2026-12-14T14:10:00Z';let posts=0;
  await assert.rejects(async()=>{await assertPromotionReady(context,io);posts++;},/HOLD_RULESET_CHANGED/);assert.equal(posts,0);
});
test('reissued lease cannot replace the authority bound into a signed intent', {concurrency:false}, async t=>{
  const {f,context,io}=await promotionFixture(t);f.lease.expiresAt='2026-12-14T14:41:00Z';let posts=0;
  await assert.rejects(async()=>{await assertPromotionReady(context,io);posts++;},/HOLD_AUTHORIZATION_CHANGED/);assert.equal(posts,0);
});
test('witness-bounded deadline expiring during final read blocks actual promotion helper', {concurrency:false}, async t=>{
  const {f,context,io}=await promotionFixture(t);io.main=async()=>{f.now=Date.parse(f.lease.expiresAt);return context.sourceSha;};let posts=0;
  await assert.rejects(async()=>{await assertPromotionReady(context,io);posts++;},/HOLD_WRITER_LEASE_EXPIRED/);assert.equal(posts,0);
});
test('receipt authorization must match its exact signed parent intent',()=>{
  const intent={kind:'promotion-intent',authorization:{leaseSha256:'a'.repeat(64),ledgerRulesetWitnessSha256:'b'.repeat(64)}};
  const bytes=Buffer.from(canonical(intent));const receipt={...intent,kind:'verified-release',intentSha256:hash(bytes)};
  assert.doesNotThrow(()=>verifyIntentLink(receipt,intent,bytes));
  assert.throws(()=>verifyIntentLink({...receipt,authorization:{...intent.authorization,leaseSha256:'c'.repeat(64)}},intent,bytes),/HOLD_INTENT_LINK/);
});

for (const invalid of ['2026-02-30T05:24:15.803-08:00','2026-12-14T24:00:00Z']) test(`ruleset revision rejects rolled civil date ${invalid}`,()=>{
  assert.throws(()=>rulesetRevision(invalid),/HOLD_RULESET_REVISION/);
});
test('fresh and local authority cannot replace different authenticated ledger authority', {concurrency:false}, async t=>{
  const {context,io}=await promotionFixture(t);
  const signed={kind:'promotion-intent',authorization:{leaseSha256:'1'.repeat(64),ledgerRulesetWitnessSha256:'2'.repeat(64)}};
  const bytes=Buffer.from(canonical(signed));context.intentSha256=hash(bytes);
  io.readIntent=async()=>({head:context.intentCommit,bytes,record:signed});let posts=0;
  await assert.rejects(async()=>{await assertPromotionReady(context,io);posts++;},/HOLD_AUTHORIZATION_CHANGED/);assert.equal(posts,0);
});
