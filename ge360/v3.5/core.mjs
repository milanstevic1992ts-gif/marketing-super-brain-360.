export function id(x){return typeof x==="string"&&/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$/.test(x)}

export function uuid(x){return typeof x==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(x)}

export function hash(x){return typeof x==="string"&&/^[a-f0-9]{64}$/.test(x)}

export function nat(x){return Number.isSafeInteger(x)&&x>=0}

export function scope(c){return !!c&&c.authenticated===true&&c.readAuthorized===true&&c.localTrustedAdapter===true&&c.sourceReadbackVerified===true&&id(c.companyId)&&id(c.brandId)&&id(c.sourceInstanceId)&&id(c.mandateRef)&&Array.isArray(c.allowedJobsiteIds)&&c.allowedJobsiteIds.every(uuid)&&new Set(c.allowedJobsiteIds).size===c.allowedJobsiteIds.length}

export function projectKey(c,jobsiteId){if(!scope(c)||!uuid(jobsiteId)||!c.allowedJobsiteIds.includes(jobsiteId))throw Error("scope");return JSON.stringify([c.companyId,c.brandId,c.sourceInstanceId,jobsiteId])}

export function projectExports(jobs,gallery,c){
 const fail=reason=>({ready:false,reason,projects:[],photos:[],writeAuthorized:false});
 if(!scope(c)||c.inventoryComplete!==true||c.exportPairVerified!==true||!id(c.exportRef)||!hash(c.jobsHash)||!hash(c.galleryHash)||!nat(c.jobsRevision)||!nat(c.galleryRevision))return fail("unverified_export");
 if(jobs?.app!=="GE360"||jobs.module!=="cantieri"||![2,3].includes(jobs.formatVersion)||!Array.isArray(jobs.jobsites)||gallery?.schema!=="ge360.galleria.v1"||gallery.filesIncluded!==false||!Array.isArray(gallery.photos))return fail("unsupported_schema");
 const js=new Map(),ps=new Set(),projects=[],photos=[];
 for(const j of jobs.jobsites){
  if(!j||!uuid(j.ge360Id)||js.has(j.ge360Id))return fail("invalid_or_duplicate_job");
  js.set(j.ge360Id,j);
  if(!c.allowedJobsiteIds.includes(j.ge360Id))continue;
  if(!nat(j.updatedAt)||!["Sopralluogo","Preventivo","Programmato","In corso","Sospeso","Completato","Archiviato"].includes(j.status))return fail("invalid_project_metadata");
  projects.push({key:projectKey(c,j.ge360Id),ge360Id:j.ge360Id,status:j.status,updatedAt:j.updatedAt,sourceRevision:c.jobsRevision,completionVerified:false});
 }
 for(const p of gallery.photos){
  if(!p||!uuid(p.ge360Id)||ps.has(p.ge360Id)||!uuid(p.jobsiteId))return fail("invalid_or_duplicate_photo");
  ps.add(p.ge360Id);
  if(!c.allowedJobsiteIds.includes(p.jobsiteId))continue;
  if(!js.has(p.jobsiteId))return fail("orphan_photo");
  if(!nat(p.updatedAt)||!["PRIMA","DURANTE","DOPO","PROBLEMI","DOCUMENTI"].includes(p.phase)||!nat(p.sizeBytes)||!(p.sha256===""||hash(p.sha256)))return fail("invalid_photo_metadata");
  photos.push({ge360Id:p.ge360Id,jobsiteId:p.jobsiteId,projectKey:projectKey(c,p.jobsiteId),reportedPhase:p.phase,phaseConfirmed:false,reportedSha256:p.sha256||null,bytesVerified:false,mediaAvailable:false,sizeBytes:p.sizeBytes,updatedAt:p.updatedAt,sourceRevision:c.galleryRevision,publicationAuthorized:false});
 }
 return {ready:true,reason:null,projects,photos,source:{exportRef:c.exportRef,jobsRevision:c.jobsRevision,galleryRevision:c.galleryRevision,jobsHash:c.jobsHash,galleryHash:c.galleryHash},writeAuthorized:false};
}

