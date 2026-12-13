const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=name=>fs.readFileSync(path.join(__dirname,'..','granja',name),'utf8');
function boot(admin=false,storage=new Map()){
  const elements=new Map(),events={},modes=[{},{}];
  const el=id=>{
    if(!elements.has(id))elements.set(id,{value:'',innerHTML:'',dataset:{},classList:{set:new Set(),contains(k){return this.set.has(k);},toggle(k,v=!this.set.has(k)){if(v)this.set.add(k);else this.set.delete(k);return v;}},
      reportValidity:()=>true,showModal(){},close(){},removeAttribute(){},setAttribute(){},contains:()=>false,
      querySelector:el,querySelectorAll:()=>modes,focus(){}});
    return elements.get(id);
  };
  for(const m of modes)m.setAttribute=()=>{};
  const listen=(k,f)=>(events[k]??=[]).push(f);
  const fire=e=>events[e.type]?.forEach(f=>f(e));
  const doc={documentElement:el('html'),getElementById:id=>el('#'+id),querySelector:el,querySelectorAll:()=>[],
    dispatchEvent:fire,addEventListener:listen};
  const g={localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)},document:doc,console,CustomEvent,location:{hash:admin?'#demo-administracion':''},
    innerWidth:1280,addEventListener:listen,scrollTo(){},setTimeout(){},clearTimeout(){}};
  g.window=g;
  vm.createContext(g);
  for(const [,name] of read('index.html').matchAll(/script defer src="([^"]+)"/g)){
    vm.runInContext(read(name),g,{filename:name});
  }
  g.CamaraGranja={mount(){}}; // Sin video en estas pruebas de flujo.
  el('#bandeja').hidden=true;
  fire({type:'DOMContentLoaded'});
  const click=action=>fire({type:'click',target:{closest:()=>({dataset:{action}})}});
  return {T:g.Taller,p:g.Taller.produccion,click,el,modes};
}
const success={used:510,minutes:90,pause:4,failed:false};
test('80 impresoras, alertas independientes de filtros, salto a ficha e historial',()=>{
  const {T,el,click,modes}=boot();
  assert.equal(T.flota.machines.length,80);
  click('filter:ready');assert.equal(el('#totalAlertas').textContent,'5');
  el('#campana').onclick();assert.match(el('#alertItems').innerHTML,/machine:23/);
  click('machine:23');assert.match(el('#sheet').innerHTML,/Pieza despegada/);
  click('switch:23');assert.equal(el('#totalAlertas').textContent,'4');
  modes[1].onclick();assert.match(el('#alertItems').innerHTML,/Bambu 23/);
});
test('render de todas las secciones, separación de las vistas de demostración',()=>{
  for(const admin of [false,true]){
    const {T,p}=boot(admin);
    for(const r of T.routes.values())assert.ok(r.draw().length>10,r.id);
    for(const id of ['facturacion','empresas'])assert.equal(T.routes.has(id),admin);
    assert.equal('sale' in p.jobs[0],admin);assert.equal('cost' in p.spools[0],admin);
    p.start(104,6);
    assert.equal('timeCost' in p.finish(104,success),admin);
  }
});
test('compatibilidad, incompatibilidad y reserva única del filamento',()=>{
  const {p}=boot();
  const best=id=>p.candidates(p.findJob(id))[0];
  assert.equal(best(104).m.n,6);assert.equal(best(106).m.n,30);
  assert.ok(best(105).issues.includes('Faltan 65 g'));
  assert.throws(()=>p.start(105,42));p.start(104,6);assert.throws(()=>p.start(104,6));
  assert.equal(p.spools[0].reserved,576);
  assert.throws(()=>p.move('B-01',-425));assert.throws(()=>p.load('B-01',12,1));
});
test('corte, recuperación sin duplicados y descarte de lecturas antiguas',()=>{
  const {p,click,el}=boot();
  p.start(104,6);click('telemetry:104:progress');click('telemetry:104:offline');
  assert.equal(el('#totalAlertas').textContent,'6');
  assert.match(el('#page').innerHTML,/Sin señal/);
  assert.throws(()=>p.finish(104,success));assert.equal(p.spools[0].reserved,576);
  click('switch:6');assert.equal(p.machine(6).state,'run');assert.equal(p.machine(6).progress,25);
  assert.equal(p.report(104,{machine:6,attempt:1,event:'offline',seq:1}),false);
  assert.equal(p.findJob(104).attempt,1);assert.equal(el('#totalAlertas').textContent,'5');
  click('telemetry:104:filament');assert.equal(p.machine(6).state,'warn');
});
test('fallo, costos históricos, liberación de cama y reimpresión',()=>{
  const {p,click}=boot(true);
  p.start(104,6);p.spools[0].cost=1;
  assert.throws(()=>p.finish(104,{...success,used:1200}));
  const log=p.finish(104,{...success,used:100,failed:true,reason:'Atasco'});
  assert.equal(log.materialCost,1890);assert.equal(log.timeCost,1800);
  assert.equal(p.spools[0].g,900);assert.equal(p.spools[0].reserved,0);
  assert.throws(()=>p.finish(104,success));p.retry(104);assert.throws(()=>p.start(104,6));
  click('switch:6');p.start(104,6);
  assert.equal(p.report(104,{machine:6,attempt:1,event:'offline',seq:999}),false);
  p.finish(104,success);assert.equal(p.spools[0].g,390);assert.equal(p.machine(6).state,'done');
  assert.equal(p.history.filter(h=>h.id===104).length,2);
});
test('biblioteca, perfil recomendado y asignación en una sola confirmación',()=>{
  const {el,click,p}=boot();
  const next=Math.max(...p.jobs.map(q=>q.id))+1;
  click('libraryPart:ej0');assert.match(el('#sheet').innerHTML,/Perfil recomendado/);
  for(const [id,v] of Object.entries({printer:'P1S',nozzle:'0,4',material:'PLA negro',region:'Sector A'}))el('#'+id).value=v;
  click('preparePart:ej0');assert.match(el('#sheet').innerHTML,/Iniciar prueba en Bambu 06/);
  el('#sheet [data-action="autoStart"]').onclick();
  assert.equal(p.findJob(next).machine,6);assert.equal(p.spools[0].reserved,22);
  assert.equal(p.findJob(next).profile.mode,'Bambu Studio');
});
test('un cheque solo suma dinero tras la acreditación',()=>{
  const {T,p,click,el}=boot(true),{account,paid}=T.comercial;
  const a=account(p.jobs[0]);
  for(const [status,sum] of [['Acreditado',0],['Depositado',0],['Acreditado',15000],['Rechazado',15000]]){
    el('#next').value=status;el('#comment').value='Ejemplo';click('updateCheck:0:104');
    assert.equal(paid(a),sum);
  }
});

