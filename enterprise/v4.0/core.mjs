export function token(v){return typeof v==="string"&&/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$/.test(v)}

export function sha(v){return typeof v==="string"&&/^[a-f0-9]{40}$/.test(v)}

export function iso(v){return typeof v==="string"&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString()===v}

export function refs(v){return Array.isArray(v)&&v.every(token)&&new Set(v).size===v.length}

export function startup(q,c){
 const fail=reason=>({ready:false,reason,executionAuthorized:false,productionAuthorized:false});
 if(!q||!c||c.authenticated!==true||c.sandboxAuthorized!==true||!["companyId","brandId","agentId","sessionId","mandateRef","identityRef","checkpointRef"].every(k=>token(q[k]))||!["companyId","brandId","agentId","mandateRef","identityRef"].every(k=>q[k]===c[k])||!Number.isSafeInteger(q.identityRevision)||q.identityRevision<1||q.identityRevision!==c.currentIdentityRevision||!sha(q.baselineCommit)||q.baselineCommit!==c.baselineCommit||q.releaseVersion!=="4.0.0"||q.mode!=="isolated_dry_run")return fail("identity_or_scope");
 if(!["leadership","marketing","operations","technical","finance","customer","research","software"].includes(q.department)||q.department!==c.department||c.mandateCurrentVerified!==true||c.identityApproved!==true||c.releaseIntegrityVerified!==true||c.checkpointReadback!==true||c.privateScopeVerified!==true||!refs(c.readableRefs)||![q.identityRef,q.mandateRef,q.checkpointRef].every(x=>c.readableRefs.includes(x))||!iso(c.asOf)||!iso(c.mandateExpiresAt)||c.asOf>=c.mandateExpiresAt)return fail("evidence_or_expiry");
 if(c.isolationVerified!==true||c.syntheticDataOnly!==true||c.schedulerDisabled!==true||c.zeroExternalSpend!==true||c.externalWritesDisabled!==true||c.oldSchedulerUnchanged!==true)return fail("sandbox_not_safe");
 return {ready:true,reason:null,mode:"isolated_dry_run",executionAuthorized:false,productionAuthorized:false};
}

export function readiness(evidence,c){
 const required=["enterpriseMandate","privateIdentity","authenticatedAccess","persistentDomainTransactions","backupRestore","providerLimits","paperclipCheckout","ge360ScopedRead","twoAgentReadback","learningReuse","independentReview","schedulerExclusivity","ownerCutoverApproval"];
 const invalid=!c||c.authenticated!==true||c.auditAuthorized!==true||!token(c.companyId)||!token(c.brandId)||!sha(c.baselineCommit)||!iso(c.asOf)||!refs(c.verifiedEvidenceRefs);
 const rows=required.map(g=>{const e=evidence?.[g];const valid=!invalid&&e?.status==="verified"&&e.companyId===c.companyId&&e.brandId===c.brandId&&e.baselineCommit===c.baselineCommit&&token(e.evidenceRef)&&c.verifiedEvidenceRefs.includes(e.evidenceRef)&&iso(e.observedAt)&&iso(e.expiresAt)&&e.observedAt<=c.asOf&&c.asOf<e.expiresAt;return {gate:g,status:valid?"verified":"pending"}});
 return {status:rows.every(r=>r.status==="verified")?"eligible_for_manual_cutover_review":"blocked",gates:rows,automaticActivation:false,productionAuthorized:false};
}
