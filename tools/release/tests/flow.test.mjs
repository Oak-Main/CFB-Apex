import assert from 'node:assert/strict';
import test from 'node:test';
import { releaseFlow } from '../flow.mjs';

const D='11111111-1111-4111-8111-111111111111', V='22222222-2222-4222-8222-222222222222', C='33333333-3333-4333-8333-333333333333', N='44444444-4444-4444-8444-444444444444';
const sha='a'.repeat(40), old='b'.repeat(40), payload='c'.repeat(64);
function fixture() {
  const state={active:{id:D,strategy:'percentage',created_on:'2026-12-14T12:00:00.123456Z',versions:[{version_id:V,percentage:100}]}, main:sha, pending:false, uploads:0, posts:0, receipts:0, reads:0, log:[]};
  const candidate={sourceSha:sha,payloadSha256:payload};
  const io={
    async readEvidence(){return {kind:state.pending?'promotion-intent':'verified-release',authenticated:true,expected:{deploymentId:D,versionId:V},sourceSha:old,payloadSha256:payload};},
    async readProvider(){state.reads++;state.log.push('read');return structuredClone(state.active);},
    async readMain(){return state.main;}, async isAncestor(){return true;}, async writerControlled(){return true;},
    async uploadInactive(){state.uploads++;state.log.push('upload');return C;},
    async persistIntent(){state.pending=true;state.log.push('intent');return {durable:true,head:'intent'};},
    async confirmIntent(){assert.ok(state.pending);state.log.push('confirm');},
    async promoteOnce(){assert.ok(state.pending);state.posts++;state.log.push('post');state.active={...state.active,id:N,versions:[{version_id:C,percentage:100}]};return N;},
    async verifyPublic(){state.log.push('public');},
    async persistReceipt(){state.receipts++;state.pending=false;state.log.push('receipt');return {durable:true};},
  };
  return {state,io,candidate};
}
test('successful flow uploads inactive, persists intent, promotes once and verifies before receipt', async()=>{
  const f=fixture(); const result=await releaseFlow(f.io,{candidate:f.candidate});
  assert.equal(result.decision,'PROMOTED'); assert.equal(f.state.uploads,1);assert.equal(f.state.posts,1);assert.equal(f.state.receipts,1);
  assert.ok(f.state.log.indexOf('intent') < f.state.log.indexOf('post'));
  assert.ok(f.state.log.indexOf('public') < f.state.log.indexOf('receipt'));
  assert.equal(f.state.reads,4);
});
for(const [name,mutate] of [
  ['newer production', f=>{f.state.active.id=N;}],
  ['same version manual redeploy', f=>{f.state.active.id=N;}],
  ['split traffic', f=>{f.state.active.versions=[{version_id:V,percentage:99},{version_id:C,percentage:1}];}],
  ['unresolved intent with old provider state', f=>{f.state.pending=true;}],
  ['writer control absent', f=>{f.io.writerControlled=async()=>false;}],
  ['main changed', f=>{f.state.main=old;}],
]) test(`${name}: zero provider writes`,async()=>{
  const f=fixture();mutate(f);await assert.rejects(releaseFlow(f.io,{candidate:f.candidate}),/HOLD_/);
  assert.equal(f.state.uploads,0);assert.equal(f.state.posts,0);assert.equal(f.state.receipts,0);
});
for(const [name,mutate] of [
  ['main changes during upload', f=>{const upload=f.io.uploadInactive;f.io.uploadInactive=async()=>{const v=await upload();f.state.main=old;return v;};}],
  ['provider changes after upload', f=>{const upload=f.io.uploadInactive;f.io.uploadInactive=async()=>{const v=await upload();f.state.active.id=N;return v;};}],
  ['intent persistence fails', f=>{f.io.persistIntent=async()=>{throw new Error('storage failed');};}],
  ['intent persistence not durable', f=>{f.io.persistIntent=async()=>({durable:false});}],
  ['intent CAS confirmation fails', f=>{f.io.confirmIntent=async()=>{throw new Error('ledger changed');};}],
  ['writer lease revoked after upload', f=>{let n=0;f.io.writerControlled=async()=>++n===1;}],
]) test(`${name}: inactive upload allowed, zero traffic changes`,async()=>{
  const f=fixture();mutate(f);await assert.rejects(releaseFlow(f.io,{candidate:f.candidate}));
  assert.equal(f.state.uploads,1);assert.equal(f.state.posts,0);assert.equal(f.state.receipts,0);
});
for(const [name,mutate] of [
  ['POST response lost after activation', f=>{const post=f.io.promoteOnce;f.io.promoteOnce=async()=>{await post();throw new Error('timeout');};}],
  ['wrong returned deployment identity', f=>{const post=f.io.promoteOnce;f.io.promoteOnce=async()=>{await post();return D;};}],
  ['public source stale despite matching data', f=>{f.io.verifyPublic=async()=>{throw new Error('source mismatch');};}],
  ['receipt storage fails', f=>{f.io.persistReceipt=async()=>{throw new Error('storage failed');};}],
  ['receipt storage not durable', f=>{f.io.persistReceipt=async()=>({durable:false});}],
  ['manual write during public smoke', f=>{f.io.verifyPublic=async()=>{f.state.active.id=D;};}],
  ['split traffic after promotion', f=>{const post=f.io.promoteOnce;f.io.promoteOnce=async()=>{const id=await post();f.state.active.versions.push({version_id:V,percentage:0});return id;};}],
]) test(`${name}: no retry, no rollback, no usable receipt`,async()=>{
  const f=fixture();mutate(f);await assert.rejects(releaseFlow(f.io,{candidate:f.candidate}));
  assert.equal(f.state.posts,1);assert.equal(f.state.receipts,0);assert.equal(f.state.pending,true);
});
test('cancelled A with an in-flight POST blocks B even while GET still reports the old deployment',async()=>{
  const f=fixture();let resume;let entered;const waiting=new Promise(r=>{entered=r;});
  const post=f.io.promoteOnce;
  f.io.promoteOnce=async()=>{entered();await new Promise(r=>{resume=r;});return post();};
  const a=releaseFlow(f.io,{candidate:f.candidate});await waiting;
  assert.equal(f.state.active.id,D);assert.equal(f.state.pending,true);
  await assert.rejects(releaseFlow(f.io,{candidate:f.candidate}),/UNRESOLVED_INTENT/);
  assert.equal(f.state.uploads,1);assert.equal(f.state.posts,0);
  resume();await a;assert.equal(f.state.posts,1);
});