function zip(name){
  const filename=Buffer.from(name),local=Buffer.alloc(30),central=Buffer.alloc(46),end=Buffer.alloc(22);
  local.writeUInt32LE(0x04034b50);local.writeUInt16LE(filename.length,26);
  central.writeUInt32LE(0x02014b50);central.writeUInt16LE(filename.length,28);
  for(const [buf,i] of [[local,14],[central,16]]){
    buf.writeUInt32LE(0xd3d99e8b,i);buf.writeUInt32LE(1,i+4);buf.writeUInt32LE(1,i+8);
  }
  end.writeUInt32LE(0x06054b50);end.writeUInt16LE(1,8);end.writeUInt16LE(1,10);
  end.writeUInt32LE(46+filename.length,12);end.writeUInt32LE(31+filename.length,16);
  return Buffer.concat([local,filename,Buffer.from('A'),central,filename,end]);
}
test('clasificación de modelos, placas y archivos inválidos',async()=>{
  const inspect=require('../granja/modulos/archivo3mf.js');
  assert.deepEqual(await inspect(new Blob([zip('3D/3dmodel.model')])),{models:1,plates:0});
  assert.deepEqual(await inspect(new Blob([zip('Metadata/plate_1.gcode')])),{models:0,plates:1});
  await assert.rejects(inspect(new Blob(['3D/file.model'])));
});
test('adaptador CLI, motor simulado, perfiles y limpieza de trabajos',async t=>{
  const {laminar}=await import('../conector-granja/laminador.mjs');
  const dir=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'prueba-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const archivo=path.join(dir,'pieza de prueba.stl'),p=path.join(dir,'perfil.json');
  fs.writeFileSync(archivo,'solid ejemplo');fs.writeFileSync(p,'{}');
  const params={motor:'Bambu Studio',programa:path.join(dir,'Bambu Studio'),archivo,perfiles:{impresora:p,material:p,proceso:p}};
  await assert.rejects(laminar({...params,perfiles:{}}),/perfiles/);
  let temp;
  for(const motor of ['Bambu Studio','OrcaSlicer']){
    const job=await laminar({...params,motor},async(cmd,args,opts)=>{
      assert.equal(cmd,params.programa);assert.equal(opts.shell,false);
      assert.ok(args.includes('--slice')&&args.includes('--load-filaments'));assert.equal(args.at(-1),'pieza.stl');
      fs.writeFileSync(path.join(opts.cwd,'placa.3mf'),zip('Metadata/plate_1.gcode'));
    });
    assert.equal(job.estado,'requiere_revision');await job.limpiar();assert.ok(!fs.existsSync(job.salida));
  }
  await assert.rejects(laminar(params,async(cmd,args,{cwd})=>{
    temp=cwd;fs.writeFileSync(path.join(cwd,'placa.3mf'),zip('3D/3dmodel.model'));
  }),/G-code/);
  assert.ok(!fs.existsSync(temp));
});

