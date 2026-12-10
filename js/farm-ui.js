(function () {
  'use strict';
  const farm = window.CotizadorFarm, get = id => document.getElementById(id);
  const dialog = get('farmDlg');
  const workspace=window.CotizadorFarmWorkspace;
  const key = () => { const scope=workspace.key();return scope?'quiron-cotizador-granja-v1:'+scope:''; };
  const empty = () => ({enabled:false,machines:[],jobs:[]});
  let openedKey='', plates=[], fileName='', readVersion=0, logoVersion=0, copying=false;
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
    tab.onclick=()=>switchTab(tab.dataset.farmTab);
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
  function write(change,msg='') {
    if (!openedKey || key()!==openedKey) {if(dialog.open)dialog.close();refresh();return;}
    const d=read(openedKey);
    try {change(d);localStorage.setItem(openedKey,JSON.stringify(d));}
    catch (e) { feedback(e instanceof RangeError ? e.message : 'No se pudo guardar. No se aplicó el cambio.');render();return; }
    render();feedback(msg);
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
    if ([...select.options].some(o=>o.value===selected))select.value=selected;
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
  function render() {
    const d=read(openedKey);renderBrand(d);
    get('farmEnabled').checked=d.enabled;get('farmEnabled').disabled=!openedKey;
    get('farmContent').hidden=!d.enabled;get('farmIntro').hidden=d.enabled;
    refresh();if(!d.enabled)return;renderOrders();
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
        if(!target.maintenance && next.jobs.some(j=>j.machine===m.id && j.status!=='Terminada'))throw new RangeError('Reasigná o terminá los trabajos antes de poner la máquina en mantenimiento.');
        target.maintenance=!target.maintenance;
      },'Disponibilidad actualizada.')));
      row.append(actions);machines.append(row);
    });
    const orders=workspace.orders();
    const ordered=[...d.jobs].sort((a,b)=>(a.status==='Terminada')-(b.status==='Terminada')|| (orders.find(o=>o.id===a.order)?.due||'9999').localeCompare(orders.find(o=>o.id===b.order)?.due||'9999'));
    ordered.forEach(j=>{
      const row=node('li'), actions=node('div',null,'farm-actions'), order=orders.find(o=>o.id===j.order);
      row.append(rowTitle(j.name,j.status,j.status==='Terminada'?'done':j.status==='Imprimiendo'?'active':'wait'));
      row.append(node('span',[j.model,fmt(j.nozzle)+' mm',j.material||'Material por confirmar',j.hours?fmt(j.hours)+' h':'Tiempo por confirmar',j.grams?fmt(j.grams)+' g':'Consumo por confirmar'].join(' · '),'hint'));
      if(j.order)row.append(node('span',order ? 'Pedido: '+order.client+(order.due?' · Entrega '+order.due:'') : 'Pedido ya no disponible en este espacio','hint'));
      if(j.profile||j.source||j.layer)row.append(node('span',[j.profile,j.source,j.layer?fmt(j.layer)+' mm de capa':''].filter(Boolean).join(' · '),'hint'));
      if(j.notes)row.append(node('span',j.notes));
      const choices=farm.candidates(j,d);
      const assign=node('select',null,'sel');assign.setAttribute('aria-label','Máquina para '+j.name);
      assign.append(option('','Sin asignar'));choices.forEach((m,i)=>assign.append(option(m.id,m.name+(i===0?' · Sugerida':''))));
      if(j.machine && !choices.some(m=>m.id===j.machine))
        assign.append(option(j.machine,(d.machines.find(m=>m.id===j.machine)?.name||'Máquina')+' · No disponible'));
      assign.value=j.machine||'';assign.disabled=j.status==='Terminada'||j.status==='Imprimiendo'||!choices.length;
      assign.onchange=()=>{const selected=assign.value;write(next=>{
        const task=next.jobs.find(x=>x.id===j.id);if(!task||task.status!=='En cola')return;
        if(selected&&!farm.candidates(task,next).some(x=>x.id===selected))throw new RangeError('Esa máquina ya no está disponible.');
        task.machine=selected;
      },'Asignación guardada.');};
      const status=node('select',null,'sel');status.setAttribute('aria-label','Estado de '+j.name);
      ['En cola','Imprimiendo','Terminada'].forEach(s=>status.append(option(s,s)));status.value=j.status;status.disabled=j.status==='Terminada';
      status.onchange=()=>{const selected=status.value;write(next=>{
        const task=next.jobs.find(x=>x.id===j.id);if(!task||task.status==='Terminada')return;
        if(selected==='Imprimiendo'){
          const machine=next.machines.find(m=>m.id===task.machine);
          if(!machine||machine.maintenance||!farm.compatible(task,machine))throw new RangeError('Asigná una máquina compatible antes de iniciar.');
          if(next.jobs.some(x=>x.id!==task.id&&x.machine===task.machine&&x.status==='Imprimiendo'))throw new RangeError('Esa máquina ya tiene un trabajo en marcha.');
        }
        if(selected==='Terminada'&&task.status!=='Imprimiendo')throw new RangeError('Marcá el inicio antes de terminar la tarea.');
        task.status=selected;
      },'Estado guardado.');};
      const machineLabel=node('label','Asignar impresora');machineLabel.append(assign);
      const statusLabel=node('label','Estado del trabajo');statusLabel.append(status);
      actions.append(machineLabel,statusLabel);row.append(actions);jobs.append(row);
      if(!choices.length&&!j.machine)row.append(node('span','Para asignarla, necesitás una máquina habilitada: '+j.model+' con boquilla de '+fmt(j.nozzle)+' mm.','hint'));
    });
  }
  function open(){
    if(get('tallerDlg').open)get('tallerDlg').close();
    openedKey=key();readVersion++;plates=[];fileName='';
    get('farmJobForm').reset();resetMachineForm();get('farmFile').value='';get('farmPlateWrap').hidden=true;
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
    if(!name||!model||!nozzle)return;
    const wasCopy=copying;
    write(d=>{
      if(d.machines.length>=160)throw new RangeError('El piloto admite hasta 160 máquinas.');
      if(d.machines.some(m=>m.name.toLowerCase()===name.toLowerCase()))throw new RangeError('Ya tenés una máquina con ese nombre.');
      d.machines.push({id:id(),name,model,nozzle,maintenance:false});resetMachineForm();
    },wasCopy?'Copia agregada como una máquina independiente.':'Máquina agregada.');
  };
  function showPlate(k){
    const p=plates[k];if(!p)return;
    const fill=(field,v)=>get(field).value=v??'';
    fill('farmJobName',fileName.replace(/(?:\.gcode)?\.(?:3mf|gcode)$/i,'').slice(0,97)+' · '+p.label);
    fill('farmJobModel',p.model);fill('farmJobNozzle',p.nozzle);fill('farmProfile',p.profile);
    fill('farmMaterial',p.material);fill('farmHours',p.hours?Math.max(.01,Math.round(p.hours*100)/100):'');
    fill('farmGrams',p.grams?Math.max(.1,Math.round(p.grams*10)/10):'');
  }
  get('farmFile').onchange=async e=>{
    const f=e.target.files?.[0], version=++readVersion, opening=openedKey;
    plates=[];fileName='';get('farmPlateWrap').hidden=true;if(!f)return;
    const submit=get('farmJobForm').querySelector('button');submit.disabled=true;feedback('Leyendo datos del laminado…');
    try {
      const result=await farm.inspect(f);
      if(version!==readVersion||key()!==opening||!dialog.open)return;
      plates=result;fileName=f.name;get('farmPlate').replaceChildren(...plates.map((p,i)=>option(i,p.label)));
      get('farmPlateWrap').hidden=plates.length<=1;showPlate(0);
      feedback('Revisá la ficha. Lo que no venga en el archivo queda para completar.');
    } catch(e){if(version===readVersion&&key()===opening&&dialog.open){get('farmJobForm').reset();feedback('No pude leer el laminado. Podés probar otro archivo o cargar la ficha a mano.');}}
    finally {if(version===readVersion)submit.disabled=false;}
  };
  dialog.addEventListener('close',()=>{readVersion++;logoVersion++;get('farmJobForm').querySelector('button').disabled=false;});
  get('farmPlate').onchange=e=>showPlate(Number(e.target.value));
  get('farmJobForm').onsubmit=e=>{
    e.preventDefault();
    const name=field('farmJobName'),model=field('farmJobModel'),nozzle=Number(field('farmJobNozzle'));
    if(!name||!model||!nozzle)return;
    const p=plates[Number(get('farmPlate').value||0)], order=field('farmOrder');
    write(d=>{
      if(d.jobs.length>=500)throw new RangeError('El piloto admite hasta 500 tareas.');
      d.jobs.push({id:id(),name,model,nozzle,order,material:field('farmMaterial'),profile:field('farmProfile'),hours:Number(field('farmHours'))||null,grams:Number(field('farmGrams'))||null,notes:field('farmNotes'),source:p?fileName.slice(0,160)+' · '+p.label:'',layer:p?.layer||null,machine:'',status:'En cola'});
      if(!p)e.target.reset(); // Permite revisar la siguiente placa del mismo archivo.
    },'Ficha guardada. Abrí Cola y elegí la máquina en «Asignar impresora».');
  };
  window.addEventListener('storage',e=>{if(e.key===key()){if(dialog.open)render();else refresh();}});
  refresh();
})();
