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
