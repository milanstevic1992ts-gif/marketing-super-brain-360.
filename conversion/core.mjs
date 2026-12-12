function ratio(n,d){return typeof n==="number"&&Number.isFinite(n)&&n>=0&&typeof d==="number"&&Number.isFinite(d)&&d>0?n/d:null}

function sumComplete(a){return Array.isArray(a)&&a.length&&a.every(x=>typeof x==="number"&&Number.isFinite(x)&&x>=0)?a.reduce((s,x)=>s+x,0):null}

function change(a,b){const r=ratio(a,b);return r===null?null:r-1}

function funnel(x){return {ctr:ratio(x.clicks,x.impressions),leadRate:ratio(x.qualified_leads,x.sessions),quoteRate:ratio(x.quotes,x.qualified_leads),winRate:ratio(x.wins,x.quotes),costPerLead:ratio(x.spend,x.qualified_leads),costPerCustomer:ratio(x.spend,x.wins)}}

function uniqueLeads(rows){const map=new Map();for(const r of rows){if(typeof r.lead_id!=="string"||!r.lead_id.trim())throw Error("missing lead identity");if(typeof r.brand_id!=="string"||!r.brand_id.trim())throw Error("missing brand");const key=JSON.stringify([r.brand_id,r.lead_id]);if(map.has(key))throw Error("duplicate lead; reconcile before aggregate");map.set(key,r)}return [...map.values()]}
export {ratio,sumComplete,change,funnel,uniqueLeads};
