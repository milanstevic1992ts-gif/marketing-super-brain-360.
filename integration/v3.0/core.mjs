export function opaque(x){return typeof x==="string"&&/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$/.test(x)}

export function makeReader(config,transport=fetch){
 if(!config||typeof config.baseUrl!=="string"||!opaque(config.companyId)||!opaque(config.agentId)||typeof config.apiKey!=="string"||!config.apiKey.trim()||typeof transport!=="function")throw Error("configuration required");
 const root=new URL(config.baseUrl);
 if(root.username||root.password||root.search||root.hash||root.pathname!=="/"||!(root.protocol==="https:"||(root.protocol==="http:"&&["localhost","127.0.0.1","[::1]"].includes(root.hostname))))throw Error("HTTPS or loopback origin required");
 const read=async(path)=>{
  const response=await transport(new URL(path,root).href,{method:"GET",headers:{Authorization:"Bearer "+config.apiKey,Accept:"application/json"},redirect:"error",signal:AbortSignal.timeout(10000)});
  if(!response.ok)throw Error("Paperclip read failed: "+response.status);
  return response.json();
 };
 async function identity(){const me=await read("/api/agents/me");if(me?.id!==config.agentId||me?.companyId!==config.companyId)throw Error("identity mismatch");return {id:me.id,companyId:me.companyId};}
 async function assignments(){await identity();const query="/api/companies/"+encodeURIComponent(config.companyId)+"/issues?assigneeAgentId="+encodeURIComponent(config.agentId)+"&status=todo,in_progress,in_review,blocked";const items=await read(query);if(!Array.isArray(items))throw Error("unexpected issue response");if(items.some(x=>!opaque(x?.id)||x.companyId!==config.companyId||x.assigneeAgentId!==config.agentId||!["todo","in_progress","in_review","blocked"].includes(x.status)))throw Error("assignment scope mismatch");return items.map(x=>({id:x.id,status:x.status}));}
 return Object.freeze({identity,assignments});
}

export function migrationDecision(g){
 const gates=["sandboxIsolated","timersDisabled","zeroBudgetVerified","identityVerified","privateRestoreVerified","atomicCheckoutVerified","persistentRecoveryVerified","providerCapsVerified","independentReviewVerified","oldSchedulerStopped","unresolvedWritesReconciled","ownerCutoverApproved"];
 const missing=gates.filter(k=>g?.[k]!==true);
 return {status:missing.length?"blocked":"eligible_for_manual_review",missing,automaticActivation:false};
}
