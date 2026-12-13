import {shareDecision} from "../../corporate/v3.2/core.mjs";

export function id(x){return typeof x==="string"&&/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$/.test(x)}

export function iso(x){return typeof x==="string"&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString()===x}

export function refs(x){return Array.isArray(x)&&x.every(id)&&new Set(x).size===x.length}

export function scope(q,c){return !!q&&!!c&&c.authenticated===true&&c.learningAuthorized===true&&id(c.actorId)&&["companyId","brandId"].every(k=>id(q[k])&&q[k]===c[k])}

export function positive(x){return Number.isSafeInteger(x)&&x>0}

export function planReuse(record,request,c){
 const fail=reason=>({eligible:false,reason,plan:null,actionAuthorized:false});
 if(!scope(request,c)||!record||!id(request.reuseId)||!id(request.taskId)||!id(request.sessionId)||!id(request.subjectId)||!id(request.objectiveRef)||!id(request.mandateRef)||request.mandateRef!==c.mandateRef||request.destinationDepartment!==c.department||c.taskScopeVerified!==true||c.currentSourceRevision!==record.revision||c.sourceCurrentVerified!==true||c.sourceNotRevoked!==true||c.grantActiveVerified!==true||c.conflictsResolved!==true||!iso(c.asOf)||!iso(c.sourceReviewAt)||c.asOf>=c.sourceReviewAt||!refs(c.readableRefs)||!c.readableRefs.includes(request.objectiveRef))return fail("scope_or_stale_source");
 const shared=shareDecision(record,request,c);
 if(!shared.eligible)return fail(shared.reason);
 if(!c.readableRefs.includes(shared.reference.derivativeRef)||c.recipientAccessVerified!==true||c.applicabilityReviewed!==true)return fail("derivative_or_applicability");
 return {eligible:true,reason:null,plan:{reuseId:request.reuseId,companyId:request.companyId,brandId:request.brandId,sourceRecordId:record.recordId,sourceRevision:record.revision,sourceDepartment:record.department,destinationDepartment:request.destinationDepartment,purpose:request.purpose,taskId:request.taskId,sessionId:request.sessionId,subjectId:request.subjectId,objectiveRef:request.objectiveRef,mandateRef:request.mandateRef,derivativeRef:shared.reference.derivativeRef,grantRef:shared.reference.grantRef,expiresAt:shared.reference.expiresAt,sourceReviewAt:c.sourceReviewAt,state:"candidate",persisted:false},actionAuthorized:false};
}

export function receipt(plan,record,request,c){
 const fail=reason=>({ok:false,reason,receipt:null,actionAuthorized:false});
 if(!plan||plan.state!=="candidate"||!scope(plan,c)||c.planReadbackVerified!==true||c.currentTaskId!==plan.taskId||c.currentSessionId!==plan.sessionId||!id(c.receiptId)||!id(c.receiptEvidenceRef)||!refs(c.readableRefs)||!c.readableRefs.includes(c.receiptEvidenceRef)||c.actualDerivativeReadback!==true)return fail("receipt_scope");
 const fresh=planReuse(record,request,c);
 if(!fresh.eligible)return fail("grant_or_source_changed");
 const keys=Object.keys(fresh.plan);
 if(keys.some(k=>k!=="persisted"&&plan[k]!==fresh.plan[k]))return fail("plan_changed");
 return {ok:true,reason:null,receipt:{...fresh.plan,receiptId:c.receiptId,receiptEvidenceRef:c.receiptEvidenceRef,recipientActorId:c.actorId,receivedAt:c.asOf,state:"acknowledged",persisted:false},actionAuthorized:false};
}

export function reuseKey(r){if(!r||!["companyId","brandId","sourceRecordId","destinationDepartment","purpose","taskId"].every(k=>id(r[k]))||!positive(r.sourceRevision))throw Error("invalid reuse");return JSON.stringify([r.companyId,r.brandId,r.sourceRecordId,r.sourceRevision,r.destinationDepartment,r.purpose,r.taskId])}

