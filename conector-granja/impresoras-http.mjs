const moonStates={printing:'RUNNING',paused:'PAUSE',standby:'IDLE',complete:'FINISH',error:'FAILED',cancelled:'CANCELLED'};
const octoStates={Printing:'RUNNING',Paused:'PAUSE',Pausing:'PAUSE',Operational:'IDLE',Error:'FAILED',Starting:'PREPARE',Cancelling:'CANCELLED'};

export function normalizeMoonraker(payload){
  const status=payload?.result?.status,stats=status?.print_stats;
  if(!stats)throw Error('Sin estado de impresión');
  return {gcode_state:moonStates[stats.state]||'UNKNOWN',subtask_name:stats.filename||'',
    mc_percent:typeof status.virtual_sdcard?.progress==='number'?Math.round(100*status.virtual_sdcard.progress):null,
    layer_num:stats.info?.current_layer,total_layer_num:stats.info?.total_layer,
    nozzle_temper:status.extruder?.temperature,bed_temper:status.heater_bed?.temperature};
}
export function normalizeOctoprint(payload){
  if(!payload?.state||['Offline','Offline after error','Closed','Unknown'].includes(payload.state))throw Error('Impresora desconectada');
  const progress=payload.progress||{};
  return {gcode_state:octoStates[payload.state]||'UNKNOWN',subtask_name:payload.job?.file?.display||payload.job?.file?.name||'',
    mc_percent:progress.completion,mc_remaining_time:typeof progress.printTimeLeft==='number'?Math.ceil(progress.printTimeLeft/60):null};
}
export function startHttpPrinter(config,monitor){
  const moon=config.type==='moonraker';
  const headers={};
  if(config.apiKeyEnv)headers['X-Api-Key']=process.env[config.apiKeyEnv];
  const base=config.url.replace(/\/+$/,'');
  async function request(path,options={}){
    const response=await fetch(base+path,{...options,headers:{...headers,...options.headers},redirect:'error',signal:AbortSignal.timeout(5000)});
    if(!response.ok)throw Error('HTTP '+response.status);
    return response;
  }
  let online=false;
  async function poll(){
    try{
      const path=moon?'/printer/objects/query?print_stats&virtual_sdcard&extruder&heater_bed':'/api/job';
      const data=await (await request(path)).json();
      monitor.report(config.id,moon?normalizeMoonraker(data):normalizeOctoprint(data));
      online=true;
    }catch{online=false;monitor.offline(config.id);}
    setTimeout(poll,5000).unref();
  }
  poll();
  return {ready:()=>online,send:action=>{
    if(!['pause','resume'].includes(action))throw Error('Acción desconocida');
    return moon?request('/printer/print/'+action,{method:'POST'}):request('/api/job',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({command:'pause',action})});
  }};
}
