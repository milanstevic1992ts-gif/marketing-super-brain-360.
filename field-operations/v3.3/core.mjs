export function token(x){return typeof x==="string"&&/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$/.test(x)}

export function iso(x){return typeof x==="string"&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString()===x}

export function refs(x){return Array.isArray(x)&&x.every(token)&&new Set(x).size===x.length}

export function digest(x){return typeof x==="string"&&/^[a-f0-9]{64}$/.test(x)}

export function scoped(p,c){return !!p&&!!c&&c.authenticated===true&&c.operationAuthorized===true&&token(c.actorId)&&["companyId","brandId","projectId"].every(k=>token(p[k])&&p[k]===c[k])}

export function projectSnapshot(p,c){
 const fail=reason=>({ready:false,reason,snapshot:null});
 if(!scoped(p,c)||!token(p.sourceFolderId)||!token(p.sourceRevision)||!Number.isSafeInteger(p.revision)||p.revision<1||c.currentProjectRevision!==p.revision||c.currentSourceRevision!==p.sourceRevision||!token(c.inventoryEvidenceRef)||c.inventoryVerified!==true||!Array.isArray(p.assets))return fail("scope_or_inventory");
 if(p.uploadComplete!==true||p.inventoryComplete!==true||c.readyEvidenceVerified!==true)return fail("incomplete_upload");
 const ids=new Set(),a=[];
 for(const x of p.assets){
  if(!x||!token(x.assetId)||ids.has(x.assetId)||!token(x.fileId)||!token(x.fileRevision)||!digest(x.sha256)||!["image","video","document"].includes(x.kind)||!["original","derivative","illustration"].includes(x.provenance)||!["unknown","before","during","after"].includes(x.phase)||!["unknown","confirmed"].includes(x.phaseStatus)||!["unknown","cleared","restricted"].includes(x.privacy))return fail("invalid_asset");
  if((x.phaseStatus==="confirmed"&&(!token(x.phaseEvidenceRef)||x.phase==="unknown"||!c.verifiedPhaseRefs?.includes(x.phaseEvidenceRef)))||(x.phaseStatus==="unknown"&&x.phase!=="unknown"))return fail("phase_unverified");
  if(x.provenance!=="original"&&!token(x.parentRef)&&x.provenance!=="illustration")return fail("derivative_provenance");
  ids.add(x.assetId);a.push([x.assetId,x.fileId,x.fileRevision,x.sha256,x.kind,x.provenance,x.phase,x.phaseStatus,x.phaseEvidenceRef??null,x.privacy,x.parentRef??null]);
 }
 if(!a.length)return fail("empty_inventory");
 a.sort((x,y)=>x[0]<y[0]?-1:x[0]>y[0]?1:0);
 const snapshot=JSON.stringify([p.companyId,p.brandId,p.projectId,p.sourceFolderId,p.sourceRevision,a]);
 const groups=new Map();
 for(const x of a){if(!groups.has(x[3]))groups.set(x[3],[]);groups.get(x[3]).push(x[0])}
 return {ready:true,reason:null,snapshot,exactDuplicateGroups:[...groups.values()].filter(g=>g.length>1),originalsPreserved:true,publicationAuthorized:false};
}

