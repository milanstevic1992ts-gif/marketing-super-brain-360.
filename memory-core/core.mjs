function normalize(s){return String(s).normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]+/gu," ").trim()}

function latest(records){const m=new Map();for(const r of records){if(!m.has(r.id)||m.get(r.id).revision<r.revision)m.set(r.id,r)}return [...m.values()]}

function fail(message){throw new Error(message)}

function dateOk(s){return typeof s==="string"&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,19)===s.slice(0,19)}

function active(r){return !["rejected","superseded","retired"].includes(r.status)}

function append(records,input,{expectedRevision=0,review=null}={}){
 const r=JSON.parse(JSON.stringify(input));const old=latest(records).find(x=>x.id===r.id);const fields=["id","brand_id","claim"];
 if(fields.some(k=>typeof r[k]!=="string"||!r[k].trim())||!normalize(r.claim)||!Number.isInteger(r.revision)||r.revision<1||!dateOk(r.created_at))fail("invalid record");
 if(!["semantic","episodic","procedural","strategic","metacognitive"].includes(r.kind)||!["public","internal","restricted"].includes(r.access))fail("invalid classification");
 if(!Array.isArray(r.sources)||r.sources.some(s=>!s||typeof s.reference!=="string"||!s.reference.trim()||!dateOk(s.observed_at)||Date.parse(s.observed_at)>Date.parse(r.created_at)))fail("invalid sources");
 if(r.valid_until!=null&&(!dateOk(r.valid_until)||Date.parse(r.valid_until)<=Date.parse(r.created_at)))fail("invalid expiry");
 if(r.confidence!=null&&(!Number.isFinite(r.confidence)||r.confidence<0||r.confidence>1))fail("invalid confidence");
 if((old?.revision??0)!==expectedRevision||r.revision!==expectedRevision+1)fail("revision conflict");
 if(old&&(r.brand_id!==old.brand_id||r.kind!==old.kind||r.access!==old.access||Date.parse(r.created_at)<Date.parse(old.created_at)))fail("identity or access change");
 const transitions={observed:["candidate","rejected"],candidate:["testing","rejected","inconclusive"],testing:["verified","rejected","inconclusive"],verified:["superseded","retired"],inconclusive:["candidate","retired"],rejected:[],superseded:[],retired:[]};
 if(old?!transitions[old.status]?.includes(r.status):r.status!=="observed")fail("invalid transition");
 if(old&&normalize(r.claim)!==normalize(old.claim))fail("claim change requires new ID");
 const rows=latest(records);if(active(r)&&rows.some(x=>x.id!==r.id&&x.brand_id===r.brand_id&&active(x)&&normalize(x.claim)===normalize(r.claim)))fail("duplicate candidate");
 if(r.relations!=null&&!Array.isArray(r.relations))fail("invalid relations");
 for(const rel of r.relations??[]){if(!rel||!["supports","contradicts","derived_from","supersedes","applies_to","tested_by"].includes(rel.relation)||rel.target_id===r.id)fail("invalid relation");if(rel.relation==="tested_by")fail("external experiment references not enabled");const target=rows.find(x=>x.id===rel.target_id&&x.brand_id===r.brand_id);if(!target||["public","internal","restricted"].indexOf(target.access)>["public","internal","restricted"].indexOf(r.access))fail("unavailable relation target")}
 if(r.status==="verified"){
  if(!review||review.approved!==true||typeof review.reviewer!=="string"||!review.reviewer.trim()||typeof review.author!=="string"||!review.author.trim()||review.reviewer.trim().toLowerCase()===review.author.trim().toLowerCase()||typeof review.evidence!=="string"||!review.evidence.trim()||!dateOk(review.reviewed_at)||Date.parse(review.reviewed_at)>Date.parse(r.created_at)||Date.parse(review.reviewed_at)<Date.parse(old.created_at)||review.criteria_met!==true||r.sources.length===0)fail("independent review required");
  if(r.kind==="strategic"&&review.owner_approved!==true)fail("owner approval required");
  if((r.relations??[]).some(z=>z.relation==="contradicts"&&rows.some(x=>x.id===z.target_id&&x.status==="verified"))||rows.some(x=>x.brand_id===r.brand_id&&x.status==="verified"&&(x.relations??[]).some(z=>z.relation==="contradicts"&&z.target_id===r.id)))fail("unresolved conflict");
  r.reviewer=review.reviewer;r.reviewed_at=review.reviewed_at;
 }else if(r.reviewer!=null||r.reviewed_at!=null){fail("review metadata reserved")}
 return [...records, r]
}

function retrieve(records,{brand_id,query,access,as_of,limit=10}){
 if(typeof brand_id!=="string"||!brand_id.trim()||!Array.isArray(access)||!access.length||access.some(x=>!["public","internal","restricted"].includes(x))||!dateOk(as_of)||!Number.isInteger(limit)||limit<1||limit>100||typeof query!=="string"||!normalize(query))fail("explicit retrieval scope required");
 const words=[...new Set(normalize(query).split(" "))];const scope=latest(records.filter(r=>Date.parse(r.created_at)<=Date.parse(as_of))).filter(r=>r.brand_id===brand_id&&access.includes(r.access)&&r.status==="verified"&&(!r.valid_until||Date.parse(r.valid_until)>Date.parse(as_of)));
 return scope.filter(r=>!scope.some(x=>(x.relations??[]).some(z=>z.relation==="contradicts"&&z.target_id===r.id))&&!(r.relations??[]).some(z=>z.relation==="contradicts"&&scope.some(x=>x.id===z.target_id))).map(r=>({r,score:words.filter(w=>normalize(r.claim).split(" ").includes(w)).length})).filter(x=>x.score>0).sort((a,b)=>b.score-a.score||(b.r.confidence??0)-(a.r.confidence??0)|| (a.r.id<b.r.id?-1:a.r.id>b.r.id?1:0)).slice(0,limit).map(x=>JSON.parse(JSON.stringify(x.r)))
}

function publicExport(records){return latest(records).filter(r=>r.access==="public"&&r.status==="verified").map(r=>({id:r.id,revision:r.revision,kind:r.kind,status:r.status,access:r.access}));}
export { append, retrieve, publicExport };