test('historial completo, totales y filtros de granja, sector e impresora',()=>{
  const {T,p,el,click}=boot();
  const {select}=T.metricas;
  const d=select(30);
  assert.equal(d.fleet.length,80);assert.equal(d.series.length,30);
  assert.ok(d.fleet.every(s=>s.ok>0&&s.idle>=0&&s.on===s.minutes+s.pause+s.idle));
  for(const key of ['count','ok','failed','minutes','pause','on','lost','off','waste','used','repeat']){
    assert.equal(d.totals[key],d.fleet.reduce((n,m)=>n+m[key],0),key);
    assert.equal(d.totals[key],d.series.reduce((n,m)=>n+m[key],0),key);
  }
  assert.equal(select(7,'Sector A').fleet.length,20);
  assert.equal(select(1,'Sector A',6).fleet.length,1);
  const before=select(7).totals.ok;p.start(104,6);p.finish(104,success);
  assert.equal(select(7).totals.ok,before+24);
  T.go('informes');click('period:30');click('group:pedido');
  assert.match(el('#page').innerHTML,/Piezas fallidas/);
  assert.doesNotMatch(el('#page').innerHTML,/Costo de impresión|NaN|undefined/);
});

test('crear, editar y borrar sectores y equipos, conservar IDs y configuración',()=>{
  const store=new Map(),{T,p,el,click}=boot(false,store);
  el('input[name=tone]:checked').value='rose';el('input[name=glyph]:checked').value='roll';
  el('#zoneName').value='Prototipos';click('saveZone:new');
  assert.equal(p.sectors.length,5);
  assert.match(T.organizar.badge('Prototipos'),/rose/);
  for(const [k,v] of Object.entries({Name:'Línea 8',Zone:'Prototipos',Bed:'256',Nozzle:'0,4',Model:'A1'}))el('#device'+k).value=v;
  click('saveDevice:0');assert.equal(p.machine(81).name,'Línea 8');
  el('#deviceName').value='Bambu 07';click('saveDevice:81');
  assert.equal(p.machine(81).name,'Línea 8');
  el('#deviceName').value='Línea 9';click('saveDevice:81');
  el('#zoneName').value='Muestras';click('saveZone:4');
  assert.equal(p.machine(81).zone,'Muestras');
  const second=boot(false,store);
  assert.equal(second.p.machine(81).zone,'Muestras');
  assert.equal(second.p.machine(81).name,'Línea 9');
  assert.equal(second.T.metricas.select(7,'Muestras').fleet[0].count,0);
  second.el('#transfer').value='Muestras';second.click('dropZone:0');
  assert.equal(second.p.machine(6).zone,'Muestras');
  assert.equal(second.p.findJob(104).sector,'Muestras');
  second.click('dropDevice:6');assert.equal(second.p.spools[0].machine,null);
  second.click('machine:7');assert.match(second.el('#sheet').innerHTML,/Bambu 07/);
  second.click('dropDevice:81');
  const after=boot(false,store);
  assert.equal(after.p.machine(81),undefined);assert.equal(after.p.machine(6),undefined);
  assert.equal(after.p.findJob(104).sector,'Muestras');
  for(const r of after.T.routes.values())assert.ok(r.draw().length>10,r.id);
});
test('se protege la impresora asignada y se rechazan nombres duplicados o inválidos',()=>{
  const {p,el,click}=boot();
  p.start(104,6);click('dropDevice:6');assert.equal(p.machine(6).order,104);
  el('input[name=tone]:checked').value='rose';el('input[name=glyph]:checked').value='roll';
  for(const v of ['sector a','<script>','+SUM(1)','Todos los sectores']){
    el('#zoneName').value=v;click('saveZone:new');
  }
  assert.equal(p.sectors.length,4);
});

