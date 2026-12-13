import {makeReader} from "./core.mjs";
try {
 const reader=makeReader({baseUrl:process.env.PAPERCLIP_API_URL,apiKey:process.env.PAPERCLIP_API_KEY,companyId:process.env.PAPERCLIP_COMPANY_ID,agentId:process.env.PAPERCLIP_AGENT_ID});
 const assignments=await reader.assignments();
 console.log(JSON.stringify({mode:"read_only",assignments:assignments.length,statuses:assignments.reduce((a,x)=>(a[x.status]=(a[x.status]??0)+1,a),{})},null,2));
} catch { console.error("Preflight failed: verify local URL, credentials, company/agent scope, API version and response shape. No mutation attempted.");process.exitCode=1; }
