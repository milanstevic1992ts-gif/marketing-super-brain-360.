export function id(x){return typeof x==="string"&&/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$/.test(x)}

export function amount(x){return Number.isSafeInteger(x)&&x>=0}

export function vector(x,keys){return !!x&&typeof x==="object"&&!Array.isArray(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k)&&amount(x[k]))}

export function createLedger(spec){
 if(!spec||!["budgetId","brandId","windowId","policyRevision"].every(k=>id(spec[k]))||!spec.limits||typeof spec.limits!=="object"||Array.isArray(spec.limits))throw Error("invalid budget");
 const keys=Object.keys(spec.limits).sort();
 if(!keys.length||keys.length>32||!keys.every(id)||!vector(spec.limits,keys))throw Error("invalid limits");
 return {budgetId:spec.budgetId,brandId:spec.brandId,windowId:spec.windowId,policyRevision:spec.policyRevision,keys,limits:{...spec.limits},spent:Object.fromEntries(keys.map(k=>[k,0])),reserved:Object.fromEntries(keys.map(k=>[k,0])),version:0,blocked:false,entries:[]};
}

export function transition(l,e,c){
 const fail=reason=>({ok:false,reason,ledger:l});
 if(!l||!e||!c||c.verified!==true||c.authorized!==true||c.budgetId!==l.budgetId||c.brandId!==l.brandId||c.windowId!==l.windowId||c.policyRevision!==l.policyRevision||!id(c.actorId)||!id(e.eventId)||!id(e.runId)||!id(e.jobId)||!Number.isSafeInteger(e.expectedVersion))return fail("unverified_scope");
 const keys=l.keys;
 if(!["reserve","uncertain","settle","release"].includes(e.type))return fail("invalid_event");
 if((["reserve","settle"].includes(e.type)&&!vector(e.units,keys))||(!["reserve","settle"].includes(e.type)&&e.units!==null))return fail("invalid_units");
 if(!id(e.evidenceRef))return fail("missing_evidence");
 const canonical=JSON.stringify([e.type,e.eventId,e.runId,e.jobId,e.expectedVersion,e.evidenceRef,e.units===null?null:keys.map(k=>e.units[k]),c.actorId]);
 const old=l.entries.find(x=>x.eventId===e.eventId);
 if(old)return old.canonical===canonical?{ok:true,duplicate:true,ledger:l}:{...fail("event_conflict")};
 if(e.expectedVersion!==l.version)return fail("stale_version");
 const history=l.entries.filter(x=>x.runId===e.runId),prior=history.at(-1),reservation=history.find(x=>x.type==="reserve");
 if(prior&&prior.jobId!==e.jobId)return fail("job_mismatch");
 const n={...l,spent:{...l.spent},reserved:{...l.reserved},version:l.version+1,entries:[...l.entries]};
 if(e.type==="reserve"){
  if(prior||l.blocked||c.windowOpen!==true||c.jobLeaseVerified!==true||c.quoteVerified!==true||c.hardCapVerified!==true||c.mandateRefVerified!==true)return fail("reservation_not_allowed");
  if(l.entries.some(x=>x.jobId===e.jobId&&["reserve","uncertain"].includes(x.type)&&!l.entries.some(y=>y.runId===x.runId&&["settle","release"].includes(y.type))))return fail("job_has_pending_run");
  if(keys.some(k=>!Number.isSafeInteger(l.spent[k]+l.reserved[k]+e.units[k])||l.spent[k]+l.reserved[k]+e.units[k]>l.limits[k]))return fail("budget_exceeded");
  for(const k of keys)n.reserved[k]+=e.units[k];
 }else{
  if(!reservation||!["reserve","uncertain"].includes(prior?.type))return fail("no_open_reservation");
  if(e.type==="uncertain"){if(prior.type!=="reserve")return fail("already_uncertain");}
  if(e.type==="settle"||e.type==="release"){
   if(c.providerReconciled!==true||(e.type==="release"&&c.noChargeVerified!==true)||(e.type==="settle"&&c.actualUsageVerified!==true))return fail("reconciliation_required");
   if(keys.some(k=>l.reserved[k]<reservation.units[k]||(e.type==="settle"&&!Number.isSafeInteger(l.spent[k]+e.units[k]))))return fail("ledger_integrity");
   for(const k of keys){n.reserved[k]-=reservation.units[k];if(e.type==="settle"){n.spent[k]+=e.units[k];if(e.units[k]>reservation.units[k]||n.spent[k]>l.limits[k]-n.reserved[k])n.blocked=true;}}
  }
 }
 n.entries.push({eventId:e.eventId,runId:e.runId,jobId:e.jobId,type:e.type,units:e.units===null?null:{...e.units},evidenceRef:e.evidenceRef,canonical});
 return {ok:true,duplicate:false,ledger:n};
}

export function chooseModel(task,candidates,ctx){
 if(!task||!ctx||ctx.verified!==true||!id(task.jobId)||!id(task.qualityProtocol)||!id(task.capability)||!id(task.dataClass)||!amount(task.minQuality)||task.minQuality>100||!amount(task.maxLatencyMs)||!amount(task.maxAttempts)||task.maxAttempts===0||!amount(task.attemptsUsed)||task.attemptsUsed>=task.maxAttempts||!Array.isArray(candidates)||!Array.isArray(ctx.allowedModelIds)||!id(ctx.catalogRevision)||!id(ctx.costBasis))return {status:"blocked",modelId:null};
 const eligible=candidates.filter(x=>x&&id(x.modelId)&&ctx.allowedModelIds.includes(x.modelId)&&x.catalogRevision===ctx.catalogRevision&&x.costBasis===ctx.costBasis&&x.available===true&&x.accessVerified===true&&x.quoteVerified===true&&x.hardCapVerified===true&&x.qualityVerified===true&&x.qualityProtocol===task.qualityProtocol&&Array.isArray(x.capabilities)&&x.capabilities.includes(task.capability)&&Array.isArray(x.allowedDataClasses)&&x.allowedDataClasses.includes(task.dataClass)&&amount(x.quality)&&x.quality<=100&&x.quality>=task.minQuality&&amount(x.latencyMs)&&x.latencyMs<=task.maxLatencyMs&&amount(x.comparableCost)&&x.budgetFit===true);
 if(new Set(eligible.map(x=>x.modelId)).size!==eligible.length)return {status:"blocked",modelId:null};
 eligible.sort((a,b)=>a.comparableCost-b.comparableCost||b.quality-a.quality||a.latencyMs-b.latencyMs||(a.modelId<b.modelId?-1:1));
 return eligible.length?{status:"candidate",modelId:eligible[0].modelId,executionAuthorized:false}:{status:"no_eligible_model",modelId:null};
}

export function performance(cost,leads){
 if(!cost||!leads||cost.verified!==true||leads.verified!==true||cost.complete!==true||leads.complete!==true||!["brandId","campaignId","windowId","scopeId"].every(k=>id(cost[k])&&cost[k]===leads[k])||!id(cost.unit)||!amount(cost.value)||!amount(leads.value)||leads.metric!=="qualified_inquiries"||leads.value===0)return {costPerQualifiedLead:null,status:"unavailable"};
 return {costPerQualifiedLead:cost.value/leads.value,unit:cost.unit,status:"observed",causalityEstablished:false};
}