test('vista inicial, preferencias persistentes y filtros temporales',()=>{
  const store=new Map(),{T,el,click}=boot(false,store);
  assert.match(el('#page').innerHTML,/machines list/);
  click('density:dense');click('filter:attention');
  assert.match(el('#page').innerHTML,/Limpiar filtros/);
  click('clearPanel');assert.doesNotMatch(el('#page').innerHTML,/Limpiar filtros/);
  el('#theme').onclick();el('#collapse').onclick();
  T.go('informes');click('group:pedido');click('period:30');assert.match(el('#page').innerHTML,/Filtros activos/);
  click('clearStats');assert.doesNotMatch(el('#page').innerHTML,/Filtros activos/);
  const next=boot(false,store);
  assert.match(next.el('#page').innerHTML,/machines dense/);
  assert.ok(next.el('html').classList.contains('light'));assert.ok(next.el('html').classList.contains('mini'));
  next.T.go('informes');assert.match(next.el('#page').innerHTML,/class="selected" data-action="group:pedido"/);
});
test('configuración, marca, acceso desde lista y edición rápida',()=>{
  const store=new Map(),{T,el,click}=boot(false,store);
  assert.match(el('#page').innerHTML,/Editar Bambu 01/);
  click('go:configuracion');click('company');
  el('#companyName').value='Taller Azul';click('saveCompany');assert.equal(el('.brand b').textContent,'Taller Azul');
  click('appearance');click('setDensity:cards');T.go('panel');assert.match(el('#page').innerHTML,/machines cards/);
  assert.equal(boot(false,store).el('.brand b').textContent,'Taller Azul');
});

test('la administración de cuentas queda en Configuración y no en la barra lateral',()=>{
  const {T,el}=boot();
  assert.doesNotMatch(el('#nav').innerHTML,/Usuarios y roles/);
  T.go('configuracion');
  assert.match(el('#page').innerHTML,/Usuarios y roles/);
});

