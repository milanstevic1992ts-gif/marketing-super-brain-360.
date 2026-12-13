export function valid(v){return typeof v==="string"&&v.trim().length>0}

export function unique(a){return Array.isArray(a)&&a.every(valid)&&new Set(a).size===a.length}

export function itemKey(brand,campaign,channel,format,slot){if(![brand,campaign,channel,format,slot].every(valid))throw Error("missing scope");return [brand,campaign,channel,format,slot].map(encodeURIComponent).join("/")}

export function planCampaign(strategy,request,registry,ctx){
 const fail=(reason)=>({ready:false,reason,items:[]});
 if(!strategy?.ready||!strategy.brief||!request||!ctx||ctx.verified!==true||ctx.registryComplete!==true||!valid(ctx.registryRevision)||!Array.isArray(registry))return fail("unverified inputs");
 const b=strategy.brief;
 if(![b.brandId,b.campaignId,b.strategyRevision,b.profileRevision,b.ctaId,b.mandateRef].every(valid)||!unique(b.channels)||!valid(b.measurement?.metric)||ctx.brandId!==b.brandId||ctx.currentStrategyRevision!==b.strategyRevision||ctx.currentProfileRevision!==b.profileRevision||ctx.preparationAuthorized!==true||request.brandId!==b.brandId||request.campaignId!==b.campaignId||request.strategyRevision!==b.strategyRevision||!valid(request.sourceRevision))return fail("scope or revision");
 if(!Array.isArray(request.items)||request.items.length===0||request.items.length>100||!unique(ctx.approvedCtaIds)||!ctx.approvedCtaIds.includes(b.ctaId))return fail("invalid plan or CTA");
 const allowed={wordpress:["article","project","service"],facebook:["post","reel","stories"],instagram:["post","reel","carousel","stories"]};
 const prior=new Map();
 for(const x of registry){if(!x||!valid(x.key)||prior.has(x.key)||!["idea","draft","review","approved","scheduled","publishing","published","external_unknown","failed","blocked","archived"].includes(x.status)||!valid(x.strategyRevision)||!valid(x.sourceRevision))return fail("invalid registry");if(["scheduled","published"].includes(x.status)&&!valid(x.providerId))return fail("unconfirmed registry");prior.set(x.key,x)}
 const ids=new Map(),keys=new Set();
 for(const x of request.items){
 if(!x||![x.id,x.channel,x.format,x.slot,x.purpose,x.hook].every(valid)||ids.has(x.id)||!Object.hasOwn(allowed,x.channel)||!allowed[x.channel].includes(x.format)||!b.channels.includes(x.channel)||!unique(x.dependsOn)||!["awareness","consideration","conversion"].includes(x.stage)||x.ctaId!==b.ctaId||!["educational","illustration","real_project"].includes(x.evidenceType)||!unique(x.evidenceRefs))return fail("invalid content item");
 if(x.evidenceType==="real_project"&&(!valid(x.projectId)||!x.evidenceRefs.length||!unique(ctx.authorizedProjectEvidence)||!x.evidenceRefs.every(e=>ctx.authorizedProjectEvidence.includes(e))))return fail("project evidence missing");
 if(x.format==="project"&&x.evidenceType!=="real_project")return fail("project requires real evidence");
 if(x.channel==="wordpress"&&ctx.siteIntentReviewed!==true)return fail("site inventory review required");
 if(x.linkTo!==null&&(!valid(x.linkTo)||!x.dependsOn.includes(x.linkTo)))return fail("link must be dependency");
 const key=itemKey(b.brandId,b.campaignId,x.channel,x.format,x.slot);if(keys.has(key))return fail("duplicate slot");keys.add(key);ids.set(x.id,{...x,key});
 }
 const sorted=[],visiting=new Set(),done=new Set();
 function visit(id){if(done.has(id))return true;if(visiting.has(id)||!ids.has(id))return false;visiting.add(id);const item=ids.get(id);for(const d of item.dependsOn)if(!visit(d))return false;visiting.delete(id);done.add(id);sorted.push(item);return true}
 for(const id of ids.keys())if(!visit(id))return fail("missing or cyclic dependency");
 const out=[];
 for(const x of sorted){
 const p=prior.get(x.key);let action="prepare_draft";
 if(p&&["external_unknown","publishing","scheduled"].includes(p.status))action="reconcile";
 else if(p?.status==="published")action=p.sourceRevision===request.sourceRevision&&p.strategyRevision===b.strategyRevision?"reuse_published":"revision_proposal";
 else if(p?.status==="archived")action="review_archived";
 else if(p&&p.sourceRevision===request.sourceRevision&&p.strategyRevision===b.strategyRevision&&!["failed","blocked"].includes(p.status))action="reuse_existing";
 else if(p)action="review_revision";
 else if(x.channel==="wordpress"&&x.format==="service")action="proposal_only";
 const links=x.dependsOn.map(d=>ids.get(d).key);
 const target=x.linkTo===null?null:prior.get(ids.get(x.linkTo).key);
 const linkReady=x.linkTo===null||!!(target?.status==="published"&&valid(target.providerId)&&valid(target.publicUrl)&&unique(ctx.verifiedPublicUrls)&&ctx.verifiedPublicUrls.includes(target.publicUrl)&&target.sourceRevision===request.sourceRevision&&target.strategyRevision===b.strategyRevision);
 out.push({...x,dependencyKeys:links,action,linkReady,publicLink:linkReady&&target?target.publicUrl:null,orchestrationSlot:JSON.stringify([x.channel,x.format,x.slot]),brandId:b.brandId,campaignId:b.campaignId,strategyRevision:b.strategyRevision,sourceRevision:request.sourceRevision,publicationAuthorized:false,commercialMetric:b.measurement.metric});
 }
 return {ready:true,reason:null,registryRevision:ctx.registryRevision,items:out};
}

export function summarizeLeads(events,scope){
 if(!scope||![scope.brandId,scope.campaignId,scope.sourceId,scope.windowId].every(valid)||scope.complete!==true||!Array.isArray(events))return {qualified:null,status:"missing"};
 const seen=new Set();for(const e of events){if(!e||e.brandId!==scope.brandId||e.campaignId!==scope.campaignId||e.sourceId!==scope.sourceId||e.windowId!==scope.windowId||!valid(e.leadId)||e.verified!==true||typeof e.qualified!=="boolean")return {qualified:null,status:"unverified"};if(e.qualified)seen.add(e.leadId)}
 return {qualified:seen.size,status:"observed",causalityEstablished:false};
}
