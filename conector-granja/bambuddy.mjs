// Adaptador optativo del monitor. Una clave de lectura, nunca en el navegador.
export function checkSource(m, env=process.env){
  if(!Number.isSafeInteger(m.printerId)||m.printerId<1||
     !Number.isInteger(m.port)||m.port<1||m.port>65535||
     !/^BAMBUDDY_[A-Z0-9_]+$/.test(m.apiKeyEnv)||!env[m.apiKeyEnv])
    throw Error('Revisá el ID, puerto local y variable de Bambuddy para '+m.name);
}

export function statusReport(raw,id){
  if(raw?.id!==id || typeof raw.connected!=='boolean')throw Error('Estado de impresora inesperado');
  if(!raw.connected)return null;
  const t=raw.temperatures||{};
  return {
    fullSnapshot:true,gcode_state:raw.state,subtask_name:raw.subtask_name||raw.current_print||'',
    mc_percent:raw.progress,mc_remaining_time:raw.remaining_time,
    layer_num:raw.layer_num,total_layer_num:raw.total_layers,
    bed_temper:t.bed,bed_target_temper:t.bed_target,nozzle_temper:t.nozzle,
    nozzle_target_temper:t.nozzle_target,chamber_temper:t.chamber,wifi_signal:raw.wifi_signal,
    coolingPercent:raw.cooling_fan_speed,
    ams:{ams:Array.isArray(raw.ams)?raw.ams:[],tray_now:raw.tray_now},
    expectedTray:raw.expected_tray,previousTray:raw.previous_tray,
    vt_tray:Array.isArray(raw.vt_tray)?raw.vt_tray:[],
    chamberLight:raw.chamber_light,doorOpen:raw.door_open,wired:raw.wired_network,
    faults:(Array.isArray(raw.hms_errors)?raw.hms_errors:[]).filter(e=>[1,2].includes(e?.severity))
      .map(e=>e.full_code||e.code).filter(s=>typeof s==='string'&&/^[a-f0-9_-]{1,32}$/i.test(s)).slice(0,16)
  };
}

export async function readStatus(m,key,request=fetch,signal=AbortSignal.timeout(4000)){
  const endpoint='http://127.0.0.1:'+m.port+'/api/v1/printers/'+m.printerId+'/status';
  const res=await request(endpoint,{method:'GET',redirect:'error',headers:{'X-API-Key':key},signal});
  if(!res.ok)throw Error('Bambuddy · HTTP '+res.status);
  return statusReport(await res.json(),m.printerId);
}

// Se escalonan las consultas y se limita la concurrencia incluso al volver la red.
export function observeSources(sources,monitor){
  let running=0;
  sources.forEach((m,index)=>{
    let failures=0;
    async function tick(){
      if(running>=4)return setTimeout(tick,300+Math.random()*500).unref();
      running++;
      try{
        const report=await readStatus(m,process.env[m.apiKeyEnv]);
        if(report)monitor.report(m.id,report);
        else monitor.offline(m.id);
        failures=0;
      }catch{
        if(!failures)console.error(m.name+' · Sin respuesta válida de Bambuddy. Revisá la conexión, la clave y los permisos.');
        failures=Math.min(failures+1,3);
        if(failures>=2)monitor.offline(m.id);
      }finally{running--;}
      setTimeout(tick,5000*2**failures+Math.random()*500).unref();
    }
    setTimeout(tick,5000*index/sources.length).unref();
  });
}