test('etiquetas de PrintaLot y PLAST.AR, códigos alternativos y QR informativo',()=>{
  const inv=require('../granja/modulos/inventario.js');
  const d={spools:[],movements:[]},c=inv.prepare(d);
  for(const id of ['0736684240417','736684240417','ZIJL61049','736684210427','FPLA17510122']){
    assert.equal(inv.product(c,id).shade,'Tan');
  }
  assert.equal(inv.product(c,'OVLY14318').shade,'Rosa chicle');
  assert.equal(inv.product(c,'7798049653723').family,'PETG');
  assert.equal(inv.product(c,'6932704918821').brand,'ELEGOO');
  assert.throws(()=>inv.code('https://t.ly/PLA'),/informativo/);
  inv.add(d,{kind:'alias',target:'0736684240417',barcode:'TIENDA-001'});
  assert.throws(()=>inv.add(d,{kind:'alias',target:'7798049653723',barcode:'TIENDA-001'}));
  assert.equal(d.spools.length,0);
  inv.add(d,{kind:'scan',items:[{code:'TIENDA-001',units:2}]});
  assert.equal(d.spools[0].barcode,'0736684240417');
  assert.equal(d.spools.length,2);
});
test('alta sin movimiento, ingreso por caja atómico, mínimos y reservas',()=>{
  const inv=require('../granja/modulos/inventario.js'),d={spools:[],movements:[]};
  const a={kind:'product',newFamily:true,newShade:true,hex:'#ccaa88',family:'PLA Silk',shade:'Cobre',brand:'Otra',weight:5000,pack:4,count:1,barcode:'00000011'};
  inv.add(d,a);
  assert.equal(d.spools.length,0);assert.equal(inv.grams('1,125'),1125);assert.equal(inv.grams(125,'g'),125);
  assert.throws(()=>inv.grams('1.2222'));
  const scan={kind:'scan',items:[{code:a.barcode,units:5}],lot:'H-001',place:'Rack B'};
  assert.throws(()=>inv.add(d,{...scan,items:[...scan.items,{code:'desconocido',units:1}]}));
  assert.equal(d.spools.length,0);assert.equal(d.movements.length,0);
  inv.add(d,scan);assert.equal(d.spools.length,20);assert.equal(d.spools.reduce((n,s)=>n+s.g,0),100000);
  const s=d.spools[0];s.reserved=100;
  const move={kind:'movement',reason:'waste',id:s.id,g:4901};
  assert.throws(()=>inv.add(d,move));inv.add(d,{...move,g:4900});assert.equal(s.g,100);
  inv.add(d,{kind:'minimum',material:s.material,g:20000});
  assert.equal(d.catalog.variants.at(-1).min,20000);
});
test('escáner en demo, completar formulario, descartar, confirmar y recargar',()=>{
  const storage=new Map(),{click,p,el}=boot(false,storage),before=p.spools.length;
  click('go:codigos');assert.match(el('#page').innerHTML,/PrintaLot/);
  click('scanStock');click('tryTan');click('tryTan');click('transfer:0');
  assert.equal(el('#inBrand').value,'PrintaLot');assert.equal(el('#inShade').value,'Tan');
  assert.equal(+el('#inCount').value,2);assert.equal(p.spools.length,before);
  click('close');click('scanStock');click('tryCode');click('acceptScan');
  assert.equal(p.spools.length,before+1);assert.equal(p.spools.at(-1).g,5000);
  assert.equal(boot(false,storage).p.spools.length,before+1);
});
test('el QR de producto y el de bobina se pueden volver a leer',()=>{
  const qrcode=require('../granja/vendor/qrcode.js'),jsQR=require('../granja/vendor/jsQR.js');
  for(const code of ['0736684240417','Q3D-BOBINA-B-01','QF-E80413619EBA4CDD']){
    const qr=qrcode(0,'M');qr.addData(code,'Byte');qr.make();
    const n=qr.getModuleCount(),size=(n+8)*6;
    const pixels=new Uint8ClampedArray(size*size*4).fill(255);
    for(let y=0;y<n*6;y++)for(let x=0;x<n*6;x++)if(qr.isDark(Math.floor(y/6),Math.floor(x/6))){
      const i=((y+24)*size+x+24)*4;pixels[i]=pixels[i+1]=pixels[i+2]=0;
    }
    assert.equal(jsQR(pixels,size,size).data,code);
  }
});

