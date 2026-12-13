import test from 'node:test';
import assert from 'node:assert/strict';
import {Monitor,staleMs} from './estado.mjs';
import {mkdtempSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';

test('MQTT parcial, desconexión, reconexión y conservación de eventos',()=>{
  const dir=mkdtempSync(join(tmpdir(),'quiron-mqtt-')),path=join(dir,'test.sqlite');
  let now=1000;
  const config=[{id:'m',name:'Uno'}], first=new Monitor(path,config,()=>now);
  try {
    first.report('m',{gcode_state:'RUNNING',subtask_name:'Vaso',mc_percent:10,nozzle_temper:205});
    first.report('m',{mc_percent:20});
    assert.equal(first.snapshot().events.length,1);
    assert.equal(first.snapshot().machines[0].nozzle,205);
    now+=staleMs+1;
    assert.equal(first.snapshot().machines[0].state,'Sin conexión');
    first.report('m',{mc_percent:30});assert.equal(first.snapshot().machines[0].state,'Sin datos');
    assert.equal(first.snapshot().machines[0].nozzle,undefined);
    first.report('m',{gcode_state:'FAILED'});assert.equal(first.snapshot().machines[0].state,'Fallida');
    first.db.close();
    const reopened=new Monitor(path,config);
    assert.equal(reopened.snapshot().events.length,4);assert.equal(reopened.snapshot().machines[0].online,false);
    reopened.db.close();
  } finally {rmSync(dir,{recursive:true,force:true});}
});

import {normalizeMoonraker,normalizeOctoprint} from './impresoras-http.mjs';
test('normaliza lecturas de Moonraker y OctoPrint y conserva métricas ausentes',()=>{
  assert.equal(normalizeMoonraker({result:{status:{print_stats:{state:'printing',filename:'tanda.gcode'},virtual_sdcard:{progress:.43}}}}).mc_percent,43);
  const paused=normalizeOctoprint({state:'Paused',job:{file:{name:'A'}},progress:{completion:15,printTimeLeft:121}});
  assert.equal(paused.mc_remaining_time,3);assert.equal(paused.gcode_state,'PAUSE');
  assert.equal(normalizeOctoprint({state:'Operational'}).mc_remaining_time,null);
  assert.throws(()=>normalizeOctoprint({state:'Offline'}));assert.throws(()=>normalizeMoonraker({}));
});

import {statusReport,checkSource,readStatus} from './bambuddy.mjs';

test('lecturas parciales del AMS conservan los demás slots y se limpian al desconectar',()=>{
  const monitor=new Monitor(':memory:',[{id:'m',name:'Banco'}]);
  try{
    monitor.report('m',{gcode_state:'RUNNING',wifi_signal:'-49dBm',nozzle_target_temper:215,bed_target_temper:60,cooling_fan_speed:'12',
      ams:{ams:[{id:'0',humidity_raw:'26',temp:'29.3',tray:[{id:'0',tray_type:'PLA',tray_color:'AABBCCFF',remain:46,tag_uid:'privado'},{id:'1',tray_type:'PETG'}]}]}});
    const m=monitor.snapshot().machines[0];
    assert.equal(m.nozzleTarget,215);assert.equal(m.bedTarget,60);assert.equal(m.wifi,-49);assert.equal(m.fan,80);
    assert.equal(m.ams[0].humidity,26);assert.equal(m.ams[0].slots[0].color,'#AABBCC');
    monitor.report('m',{ams:{ams:[{id:0,tray:[{id:0,remain:41}]}]}});
    assert.equal(m.ams[0].slots[0].remain,41);
    assert.equal(m.ams[0].slots[0].material,'PLA');
    assert.equal(m.ams[0].slots.length,2);
    assert.doesNotMatch(JSON.stringify(m),/privado/);
    monitor.report('m',{ams:{ams:[{id:0,tray:[{id:0,state:9}]}]},chamber_temper:99999});
    assert.equal(m.ams[0].slots.length,1);assert.equal(m.chamber,null);
    monitor.offline('m');
    assert.equal(m.ams,undefined);assert.equal(m.nozzleTarget,undefined);assert.equal(m.wifi,undefined);
  }finally{monitor.db.close();}
});

test('Bambuddy admite solo lectura local y rechaza errores, redirecciones e ID cruzado',async()=>{
  const m={name:'Prueba',printerId:3,port:8000,apiKeyEnv:'BAMBUDDY_TEST'};
  checkSource(m,{BAMBUDDY_TEST:'ejemplo'});
  assert.throws(()=>checkSource(m,{}));
  assert.throws(()=>checkSource({...m,port:'8000/no'}, {BAMBUDDY_TEST:'ejemplo'}));
  assert.throws(()=>statusReport({id:2,connected:true},3));
  assert.equal(statusReport({id:3,connected:false},3),null);
  const report=await readStatus(m,'ejemplo',async (url,opt)=>{
    assert.equal(url,'http://127.0.0.1:8000/api/v1/printers/3/status');
    assert.equal(opt.method,'GET');assert.equal(opt.redirect,'error');
    assert.equal(opt.headers['X-API-Key'],'ejemplo');
    return {ok:true,json:async()=>({id:3,connected:true,state:'PAUSE',progress:34,subtask_name:'Tapa',temperatures:{nozzle:200,bed:60},cooling_fan_speed:10,
      ams:[{id:0,tray:[{id:2,tray_type:'PLA',exists:true,remain:47}]}],
      hms_errors:[{code:'0001',severity:2},{code:'0012',severity:3}]})};
  });
  const monitor=new Monitor(':memory:',[{id:'m',name:'Test'}]);
  try{
    monitor.report('m',report);
    const r=monitor.snapshot().machines[0];
    assert.equal(r.state,'En pausa');assert.equal(r.nozzle,200);assert.equal(r.fan,10);
    assert.equal(r.ams[0].slots[0].slot,3);assert.equal(r.problem,'HMS · 0001');
    monitor.report('m',statusReport({id:3,connected:true,state:'IDLE'},3));
    assert.equal(r.problem,undefined);assert.equal(r.ams.length,0);
    await assert.rejects(readStatus(m,'ejemplo',async()=>({ok:false,status:401})),/401/);
  }finally{monitor.db.close();}
});

test('selección de AMS, indicación de cambio, bobina externa y limpieza al desconectar',()=>{
  const monitor=new Monitor(':memory:',[{id:'m',name:'Prueba'}]);
  const report=fields=>monitor.report('m',statusReport({id:1,connected:true,state:'PAUSE',...fields},1));
  try{
    report({tray_now:4,expected_tray:6,previous_tray:254,door_open:true,chamber_light:true,wired_network:true,
      vt_tray:[{id:254,tray_type:'PLA',remain:51,tag_uid:'privado'}]});
    const m=monitor.snapshot().machines[0];
    assert.equal(m.activeTray,'AMS 2 · Ranura 1');assert.equal(m.expectedTray,'AMS 2 · Ranura 3');
    assert.equal(m.previousTray,'Bobina externa');assert.equal(m.external[0].remain,51);
    assert.equal(m.doorOpen,true);assert.equal(m.wired,true);assert.equal(m.chamberLight,true);
    assert.doesNotMatch(JSON.stringify(m),/privado/);
    report({state:'RUNNING',tray_now:255,expected_tray:3});
    assert.equal(m.expectedTray,null);assert.equal(m.activeTray,null);assert.equal(m.external.length,0);
    report({expected_tray:128});assert.equal(m.expectedTray,'AMS HT 1');
    monitor.offline('m');assert.equal(m.expectedTray,undefined);assert.equal(m.external,undefined);
  }finally{monitor.db.close();}
});
import {apply as changeFactory,initial as newFactory} from './operaciones.mjs';
test('solo gestión puede bloquear equipos y se rechaza una orden duplicada',()=>{
  const data=newFactory(),supervisor={role:'Supervisor'},op={role:'Operario'};
  const a={type:'maintenance',n:6,start:true,note:'Limpieza'};
  assert.throws(()=>changeFactory(data,op,a),e=>e.status===403);
  changeFactory(data,supervisor,a);
  assert.throws(()=>changeFactory(data,supervisor,a),e=>e.status===409);
  assert.throws(()=>changeFactory(data,op,{type:'start',id:104,n:6,sector:'Sector A'}));
  changeFactory(data,supervisor,{...a,start:false});
  changeFactory(data,op,{type:'start',id:104,n:6,sector:'Sector A'});
  assert.throws(()=>changeFactory(data,supervisor,a),e=>e.status===409);
});