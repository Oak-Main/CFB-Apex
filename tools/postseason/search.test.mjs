import {test} from 'node:test';
import assert from 'node:assert/strict';
import {baseline,evaluate,monitor,targets} from './search.mjs';
test('do not turn missing days into zero, or use the outcome as a feature',()=>{
 const days=['2026-11-20','2026-11-27','2026-12-04','2026-12-11'];
 const rows=days.map((day,i)=>[day,2,100*i]);
 const map=new Map(rows.map(([day,,v])=>[day,v]));
 assert.equal(baseline(map,'2026-12-18'),150);
 assert.equal(baseline(map,'2026-12-17'),null);
 assert.equal(evaluate([...rows,['2026-12-18',99,6000]]).tests[0].base,150);
});
test('read only the six narrow families plus the daily series',async()=>{
 let n=0;
 const result=await monitor(async q=>{n++;assert.equal(q.dataState,'final');return [];},'2025-12-01');
 assert.equal(n,1+Object.keys(targets).length);
 assert.ok(Object.values(result.groups).every(t=>t===null));
 assert.equal(result.evaluation.baselineMAE,null);
});