test('la lista conserva el estado, el ícono y la causa al cambiar de vista',()=>{
  const {T,click,el}=boot();
  const page=()=>el('#page').innerHTML;
  click('density:list');
  assert.match(page(),/state-play[^>]* title="Imprimiendo"/);
  assert.match(page(),/state-pause[^>]* title="En pausa · Filamento agotado"/);
  assert.match(page(),/En pausa<small>Filamento agotado<\/small>/);
  assert.match(page(),/state-available[^>]* title="Disponible"/);
  assert.match(page(),/state-offline[^>]* title="Sin conexión/);
  assert.match(page(),/state-unload[^>]* title="Retirar pieza"/);
  click('machine:2');
  assert.match(el('#sheet').innerHTML,/state-pause[^>]* title="En pausa"/);
  assert.match(el('#sheet').innerHTML,/Filamento agotado/);
  click('switch:2');
  assert.equal((page().match(/En pausa<small>Filamento agotado/g)||[]).length,1);
  click('switch:2');
  assert.match(page(),/En pausa<small>Pausa del operario/);
  Object.assign(T.flota.machines[1],{state:'error',reason:'Pieza despegada'});
  for(const view of ['list','cards','dense']){
    click('density:'+view);
    assert.match(page(),/state-stop[^>]* title="Detenida/);
    assert.match(page(),/Pieza despegada/);
    assert.match(page(),/state-pause/);
  }
});

test('cada sección presenta ayuda en la primera visita y permite volver a abrirla',()=>{
  for(const admin of [false,true]){
    const storage=new Map(),{T,el,click}=boot(admin,storage);
    const page=()=>el('#page').innerHTML;
    for(const id of T.routes.keys()){
      T.go(id);
      assert.match(page(),/id="guideToggle" aria-expanded="true"/,id);
      assert.match(page(),/id="guideTitle">[^<]+<\/h2><p>[^<]+/,id);
      click('hideGuide');assert.equal(el('#sectionGuide').hidden,true);
      T.draw();assert.match(page(),/id="guideToggle" aria-expanded="false"/);
      click('toggleGuide');assert.equal(el('#sectionGuide').hidden,false);
      T.draw();assert.match(page(),/id="guideToggle" aria-expanded="true"/);
    }
    const again=boot(admin,storage);
    for(const id of again.T.routes.keys()){
      again.T.go(id);
      assert.match(again.el('#page').innerHTML,/id="guideToggle" aria-expanded="false"/,id);
    }
  }
});
test('la cola separa tandas y máquinas sin duplicar la asignación',()=>{
  const {T,click,el,p}=boot();
  const page=()=>el('#page').innerHTML;
  T.go('cola');assert.equal(p.jobs.filter(p.waiting).length,16);
  assert.match(page(),/Por asignar <b>16/);assert.match(page(),/En máquinas <b>59/);
  assert.match(page(),/Faltan 65 g/);
  click('onlyReady');assert.doesNotMatch(page(),/Faltan 65 g/);
  click('zoneQueue:3');
  assert.equal((page().match(/class="job-row queue-row"/g)||[]).length,4);
  click('clearQueue');click('job:104');el('#destination').value='Sector A';click('start:104:6');
  assert.equal(p.findJob(104).status,'active');
  assert.match(page(),/En máquinas <b>60/);
  assert.equal((page().match(/data-action="result:104"/g)||[]).length,1);
  assert.match(page(),/Por asignar <b>15/);
});
test('acciones por sector separa consulta de confirmación y respeta pausas previas',()=>{
  const {T,click,el,p}=boot();
  const count=()=>p.machines.filter(m=>m.state==='run').length;
  const before=count();
  click('go:flota');click('viewZone:0:attention');
  assert.equal(T.current,'panel');assert.match(el('#page').innerHTML,/Bambu 02/);
  assert.doesNotMatch(el('#page').innerHTML,/Bambu 23/);
  click('go:flota');click('batch:0:pause');assert.equal(count(),before);
  assert.match(el('#sheet').innerHTML,/Bambu 01/);assert.doesNotMatch(el('#sheet').innerHTML,/Bambu 02/);
  click('close');assert.equal(count(),before);
  click('batch:0:pause');click('confirmZoneBatch');
  assert.equal(p.machine(1).state,'warn');assert.equal(p.machine(21).state,'run');
  click('batch:0:resume');click('confirmZoneBatch');
  assert.equal(count(),before);assert.equal(p.machine(2).reason,'Filamento agotado');
  assert.equal(p.machine(2).state,'warn');
});

test('Detallada muestra un sector, la alerta de otros sectores y la bobina asignada',()=>{
  const storage=new Map(),{el,p,click}=boot(false,storage);
  const page=()=>el('#page').innerHTML;
  click('density:detail');
  assert.equal((page().match(/class="fd-card"/g)||[]).length,20);
  assert.equal((page().match(/data-action="detailZone:/g)||[]).length,4);
  assert.match(page(),/fd-alert/);
  assert.match(page(),/Calentando · Guía de cable/);
  assert.match(page(),/fd-nozzle/);
  assert.match(page(),/Filamento agotado/);
  assert.match(page(),/Ranura 1 · B-07/);
  assert.match(page(),/Ranura 4 · .*amarillo/);
  assert.doesNotMatch(page(),/<video|machineCamera|Bambu 21/);
  click('detailZone:1');
  assert.match(page(),/Bambu 21/);
  assert.doesNotMatch(page(),/Bambu 01/);
  click('machineAMS:21');
  assert.match(page(),/value="21" selected>Bambu 21/);
  click('go:panel');click('filter:attention');
  assert.equal((page().match(/class="fd-card"/g)||[]).length,2);
  assert.match(page(),/Pieza despegada/);
  assert.match(page(),/AMS · Sin conexión/);
  assert.match(boot(false,storage).el('#page').innerHTML,/class="machines detail"/);
  p.machine(23).name='<img onerror=alert(1)>';
  click('go:panel');
  assert.match(page(),/&lt;img onerror/);
  assert.doesNotMatch(page(),/<img onerror/);
});

test('Detallada conserva los controles de la ficha, sin reanudar una alerta al revisarla',()=>{
  const {el,p,click}=boot();
  click('density:detail');
  click('switch:1');
  assert.equal(p.machine(1).state,'warn');
  assert.match(el('#page').innerHTML,/Pausa del operario/);
  click('machine:2');
  assert.equal(p.machine(2).state,'warn');
  assert.match(el('#sheet').innerHTML,/Filamento agotado/);
  click('close');click('density:list');
  assert.match(el('#page').innerHTML,/class="machines list"/);
});

test('ranuras interactivas de la tarjeta sin abrir la cámara y con reserva protegida',()=>{
  const {p,click,el,T}=boot();
  const sheet=()=>el('#sheet').innerHTML;
  click('density:detail');
  assert.match(el('#page').innerHTML,/inspectSlot:1:1/);
  click('inspectSlot:1:1');
  assert.match(sheet(),/B-07/);assert.doesNotMatch(sheet(),/machineCamera|data-action="tray:/);
  click('inspectSlot:6:2');assert.match(sheet(),/tray:2:6/);
  click('tray:2:6');assert.match(sheet(),/Bambu 06/);
  const spare=p.spools.find(s=>!s.machine&&s.g&&!s.reserved);
  el('#roll').value=spare.id;click('saveTray:2');
  assert.equal(spare.machine,6);assert.equal(spare.slot,2);assert.equal(T.current,'panel');
  spare.reserved=1;assert.throws(()=>p.load('',6,2));
  click('inspectSlot:6:2');assert.doesNotMatch(sheet(),/data-action="tray:/);
  assert.throws(()=>p.maintenance(6,true,'Reserva'));
});
test('mantenimiento excluye equipos de la cola y requiere confirmación al volver',()=>{
  const storage=new Map(),{p,click,el}=boot(false,storage);
  assert.throws(()=>p.maintenance(1,true,'Ocupada'));
  click('density:detail');click('inspect:6');
  assert.match(el('#sheet').innerHTML,/serviceAsk:6/);
  click('serviceAsk:6');click('serviceSave:6:in');
  assert.equal(p.machine(6).state,'ready');
  el('#serviceNote').value='Revisar rodillo';click('serviceSave:6:in');
  assert.equal(p.machine(6).state,'service');
  assert.match(el('#page').innerHTML,/Revisar rodillo/);
  assert.throws(()=>p.start(104,6));assert.throws(()=>p.load('',6,1));
  assert.equal(boot(false,storage).p.machine(6).state,'service');
  click('switch:6');assert.equal(p.machine(6).state,'service');
  click('serviceAsk:6');click('serviceSave:6:out');
  assert.equal(p.machine(6).state,'ready');p.start(104,6);
  assert.throws(()=>p.maintenance(6,true,'Trabajo asignado'));
});
test('lector móvil evita duplicar PrintaLot con varias etiquetas y descarta enlaces',()=>{
  const {T,p,click,el}=boot();
  click('scanStock');
  assert.match(el('#sheet').innerHTML,/Usar cámara/);
  const read=(...raw)=>T.lector.choose(raw.map(rawValue=>({rawValue})),code=>p.catalog.products.find(x=>x.code===code||x.aliases?.includes(code)));
  assert.equal(read('https://t.ly/PLA'),'');
  assert.equal(read('https://t.ly/PLA','0736684240417','736684210427'),'736684210427');
  assert.equal(read('0736684240417','7798049653723'),null);
  assert.equal(read('NUEVO-100'),'NUEVO-100');
});