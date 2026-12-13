export function planSignal(signal, context) {
  const fail = reason => ({status:"blocked",reason});
  const token = x => typeof x==="string" && /^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$/.test(x);
  const fields=["schemaVersion","eventId","brandId","sourceId","sourceRevision","subjectId","kind","evidenceRef"];
  const routes={market_change:"market_review",customer_outcome:"customer_review",job_completed:"economic_review",technical_issue:"technical_review",decision_due:"executive_review"};
  if(!signal||typeof signal!=="object"||Object.keys(signal).length!==fields.length||fields.some(k=>!Object.hasOwn(signal,k))||signal.schemaVersion!==1||!fields.slice(1).every(k=>token(signal[k]))||!Object.hasOwn(routes,signal.kind))return fail("invalid envelope");
  if(!context||context.authenticated!==true||context.authorized!==true||context.evidenceReadable!==true||context.evidenceVerified!==true||context.brandId!==signal.brandId||context.sourceId!==signal.sourceId||context.currentRevision!==signal.sourceRevision)return fail("scope or evidence unverified");
  const fingerprint=JSON.stringify(fields.map(k=>signal[k]));
  const key=JSON.stringify([signal.brandId,signal.sourceId,signal.subjectId,routes[signal.kind]]);
  if(!Array.isArray(context.events)||!Array.isArray(context.jobs)||context.registryComplete!==true)return fail("registry unavailable");
  const events=context.events.filter(e=>e&&e.brandId===signal.brandId&&e.sourceId===signal.sourceId&&e.eventId===signal.eventId);
  const jobs=context.jobs.filter(j=>j&&j.key===key);
  if(events.length>1||jobs.length>1)return fail("registry conflict");
  if(events.length&&events[0].fingerprint!==fingerprint)return fail("event id conflict");
  const job=jobs[0];
  if(job&&(!token(job.jobId)||!token(job.sourceRevision)||!["queued","working","review","approved","delivering","reconcile","delivered","measured","blocked","closed"].includes(job.state)))return fail("invalid job snapshot");
  if(job&&["delivering","reconcile"].includes(job.state))return {status:"reconcile",key,jobId:job.jobId,reason:"external outcome unresolved"};
  if(events.length){if(!job||events[0].key!==key)return fail("incomplete prior mapping");return {status:"duplicate",key,jobId:job.jobId};}
  if(job){if(job.sourceRevision!==signal.sourceRevision)return {status:"review_revision",key,jobId:job.jobId,reason:"existing job source changed"};return {status:"reuse",key,jobId:job.jobId};}
  return {status:"propose",key,route:routes[signal.kind],fingerprint,eventId:signal.eventId};
}
