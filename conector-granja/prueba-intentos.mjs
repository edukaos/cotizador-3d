import test from 'node:test';
import assert from 'node:assert/strict';
import {Monitor} from './estado.mjs';
import farm from '../js/farm.js';

test('vincula dos intentos del mismo archivo y evita duplicados entre pedidos',()=>{
  let now=100;
  const m=new Monitor(':memory:',[{id:'m',name:'Banco'}],()=>now++);
  try{
    const data={jobs:[{id:'a'},{id:'b'}]};
    const run=(end)=>{
      m.report('m',{gcode_state:'RUNNING',subtask_name:'pieza.3mf'});
      m.report('m',{gcode_state:'PAUSE'});
      m.report('m',{gcode_state:end});
      const last=m.snapshot().events[0];
      return {...m.receipt(last.attempt),demo:true};
    };
    const first=run('FAILED'),second=run('FINISH');
    assert.notEqual(first.attempt,second.attempt);
    assert.deepEqual(first.events.map(e=>e.state),['Imprimiendo','En pausa','Fallida']);
    farm.attachReceipt(data,'a',first);farm.attachReceipt(data,'a',first);
    assert.equal(data.jobs[0].receipts.length,1);
    assert.throws(()=>farm.attachReceipt(data,'b',first));
    farm.attachReceipt(data,'b',second);
    assert.equal(data.jobs[1].receipts[0].events.at(-1).state,'Terminada');
    m.report('m',{gcode_state:'RUNNING',subtask_name:'pieza.3mf'});
    m.offline('m');assert.equal(m.receipt(m.snapshot().events[0].attempt).events.at(-1).state,'Sin conexión');
  }finally{m.db.close();}
});
test('el reporte separa las pruebas y los tiempos según la máquina observada',()=>{
  const raw={type:'quiron-intento-v1',attempt:'00000000-0000-4000-8000-000000000001',machine:'m1',demo:false,name:'tanda',
    events:[{at:0,state:'Preparando'},{at:60000,state:'Imprimiendo'},{at:240000,state:'En pausa'},{at:360000,state:'Imprimiendo'},{at:480000,state:'Fallida'}]};
  const jobs=[{id:'a',order:'pedido',machine:'otra'}];
  farm.attachReceipt({jobs},'a',raw);
  farm.attachReceipt({jobs},'a',{...raw,attempt:'00000000-0000-4000-8000-000000000002',demo:true});
  const stats=farm.receiptReport(jobs,'order').get('pedido');
  assert.deepEqual(stats,{print:5,pause:2,prepare:1,done:0,cancelled:0,failed:1,interrupted:0});
  assert.deepEqual(farm.receiptReport(jobs,'machine').get('m1'),stats);
  assert.throws(()=>farm.checkReceipt({...raw,events:raw.events.slice(0,-1)}));
});
