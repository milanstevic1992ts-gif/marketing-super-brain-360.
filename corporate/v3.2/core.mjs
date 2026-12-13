export function token(x){return typeof x==="string"&&/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$/.test(x)}

export function list(x){return Array.isArray(x)&&x.every(token)&&new Set(x).size===x.length}

export function iso(x){return typeof x==="string"&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString()===x}

export function departments(){return ["leadership","marketing","operations","technical","finance","customer","research","software"]}

export function identityDecision(p,c){
 const errors=[],need=(v,k)=>{if(!v)errors.push(k)};
 if(!p||!c)return {ready:false,errors:["missing_identity"]};
 need(token(p.companyId)&&p.companyId===c.companyId&&c.authenticated===true,"scope");
 need(Number.isSafeInteger(p.revision)&&p.revision>0&&p.revision===c.currentRevision,"revision");
 need(iso(p.effectiveAt)&&iso(p.reviewAt)&&iso(c.asOf)&&p.effectiveAt<=c.asOf&&c.asOf<p.reviewAt,"identity_stale");
 need(token(p.identityRef)&&token(p.approvalRef)&&p.approvalRef===c.approvalRef&&c.ownerApproved===true&&Array.isArray(c.readableRefs)&&c.readableRefs.includes(p.identityRef),"approval");
 need(list(p.brandIds)&&p.brandIds.length>0&&list(c.allowedBrandIds)&&p.brandIds.every(b=>c.allowedBrandIds.includes(b)),"brand_scope");
 need(list(p.departments)&&p.departments.includes("leadership")&&p.departments.every(d=>departments().includes(d)),"department_registry");
 return {ready:errors.length===0,errors,authorityGranted:false};
}

export function stageObservation(input,c){
 const fail=reason=>({ok:false,reason,record:null});
 if(!input||!c||c.authenticated!==true||c.captureAuthorized!==true||!token(c.actorId)||!token(input.companyId)||input.companyId!==c.companyId||!token(input.brandId)||!list(c.allowedBrandIds)||!c.allowedBrandIds.includes(input.brandId)||!departments().includes(input.department)||input.department!==c.department)return fail("scope");
 const required=["recordId","subjectId","sessionId","evidenceRef","contentRef","mandateRef"];
 if(!required.every(k=>token(input[k]))||input.mandateRef!==c.mandateRef||!list(c.readableRefs)||![input.evidenceRef,input.contentRef].every(r=>c.readableRefs.includes(r))||c.sourceReadback!==true)return fail("source");
 if(!["identity","project","technical","procedure","commercial","decision","experiment","failure","lesson","customer_feedback","software"].includes(input.kind)||!["observation","owner_statement","hypothesis","measured_result"].includes(input.claimType)||!["internal","restricted"].includes(input.access)||!iso(input.observedAt)||!iso(c.asOf)||input.observedAt>c.asOf)return fail("classification");
 if(input.kind==="project"&&!token(input.projectId))return fail("project_identity");
 if(input.projectId!=null&&!token(input.projectId))return fail("project_identity");
 if(!list(input.relatedRefs)||!input.relatedRefs.every(r=>c.readableRefs.includes(r)))return fail("related_refs");
 return {ok:true,reason:null,record:{companyId:input.companyId,brandId:input.brandId,department:input.department,recordId:input.recordId,subjectId:input.subjectId,sessionId:input.sessionId,projectId:input.projectId??null,kind:input.kind,claimType:input.claimType,access:input.access,evidenceRef:input.evidenceRef,contentRef:input.contentRef,relatedRefs:[...input.relatedRefs],observedAt:input.observedAt,authorId:c.actorId,mandateRef:input.mandateRef,revision:1,status:"observed",persisted:false}};
}

export function reviewObservation(record,c){
 const fail=reason=>({ok:false,reason,record:null});
 if(!record||record.status!=="observed"||!c||c.authenticated!==true||c.reviewAuthorized!==true||record.companyId!==c.companyId||record.brandId!==c.brandId||record.department!==c.department||!token(c.actorId)||c.actorId===record.authorId||c.expectedRevision!==record.revision||c.persistedRevisionVerified!==true||!token(c.reviewRef)||c.evidenceVerified!==true||c.conflictsResolved!==true||!iso(c.asOf)||c.asOf<record.observedAt||!["verified","rejected","inconclusive"].includes(c.decision))return fail("review_gate");
 if(c.decision==="verified"&&(["identity","decision"].includes(record.kind))&&c.ownerApproved!==true)return fail("owner_approval");
 if(c.decision==="verified"&&record.claimType==="hypothesis")return fail("hypothesis_requires_new_evidence_record");
 if(c.decision==="verified"&&record.claimType==="measured_result"&&c.measurementVerified!==true)return fail("measurement");
 return {ok:true,reason:null,record:{...record,revision:record.revision+1,status:c.decision,reviewerId:c.actorId,reviewRef:c.reviewRef,reviewedAt:c.asOf,persisted:false}};
}

export function shareDecision(record,request,c){
 const fail=reason=>({eligible:false,reason,reference:null,publicationAuthorized:false});
 if(!record||!request||!c||c.authenticated!==true||c.shareAuthorized!==true||c.persistedRevisionVerified!==true||record.status!=="verified"||!token(c.actorId))return fail("unverified");
 if(record.companyId!==c.companyId||request.companyId!==record.companyId||record.brandId!==request.brandId||request.brandId!==c.brandId||request.recordId!==record.recordId||request.revision!==record.revision)return fail("scope_or_revision");
 if(!departments().includes(request.destinationDepartment)||!departments().includes(record.department)||record.department===request.destinationDepartment||request.destinationDepartment!==c.destinationDepartment||!token(request.purpose)||request.purpose!==c.approvedPurpose||!token(c.grantRef)||!token(c.derivativeRef)||c.derivativeRef===record.contentRef||c.derivativeRef===record.evidenceRef)return fail("grant");
 if(!["internal","restricted"].includes(record.access)||c.accessReviewVerified!==true||c.minimizedDerivativeVerified!==true||c.derivativeReadback!==true||c.recipientAccessVerified!==true||!iso(c.asOf)||!iso(c.grantExpiresAt)||c.asOf>=c.grantExpiresAt)return fail("access_or_expiry");
 if(c.privacyReviewVerified!==true||c.rightsReviewVerified!==true||c.conflictsResolved!==true)return fail("evidence_or_privacy");
 if(request.destinationDepartment==="marketing"&&(record.kind==="project"||record.kind==="customer_feedback")&&c.marketingUseConsentVerified!==true)return fail("marketing_consent");
 return {eligible:true,reason:null,reference:{companyId:record.companyId,brandId:record.brandId,sourceRecordId:record.recordId,sourceRevision:record.revision,destinationDepartment:request.destinationDepartment,purpose:request.purpose,derivativeRef:c.derivativeRef,grantRef:c.grantRef,expiresAt:c.grantExpiresAt},publicationAuthorized:false};
}
