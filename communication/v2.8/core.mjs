export function token(v){return typeof v==="string"&&/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$/.test(v)}

export function validRefs(v){return Array.isArray(v)&&v.length<=32&&v.every(token)&&new Set(v).size===v.length}

export function createThread(scope){
 if(!scope||!["threadId","brandId","campaignId","jobId","strategyRevision","sourceRevision","senderId","recipientId"].every(k=>token(scope[k]))||scope.senderId===scope.recipientId||!Number.isSafeInteger(scope.jobVersion)||scope.jobVersion<0)throw Error("invalid thread scope");
 const {threadId,brandId,campaignId,jobId,strategyRevision,sourceRevision,senderId,recipientId,jobVersion}=scope;
 return {threadId,brandId,campaignId,jobId,strategyRevision,sourceRevision,senderId,recipientId,jobVersion,version:0,state:"new",journal:[],lastId:null,checkpointRef:null,acknowledged:false};
}

export function receive(t,e,c){
 const fail=reason=>({accepted:false,reason,thread:t});
 if(!t||!e||!c||c.authenticated!==true||c.authorized!==true||c.actorId!==e.senderId||c.brandId!==t.brandId||c.jobId!==t.jobId||c.currentStrategyRevision!==t.strategyRevision||c.currentSourceRevision!==t.sourceRevision||c.currentJobVersion!==t.jobVersion)return fail("unverified or stale context");
 const fields=["schemaVersion","messageId","threadId","brandId","campaignId","jobId","strategyRevision","sourceRevision","jobVersion","senderId","recipientId","type","expectedVersion","replyTo","refs","checkpointRef","reasonCode"];
 if(Object.keys(e).length!==fields.length||fields.some(k=>!Object.hasOwn(e,k))||e.schemaVersion!==1||!token(e.messageId)||!validRefs(e.refs)||!Number.isSafeInteger(e.expectedVersion)||e.expectedVersion<0)return fail("invalid envelope");
 for(const k of ["threadId","brandId","campaignId","jobId","strategyRevision","sourceRevision","jobVersion"])if(e[k]!==t[k])return fail("scope mismatch");
 if(![t.senderId,t.recipientId].includes(e.senderId)||e.recipientId!==(e.senderId===t.senderId?t.recipientId:t.senderId))return fail("wrong parties");
 if(!validRefs(c.readableRefs)||!e.refs.every(r=>c.readableRefs.includes(r)))return fail("reference access");
 if(e.checkpointRef!==null&&(!token(e.checkpointRef)||!e.refs.includes(e.checkpointRef)))return fail("checkpoint reference");
 const reasonCodes=["missing_input","access_denied","revision_conflict","provider_uncertain","budget_blocked","quality_failed","capability_missing"];
 if(e.reasonCode!==null&&!reasonCodes.includes(e.reasonCode))return fail("invalid reason");
 const canonical=JSON.stringify(fields.map(k=>e[k]));
 const old=t.journal.find(x=>x.id===e.messageId);
 if(old)return old.canonical===canonical?{accepted:true,duplicate:true,thread:t}:{accepted:false,reason:"message id conflict",thread:t};
 if(e.expectedVersion!==t.version||e.replyTo!==t.lastId)return fail("out of order");
 const fromOriginal=e.senderId===t.senderId;let state=t.state,checkpoint=t.checkpointRef,ack=t.acknowledged;
 switch(e.type){
 case "HANDOFF":if(state!=="new"||!fromOriginal||!e.checkpointRef||c.checkpointVerified!==true||e.reasonCode!==null)return fail("invalid handoff");state="offered";checkpoint=e.checkpointRef;break;
 case "ACK":if(state!=="offered"||fromOriginal||e.checkpointRef!==checkpoint||c.checkpointVerified!==true||e.reasonCode!==null)return fail("invalid ack");state="acknowledged";ack=true;break;
 case "BLOCKED":if(!["offered","acknowledged","progress"].includes(state)||fromOriginal||!e.reasonCode||!e.checkpointRef||c.checkpointVerified!==true)return fail("invalid blocker");state="blocked";checkpoint=e.checkpointRef;break;
 case "RESOLVE":if(state!=="blocked"||!fromOriginal||!e.checkpointRef||c.checkpointVerified!==true||e.reasonCode!==null||c.blockerResolutionVerified!==true)return fail("invalid resolution");state="offered";checkpoint=e.checkpointRef;ack=false;break;
 case "PROGRESS":if(!["acknowledged","progress"].includes(state)||fromOriginal||!e.checkpointRef||c.checkpointVerified!==true||e.reasonCode!==null)return fail("invalid progress");state="progress";checkpoint=e.checkpointRef;break;
 case "RESULT":if(!["acknowledged","progress"].includes(state)||fromOriginal||!e.checkpointRef||c.checkpointVerified!==true||c.resultReadbackVerified!==true||e.reasonCode!==null)return fail("invalid result");state="result";checkpoint=e.checkpointRef;break;
 case "RECEIPT":if(state!=="result"||!fromOriginal||e.checkpointRef!==checkpoint||c.resultReadbackVerified!==true||e.reasonCode!==null)return fail("invalid receipt");state="closed";break;
 default:return fail("unknown message type");
 }
 return {accepted:true,duplicate:false,thread:{...t,state,checkpointRef:checkpoint,acknowledged:ack,version:t.version+1,lastId:e.messageId,journal:[...t.journal,{id:e.messageId,canonical}]}};
}