export function reconcile(plans,prior,c){
 const fail=reason=>({ready:false,reason,actions:[]});
 if(!c||c.authenticated!==true||c.learningAuthorized!==true||c.registryComplete!==true||!id(c.registryRevision)||!Array.isArray(plans)||!Array.isArray(prior))return fail("registry");
 const seen=new Map(),ids=new Set(),pending=new Set(),out=[];
 try{
 for(const x of prior){if(!scope(x,c)||x.destinationDepartment!==c.department||!id(x.reuseId)||ids.has(x.reuseId)||seen.has(reuseKey(x))||!["candidate","acknowledged","observed","closed","revoked"].includes(x.state))return fail("duplicate_or_scope");seen.set(reuseKey(x),x);ids.add(x.reuseId)}
 for(const x of plans){if(!scope(x,c)||x.destinationDepartment!==c.department||x.state!=="candidate"||!id(x.reuseId))return fail("scope");const k=reuseKey(x),old=seen.get(k);if(pending.has(k))return fail("duplicate_plan");pending.add(k);
 if(ids.has(x.reuseId)&&old?.reuseId!==x.reuseId)return fail("reuse_id_conflict");
 const binding=["grantRef","derivativeRef","expiresAt","objectiveRef","mandateRef","subjectId"];
 out.push({key:k,reuseId:old?.reuseId??x.reuseId,action:!old?"propose_new":old.state==="revoked"?"blocked_revoked":binding.some(b=>old[b]!==x[b])?"reconcile_changed_grant":"reuse_existing"});
 }
 }catch{return fail("invalid_identity")}
 return {ready:true,reason:null,registryRevision:c.registryRevision,actions:out,persisted:false};
}

export function observeOutcome(r,record,request,outcome,c){
 const fail=reason=>({ok:false,reason,observation:null});
 if(!r||r.state!=="acknowledged"||!scope(r,c)||c.receiptReadbackVerified!==true||c.currentTaskId!==r.taskId||c.currentSessionId!==r.sessionId||r.recipientActorId!==c.actorId||!iso(r.receivedAt)||!iso(c.asOf)||r.receivedAt>c.asOf||!outcome||!id(outcome.outcomeId)||!id(outcome.evidenceRef)||!id(outcome.contentRef)||!refs(c.readableRefs)||![outcome.evidenceRef,outcome.contentRef].every(x=>c.readableRefs.includes(x))||c.outcomeReadbackVerified!==true)return fail("receipt_or_evidence");
 const fresh=planReuse(record,request,c);
 if(!fresh.eligible||Object.keys(fresh.plan).some(k=>!["state","persisted"].includes(k)&&fresh.plan[k]!==r[k]))return fail("grant_or_source_changed");
 if(!["applied","not_applied","failed","inconclusive"].includes(outcome.application)||!["benefit_observed","no_benefit_observed","harm_observed","unknown"].includes(outcome.effect))return fail("classification");
 if(outcome.application!=="applied"&&outcome.effect!=="unknown")return fail("unsupported_effect");
 let metric=null;
 if(outcome.effect!=="unknown"){
 const x=outcome.metric;
 if(!x||!["metricId","unit","scopeId","methodRevision","windowId"].every(k=>id(x[k]))||!Number.isFinite(x.baseline)||!Number.isFinite(x.observed)||!positive(x.sample)||!["higher","lower"].includes(x.direction)||c.measurementVerified!==true||c.comparabilityVerified!==true)return fail("measurement");
 const delta=x.direction==="higher"?x.observed-x.baseline:x.baseline-x.observed;
 if((outcome.effect==="benefit_observed"&&delta<=0)||(outcome.effect==="no_benefit_observed"&&delta!==0)||(outcome.effect==="harm_observed"&&delta>=0))return fail("effect_mismatch");
 metric={metricId:x.metricId,unit:x.unit,scopeId:x.scopeId,methodRevision:x.methodRevision,windowId:x.windowId,baseline:x.baseline,observed:x.observed,sample:x.sample,direction:x.direction,delta};
 }
 return {ok:true,reason:null,observation:{companyId:r.companyId,brandId:r.brandId,department:r.destinationDepartment,recordId:outcome.outcomeId,subjectId:r.subjectId,sessionId:r.sessionId,projectId:null,kind:outcome.application==="failed"?"failure":"lesson",claimType:metric?"measured_result":"observation",access:"restricted",evidenceRef:outcome.evidenceRef,contentRef:outcome.contentRef,relatedRefs:[],observedAt:c.asOf,mandateRef:r.mandateRef},application:outcome.application,effect:outcome.effect,metric,sourceRecordId:r.sourceRecordId,sourceRevision:r.sourceRevision,reuseId:r.reuseId,causalityEstablished:false,knowledgePromotion:false,persisted:false};
}
