export function token(v){return typeof v==="string"&&/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$/.test(v)}

export function textOk(v){return typeof v==="string"&&v.trim().length>0}

export function refs(v){return Array.isArray(v)&&v.every(token)&&new Set(v).size===v.length}

export function iso(v){return typeof v==="string"&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString()===v}

export function scope(q,c){return !!q&&!!c&&c.authenticated===true&&c.researchAuthorized===true&&token(c.actorId)&&["companyId","brandId"].every(k=>token(q[k])&&q[k]===c[k])}

export function researchBrief(q,c){
 const fail=reason=>({ready:false,reason,brief:null});
 if(!scope(q,c)||!["researchId","subjectId","sessionId","mandateRef","contextRef"].every(k=>token(q[k]))||q.mandateRef!==c.mandateRef||!Number.isSafeInteger(q.revision)||q.revision<1||q.revision!==c.currentResearchRevision||!refs(c.readableRefs)||!c.readableRefs.includes(q.contextRef)||c.contextReadback!==true)return fail("scope_or_context");
 if(!["material","tool","method","recurring_issue","standard","quality","productivity"].includes(q.topic)||!["low","elevated","unknown"].includes(q.risk)||![q.question,q.hypothesis,q.applicationScope,q.metric].every(textOk)||!token(q.jurisdictionId)||!iso(c.asOf))return fail("incomplete_question");
 if(!["field_problem","proactive_research"].includes(q.origin))return fail("origin");
 if(q.origin==="field_problem"&&(!token(q.projectId)||!token(q.problemRef)||!c.readableRefs.includes(q.problemRef)||c.fieldHandoffVerified!==true))return fail("field_evidence");
 if(q.origin==="proactive_research"&&(q.projectId!=null||q.problemRef!=null))return fail("ambiguous_origin");
 return {ready:true,reason:null,brief:{...q,mode:"desk_research_only",siteWorkAuthorized:false,purchaseAuthorized:false}};
}

export function assessEvidence(q,sources,c){
 const fail=reason=>({ready:false,reason,review:null});
 if(!researchBrief(q,c).ready||!Array.isArray(sources)||!sources.length||!refs(c.verifiedSourceRefs))return fail("unverified_research");
 const ids=new Set(),current=[],excluded=[];
 for(const a of sources){
 if(!a||!token(a.id)||ids.has(a.id)||!token(a.evidenceRef)||!token(a.publisherId)||!token(a.documentRevision)||!["regulator","standard_body","manufacturer","independent_study","field_record","community","commercial"].includes(a.kind)||!iso(a.retrievedAt)||a.retrievedAt>c.asOf||!iso(a.reviewAt)||a.reviewAt<=a.retrievedAt||!["supports","contradicts","context_only"].includes(a.relation)||!["matched","partial","unknown"].includes(a.applicability)||!["full","partial","snippet"].includes(a.access))return fail("malformed_source");
 ids.add(a.id);
 if(!c.verifiedSourceRefs.includes(a.evidenceRef)||a.reviewAt<=c.asOf||a.access!=="full"||a.applicability!=="matched"){excluded.push(a.id);continue}
 current.push(a);
 }
 const contradictions=current.filter(a=>a.relation==="contradicts").map(a=>a.id);
 const primary=current.filter(a=>["regulator","standard_body","manufacturer","independent_study","field_record"].includes(a.kind)&&a.relation==="supports");
 const authority=current.filter(a=>["regulator","standard_body"].includes(a.kind));
 const manufacturer=current.filter(a=>a.kind==="manufacturer");
 const needsRegulatory=q.risk!=="low"||q.topic==="standard";
 const needsProduct=q.topic==="material"||q.topic==="tool";
 const ready=primary.length>0&&(!needsRegulatory||authority.length>0)&&(!needsProduct||manufacturer.length>0)&&contradictions.length===0;
 return {ready,reason:ready?null:"evidence_gap_or_conflict",review:{researchId:q.researchId,researchRevision:q.revision,eligibleSourceIds:current.map(a=>a.id),excludedSourceIds:excluded,contradictions,primarySupport:primary.map(a=>a.id),requiresCompetentReview:true,complianceCertified:false}};
}

