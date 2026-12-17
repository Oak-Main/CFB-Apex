// Private, read-only Search Console monitor. Never import this file into the Worker.
// Pass a short-lived, read-only Google bearer via the process environment only.
import { pathToFileURL } from 'node:url';
export const property = 'sc-domain:cfbapex.com';
export const targets = {
  channel: '((indiana.*byu|byu.*indiana|tennessee.*iowa|iowa.*tennessee|boise.*texas|texas.*boise|miami.*texas tech|texas tech.*miami)|((bowl|cfp|playoff).*(tv|channel|kickoff|broadcast|tbs|tnt)))',
  travel: '((byu|lavell|neyland|tennessee|texas|dkr|hard rock|snapdragon|poinsettia|holiday bowl).*(parking|gate|bag|entry|shuttle))',
  bracket: '(playoff bracket|cfp bracket|24.team|first.round bye|peach bowl|fiesta bowl|cotton bowl|rose bowl)',
  availability: '(availability report|college football injur|cfp injur|byu injur|indiana injur)',
  scores: '(tulsa.*kennesaw|kennesaw.*tulsa|north texas.*buffalo|buffalo.*north texas|bowl.*(score|final))',
  sanDiego: '(poinsettia bowl|holiday bowl|stanford.*oregon state|oregon state.*stanford|duke.*arizona|arizona.*duke)',
};
const shifted=(d,n)=>new Date(Date.parse(d+'T00:00Z')+n*86400000).toISOString().slice(0,10);
export function baseline(map,date) {
  const samples=[7,14,21,28].map(n=>map.get(shifted(date,-n)));
  if(samples.some(s=>!Number.isFinite(s)))return null;
  return samples.reduce((a,b)=>a+b,0)/4;
}
export function evaluate(rows) {
  const map=new Map(rows.map(([day,,impressions])=>[day,Number(impressions)]));
  // Original multiplier frozen using Nov 21–23. Start after the original Dec 3 test.
  const tests=[...map].filter(([day])=>day>"2026-12-03").map(([day,value])=>{
    const base=baseline(map,day);
    return base==null?null:{day,value,base,adjusted:base*880/575};
  }).filter(Boolean);
  const mae=key=>tests.length?tests.reduce((acc,r)=>acc+Math.abs(r[key]-r.value),0)/tests.length:null;
  return {tests,baselineMAE:mae("base"),adjustedMAE:mae("adjusted")};
}
export async function monitor(query,end) {
  const now=new Date().toISOString();
  if(!/^\d{4}-\d\d-\d\d$/.test(end)||shifted(end,0)!==end||end>=now.slice(0,10))throw Error("Invalid end date");
  const base={type:"web",dataState:"final",endDate:end,startDate:shifted(end,-89)};
  const daily=await query({...base,dimensions:["date"]});
  const rows=daily.map(r=>[r.keys[0],r.clicks,r.impressions]);
  const groups={};
  for(const [name,pattern] of Object.entries(targets)) {
    const metrics=await query({...base,startDate:shifted(end,-27),dimensions:["date"],dimensionFilterGroups:[{filters:[{dimension:"query",operator:"includingRegex",expression:"(?i)"+pattern}]}]});
    groups[name]=metrics.length?metrics.map(r=>[r.keys[0],r.clicks,r.impressions]):null;
  }
  const map=new Map(rows.map(([d,,v])=>[d,v]));
  const forecasts=[3,4,5,6,7].map(n=>{
    const date=shifted(end,n),value=baseline(map,date);
    return {date,base:value,adjusted:value===null?null:value*880/575};
  });
  return {property,asOf:now,end,units:"date, clicks, impressions",note:"Groups can overlap. Missing and anonymized queries are unknown. Never total the groups.",groups,forecasts,evaluation:evaluate(rows)};
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  const token=process.env.CFB_GSC_ACCESS_TOKEN;
  if(!token)throw Error("Missing read-only Google authorization");
  const request=async body=>{
    const response=await fetch("https://searchconsole.googleapis.com/webmasters/v3/sites/sc-domain%3Acfbapex.com/searchAnalytics/query",{
      method:"POST",redirect:"error",headers:{authorization:"Bearer "+token,"content-type":"application/json"},
      body:JSON.stringify(body),signal:AbortSignal.timeout(30000)});
    if(!response.ok)throw Error("Search Console HTTP "+response.status);
    return (await response.json()).rows??[];
  };
  console.log(JSON.stringify(await monitor(request,process.argv[2]),null,2));
}
