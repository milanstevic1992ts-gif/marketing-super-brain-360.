export function nonempty(v){return typeof v==="string"&&v.trim().length>0}

export function uniqueList(v){return Array.isArray(v)&&v.every(nonempty)&&new Set(v).size===v.length}

export function findUnique(items,id){if(!Array.isArray(items))return null;const matches=items.filter(x=>x&&x.id===id);return matches.length===1?matches[0]:null}

export function assessStrategy(profile,plan,ctx){
 const errors=[];const need=(ok,code)=>{if(!ok)errors.push(code)};
 if(!profile||!plan||!ctx)return {ready:false,errors:["missing_input"],brief:null};
 need(nonempty(profile.brandId)&&profile.brandId===plan.brandId&&ctx.brandId===plan.brandId,"brand_scope");
 need(nonempty(profile.revision)&&profile.revision===plan.profileRevision&&ctx.currentProfileRevision===profile.revision,"profile_revision");
 need(ctx.verified===true&&ctx.profileApproved===true&&nonempty(ctx.mandateRef),"owner_profile_or_mandate_unverified");
 need(nonempty(plan.campaignId)&&nonempty(plan.strategyRevision),"strategy_identity");
 const service=findUnique(profile.services,plan.serviceId),offer=findUnique(service?.offers,plan.offerId),diff=findUnique(service?.differentiators,plan.differentiatorId);
 need(!!service,"service_unknown");
 need(nonempty(plan.areaId)&&uniqueList(service?.areaIds)&&service.areaIds.includes(plan.areaId)&&!!findUnique(profile.areas,plan.areaId),"outside_service_area");
 need(nonempty(plan.audienceId)&&uniqueList(service?.audienceIds)&&service.audienceIds.includes(plan.audienceId)&&!!findUnique(profile.audiences,plan.audienceId),"audience_mismatch");
 need(!!offer,"offer_unknown");need(!!diff,"differentiator_unknown");
 const validEvidence=(item)=>!!item&&uniqueList(item.evidenceRefs)&&item.evidenceRefs.length>0&&uniqueList(ctx.verifiedEvidenceRefs)&&item.evidenceRefs.every(ref=>ctx.verifiedEvidenceRefs.includes(ref));
 need(validEvidence(offer),"offer_evidence_missing");need(validEvidence(diff),"differentiator_evidence_missing");
 need(nonempty(plan.customerNeed)&&nonempty(plan.objection)&&nonempty(plan.hypothesis),"customer_reasoning_incomplete");
 need(ctx.capacity?.serviceId===plan.serviceId&&ctx.capacity?.areaId===plan.areaId&&ctx.capacity?.status==="available"&&nonempty(ctx.capacity?.evidenceRef),"capacity_unverified");
 need(nonempty(plan.ctaId)&&uniqueList(ctx.approvedCtaIds)&&ctx.approvedCtaIds.includes(plan.ctaId)&&uniqueList(profile.ctaIds)&&profile.ctaIds.includes(plan.ctaId),"cta_unapproved");
 const commercial=["qualified_inquiries","site_visits","quotes_sent","quotes_accepted","completed_jobs"],m=plan.measurement;
 need(!!m&&commercial.includes(m.metric)&&Number.isInteger(m.target)&&m.target>0&&nonempty(m.sourceId)&&uniqueList(ctx.approvedMeasurementSources)&&ctx.approvedMeasurementSources.includes(m.sourceId)&&Number.isInteger(m.windowDays)&&m.windowDays>0&&m.windowDays<=365,"commercial_measurement_invalid");
 need(m?.baseline===null||(Number.isInteger(m?.baseline)&&m.baseline>=0),"baseline_invalid");
 need(m?.baseline===null?nonempty(m?.baselineMissingReason):nonempty(m?.baselineEvidenceRef)&&uniqueList(ctx.verifiedEvidenceRefs)&&ctx.verifiedEvidenceRefs.includes(m.baselineEvidenceRef),"baseline_provenance_missing");
 need(uniqueList(plan.channels)&&plan.channels.length>0&&uniqueList(ctx.approvedChannels)&&plan.channels.every(c=>ctx.approvedChannels.includes(c)),"channel_unapproved");
 if(errors.length)return {ready:false,errors,brief:null};
 return {ready:true,errors:[],brief:{brandId:plan.brandId,campaignId:plan.campaignId,strategyRevision:plan.strategyRevision,profileRevision:plan.profileRevision,serviceId:plan.serviceId,areaId:plan.areaId,audienceId:plan.audienceId,offerId:plan.offerId,differentiatorId:plan.differentiatorId,customerNeed:plan.customerNeed,objection:plan.objection,hypothesis:plan.hypothesis,ctaId:plan.ctaId,channels:[...plan.channels],measurement:{...m},evidenceRefs:[...new Set([...offer.evidenceRefs,...diff.evidenceRefs,ctx.capacity.evidenceRef,...(m.baseline===null?[]:[m.baselineEvidenceRef])])],mandateRef:ctx.mandateRef,deliveryAuthorized:false}};
}

export function rankOpportunity(input){
 const keys=["demand","serviceFit","capacity","commercialValue","evidenceQuality"];
 if(!input||!keys.every(k=>Number.isInteger(input[k])&&input[k]>=1&&input[k]<=5))return {score:null,status:"insufficient_evidence"};
 if(input.capacity===1||input.serviceFit===1)return {score:null,status:"hold"};
 const weights=[25,25,20,20,10];return {score:keys.reduce((sum,k,i)=>sum+input[k]*weights[i]/5,0),status:"candidate",method:"heuristic_v1_not_prediction"};
}

export function assessOutcome(baseline,observed){
 const valid=x=>x&&nonempty(x.brandId)&&nonempty(x.metric)&&nonempty(x.sourceId)&&nonempty(x.scopeId)&&nonempty(x.definitionRevision)&&nonempty(x.evidenceRef)&&Number.isInteger(x.windowDays)&&x.windowDays>0;
 if(!valid(baseline)||!valid(observed))return {delta:null,status:"unverified"};
 for(const k of ["brandId","metric","sourceId","scopeId","definitionRevision","windowDays"])if(baseline[k]!==observed[k])return {delta:null,status:"incomparable"};
 if(baseline.value===null||observed.value===null)return {delta:null,status:"missing"};
 if(!Number.isInteger(baseline.value)||baseline.value<0||!Number.isInteger(observed.value)||observed.value<0)return {delta:null,status:"invalid"};
 return {delta:observed.value-baseline.value,status:"observation_only",causalityEstablished:false,knowledgePromotion:false};
}
