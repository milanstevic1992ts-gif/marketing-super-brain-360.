export function jobKey(j){return JSON.stringify([j.brandId,j.campaignId,j.slot]);}

export function validateJob(j){if(!j||typeof j!=="object")throw Error("invalid job");for(const k of ["brandId","campaignId","slot","sourceRevision","jobId"])if(typeof j[k]!=="string"||!j[k].trim())throw Error("missing "+k);return j;}

export function createJob(j){validateJob(j);return {jobId:j.jobId,brandId:j.brandId,campaignId:j.campaignId,slot:j.slot,sourceRevision:j.sourceRevision,key:jobKey(j),version:0,state:"queued",owner:null,artifact:null,reviewer:null,receipt:null};}

export function advance(j,e,ctx){
 if(!j||!e||!ctx||ctx.verified!==true||typeof ctx.actor!=="string"||!ctx.actor.trim()||ctx.brandId!==j.brandId)throw Error("unverified context");
 if(e.expectedVersion!==j.version)throw Error("stale version");
 if(typeof ctx.ownsIssue!=="boolean"||ctx.ownsIssue!==true)throw Error("missing checkout");
 const n={...j,version:j.version+1}, fail=()=>{throw Error("invalid transition")};
 const owner=()=>{if(j.owner!==ctx.actor)throw Error("not owner")};
 const val=(s)=>typeof s==="string"&&s.trim().length>0;
 switch(e.type){
 case "claim":if(j.state!=="queued"||ctx.role!=="producer")fail();n.state="working";n.owner=ctx.actor;break;
 case "stage":owner();if(j.state!=="working"||ctx.role!=="producer"||!val(e.artifact)||e.sourceRevision!==j.sourceRevision)fail();n.artifact=e.artifact;n.state="review";break;
 case "review":if(j.state!=="review"||ctx.role!=="reviewer"||ctx.actor===j.owner||e.artifact!==j.artifact)fail();n.reviewer=ctx.actor;n.state="approved";break;
 case "begin_delivery":if(j.state!=="approved"||ctx.role!=="publisher"||ctx.deliveryAuthorized!==true||ctx.approvedArtifact!==j.artifact||ctx.currentSourceRevision!==j.sourceRevision||!val(ctx.destination)||!val(ctx.authorizationRef)||ctx.budgetApproved!==true)fail();n.state="delivering";n.deliveryActor=ctx.actor;n.destination=ctx.destination;n.authorizationRef=ctx.authorizationRef;break;
 case "uncertain":if(j.state!=="delivering"||ctx.actor!==j.deliveryActor)fail();n.state="reconcile";break;
 case "confirm_delivery":if(!["delivering","reconcile"].includes(j.state)||ctx.role!=="publisher"||ctx.actor!==j.deliveryActor||ctx.providerReadback!==true||ctx.destination!==j.destination||!val(e.receipt)||e.artifact!==j.artifact)fail();n.state="delivered";n.receipt=e.receipt;break;
 case "confirm_absent":if(j.state!=="reconcile"||ctx.role!=="publisher"||ctx.actor!==j.deliveryActor||ctx.providerAbsenceVerified!==true||ctx.destination!==j.destination)fail();n.state="approved";break;
 case "record_learning":if(j.state!=="delivered"||ctx.role!=="analyst"||ctx.memoryReadback!==true||!val(e.learningId))fail();n.state="measured";n.learningId=e.learningId;break;
 default:fail();
 }return n;
}

export function mapStatus(state){const m={queued:"todo",working:"in_progress",review:"in_review",approved:"in_review",delivering:"in_progress",reconcile:"blocked",delivered:"done",measured:"done"};if(!Object.hasOwn(m,state))throw Error("unknown state");return m[state];}