export function stageWorkEvent(p,event,c){
 const fail=reason=>({ok:false,reason,record:null});
 if(!scoped(p,c)||!event||!token(p.sourceRevision)||!Number.isSafeInteger(p.revision)||p.revision<1||p.revision!==c.currentProjectRevision||p.sourceRevision!==c.currentSourceRevision||event.expectedProjectRevision!==p.revision||event.sourceRevision!==p.sourceRevision||event.projectId!==p.projectId||!token(event.eventId)||!token(event.sessionId)||!token(event.evidenceRef)||!token(event.contentRef)||!token(event.subjectId)||!iso(event.observedAt)||!iso(c.asOf)||event.observedAt>c.asOf||c.sourceReadback!==true||!refs(c.readableRefs)||![event.evidenceRef,event.contentRef].every(r=>c.readableRefs.includes(r)))return fail("scope_or_evidence");
 if(!["work_started","phase_observation","material_observation","issue_reported","solution_proposed","solution_observed","check_result","work_completed","correction","lesson"].includes(event.type)||!["observed","owner_reported","hypothesis","measured"].includes(event.claimType)||!["visual","owner_note","site_record","measurement","document"].includes(event.evidenceType))return fail("classification");
 if(!refs(event.assetIds)||!Array.isArray(p.assets)||!event.assetIds.every(id=>p.assets.some(a=>a.assetId===id&&a.provenance==="original")))return fail("asset_scope");
 if(event.evidenceType==="visual"&&(!event.assetIds.length||c.pixelInspectionVerified!==true||!["phase_observation","issue_reported","correction"].includes(event.type)))return fail("visual_evidence_limits");
 if(event.type==="material_observation"&&(event.evidenceType==="visual"||c.materialIdentityVerified!==true))return fail("material_not_confirmed");
 if(event.type==="solution_proposed"&&event.claimType!=="hypothesis")return fail("proposal_is_hypothesis");
 if(event.type==="check_result"&&(event.claimType!=="measured"||event.evidenceType!=="measurement"||c.measurementVerified!==true))return fail("measurement_required");
 if(["work_started","work_completed","solution_observed"].includes(event.type)&&(event.claimType==="hypothesis"||c.siteConfirmationVerified!==true))return fail("site_confirmation_required");
 if(["correction","solution_proposed","solution_observed"].includes(event.type)&&(!token(event.relatedEventId)||!refs(c.verifiedRelatedEventIds)||!c.verifiedRelatedEventIds.includes(event.relatedEventId)))return fail("related_event_required");
 return {ok:true,reason:null,record:{companyId:p.companyId,brandId:p.brandId,projectId:p.projectId,projectRevision:p.revision,sourceRevision:p.sourceRevision,eventId:event.eventId,sessionId:event.sessionId,subjectId:event.subjectId,type:event.type,claimType:event.claimType,evidenceType:event.evidenceType,evidenceRef:event.evidenceRef,contentRef:event.contentRef,assetIds:[...event.assetIds],observedAt:event.observedAt,relatedEventId:event.relatedEventId??null,authorId:c.actorId,status:"observed",persisted:false,siteWorkAuthorized:false}};
}

export function closeoutDecision(p,checks,c){
 const fail=reason=>({eligible:false,reason,completionAuthorized:false});
 if(!scoped(p,c)||!checks||p.revision!==c.currentProjectRevision||p.sourceRevision!==c.currentSourceRevision||checks.projectRevision!==p.revision||checks.sourceRevision!==p.sourceRevision)return fail("scope_or_revision");
 if(c.ownerCloseoutReview!==true||c.competentInspectionVerified!==true||c.actualCompletionVerified!==true||c.openIssuesRegisterComplete!==true||c.sourceReadback!==true||!token(checks.closeoutRef)||!token(checks.inspectionRef)||!refs(c.readableRefs)||![checks.closeoutRef,checks.inspectionRef].every(r=>c.readableRefs.includes(r)))return fail("completion_evidence");
 if(!Array.isArray(checks.openIssues)||checks.openIssues.length>0)return fail("unresolved_issues");
 return {eligible:true,reason:null,completionAuthorized:false,recordRef:checks.closeoutRef};
}

export function learningInput(p,event,c){
 if(!scoped(p,c)||!event||event.companyId!==p.companyId||event.brandId!==p.brandId||event.projectId!==p.projectId||event.projectRevision!==p.revision||event.sourceRevision!==p.sourceRevision||c.currentProjectRevision!==p.revision||c.currentSourceRevision!==p.sourceRevision||event.status!=="observed"||c.eventReadbackVerified!==true||!token(c.recordId)||!token(c.mandateRef))return null;
 return {companyId:p.companyId,brandId:p.brandId,department:"operations",recordId:c.recordId,subjectId:event.subjectId,sessionId:event.sessionId,projectId:p.projectId,kind:event.type==="lesson"?"lesson":"project",claimType:({observed:"observation",owner_reported:"owner_statement",hypothesis:"hypothesis",measured:"measured_result"})[event.claimType],access:"restricted",evidenceRef:event.evidenceRef,contentRef:event.contentRef,relatedRefs:[],observedAt:event.observedAt,mandateRef:c.mandateRef};
}
