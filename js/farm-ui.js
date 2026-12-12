(function () {
  'use strict';
  const farm = window.CotizadorFarm, get = id => document.getElementById(id);
  const dialog = get('farmDlg');
  const workspace=window.CotizadorFarmWorkspace;
  const key = () => { const scope=workspace.key();return scope?'quiron-cotizador-granja-v1:'+scope:''; };
  const empty = () => ({enabled:false,machines:[],jobs:[]});
  let openedKey='', plates=[], fileName='', readVersion=0, logoVersion=0, copying=false, editing='', cancelJob='', restoreCopy=null, backupVersion=0;
  const tabs=[...dialog.querySelectorAll('[data-farm-tab]')];
  function switchTab(name,focus=false) {
    tabs.forEach(tab=>{
      const active=tab.dataset.farmTab===name;
      tab.setAttribute('aria-selected',String(active));tab.tabIndex=active?0:-1;
      get(tab.getAttribute('aria-controls')).hidden=!active;
      if(active&&focus)tab.focus({preventScroll:true});
    });
  }
  tabs.forEach((tab,i)=>{
    tab.onclick=()=>{cancelJob='';switchTab(tab.dataset.farmTab);render();};
    tab.onkeydown=e=>{
      const next={ArrowRight:(i+1)%tabs.length,ArrowLeft:(i+tabs.length-1)%tabs.length,Home:0,End:tabs.length-1}[e.key];
      if(next==null)return;e.preventDefault();switchTab(tabs[next].dataset.farmTab,true);
    };
  });
  dialog.querySelectorAll('[data-farm-go]').forEach(b=>{
    b.onclick=()=>{switchTab(b.dataset.farmGo,true);get('farmScroll').scrollTop=0;};
  });

  function read(k=key()) {
    if(!k)return empty();
    try {
      const d=JSON.parse(localStorage.getItem(k));
      return d && Array.isArray(d.machines) && Array.isArray(d.jobs) ? d : empty();
    } catch {return empty();}
  }
  function feedback(t) {get('farmStatus').textContent=t;}
  function node(tag,t,cls) {const n=document.createElement(tag);if(t!=null)n.textContent=t;if(cls)n.className=cls;return n;}
  function rowTitle(name,status,tone) {
    const h=node('div',null,'farm-row-head'),tag=node('span',status,'farm-chip');
    tag.dataset.tone=tone;h.append(node('strong',name),tag);return h;
  }
  function button(t,fn) {const n=node('button',t,'btn sm');n.type='button';n.onclick=fn;return n;}
  function option(id,text){const n=node('option',text);n.value=id;return n;}
  function id() {return window.crypto.randomUUID();}
  function field(n){return get(n).value.trim();}
  function resetMachineForm() {
    copying=false;get('farmMachineForm').reset();
    get('farmMachineForm').querySelector('button[type=submit]').textContent='Agregar máquina';
    get('farmCancelDuplicate').hidden=true;
  }
  function prepareDuplicate(machine) {
    if(!openedKey||key()!==openedKey)return;
    copying=true;switchTab('Machines');
    get('farmName').value=farm.nextMachineName(machine.name,read().machines);
    get('farmModel').value=machine.model;get('farmNozzle').value=machine.nozzle;
    get('farmMachineForm').querySelector('button[type=submit]').textContent='Guardar copia';
    get('farmCancelDuplicate').hidden=false;
    feedback('Revisá el nombre y los parámetros. La copia se agrega cuando la guardás.');
    get('farmName').focus();get('farmName').select();
  }
  function fmt(x){return Number(x).toLocaleString('es-AR',{maximumFractionDigits:2});}
  function write(change,msg='',track=true) {
    if (!openedKey || key()!==openedKey) {if(dialog.open)dialog.close();refresh();return;}
    const d=read(openedKey);
    try {
      const before = d.jobs.map(job => ({...job}));
      change(d);
      if (track) farm.recordChanges(before, d.jobs, new Date().toISOString());
      localStorage.setItem(openedKey,JSON.stringify(d));
    }
    catch (e) { feedback(e instanceof RangeError ? e.message : 'No se pudo guardar. No se aplicó el cambio.');render();return; }
    render();feedback(msg);return true;
  }
  function refresh() {
    if (dialog.open && key()!==openedKey) dialog.close();
    get('openFarm').hidden=!read().enabled;
  }
  window.refreshFarmEntry=refresh;
  const emptyLine=(ul,text)=>ul.append(node('li',text,'hint'));
  function renderOrders(){
    const select=get('farmOrder'), selected=select.value;
    select.replaceChildren(option('','Sin vincular'));
    workspace.orders().filter(o=>o.status!=='Cancelado' && o.status!=='Entregado').forEach(o=>select.append(option(o.id,o.client+' · '+(o.due||'sin fecha'))));
    if(selected&&!Array.from(select.options).some(o=>o.value===selected))select.append(option(selected,'Pedido anterior · no disponible'));
    if(selected)select.value=selected;
  }
  function renderBrand(d) {
    const src=typeof d.logo==='string' && /^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(d.logo) && d.logo.length<300000 ? d.logo : '';
    const img=get('farmCompanyLogo');
    if(src && img.getAttribute('src')!==src)img.setAttribute('src',src);
    if(!src)img.removeAttribute('src');
    get('farmCustomBrand').hidden=!src;get('farmDefaultBrand').hidden=!!src;
    get('farmLogoUpload').textContent=src?'Cambiar logo':'Subir logo';
    get('farmLogoUpload').disabled=!openedKey;
    get('farmLogoReset').hidden=!src;
  }
  async function logoData(file) {
    if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>4*1024*1024)
      throw new RangeError('Elegí una imagen PNG, JPG o WebP de hasta 4 MB.');
    const url=URL.createObjectURL(file);
    try {
      const img=new Image();
      await new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=reject;img.src=url;});
      const w=img.naturalWidth,h=img.naturalHeight;
      if(!w||!h||w>8192||h>8192||w*h>24000000)throw new RangeError('La imagen es demasiado grande. Exportá una versión más chica del logo.');
      const k=Math.min(1,420/w,120/h),canvas=document.createElement('canvas');
      canvas.width=Math.max(1,Math.round(w*k));canvas.height=Math.max(1,Math.round(h*k));
      canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);
      const data=canvas.toDataURL('image/png');
      if(data.length>=300000)throw new RangeError('No se pudo reducir la imagen. Probá con un logo más simple.');
      return data;
    } finally {URL.revokeObjectURL(url);}
  }
  get('farmLogoUpload').onclick=()=>{if(openedKey && openedKey===key())get('farmLogoFile').click();};
  get('farmLogoFile').onchange=async e=>{
    const file=e.target.files?.[0], scope=openedKey, revision=++logoVersion;e.target.value='';
    if(!file||!scope||scope!==key())return;
    const current=()=>revision===logoVersion&&dialog.open&&scope===openedKey&&scope===key();
    try {const logo=await logoData(file);if(current())write(d=>{d.logo=logo;},'Logo guardado en la cabecera de Granja.');}
    catch(e){if(current())feedback(e instanceof RangeError?e.message:'No se pudo abrir la imagen. El logo anterior no cambió.');}
  };
  get('farmLogoReset').onclick=()=>{
    logoVersion++;write(d=>{delete d.logo;},'Se restauró el logo de Quirón.');
    if(dialog.open)get('farmLogoUpload').focus();
  };
  function setOrder(value) {
    if(value && !Array.from(get('farmOrder').options).some(o=>o.value===value))
      get('farmOrder').append(option(value,'Pedido anterior · no disponible'));
    get('farmOrder').value=value;
  }
  function resetJob() {
    editing='';readVersion++;plates=[];fileName='';
    get('farmJobForm').reset();get('farmFile').value='';get('farmPlateWrap').hidden=true;
    get('farmFile').disabled=false;get('farmEditing').hidden=true;get('farmEditCancel').hidden=true;
    get('farmJobSave').textContent='Guardar en cola';get('farmJobSave').disabled=false;
  }
  function editJob(j) {
    if(!openedKey||openedKey!==key())return;
    resetJob();editing=j.id;get('farmFile').disabled=true;
    for(const [input,value] of Object.entries({farmJobName:j.name,farmJobModel:j.model,farmJobNozzle:j.nozzle,farmMaterial:j.material,farmProfile:j.profile,farmHours:j.hours,farmGrams:j.grams,farmNotes:j.notes}))
      get(input).value=value??'';
    setOrder(j.order);
    get('farmEditing').hidden=false;get('farmEditing').textContent='Editando: '+j.name;
    get('farmEditCancel').hidden=false;get('farmJobSave').textContent='Guardar cambios';
    switchTab('Plates',true);get('farmScroll').scrollTop=0;get('farmJobName').focus();
  }
  function resetRestore() {
    restoreCopy=null;backupVersion++;get('farmRestoreReview').hidden=true;
  }
  get('farmExport').onclick=()=>{
    if(!openedKey||key()!==openedKey)return;
    const blob=new Blob([JSON.stringify(farm.backup(read(openedKey)),null,2)],{type:'application/json'});
    const url=URL.createObjectURL(blob),a=node('a');
    a.href=url;a.download='quiron-granja-copia-'+new Date().toISOString().slice(0,10)+'.json';a.click();
    setTimeout(()=>URL.revokeObjectURL(url),3000);feedback('Copia descargada. Incluye máquinas, logo y fichas; no incluye los pedidos ni archivos originales.');
  };
  get('farmImport').onclick=()=>get('farmBackupFile').click();
  get('farmBackupFile').onchange=async e=>{
    const file=e.target.files?.[0], scope=openedKey;e.target.value='';resetRestore();const version=backupVersion;
    if(!file||!scope||scope!==key())return;
    const current=()=>version===backupVersion&&scope===openedKey&&scope===key()&&dialog.open;
    try{
      if(file.size>16*1024*1024)throw new RangeError('La copia supera el límite de 16 MB.');
      const copy=farm.fromBackup(await file.text());
      if(!current())return;
      const orders=workspace.orders(), missing=copy.jobs.filter(j=>j.order&&!orders.some(o=>o.id===j.order)).length;
      restoreCopy={copy,scope,previous:JSON.stringify(read(scope))};
      get('farmRestoreSummary').textContent='Se reemplazarán solo los datos de Granja en este navegador: '+copy.machines.length+' máquinas y '+copy.jobs.length+' fichas, con su logo si lo hay. Descargá tu copia actual antes de continuar.'+(missing?' '+missing+' fichas tienen pedidos que no están en este espacio. No se importan pedidos del Cotizador.':'');
      get('farmRestoreReview').hidden=false;get('farmRestore').focus();
    }catch(e){if(current())feedback(e instanceof RangeError?e.message:'No pude leer la copia de Granja. No se cambió ningún dato.');}
  };
  get('farmRestoreCancel').onclick=()=>{resetRestore();get('farmImport').focus();feedback('No se cambiaron los datos.');};
  get('farmRestore').onclick=()=>{
    const selected=restoreCopy;
    if(!selected||selected.scope!==openedKey||key()!==openedKey)return;
    if(write(d=>{
      if(JSON.stringify(d)!==selected.previous)throw new RangeError('Los datos cambiaron. Volvé a elegir la copia antes de restaurarla.');
      Object.keys(d).forEach(k=>delete d[k]);Object.assign(d,selected.copy);
    },'Copia restaurada. Los pedidos y pagos del Cotizador no cambiaron.',false)){
      resetRestore();resetJob();resetMachineForm();switchTab('Machines',true);
    } else {resetRestore();get('farmImport').focus();}
  };
  get('farmEditCancel').onclick=()=>{resetJob();switchTab('Queue',true);feedback('No se guardaron cambios en la ficha.');};
  function numericField(label, min, step) {
    const input=node('input');input.type='number';input.min=min;input.step=step;input.required=true;
    const wrap=node('label',label);wrap.append(input);return {input,wrap};
  }
  const stock=node('details');stock.id='farmStock';
  stock.append(node('summary','Filamento y costos'));
  const stockList=node('ul',null,'farm-list');
  const lotForm=node('form',null,'farm-actions');
  const lotName=node('input');lotName.required=true;lotName.maxLength=100;
  const lotLabel=node('label','Material, color y lote');lotLabel.append(lotName);
  const lotWeight=numericField('Peso disponible (g)',.01,.01);
  const lotPrice=numericField('Precio por kilo ($)',0,.01);
  lotForm.append(lotLabel,lotWeight.wrap,lotPrice.wrap,node('button','Ingresar lote','btn sm'));
  lotForm.onsubmit=e=>{
    e.preventDefault();
    if(write(d=>{
      const name=lotName.value.trim(),grams=lotWeight.input.valueAsNumber,price=lotPrice.input.valueAsNumber;
      if(!name||!Number.isFinite(grams)||grams<.01||grams>1000000||!Number.isFinite(price)||price<0||price>1000000000)
        throw new RangeError('Revisá los datos del lote.');
      d.lots ||= [];d.lots.push({id:id(),name,grams,price});
    },'Lote ingresado.'))lotForm.reset();
  };
  stock.append(lotForm,stockList);
  function renderStock(d){
    stockList.replaceChildren();
    for(const lot of d.lots||[])stockList.append(node('li',lot.name+' · '+fmt(farm.remainingGrams(d,lot.id))+' g disponibles · $ '+fmt(lot.price)+'/kg'));
    if(!stockList.childElementCount)emptyLine(stockList,'Ingresá el primer lote para registrar consumos.');
  }
  function usagePanel(d,j){
    const detail=node('details');detail.append(node('summary','Consumo de esta ficha'));
    for(const use of (d.usage||[]).filter(item=>item.job===j.id)){
      const lot=d.lots.find(item=>item.id===use.lot);
      if(lot)detail.append(node('p',lot.name+' · '+fmt(use.grams)+' g ('+use.basis+') · $ '+fmt(use.grams*lot.price/1000),'hint'));
    }
    const available=(d.lots||[]).filter(lot=>farm.remainingGrams(d,lot.id)>0);
    if(!available.length){detail.append(node('p','Cargá un lote con stock en Filamento y costos.','hint'));return detail;}
    const form=node('form',null,'farm-actions'),select=node('select',null,'sel'),basis=node('select',null,'sel');
    select.setAttribute('aria-label','Lote consumido');basis.setAttribute('aria-label','Origen del consumo');
    for(const lot of available)select.append(option(lot.id,lot.name));
    basis.append(option('pesado','Pesado en balanza'),option('estimado','Estimado'));
    const weight=numericField('Gramos consumidos',.01,.01);
    form.append(select,weight.wrap,basis,node('button','Registrar consumo','btn sm'));
    form.onsubmit=e=>{e.preventDefault();write(next=>farm.consumeMaterial(next,j.id,select.value,weight.input.valueAsNumber,basis.value,new Date().toISOString()),'Consumo registrado.');};
    detail.append(form);return detail;
  }

  function renderReport(d) {
    const section = get('farmReport');
    const group = get('farmReportGroup').value;
    const rows = get('farmReportRows');
    const totals = new Map();
    rows.replaceChildren();
    for (const job of d.jobs) {
      const key = job[group] || '';
      const count = totals.get(key) || {done:0, cancelled:0, repeated:0, minutes:0, measured:0, estimated:0};
      count.done += Number(job.status === 'Terminada');
      count.cancelled += Number(job.status === 'Cancelada');
      count.repeated += Number(Boolean(job.repeatOf));
      count.minutes += farm.recordedMinutes(job);
      for(const use of (d.usage||[]).filter(item=>item.job===job.id)){
        const lot=d.lots.find(item=>item.id===use.lot);
        if(lot)count[use.basis==='pesado'?'measured':'estimated']+=use.grams*lot.price/1000;
      }
      totals.set(key, count);
    }
    const names = group === 'machine'
      ? new Map(d.machines.map(m => [m.id, m.name]))
      : new Map(workspace.orders().map(o => [o.id, o.client + ' · ' + o.id]));
    for (const [key, count] of totals) {
      const row = node('li');
      row.append(node('strong', names.get(key) || key || (group === 'machine' ? 'Sin máquina' : 'Sin pedido')),
        node('span', count.done+' terminadas · '+count.cancelled+' canceladas · '+count.repeated+' reimpresiones'),
        node('span',fmt(count.minutes)+' min registrados en tramos cerrados','hint'),node('span','Material pesado $ '+fmt(count.measured)+' · estimado $ '+fmt(count.estimated),'hint'));
      rows.append(row);
    }
    for (const [key,t] of farm.receiptReport(d.jobs,group)) {
      const row=node('li');
      const label=group==='order' ? names.get(key)||key||'Sin pedido' : key;
      row.append(node('strong','Monitor · '+label),
        node('span',t.done+' terminadas · '+t.failed+' fallidas · '+t.cancelled+' canceladas'),
        node('span',fmt(t.print)+' min imprimiendo · '+fmt(t.pause)+' min en pausa · '+fmt(t.prepare)+' min preparando','hint'));
      if(t.interrupted)row.append(node('span',t.interrupted+' registros interrumpidos por pérdida de conexión','farm-warning'));
      rows.append(row);
    }
    if (!totals.size) emptyLine(rows,'Los resultados aparecen al agregar fichas a la cola.');
    section.hidden = !d.enabled;
  }

  const report = node('details');
  report.id = 'farmReport';
  report.append(node('summary','Estadísticas de producción'));
  const groupLabel = node('label','Agrupar por ');
  const groupSelect = node('select',null,'sel');
  groupSelect.id = 'farmReportGroup';
  groupSelect.append(option('machine','Impresora'),option('order','Pedido'));
  groupSelect.onchange = () => renderReport(read(openedKey));
  groupLabel.append(groupSelect);
  const reportRows = node('ul',null,'farm-list');
  reportRows.id = 'farmReportRows';
  report.append(groupLabel,node('p','Las fichas muestran los tiempos del operario. Las filas «Monitor» usan los registros vinculados de la impresora y excluyen las pruebas.','hint'),reportRows);
  const monitorLinks = node('div',null,'farm-actions');
  for (const [text,href] of [['Explorar Granja · 80 máquinas de prueba','granja/index.html'],['Abrir conector local','http://127.0.0.1:49321']]) {
    const link=node('a',text,'btn sm');
    link.href=href;link.target='_blank';link.rel='noopener noreferrer';monitorLinks.append(link);
  }
  const queueFilter=node('div',null,'farm-actions');
  const searchLabel=node('label','Buscar en la cola'),search=node('input');search.type='search';search.placeholder='Pieza, material o cliente';searchLabel.append(search);
  const stateLabel=node('label','Estado'),stateSelect=node('select',null,'sel');stateLabel.append(stateSelect);
  for(const value of ['Todos','En cola','Imprimiendo','Terminada','Cancelada'])stateSelect.append(option(value,value));
  search.oninput=render;stateSelect.onchange=render;queueFilter.append(searchLabel,stateLabel);
  get('farmPanelQueue').prepend(monitorLinks,report,stock,queueFilter);

  function render() {
    const d=read(openedKey);renderBrand(d);
    get('farmExport').disabled=get('farmImport').disabled=!openedKey;
    get('farmEnabled').checked=d.enabled;get('farmEnabled').disabled=!openedKey;
    get('farmContent').hidden=!d.enabled;get('farmIntro').hidden=d.enabled;
    refresh();if(!d.enabled)return;renderOrders();renderReport(d);renderStock(d);
    get('farmMachineCount').textContent=d.machines.length;
    get('farmQueueCount').textContent=d.jobs.filter(j=>j.status==='En cola').length;
    get('farmRunningCount').textContent=d.jobs.filter(j=>j.status==='Imprimiendo').length;
    const machines=get('farmMachines'), jobs=get('farmJobs');
    machines.replaceChildren();jobs.replaceChildren();
    if (!d.machines.length)emptyLine(machines,'Todavía no hay máquinas.');
    if (!d.jobs.length)emptyLine(jobs,'Todavía no hay trabajos en cola.');
    d.machines.forEach(m=>{
      const row=node('li'), actions=node('div',null,'farm-actions');
      row.append(rowTitle(m.name,m.maintenance?'En mantenimiento':'Habilitada',m.maintenance?'wait':'active'),node('span',m.model+' · '+fmt(m.nozzle)+' mm · '+fmt(farm.loadHours(d.jobs,m.id))+' h asignadas','hint'));
      const duplicate=button('Duplicar',()=>prepareDuplicate(m));duplicate.setAttribute('aria-label','Duplicar '+m.name);
      actions.append(duplicate);
      actions.append(button(m.maintenance?'Volver a disponible':'Poner en mantenimiento',()=>write(next=>{
        const target=next.machines.find(x=>x.id===m.id);
        if(!target)return;
        if(!target.maintenance && next.jobs.some(j=>j.machine===m.id && farm.active(j)))throw new RangeError('Reasigná o terminá los trabajos antes de poner la máquina en mantenimiento.');
        target.maintenance=!target.maintenance;
      },'Disponibilidad actualizada.')));
      row.append(actions);machines.append(row);
    });
    const orders=workspace.orders(), ordersById=new Map(orders.map(o=>[o.id,o]));
    const query=search.value.trim().toLocaleLowerCase('es');
    const filtered=d.jobs.filter(j=>(stateSelect.value==='Todos'||j.status===stateSelect.value)&&[j.name,j.material,ordersById.get(j.order)?.client].join(' ').toLocaleLowerCase('es').includes(query));
    if(d.jobs.length&&!filtered.length)emptyLine(jobs,'No hay fichas que coincidan con la búsqueda.');
    const ordered=filtered.sort((a,b)=>Number(!farm.active(a))-Number(!farm.active(b))||Number(b.status==='En cola'&&b.urgent===true)-Number(a.status==='En cola'&&a.urgent===true)|| (ordersById.get(a.order)?.due||'9999').localeCompare(ordersById.get(b.order)?.due||'9999'));
    ordered.forEach(j=>{
      const row=node('li'), actions=node('div',null,'farm-actions'), order=ordersById.get(j.order), issue=farm.orderIssue(j.order,orders);
      row.append(rowTitle(j.name,j.status,j.status==='Cancelada'?'cancelled':j.status==='Terminada'?'done':j.status==='Imprimiendo'?'active':'wait'));
      row.append(node('span',[j.model,fmt(j.nozzle)+' mm',j.material||'Material por confirmar',j.hours?fmt(j.hours)+' h':'Tiempo por confirmar',j.grams?fmt(j.grams)+' g':'Consumo por confirmar'].join(' · '),'hint'));
      if(j.order)row.append(node('span',order ? 'Pedido: '+order.client+(order.due?' · Entrega '+order.due:'') : 'Pedido ya no disponible en este espacio','hint'));
      if(issue&&farm.active(j))row.append(node('span',issue+(j.status==='Imprimiendo'?' Revisá la máquina; Granja no detiene la impresión.':' No se puede iniciar esta ficha.'),'farm-warning'));
      if(j.profile||j.source||j.layer)row.append(node('span',[j.profile,j.source,j.layer?fmt(j.layer)+' mm de capa':''].filter(Boolean).join(' · '),'hint'));
      if(j.notes)row.append(node('span',j.notes));
      const choices=farm.candidates(j,d);
      const assign=node('select',null,'sel');assign.setAttribute('aria-label','Máquina para '+j.name);
      assign.append(option('','Sin asignar'));choices.forEach((m,i)=>assign.append(option(m.id,m.name+(i===0?' · Sugerida':''))));
      if(j.machine && !choices.some(m=>m.id===j.machine))
        assign.append(option(j.machine,(d.machines.find(m=>m.id===j.machine)?.name||'Máquina')+' · No disponible'));
      assign.value=j.machine||'';assign.disabled=j.status!=='En cola'||(!choices.length&&!j.machine);
      assign.onchange=()=>{const selected=assign.value;write(next=>{
        const task=next.jobs.find(x=>x.id===j.id);if(!task||task.status!=='En cola')return;
        if(selected&&!farm.candidates(task,next).some(x=>x.id===selected))throw new RangeError('Esa máquina ya no está disponible.');
        task.machine=selected;
      },'Asignación guardada.');};
      const status=node('select',null,'sel');status.setAttribute('aria-label','Estado de '+j.name);
      ['En cola','Imprimiendo','Terminada',...(j.status==='Cancelada'?['Cancelada']:[])].forEach(s=>status.append(option(s,s)));status.value=j.status;status.disabled=!farm.active(j);
      status.onchange=()=>{const selected=status.value;write(next=>{
        const task=next.jobs.find(x=>x.id===j.id);if(!task||!farm.active(task))return;
        if(selected==='Imprimiendo'){
          const blocked=farm.orderIssue(task.order,workspace.orders());if(blocked)throw new RangeError(blocked+' No se puede iniciar esta ficha.');
          const machine=next.machines.find(m=>m.id===task.machine);
          if(!machine||machine.maintenance||!farm.compatible(task,machine))throw new RangeError('Asigná una máquina compatible antes de iniciar.');
          if(next.jobs.some(x=>x.id!==task.id&&x.machine===task.machine&&x.status==='Imprimiendo'))throw new RangeError('Esa máquina ya tiene un trabajo en marcha.');
        }
        if(selected==='Terminada'&&task.status!=='Imprimiendo')throw new RangeError('Marcá el inicio antes de terminar la tarea.');
        task.status=selected;
      },'Estado guardado.');};
      const machineLabel=node('label','Asignar impresora');machineLabel.append(assign);
      const statusLabel=node('label','Estado del trabajo');statusLabel.append(status);
      actions.append(machineLabel,statusLabel);
      if(j.status==='En cola')actions.append(button(j.urgent?'Quitar prioridad':'Priorizar ficha',()=>write(next=>{const task=next.jobs.find(item=>item.id===j.id);if(task?.status==='En cola')task.urgent=!task.urgent;},'Prioridad guardada.')));
      if(j.urgent&&j.status==='En cola')row.append(node('span','Prioridad alta','farm-warning'));
      if(j.status==='En cola')actions.append(button('Editar ficha',()=>editJob(j)));
      if(farm.active(j)){
        if(cancelJob===j.id){
          const yes=button('Confirmar cancelación',()=>{
            if(write(next=>{
              const task=next.jobs.find(x=>x.id===j.id);
              if(!task||!farm.active(task))throw new RangeError('El trabajo ya cambió. Revisá su estado.');
              task.status='Cancelada';
            },'Trabajo cancelado en la cola. No se enviaron órdenes a la impresora.')){cancelJob='';get('farmTabQueue').focus();}
          });
          actions.append(yes,button('Conservar trabajo',()=>{cancelJob='';render();get('farmTabQueue').focus();}));
          if(j.status==='Imprimiendo')row.append(node('span','Cancelá primero en la máquina. Esta acción solo actualiza la cola.','farm-warning'));
        }else actions.append(button('Cancelar trabajo',()=>{cancelJob=j.id;render();[...get('farmJobs').querySelectorAll('button')].find(b=>b.textContent==='Confirmar cancelación')?.focus();}));
      }else actions.append(button('Reimprimir',()=>{
        if(write(next=>{
          const task=next.jobs.find(x=>x.id===j.id);
          if(!task||farm.active(task))throw new RangeError('Solo se pueden repetir trabajos finalizados o cancelados.');
          const blocked=farm.orderIssue(task.order,workspace.orders());
          if(blocked)throw new RangeError(blocked+' Creá una ficha para un pedido activo o sin vincular.');
          if(next.jobs.length>=500)throw new RangeError('El piloto admite hasta 500 tareas.');
          if(next.jobs.some(x=>x.repeatOf===task.id&&farm.active(x)))throw new RangeError('Ya hay una reimpresión activa de esta ficha.');
          const {receipts:priorReceipts,...original}=task;
          next.jobs.push({...original,id:id(),name:task.name.slice(0,105)+' · copia',machine:'',status:'En cola',repeatOf:task.id});
        },'Se creó una ficha nueva sin asignar. El historial se conservó.'))get('farmTabQueue').focus();
      }));
      const history = node('details');
      history.append(node('summary','Historial de la ficha'));
      const machineNames = new Map(d.machines.map(m => [m.id, m.name]));
      for (const event of j.history || []) {
        const when = new Date(event.at).toLocaleString('es-AR');
        history.append(node('p',when+' · '+event.status+' · '+(machineNames.get(event.machine)||event.machine||'Sin máquina')+(event.order?' · Pedido '+event.order:''),'hint'));
      }
      if (!j.history?.length) history.append(node('p','Sin eventos registrados para esta ficha.','hint'));
      for(const receipt of j.receipts||[]){
        const section=node('details');
        section.append(node('summary',(receipt.demo?'Prueba':'Impresora')+' · '+receipt.machine+' · '+(receipt.name||'Sin nombre')+' · '+receipt.events.at(-1).state));
        const stats=farm.attemptStats(receipt);
        section.append(node('p',fmt(stats.print)+' min imprimiendo · '+fmt(stats.pause)+' min en pausa','hint'));
        for(const e of receipt.events)section.append(node('p',new Date(e.at).toLocaleString('es-AR')+' · '+e.state,'hint'));
        history.append(section);
      }
      const label=node('label','Vincular registro del monitor'),file=node('input');
      file.type='file';file.accept='.json,application/json';
      file.onchange=async()=>{
        const picked=file.files?.[0],scope=openedKey;
        if(!picked)return;
        try{
          if(picked.size>2*1024*1024)throw new RangeError('El registro supera 2 MB.');
          const receipt=farm.checkReceipt(JSON.parse(await picked.text()));
          if(scope!==openedKey||scope!==key()||!dialog.open)return;
          if(!window.confirm('¿Vincular '+(receipt.name||'esta impresión')+' de '+receipt.machine+' a '+j.name+'?'))return;
          write(next=>farm.attachReceipt(next,j.id,receipt),'Registro vinculado.');
        }catch(e){feedback(e instanceof RangeError?e.message:'No se pudo leer el registro.');}finally{file.value='';}
      };
      label.append(file);history.append(label);
      row.append(actions,history,usagePanel(d,j));jobs.append(row);
      if(farm.active(j)&&!choices.length&&!j.machine)row.append(node('span','Para asignarla, necesitás una máquina habilitada: '+j.model+' con boquilla de '+fmt(j.nozzle)+' mm.','hint'));
    });
  }
  function open(){
    if(get('tallerDlg').open)get('tallerDlg').close();
    openedKey=key();cancelJob='';resetRestore();resetJob();resetMachineForm();
    const initial=read(openedKey);switchTab(initial.jobs.length?'Queue':'Machines');
    render();dialog.showModal();get('farmScroll').scrollTop=0;
    feedback(openedKey?'':'Para este piloto, abrí el Cotizador sin la planilla conectada o con una cuenta Google.');
  }
  get('farmSettings').onclick=open;get('openFarm').onclick=open;
  get('farmEnabled').onchange=e=>{const enabled=e.target.checked;write(d=>{d.enabled=enabled;});if(enabled)switchTab(read().jobs.length?'Queue':'Machines');};
  get('farmCancelDuplicate').onclick=()=>{resetMachineForm();feedback('No se agregó ninguna máquina.');get('farmName').focus();};
  get('farmMachineForm').onsubmit=e=>{
    e.preventDefault();
    const name=field('farmName'),model=field('farmModel'),nozzle=Number(field('farmNozzle'));
    if(!name||!model||!nozzle){feedback('Completá el nombre y modelo de la máquina.');return;}
    const wasCopy=copying;
    write(d=>{
      if(d.machines.length>=160)throw new RangeError('El piloto admite hasta 160 máquinas.');
      if(d.machines.some(m=>m.name.toLowerCase()===name.toLowerCase()))throw new RangeError('Ya tenés una máquina con ese nombre.');
      d.machines.push({id:id(),name,model,nozzle,maintenance:false});
    },wasCopy?'Copia agregada como una máquina independiente.':'Máquina agregada.')&&resetMachineForm();
  };
  function showPlate(k){
    const p=plates[k];if(!p)return;
    const fill=(field,v)=>get(field).value=v??'';
    fill('farmJobName',fileName.replace(/(?:\.gcode)?\.(?:3mf|gcode)$/i,'').slice(0,97)+' · '+p.label);
    fill('farmJobModel',p.model?.slice(0,100));fill('farmJobNozzle',p.nozzle);fill('farmProfile',p.profile);
    fill('farmMaterial',p.material);fill('farmHours',p.hours?Math.max(.01,Math.round(p.hours*100)/100):'');
    fill('farmGrams',p.grams?Math.max(.1,Math.round(p.grams*10)/10):'');
  }
  get('farmFile').onchange=async e=>{
    const f=e.target.files?.[0], version=++readVersion, opening=openedKey;
    plates=[];fileName='';get('farmPlateWrap').hidden=true;if(!f)return;
    const submit=get('farmJobSave');submit.disabled=true;feedback('Leyendo datos del laminado…');
    try {
      const result=await farm.inspect(f);
      if(version!==readVersion||key()!==opening||!dialog.open)return;
      plates=result;fileName=f.name;get('farmPlate').replaceChildren(...plates.map((p,i)=>option(i,p.label)));
      get('farmPlateWrap').hidden=plates.length<=1;showPlate(0);
      feedback('Revisá la ficha. Lo que no venga en el archivo queda para completar.');
    } catch(e){if(version===readVersion&&key()===opening&&dialog.open){feedback('No pude leer el laminado. Podés probar otro archivo o cargar la ficha a mano.');}}
    finally {if(version===readVersion)submit.disabled=false;}
  };
  dialog.addEventListener('close',()=>{resetRestore();resetJob();logoVersion++;});
  get('farmPlate').onchange=e=>showPlate(Number(e.target.value));
  get('farmJobForm').onsubmit=e=>{
    e.preventDefault();
    const name=field('farmJobName'),model=field('farmJobModel'),nozzle=Number(field('farmJobNozzle'));
    if(!name||!model||!nozzle){feedback('Completá el nombre y modelo de la ficha.');return;}
    const p=plates[Number(get('farmPlate').value||0)], order=field('farmOrder'), edited=editing;
    const details={name,model,nozzle,order,material:field('farmMaterial'),profile:field('farmProfile'),hours:Number(field('farmHours'))||null,grams:Number(field('farmGrams'))||null,notes:field('farmNotes')};
    if(write(d=>{
      const blocked=farm.orderIssue(order,workspace.orders());if(blocked)throw new RangeError(blocked+' Elegí otro pedido o dejá la ficha sin vincular.');
      const existing=d.jobs.find(j=>j.id===edited);
      if(edited){
        if(!existing||existing.status!=='En cola')throw new RangeError('Esta ficha cambió de estado. Volvé a la cola para revisarla.');
        Object.assign(existing,details);
        if(existing.machine&&!farm.candidates(existing,d).some(m=>m.id===existing.machine))existing.machine='';
        return;
      }
      const source=p?fileName.slice(0,160)+' · '+p.label:'';
      if(d.jobs.some(j=>farm.active(j)&&j.source===source&&j.order===order&&j.name.toLowerCase()===name.toLowerCase()&&j.model.toLowerCase()===model.toLowerCase()&&j.nozzle===nozzle))
        throw new RangeError('Esta ficha ya está activa. Revisala en Cola antes de volver a cargarla.');
      if(d.jobs.length>=500)throw new RangeError('El piloto admite hasta 500 tareas.');
      d.jobs.push({id:id(),...details,source,layer:p?.layer||null,machine:'',status:'En cola'});
    },edited?'Cambios guardados. La ficha vuelve a estar sin asignar si el perfil ya no coincide.':'Ficha guardada. Abrí Cola y elegí la máquina en «Asignar impresora».')){
      if(edited){resetJob();switchTab('Queue',true);}
      else if(!p)resetJob(); // Conserva el selector para revisar la siguiente placa.
    }
  };
  window.addEventListener('storage',e=>{if(e.key===key()){if(dialog.open)render();else refresh();}});
  refresh();
})();
