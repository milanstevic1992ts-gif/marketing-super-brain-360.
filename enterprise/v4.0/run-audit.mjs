import {spawnSync} from "node:child_process";
import {readFileSync} from "node:fs";
import {fileURLToPath} from "node:url";
const root=fileURLToPath(new URL("../../",import.meta.url));
const baseline=JSON.parse(readFileSync(new URL("./audit-report.json",import.meta.url),"utf8"));
let failures=0;
for(const item of [...baseline.regression,{path:"enterprise/v4.0/core.test.mjs",total:baseline.newTotal}]){
 const run=spawnSync(item.path.endsWith(".py")?"python3":process.execPath,[item.path],{cwd:root,encoding:"utf8",timeout:120000,maxBuffer:4*1024*1024});
 console.log(JSON.stringify({path:item.path,status:run.status,signal:run.signal,stdout:run.stdout,stderr:run.stderr,error:run.error?.message??null}));
 if(run.status!==0)failures++;
}
console.log(JSON.stringify({failedSuites:failures,mode:"local_regression_only",productionAuthorized:false}));
if(failures)process.exitCode=1;