export function reconcileProjection(p,previous,c){
 const fail=reason=>({ready:false,reason,actions:[],writeAuthorized:false});
 if(!scope(c)||!p?.ready||!p.source||!Array.isArray(p.projects)||!Array.isArray(p.photos)||!previous||c.registryComplete!==true||!id(c.registryRevision)||!Array.isArray(previous.mappings)||!Array.isArray(previous.photos)||p.source.exportRef!==c.exportRef||p.source.jobsRevision!==c.jobsRevision||p.source.galleryRevision!==c.galleryRevision||p.source.jobsHash!==c.jobsHash||p.source.galleryHash!==c.galleryHash)return fail("registry_or_export");
 const old=new Map(),brainIds=new Set(),oldPhotos=new Map();
 for(const x of previous.mappings){
  if(!x||!uuid(x.ge360Id)||!c.allowedJobsiteIds.includes(x.ge360Id)||x.key!==projectKey(c,x.ge360Id)||old.has(x.key)||!id(x.brainProjectId)||brainIds.has(x.brainProjectId)||!nat(x.sourceRevision)||!hash(x.sourceHash))return fail("ambiguous_mapping");
  old.set(x.key,x);brainIds.add(x.brainProjectId);
 }
 for(const x of previous.photos){if(!x||!uuid(x.ge360Id)||oldPhotos.has(x.ge360Id)||!old.has(x.projectKey)||!nat(x.sourceRevision)||!hash(x.sourceHash))return fail("ambiguous_photo_mapping");oldPhotos.set(x.ge360Id,x)}
 const actions=[],seen=new Set(),seenPhotos=new Set();
 for(const x of p.projects){
  if(!x||!uuid(x.ge360Id)||!c.allowedJobsiteIds.includes(x.ge360Id)||x.key!==projectKey(c,x.ge360Id)||seen.has(x.key)||x.sourceRevision!==c.jobsRevision)return fail("projection_scope");
  seen.add(x.key);const prev=old.get(x.key);
  if(prev&&prev.sourceRevision>x.sourceRevision)return fail("stale_project_revision");
  if(prev&&prev.sourceRevision===x.sourceRevision&&prev.sourceHash!==c.jobsHash)return fail("same_revision_conflict");
  actions.push({kind:"project",key:x.key,brainProjectId:prev?.brainProjectId??null,action:!prev?"propose_mapping_review":prev.sourceRevision===x.sourceRevision?"reuse":"propose_revision",sourceRevision:x.sourceRevision});
 }
 for(const x of p.photos){
  if(!x||!uuid(x.ge360Id)||!uuid(x.jobsiteId)||!c.allowedJobsiteIds.includes(x.jobsiteId)||x.projectKey!==projectKey(c,x.jobsiteId)||!seen.has(x.projectKey)||seenPhotos.has(x.ge360Id)||x.sourceRevision!==c.galleryRevision)return fail("photo_scope");
  seenPhotos.add(x.ge360Id);const prev=oldPhotos.get(x.ge360Id);
  if(prev&&prev.projectKey!==x.projectKey)return fail("photo_reassignment_conflict");
  if(prev&&prev.sourceRevision>x.sourceRevision)return fail("stale_photo_revision");
  if(prev&&prev.sourceRevision===x.sourceRevision&&prev.sourceHash!==c.galleryHash)return fail("same_photo_revision_conflict");
  actions.push({kind:"photo",ge360Id:x.ge360Id,projectKey:x.projectKey,action:!old.has(x.projectKey)?"await_project_mapping":!prev?"propose_metadata":prev.sourceRevision===x.sourceRevision?"reuse":"propose_revision",sourceRevision:x.sourceRevision});
 }
 for(const x of old.values())if(!seen.has(x.key))actions.push({kind:"project",key:x.key,action:"reconcile_absence_no_delete"});
 for(const x of oldPhotos.values())if(!seenPhotos.has(x.ge360Id))actions.push({kind:"photo",ge360Id:x.ge360Id,action:"reconcile_absence_no_delete"});
 return {ready:true,reason:null,registryRevision:c.registryRevision,actions,writeAuthorized:false};
}
