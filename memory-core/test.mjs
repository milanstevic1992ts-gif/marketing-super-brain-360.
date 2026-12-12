import { append, retrieve, publicExport } from './core.mjs';
function runTests(api){
 const {append,retrieve,publicExport}=api;const t="2026-01-01T00:00:00Z",later="2026-01-02T00:00:00Z";const rec=(id="K1",extra={})=>({id,revision:1,brand_id:"demo",kind:"semantic",claim:"Example content format",sources:[{reference:"synthetic:test",observed_at:t}],status:"observed",access:"public",created_at:t,...extra});const rev=(r,status)=>({...r,revision:r.revision+1,status});const review={approved:true,criteria_met:true,reviewer:"reviewer",author:"author",evidence:"synthetic evidence",reviewed_at:t};const options={brand_id:"demo",query:"content",access:["public"],as_of:t};const assert=(v)=>{if(!v)throw Error("assertion failed")};const rejects=(f)=>{let hit=false;try{f()}catch{hit=true}assert(hit)};const promote=(r)=>{let a=append([],r);a=append(a,rev(r,"candidate"),{expectedRevision:1});a=append(a,rev(a[1],"testing"),{expectedRevision:2});return append(a,rev(a[2],"verified"),{expectedRevision:3,review})};
 const tests={
 "immutable append":()=>{const r=rec();let a=append([],r);const b=append(a,rev(r,"candidate"),{expectedRevision:1});assert(a.length===1&&b.length===2&&a[0].status==="observed");r.claim="changed";assert(a[0].claim!=="changed")},
 "revision lease":()=>rejects(()=>append(append([],rec()),rev(rec(),"candidate"),{expectedRevision:0})),
 "no direct verification":()=>rejects(()=>append([],rec("K1",{status:"verified"}))),
 "no self review":()=>{let a=promote(rec()).slice(0,3);rejects(()=>append(a,rev(a[2],"verified"),{expectedRevision:3,review:{...review,reviewer:"author"}}))},
 "missing source":()=>{let a=promote(rec()).slice(0,3);rejects(()=>append(a,{...rev(a[2],"verified"),sources:[]},{expectedRevision:3,review}))},
 "duplicate":()=>rejects(()=>append(append([],rec()),rec("K2",{claim:"EXAMPLE content FORMAT!"}))),
 "brand isolation":()=>assert(retrieve(promote(rec("K1",{brand_id:"other"})),options).length===0),
 "access isolation":()=>assert(retrieve(promote(rec("K1",{access:"restricted"})),options).length===0),
 "expiry":()=>assert(retrieve(promote(rec("K1",{valid_until:later})),{...options,as_of:later}).length===0),
 "verified recall":()=>assert(retrieve(promote(rec()),options)[0].revision===4),
 "unverified excluded":()=>assert(retrieve(append([],rec()),options).length===0),
 "scope required":()=>rejects(()=>retrieve([], {query:"content"})),
 "public export is metadata only":()=>{const a=publicExport(promote(rec()));assert(a.length===1&&!Object.hasOwn(a[0],"claim")&&!Object.hasOwn(a[0],"sources"))},
 "no access downgrade":()=>rejects(()=>append(append([],rec("K1",{access:"restricted"})),{...rev(rec("K1",{access:"restricted"}),"candidate"),access:"public"},{expectedRevision:1})),
 "cross brand relation":()=>rejects(()=>append(append([],rec()),rec("K2",{brand_id:"other",relations:[{relation:"supports",target_id:"K1"}]}))),
 "no claim rewrite":()=>rejects(()=>append(append([],rec()),{...rev(rec(),"candidate"),claim:"New fact"},{expectedRevision:1})),
 "conflict blocks promotion":()=>{let a=promote(rec());const b=rec("K2",{claim:"Other content",relations:[{relation:"contradicts",target_id:"K1"}]});a=append(a,b);a=append(a,rev(b,"candidate"),{expectedRevision:1});a=append(a,rev(a.at(-1),"testing"),{expectedRevision:2});rejects(()=>append(a,rev(a.at(-1),"verified"),{expectedRevision:3,review}))},
 "retirement removes recall":()=>{let a=promote(rec());const r=rev(a.at(-1),"retired");delete r.reviewer;delete r.reviewed_at;a=append(a,r,{expectedRevision:4});assert(retrieve(a,options).length===0)},
 "owner approval strategic":()=>{const r=rec("K1",{kind:"strategic"});let a=append([],r);a=append(a,rev(r,"candidate"),{expectedRevision:1});a=append(a,rev(a.at(-1),"testing"),{expectedRevision:2});rejects(()=>append(a,rev(a.at(-1),"verified"),{expectedRevision:3,review}))}
 };return Object.entries(tests).map(([name,fn])=>{try{fn();return {name,pass:true}}catch(e){return {name,pass:false,error:String(e)}}})
}
const results = runTests({append,retrieve,publicExport});
for(const r of results) console.log(r.pass ? 'PASS '+r.name : 'FAIL '+r.name+' '+r.error);
if(results.some(r=>!r.pass)) process.exitCode=1;
