export function nat(x){return Number.isSafeInteger(x)&&x>=0}

export function finite(x){return typeof x==="number"&&Number.isFinite(x)&&x>=0}

export function policy(){return {revision:"candidate-v4.1",reserveRamMiB:2048,reserveDiskMiB:2048,reserveVramMiB:1024,maxLoadPerCpu:0.75,maxMemoryPressurePct:2,maxGpuTemperatureC:80,maxGpuUtilPct:50,maxSampleAgeMs:15000,maxContextTokens:4096,maxLocalConcurrent:1}}

export function decide(sample,task,c,p=policy()){
 const hold=reason=>({decision:"defer",reason,executionAuthorized:false,cloudAuthorized:false,stopExisting:false});
 if(!sample||!task||!c||c.telemetryVerified!==true||c.hostAndCgroupScopeVerified!==true||c.policyApproved!==true||c.policyRevision!==p.revision||c.estimateVerified!==true||c.essentialServicesHealthy!==true||c.schedulerStateVerified!==true)return hold("unverified_context");
 if(![p.reserveRamMiB,p.reserveDiskMiB,p.reserveVramMiB,p.maxSampleAgeMs,p.maxContextTokens].every(x=>nat(x)&&x>0)||![p.maxLoadPerCpu,p.maxMemoryPressurePct,p.maxGpuTemperatureC,p.maxGpuUtilPct].every(x=>finite(x)&&x>0)||p.maxLocalConcurrent!==1)return hold("invalid_policy");
 if(!nat(c.nowMs)||!nat(sample.sampledAtMs)||sample.sampledAtMs>c.nowMs||c.nowMs-sample.sampledAtMs>p.maxSampleAgeMs)return hold("stale_sample");
 if(![sample.memTotalMiB,sample.memAvailableMiB,sample.swapUsedMiB,sample.cpuAffinityCount,sample.diskFreeMiB,c.effectiveAvailableMiB,c.activeLocalTasks,c.loadedModels].every(nat)||sample.memTotalMiB===0||sample.memAvailableMiB>sample.memTotalMiB||sample.cpuAffinityCount===0||!finite(sample.load1)||!finite(sample.memoryPressureSomeAvg10)||sample.memoryPressureSomeAvg10>100||!finite(c.effectiveCpuCount)||c.effectiveCpuCount===0||c.effectiveCpuCount>sample.cpuAffinityCount||c.effectiveAvailableMiB>sample.memAvailableMiB||c.swapTrendVerified!==true)return hold("missing_or_invalid_telemetry");
 if(!["cpu_light","local_llm","gpu_heavy","cloud_candidate"].includes(task.kind)||![task.ramMiB,task.diskMiB,task.vramMiB,task.contextTokens].every(nat)||task.ramMiB===0)return hold("invalid_task");
 if(task.kind==="cloud_candidate")return {decision:"route_review",reason:"cloud_requires_separate_budget_privacy_and_provider_approval",executionAuthorized:false,cloudAuthorized:false,stopExisting:false};
 if(c.activeLocalTasks>=p.maxLocalConcurrent||c.loadedModels>1||c.swapGrowing===true||c.swapGrowing!==false)return hold("local_slot_or_swap");
 if(c.effectiveAvailableMiB<task.ramMiB+p.reserveRamMiB)return hold("ram_reserve");
 if(sample.diskFreeMiB<task.diskMiB+p.reserveDiskMiB)return hold("disk_reserve");
 if(sample.load1/c.effectiveCpuCount>p.maxLoadPerCpu||sample.memoryPressureSomeAvg10>p.maxMemoryPressurePct)return hold("cpu_or_memory_pressure");
 if(task.kind==="gpu_heavy")return {decision:"route_review",reason:"heavy_generation_not_local_by_default",executionAuthorized:false,cloudAuthorized:false,stopExisting:false};
 if(task.kind==="local_llm"){
  if(task.contextTokens===0||task.contextTokens>p.maxContextTokens||task.vramMiB===0||!nat(task.gpuIndex)||c.singleModelFitVerified!==true||c.modelSwitchRequired!==false)return hold("model_or_context");
  if(!Array.isArray(sample.gpu)||sample.gpu.filter(x=>x?.index===task.gpuIndex).length!==1)return hold("gpu_unknown");
  const g=sample.gpu.find(x=>x.index===task.gpuIndex);
  if(![g.totalMiB,g.freeMiB].every(nat)||g.totalMiB===0||g.freeMiB>g.totalMiB||!finite(g.temperatureC)||g.temperatureC>150||!finite(g.utilizationPct)||g.utilizationPct>100)return hold("gpu_unknown");
  if(g.freeMiB<task.vramMiB+p.reserveVramMiB||g.temperatureC>=p.maxGpuTemperatureC||g.utilizationPct>p.maxGpuUtilPct)return hold("gpu_pressure");
 }else if(task.vramMiB!==0||task.contextTokens!==0)return hold("invalid_cpu_task");
 return {decision:"eligible_for_local_reservation",reason:null,executionAuthorized:false,cloudAuthorized:false,stopExisting:false};
}
