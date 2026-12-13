// Controles de producción del piloto. Nunca envían comandos de hardware.
(() => {
  const {flota,produccion:p,session,on,esc,btn,modal,row,$,toast,close,draw}=Taller;
  if(!flota||!p)return;
  const canManage=!session||session.manage;
  const key='quiron.mantenimiento.1';
  if(!session){
    try{
      const notes=JSON.parse(localStorage.getItem(key)||'[]');
      if(Array.isArray(notes))for(const item of notes){
        const m=p.machine(item?.n);
        if(m?.state==='ready')p.maintenance(m.n,true,item.note);
      }
    }catch{toast('No se pudo restaurar todo el mantenimiento de la demo.');}
  }
  Taller.inspeccion=true;
  const actions=html=>'<div class="fd-actions">'+html+'</div>';
  const note=message=>'<p class="fd-hint">'+esc(message)+'</p>';
  const weight=g=>g>=1000?(g/1000).toLocaleString('es-AR',{maximumFractionDigits:3})+' kg':g+' g';
  on('inspectSlot',(n,pos)=>{
    const m=p.machine(n),slot=+pos;
    if(!m||m.state==='off'||![1,2,3,4].includes(slot))return;
    const s=p.spools.find(x=>x.machine===m.n&&x.slot===slot);
    const allow=m.state==='ready'&&!m.order&&!s?.reserved;
    const color=/^#[a-f0-9]{6}$/i.test(s?.color)?s.color:'var(--muted)';
    const percent=s?.capacity?Math.max(0,Math.min(100,Math.round(s.g*100/s.capacity))):null;
    const data=s?'<div class="fd-sample" style="--fil:'+color+'"><div><b>'+esc(s.material)+'</b><p>'+esc([s.brand,s.id,s.diameter?String(s.diameter).replace(".",",")+" mm":"",s.lot?"Lote "+s.lot:""].filter(Boolean).join(" · "))+'</p></div></div>'+
      row('roll',weight(p.available(s))+' libres',weight(s.reserved||0)+' reservados · '+weight(s.g)+' en bobina','','mint')+
      (percent==null?'':'<div class="fd-balance"><progress max="100" value="'+percent+'" aria-label="Material restante"></progress><b>'+percent+' % de '+weight(s.capacity)+'</b></div>')+
      (s.reserved?note('Hay material reservado para un trabajo.'):s.g===0?note('Bobina agotada. Revisá la carga antes de continuar.'):''):
      note('Esta ranura no tiene una bobina asignada.');
    modal(esc(m.name)+' · AMS '+slot,data+
      (allow?note('La asignación actualiza el inventario del piloto. La carga física se hace en la impresora.'):note('Para cambiar la bobina la máquina debe estar disponible y sin reservas.'))+
      actions(btn('Ver las 4 ranuras','machineAMS:'+m.n,'secondary','roll')+
        (allow?btn(s?'Cambiar o retirar':'Asignar bobina','tray:'+slot+':'+m.n,'primary','roll'):btn('Ver ficha','machine:'+m.n,'secondary','printer'))));
  });
  on('inspect',n=>{
    const m=p.machine(n);if(!m)return;
    window.CamaraGranja?.stop?.();
    const service=m.state==='service',offline=m.state==='off';
    const spools=p.spools.filter(s=>s.machine===m.n);
    const issue=m.problem||(['warn','off','error'].includes(m.state)?m.reason:'');
    const wifi=-42-m.n*7%28;
    const locked=m.order||m.problem||spools.some(s=>s.reserved);
    const summary=row('printer',esc(m.model+' · '+m.zone),esc([m.nozzleMm?'Boquilla de '+String(m.nozzleMm).replace('.',',')+' mm':'',m.bedMm?'Cama de '+m.bedMm+' mm':''].filter(Boolean).join(' · ')))+
      row(offline?'offline':'sync',offline?'Sin telemetría':'Wi-Fi · '+wifi+' dBm',offline?'Verificá la alimentación y la red del taller.':'Señal simulada · '+(wifi<=-67?'Revisar cobertura':'Con cobertura'),'',offline?'red':wifi<=-67?'warn':'mint')+
      (issue?row('alert',esc(issue),'Revisá la ficha antes de continuar.','','warn'):'')+
      row('roll','AMS · '+spools.length+' de 4 ranuras asignadas',weight(spools.reduce((sum,s)=>sum+p.available(s),0))+' libres en inventario',btn('Ver AMS','machineAMS:'+m.n,'fd-link'),'blue');
    let serviceUI=note('Solo se puede pasar a mantenimiento una máquina disponible sin reservas.');
    if(service||m.state==='ready'&&!locked){
      serviceUI=(service?row('gear','En mantenimiento',esc(m.serviceNote),'','warn'):'')+
        (canManage?btn(service?'Finalizar mantenimiento':'Pasar a mantenimiento','serviceAsk:'+m.n,'secondary','gear'):note('El mantenimiento lo gestiona un supervisor o administrador.'));
    }
    modal('Diagnóstico · '+esc(m.name),note('Piloto · Datos simulados. No se realizaron pruebas de red.')+summary+
      '<div class="fd-service">'+serviceUI+'</div>'+actions((Taller.organizar&&canManage?btn('Editar equipo','editDevice:'+m.n,'secondary','edit'):'')+btn('Ver ficha','machine:'+m.n,'primary','printer')));
  });
  on('serviceAsk',n=>{
    const m=p.machine(n);
    if(!canManage||!m||!['ready','service'].includes(m.state))return;
    const start=m.state==='ready';
    modal(esc(m.name)+' · Mantenimiento',
      (start?note('Quedará fuera de la cola hasta que confirmes la revisión. No se apagará el equipo.')+
        '<label class="field">Motivo<input id="serviceNote" required maxlength="100" placeholder="Ej. Revisar el extrusor"></label>':
        note('Revisión pendiente · '+m.serviceNote)+note('Confirmá que el equipo está listo para volver a recibir trabajos.'))+
      '<p role="alert" id="serviceError"></p>'+actions(btn('Volver','inspect:'+m.n)+btn(start?'Retirar de producción':'Habilitar impresora','serviceSave:'+m.n+':'+(start?'in':'out'),'primary',start?'gear':'check')));
  });
  on('serviceSave',(n,mode)=>{
    if(!canManage||!['in','out'].includes(mode))return;
    const start=mode==='in',note=start?$('#serviceNote')?.value.trim():'';
    if(start&&!note){$('#serviceError').textContent='Escribí el motivo de la revisión.';return;}
    if(session)return session.command({type:'maintenance',n:+n,start,note});
    try{p.maintenance(+n,start,note);}catch(e){$('#serviceError').textContent=e.message;return;}
    let saved=true;
    try{localStorage.setItem(key,JSON.stringify(p.machines.filter(m=>m.state==='service').map(m=>({n:m.n,note:m.serviceNote}))));}catch{saved=false;}
    close();flota.notifyAlerts();draw();
    toast(p.machine(n).name+(start?' · En mantenimiento':' · Disponible')+(saved?'':' · Solo en esta sesión'));
  });
})();