export function compareTrial(q,plan,result,c){
 const fail=reason=>({status:"inconclusive",reason,delta:null,procedureAuthorized:false});
 if(!researchBrief(q,c).ready||!plan||!result||!token(plan.trialId)||plan.researchId!==q.researchId||plan.researchRevision!==q.revision||result.trialId!==plan.trialId||result.researchRevision!==q.revision||c.planApproved!==true||c.safetyReviewVerified!==true||c.resultReadbackVerified!==true||c.measurementVerified!==true||c.confoundsReviewed!==true)return fail("trial_gate");
 if(!token(plan.protocolRef)||!token(result.evidenceRef)||!refs(c.readableRefs)||![plan.protocolRef,result.evidenceRef].every(r=>c.readableRefs.includes(r)))return fail("evidence");
 if(![plan.metricId,plan.unit,plan.scopeId,plan.methodRevision].every(token)||!["lower","higher"].includes(plan.direction)||!Number.isFinite(plan.minimumImprovement)||plan.minimumImprovement<=0||!Number.isSafeInteger(plan.minimumSample)||plan.minimumSample<1)return fail("trial_plan");
 for(const k of ["metricId","unit","scopeId","methodRevision"])if(result[k]!==plan[k])return fail("incomparable");
 if(!Number.isSafeInteger(result.baselineN)||!Number.isSafeInteger(result.candidateN)||Math.min(result.baselineN,result.candidateN)<plan.minimumSample||![result.baseline,result.candidate].every(Number.isFinite)||result.baseline<0||result.candidate<0||result.safetyOrQualityFailure!==false)return fail("sample_or_quality");
 const delta=plan.direction==="lower"?result.baseline-result.candidate:result.candidate-result.baseline;
 return {status:delta>=plan.minimumImprovement?"observed_improvement":"criterion_not_met",reason:null,delta,unit:plan.unit,procedureAuthorized:false,causalityEstablished:false};
}

export function procedureProposal(q,evidence,trial,c){
 const fail=reason=>({eligible:false,reason,procedureAuthorized:false,proposal:null});
 if(!researchBrief(q,c).ready||!evidence?.ready||evidence.review?.researchId!==q.researchId||evidence.review?.researchRevision!==q.revision||trial?.status!=="observed_improvement"||c.trialBindingVerified!==true||c.independentReviewVerified!==true||!token(c.reviewerId)||c.reviewerId===c.actorId||c.competentReviewVerified!==true||c.ownerProposalApproved!==true||c.currentRequirementsVerified!==true||!token(c.proposalRef)||!token(c.reviewRef)||!token(c.resultRef)||!refs(c.readableRefs)||![c.proposalRef,c.reviewRef,c.resultRef].every(r=>c.readableRefs.includes(r)))return fail("adoption_gate");
 return {eligible:true,reason:null,procedureAuthorized:false,proposal:{researchId:q.researchId,researchRevision:q.revision,proposalRef:c.proposalRef,reviewRef:c.reviewRef,resultRef:c.resultRef,status:"candidate_for_separate_adoption"}};
}

export function learningInput(q,c){
 if(!researchBrief(q,c).ready||c.resultReadbackVerified!==true||!["recordId","evidenceRef","contentRef"].every(k=>token(c[k]))||!refs(c.readableRefs)||![c.evidenceRef,c.contentRef].every(r=>c.readableRefs.includes(r))||!iso(c.observedAt)||c.observedAt>c.asOf||!["hypothesis","observation","measured_result"].includes(c.claimType))return null;
 return {companyId:q.companyId,brandId:q.brandId,department:"research",recordId:c.recordId,subjectId:q.subjectId,sessionId:q.sessionId,projectId:q.projectId??null,kind:c.claimType==="hypothesis"?"experiment":"technical",claimType:c.claimType,access:"restricted",evidenceRef:c.evidenceRef,contentRef:c.contentRef,relatedRefs:[],observedAt:c.observedAt,mandateRef:q.mandateRef};
}
