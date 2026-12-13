(() => {
  if(!Taller.flota||typeof crearPlanificador==='undefined')return;
  const {add,on,btn,title,modal,close,draw,toast,row,field,$,cash,esc,go,icon}=Taller;
  const admin=Taller.demoAdmin;
  const {machines,notifyAlerts}=Taller.flota;
  const shared=Taller.session?.factory;
  const sectors=shared?.zones.map(z=>z.name)||['Sector A','Sector B','Sector C','Sector D'];
  const materials=['PLA negro','PETG naranja','PLA menta'];
  const colors=['#969bae','#ff9f54','#64daae'];
  // Tandas de ejemplo independientes de los trabajos leídos en las máquinas.
  function demoJobs(){
    return [
      ['Soporte angular',24,'PLA negro',0,24,192,42000],
      ['Carcasa de sensor',10,'PETG naranja',2,24,80,24900],
      ['Guía de cable',32,'PLA menta',1,24,256,54000],
      ['Tapa de gabinete',6,'PLA negro',3,67,284,48100],
      ['Separador para bandeja',36,'PLA blanco',0,8,146,32100],
      ['Clip para cableado',48,'PLA negro',1,6,120,36000],
      ['Pata antivibración',16,'TPU natural',2,29,320,56500],
      ['Soporte para lector',8,'PLA azul',3,49,219,45100],
      ['Perilla de ajuste',20,'PLA negro',0,12,105,25100],
      ['Guía de montaje',12,'PETG negro',1,31,236,42600],
      ['Protector de esquina',30,'PLA negro',2,14,164,33000],
      ['Marco para pantalla',4,'ABS gris',3,121,378,68200],
      ['Bandeja de conectores',5,'PETG azul',0,95,340,52900],
      ['Tapa de inspección',9,'PLA menta',1,42,186,38900],
      ['Base hexagonal',15,'PLA negro',2,17,129,29400],
      ['Adaptador de tubo',12,'PLA negro',3,35,198,44600]
    ].map(([part,qty,material,z,unit,minutes,sale],i)=>({
      id:104+i,part,qty,material,sector:sectors[z],unit,minutes,nozzle:0.4,size:185,status:'waiting',demo:true,...(admin?{sale}:{})
    }));
  }
  const jobs=shared?.jobs||demoJobs();
  const parts=[...new Set(jobs.map(q=>q.part))];
  const spools=shared?.spools||[[0,1000,6],[0,1000,24],[0,1000,48],[0,750,72],[1,175,42],[2,920,30]].map(([i,g,machine],k)=>({
    id:'B-0'+(k+1),material:materials[i],color:colors[i],cost:[18900,21600,19750][i],g,machine,slot:1
  }));
  // Diversidad de modelos entre las máquinas libres de ejemplo.
  if(!shared)for(const m of machines){if(m.state==='ready')m.model=['X1 Carbon','P1S','A1'][Math.floor(m.n/6)%3];m.nozzleMm=m.n%36===0?0.6:0.4;m.bedMm=m.n%12===0?220:256;}
  const history=shared?.history||[];
  if(!admin){
    for(const q of jobs)delete q.sale;
    for(const s of spools)delete s.cost;
  }
  const model=crearPlanificador({machines,spools,jobs,history,rate:admin?1200:null});
  if(shared)model.movements.push(...shared.movements);
  Taller.produccion=model;
  model.selected=()=>selected;
  model.sectors=sectors;
  const {grams,findJob,machine,available,candidates,waiting,active,spool}=model;
  const num=(label,id,value,min=1,max=100000)=>`<label class="field">${label}<input required id="${id}" type="number" min="${min}" max="${max}" value="${value}"></label>`;
  const val=id=>Number($('#'+id).value);
  const valid=()=>[...document.querySelectorAll('#sheet input')].every(e=>e.reportValidity());
  const fail=e=>{const feedback=$('#feedback');if(feedback)feedback.textContent=e.message;else toast(e.message);};
  const feedback='<p id="feedback" role="status"></p>';
  function commit(fn,msg,dest){
    try{fn();model.persist?.();notifyAlerts();close();if(dest)go(dest);else draw();toast(msg);}
    catch(e){fail(e);}
  }
  const label=q=>'P-'+q.id+' · '+q.part;
  const destination=q=>field('Sector de destino',[q.sector,...sectors.filter(s=>s!==q.sector)],'destination');
  const spec=q=>q.qty+' u. · '+q.material+' · '+grams(q)+' g · '+q.sector;
  const tag=(txt,color)=>`<span class="tag" style="--tone:var(--${color})">${esc(txt)}</span>`;
  const rollLabel=s=>s.id+' · '+s.material+' · '+available(s)+' g libres';
  let queueTab='waiting',queueZone='',onlyReady=false;
  const duration=min=>[min>=60?Math.floor(min/60)+' h':'',min%60?min%60+' min':''].filter(Boolean).join(' ')||'0 min';
  function resetQueue(tab='waiting',zone=''){queueTab=tab;queueZone=zone;onlyReady=false;}
  model.resetQueue=resetQueue;
  function waitingRow({q,best,ready,rank}){
    const m=best?.m;
    const reason=ready?'Lista para asignar':!best?'Sin impresoras en el sector':m.state!=='ready'?'Sin impresoras libres':best.issues[0];
    const hint=m?(ready?'Sugerida · ':'Revisar · ')+m.name:'Cambiá el destino';
    return `<article class="job-row queue-row">
      <div class="queue-item"><span class="queue-rank">${rank}</span><div><h3>${esc(q.part)} <small>P-${q.id}</small></h3>
      <p>${q.qty} unidades · ${esc(q.material)} · ${grams(q)} g</p></div></div>
      <div class="queue-data">${Taller.organizar?.badge(q.sector)||esc(q.sector)}<p>${duration(q.minutes)} por tanda</p></div>
      <div>${tag(reason,ready?'mint':'warn')}<p>${esc(hint)}</p></div>
      <div class="job-actions">${rank>1?btn('Priorizar','up:'+q.id,'plain'):''}${btn(ready?'Asignar':'Ver opciones','job:'+q.id,ready?'primary':'secondary')}</div></article>`;
  }
  function progressRow({m,q}){
    const status={off:'Sin conexión',warn:'En pausa',run:'Imprimiendo'}[m.state]||'En máquina';
    const info=q?q.qty+' unidades · '+q.material+' · P-'+q.id:m.material||'Sin material informado';
    const detail=m.state==='run'?(m.progress??0)+' % completado':m.reason||'Revisá la impresora';
    return `<article class="job-row"><div><h3>${esc(q?.part||m.part||'Impresión')}</h3><p>${esc(info)}</p></div>
      <div><b>${esc(m.name)}</b> · ${esc(m.zone)}<p>${tag(status,m.state==='off'?'red':m.state==='warn'?'warn':'mint')} · ${esc(detail)}</p></div>
      <div class="job-actions">${btn('Ver impresora','machine:'+m.n)}${q&&m.state!=='off'?btn('Registrar resultado','result:'+q.id,'primary'):''}</div></article>`;
  }
  function retryRow(q){
    const failure=model.history.find(log=>log.id===q.id&&log.failed);
    return `<article class="job-row"><div><h3>${esc(label(q))}</h3><p>${esc(spec(q))}</p></div>
      <div>${tag(failure?.reason||'Falló la impresión','red')}<p>${esc(machine(q.machine)?.name||'Equipo retirado')}</p></div>
      <div class="job-actions">${btn(admin?'Ver costos':'Ver intentos','cost:'+q.id)+btn('Volver a la cola','retry:'+q.id,'primary','sync')}</div></article>`;
  }
  function queuePage(){
    if(!sectors.includes(queueZone))queueZone='';
    const inZone=z=>!queueZone||z===queueZone;
    const list=jobs.filter(waiting).map((q,i)=>({q,rank:i+1})).filter(({q})=>inZone(q.sector)).map(({q,rank})=>{
      const best=candidates(q).find(x=>x.m.zone===q.sector);
      return {q,rank,best,ready:!!best&&!best.issues.length};
    });
    const ready=list.filter(x=>x.ready);
    const running=machines.filter(m=>inZone(m.zone)&&(m.order||['run','warn'].includes(m.state)))
      .map(m=>({m,q:m.order?findJob(m.order):null})).sort((a,b)=>Number(!a.q)-Number(!b.q)||a.m.n-b.m.n);
    const redo=jobs.filter(q=>q.status==='retry'&&inZone(q.sector));
    const groups=[
      ['waiting','Por asignar',list,'queue'],['active','En máquinas',running,'printer'],['retry','Para reimprimir',redo,'sync']
    ];
    const tabs=groups.map(([id,name,items,ico])=>`<button data-action="queueTab:${id}" aria-pressed="${queueTab===id}">${icon(ico)}${name} <b>${items.length}</b></button>`).join('');
    const pending=onlyReady?ready:list;
    const items=queueTab==='waiting'?pending:queueTab==='active'?running:redo;
    const render=queueTab==='waiting'?waitingRow:queueTab==='active'?progressRow:retryRow;
    const empty=queueTab==='waiting'?(onlyReady?'Ninguna tanda tiene una impresora compatible libre.':'No hay tandas pendientes.'):queueTab==='active'?'No hay impresiones en curso.':'No hay impresiones fallidas pendientes de revisión.';
    const hint=queueTab==='waiting'?'Cada fila es una tanda. Podés asignarla a una impresora libre o revisar qué falta.':queueTab==='active'?'Impresiones en curso y en pausa, incluidas las que ya estaban en las máquinas.':'Revisá la causa del fallo antes de volver a poner la tanda en cola.';
    return title('Cola de impresión',shared?'Cola compartida · Impresión simulada':'Simulación · Los trabajos se reinician al recargar.',btn('Nueva impresión','newJob','primary','plus'))+
      `<div class="queue-tools"><div class="queue-tabs">${tabs}</div>
      <select id="queueZone" aria-label="Filtrar cola por sector"><option value="">Todos los sectores</option>${sectors.map(z=>'<option '+(z===queueZone?'selected':'')+'>'+esc(z)+'</option>').join('')}</select></div>
      <p class="queue-hint">${hint}</p>
      ${Taller.filters([queueZone,onlyReady?'Listas para asignar':''],'clearQueue')}
      <section class="panel jobs queue-jobs">
      ${queueTab==='waiting'?`<div class="between queue-overview"><b>${pending.reduce((n,x)=>n+x.q.qty,0)} unidades · ${duration(pending.reduce((n,x)=>n+x.q.minutes,0))} de máquina</b>
      <button data-action="onlyReady" aria-pressed="${onlyReady}">${icon('check')}${onlyReady?'Ver todas':('Solo listas para asignar · '+ready.length)}</button></div>`:''}
      ${items.map(render).join('')||'<p class="queue-empty">'+empty+'</p>'}</section>`+
      '<div class="job-links">'+btn('Materiales y AMS','go:ams','secondary','roll')+btn('Ver estadísticas','go:informes','secondary','report')+'</div>';
  }
  on('queueTab',key=>{queueTab=key;onlyReady=false;draw();});
  on('clearQueue',()=>{resetQueue(queueTab);draw();});
  on('onlyReady',()=>{onlyReady=!onlyReady;draw();});
  on('zoneQueue',i=>{resetQueue('waiting',sectors[i]);go('cola');});
  document.addEventListener('change',e=>{if(e.target.id==='queueZone'){queueZone=e.target.value;draw();}});
  add('cola','Cola de impresión','queue','Operación',queuePage,'Elegí un equipo compatible, registrá resultados y repetí trabajos fallidos.');
  on('up',id=>{const q=findJob(id);if(q&&waiting(q)){jobs.splice(jobs.indexOf(q),1);jobs.unshift(q);draw();}});
  on('newJob',()=>modal('Nueva impresión','<div class="prod-grid">'+'<label class="field">Pieza<input id="part" list="knownParts" required maxlength="44" placeholder="Nombre de la pieza"></label><datalist id="knownParts">'+parts.map(n=>'<option value="'+esc(n)+'"></option>').join('')+'</datalist>'+num('Unidades','qty',1,1,500)+
    field('Material y color',model.options?.()||materials,'material')+field('Sector',queueZone?[queueZone,...sectors.filter(n=>n!==queueZone)]:sectors,'dest')+num('Gramos por unidad','unit',24,1,10000)+num('Minutos por tanda','duration',90)+
    field('Boquilla (mm)',['0,4','0,6'],'nozzle')+num('Lado de placa (mm)','size',185,1,1000)+'</div>'+(admin?num('Importe acordado ($)','sale',17500,0,999999999):'')+
    btn('Agregar a la cola','saveJob','primary')));
  on('saveJob',()=>{
    if(!valid())return;
    const part=$('#part').value.trim();
    if(!part||/[<>]/.test(part))return toast('Revisá el nombre de la pieza.');
    const q={id:Math.max(103,...jobs.map(q=>q.id))+1,part,qty:val('qty'),material:$('#material').value,sector:$('#dest').value,
      unit:val('unit'),minutes:val('duration'),size:val('size'),...(admin?{sale:val('sale')}:{}),nozzle:Number($('#nozzle').value.replace(',','.')),status:'waiting'};
    jobs.push(q);resetQueue();go('cola');toast('P-'+q.id+' agregado a la cola');
  });
  function choices(q){
    const group=candidates(q).filter(r=>r.m.zone===q.sector);
    return group.map(({m,issues,spool:s})=>row('printer',esc(m.name)+' · '+esc(m.model),
      issues.length?esc(issues.join(' · ')):esc(rollLabel(s))+' · AMS '+s.slot,
      issues.length?'':btn('Iniciar prueba','start:'+q.id+':'+m.n,'primary','play'),issues.length?'warn':'mint')).join('')||'<p>El sector no tiene impresoras. Elegí otro destino.</p>';
  }
  on('job',id=>{
    const q=findJob(id);if(!q||!waiting(q))return;
    modal(esc(label(q)),`<p>${duration(q.minutes)} por tanda · ${esc(q.sector)}</p><p>${q.qty} u. · ${q.printer?esc(q.printer)+' · ':''}${esc(q.material)} · ${grams(q)} g · Boquilla ${q.nozzle} mm · Placa ${q.size} mm</p>
      ${q.profile?'<p>'+esc(q.profile.mode+' · '+q.profile.layer+' · '+(q.profile.external?'Archivo externo de prueba':'Perfil recomendado de prueba'))+'</p>':''}
      <div class="job-actions">${destination(q)}${btn('Guardar destino','destination:'+id)}</div>
      <div class="job-links">${btn('Ver bobinas','go:stock','secondary','roll')}${btn('Cambiar AMS','go:ams')}</div>
      <h3>Impresoras del sector</h3><p>Las compatibles aparecen primero. Solo «Iniciar prueba» reserva material y simula la impresión.</p>${feedback}<div id="choices">${choices(q)}</div>`);
    $('#destination').onchange=()=>{$('#choices').innerHTML=choices({...q,sector:$('#destination').value});};
  });
  on('destination',id=>{findJob(id).sector=$('#destination').value;close();draw();});
  on('start',(id,n)=>commit(()=>{
    const q=findJob(id),old=q.sector;q.sector=$('#destination').value;
    try{model.start(id,+n);resetQueue('active');}catch(e){q.sector=old;throw e;}
  },'Tanda simulada en '+machine(n).name+' · Material reservado','cola'));
  Taller.simular=(id,event)=>{
    const q=findJob(id);if(!q||!active(q))return;
    const m=machine(q.machine);
    commit(()=>{
      if(event==='progress'&&m.progress>=99)throw Error('Registrá el resultado de la tanda.');
      if(!model.report(id,{event,machine:m.n,attempt:q.attempt,seq:q.seq+1,progress:Math.min(99,m.progress+25)}))throw Error('Evento fuera de secuencia.');
    },m.name+' · '+({offline:'Señal perdida. Se conserva la reserva',restore:'Conexión recuperada · Sin reenviar',progress:'Avance recibido',filament:'Pausa por filamento'})[event]);
  };
  on('telemetry',Taller.simular);
  on('result',id=>{
    const q=findJob(id);if(!q||!active(q))return;
    modal('Resultado · P-'+id,'<p>'+esc(machine(q.machine).name+' · '+q.spool+' · '+spec(q))+'</p>'+
      field('Resultado',['Terminada','Fallida'],'outcome')+'<div id="why" hidden>'+field('Motivo',['Pieza despegada','Filamento agotado','Atasco','Falla de energía','Otro'],'cause')+'</div>'+
      num('Gramos usados','used',grams(q),0,spool(q.spool).g)+'<div class="prod-grid">'+num('Impresión (min)','duration',q.minutes,0)+num('Pausa (min)','pauseMin',0,0)+'</div>'+
      '<p>Se descuenta el consumo indicado. Revisá los valores antes de guardar.</p>'+feedback+btn('Guardar resultado','finish:'+id,'primary'));
    $('#outcome').onchange=()=>{$('#why').hidden=!$('#outcome').selectedIndex;};
  });
  on('finish',id=>{
    if(!valid())return;
    const failed=!!$('#outcome').selectedIndex;
    commit(()=>{model.finish(id,{used:val('used'),minutes:val('duration'),pause:val('pauseMin'),failed,reason:$('#cause').value});resetQueue(failed?'retry':'waiting');},
      failed?'Fallo registrado · Revisá la campana antes de reimprimir':'Tanda terminada · Confirmá el retiro en la máquina','cola');
  });
  on('retry',id=>commit(()=>{model.retry(id);resetQueue();},'Pedido nuevamente en cola · Se conserva el intento anterior','cola'));
  function stock(){
    return title('Filamento','Saldo físico, reservas y consumo por bobina',btn('Nueva bobina','newRoll','primary','plus'))+
      '<div class="panel">'+spools.map(s=>row('roll',esc(s.id+' · '+s.material+' · '+s.g+' g'),esc((machine(s.machine)?.name||'En depósito')+(s.machine?' · AMS '+s.slot:'')+
      ' · '+(s.reserved||0)+' g reservados'+(admin?' · '+cash(s.cost)+'/kg':'')),'<div class="job-actions">'+tag(available(s)+' g libres',available(s)<250?'warn':'mint')+btn('Movimiento','lot:'+s.id)+'</div>',available(s)<250?'warn':'mint')).join('')+'</div>'+
      '<div class="job-links">'+btn('Asignar bobinas','go:ams','secondary','roll')+btn('Ver cola','go:cola')+'</div>'+
      (model.movements.length?'<section class="panel jobs"><h2>Movimientos de la sesión</h2>'+model.movements.map(m=>row('stack',m.id+' · '+m.desc,(m.delta>0?'+':'')+m.delta+' g · Saldo '+m.balance+' g')).join('')+'</section>':'');
  }
  add('stock','Filamento','roll','Operación',stock,'Consultá saldos por bobina y registrá movimientos.');
  on('newRoll',()=>modal('Nueva bobina',field('Material',materials,'material')+num('Gramos disponibles','grams',1000)+(admin?num('Costo por kilo ($)','kg',18900,0,99999999):'')+btn('Guardar en depósito','createRoll','primary')));
  on('createRoll',()=>{
    if(!valid())return;
    const i=$('#material').selectedIndex;
    const s={id:'B-'+String(spools.length+1).padStart(2,'0'),material:materials[i],color:colors[i],...(admin?{cost:val('kg')}:{}),g:0};
    spools.push(s);model.move(s.id,val('grams'));close();draw();toast('Bobina guardada · Asignala desde Materiales y AMS');
  });
  on('lot',id=>modal(esc(rollLabel(spool(id))),field('Movimiento',['Ingreso','Consumo'])+num('Gramos','grams',100)+feedback+btn('Actualizar stock','changeLot:'+id,'primary')));
  on('changeLot',id=>{if(valid())commit(()=>model.move(id,val('grams')*($('#choice').selectedIndex?-1:1)),'Saldo actualizado');});
  let selected=6;
  on('machineAMS',id=>{if(machine(+id)){selected=+id;go('ams');}});
  add('ams','Materiales y AMS','roll','Operación',()=>{
    if(!machines.length)return title('Materiales y AMS','Primero agregá una impresora.');
    if(!machine(selected))selected=machines[0].n;
    const m=machine(selected);
    return title('Materiales y AMS','Simulación de cuatro ranuras por impresora',btn('Ver granja','go:panel','secondary','home')+btn('Ver cola','go:cola','secondary','queue'))+
      '<div class="panel"><label class="field">Impresora<select id="amsDevice">'+machines.map(x=>`<option value="${x.n}" ${x===m?'selected':''}>${esc(x.name+' · '+x.zone+' · '+x.model+(x.state==='ready'?' · Libre':''))}</option>`).join('')+'</select></label>'+
      '<p>Boquilla '+m.nozzleMm+' mm · Cama '+m.bedMm+' mm · '+(m.state==='ready'?'Podés cambiar las bobinas.':'Para cambiar bobinas, primero liberá la máquina.')+'</p>'+
      [1,2,3,4].map(slot=>{
        const s=spools.find(v=>v.machine===selected&&v.slot===slot);
        return row('roll','Ranura '+slot,s?esc(rollLabel(s)):'Vacía',m.state==='ready'?btn('Cambiar','tray:'+slot):'',s?'mint':'blue');
      }).join('')+btn('Ir a filamento','go:stock','secondary','roll')+'</div>';
  },'Asigná cada bobina a una sola ranura de un equipo libre.');
  document.addEventListener('change',e=>{if(e.target.id==='amsDevice'){selected=Number(e.target.value);draw();}});
  on('tray',(slot,n)=>{
    const target=machine(n?+n:selected);
    if(!target||target.state!=='ready'||target.order||![1,2,3,4].includes(+slot))return toast('Revisá la disponibilidad de la impresora.');
    selected=target.n;
    const current=spools.find(s=>s.machine===selected&&s.slot===+slot);
    if(current?.reserved)return toast('La bobina está reservada.');
    const options=spools.filter(s=>(!s.diameter||s.diameter==='1.75')&&s.g&&!s.reserved&&(!s.machine||machine(s.machine)?.state==='ready'&&!machine(s.machine)?.order)).sort((a,b)=>Number(!!a.machine)-Number(!!b.machine));
    modal(esc(machine(selected).name)+' · Ranura '+slot,'<label class="field">Bobina<select id="roll">'+options.map(s=>`<option value="${esc(s.id)}" ${s.machine===selected&&s.slot===+slot?'selected':''}>${esc(rollLabel(s))} · ${esc(s.brand||"")} ${esc(machine(s.machine)?.name||'Depósito')}</option>`).join('')+
      '<option value="" '+(!current||!options.includes(current)?'selected':'')+'>Dejar vacía</option></select></label><p>Al mover una bobina se libera su ranura anterior. La que reemplaces vuelve al depósito.</p>'+feedback+btn('Asignar','saveTray:'+slot,'primary'));
  });
  on('saveTray',slot=>commit(()=>model.load($('#roll').value,selected,+slot),'Ranura actualizada'));
  add('placas','Combinar placas','stack','Operación',()=>{
    const list=jobs.filter(waiting).map(q=>esc(label(q))+' · '+q.material);
    return title('Combinar placas','Comprobación previa de material y boquilla')+'<div class="panel">'+(list.length<2?'Se necesitan dos pedidos pendientes.':field('Primer trabajo',list)+field('Segundo trabajo',list,'second')+btn('Revisar combinación','comparePlate','primary'))+'</div>';
  },'Revisá dos pedidos antes de compartir cama.');
  on('comparePlate',()=>{
    const list=jobs.filter(waiting),a=list[$('#choice').selectedIndex],b=list[$('#second').selectedIndex];
    modal('Compatibilidad',a===b?'Elegí dos trabajos distintos.':a.material!==b.material||a.nozzle!==b.nozzle?'Los materiales o boquillas difieren.':'Coinciden material y boquilla. Falta validar la distribución de las piezas en el laminador.');
  });
  let rule=sectors[0];
  if(!shared||Taller.session.manage)add('reglas','Reglas de asignación','gear','Operación',()=>title('Reglas de asignación','Sector de destino para PLA negro')+
    '<div class="panel">'+field('Sector preferido',sectors.includes(rule)?[rule,...sectors.filter(v=>v!==rule)]:sectors)+btn('Aplicar a pendientes','routeJobs','primary')+'</div>','Aplicá una regla de destino por material.');
  on('routeJobs',()=>{rule=$('#choice').value;for(const q of jobs)if(waiting(q)&&q.material===materials[0])q.sector=rule;go('cola');toast('Preferencia aplicada a PLA negro');});
  add('auto','Producción continua','sync','Operación',()=>title('Producción continua','Confirmá el retiro antes de volver a usar la máquina.')+
    '<div class="panel">'+(machines.filter(m=>m.state==='done').map(m=>row('printer',esc(m.name),esc(m.part),btn('Ver máquina','machine:'+m.n))).join('')||'No hay piezas para retirar.')+'</div><div class="job-links">'+btn('Revisar cola','go:cola')+'</div>','Identificá camas pendientes de liberar.');
})();
