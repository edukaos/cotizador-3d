(() => {
  const {add,on,btn,title,icon,symbol,modal,draw,close,toast,row,field,$,go}=Taller;
  const names=['Carcasa de sensor','Soporte angular','Engranaje 32T','Base hexagonal','Perilla de ajuste','Cubierta de motor','Adaptador de tubo','Guía de cable'];
  const materials=['PLA · Lila','PETG · Naranja','PLA · Menta','PETG · Azul'];
  const colors=['#ab91ff','#ff9f54','#64daae','#72adff'];
  // El estado y su causa se muestran por separado en todas las vistas.
  const states={
    run:['Imprimiendo','mint','play'],warn:['En pausa','warn','pause'],
    error:['Detenida','red','stop'],off:['Sin conexión','red','offline'],
    ready:['Disponible','blue','available'],done:['Retirar pieza','accent','unload'],
    service:['Mantenimiento','warn','gear'],prep:['Preparando','blue','sync'],unknown:['Sin datos','warn','unknown']
  };
  const live=document.documentElement.dataset.monitor==='local';
  const {esc}=Taller;
  let machines=live?[]:Taller.session?.factory?.machines||Array.from({length:80},(_,i)=>{
    const n=i+1,part=(n*5)%8;
    const state=[2,7,23].includes(n)?'warn':[32,76].includes(n)?'off':n%11===0?'done':n%6===0?'ready':'run';
    return {n,name:'Bambu '+String(n).padStart(2,'0'),model:['P1S','A1','X1 Carbon'][i%3],zone:'Sector '+['A','B','C','D'][Math.floor(i/20)],
      state,part:names[part],color:colors[part%4],material:materials[part%4],progress:state==='done'?100:n===3?0:18+(n*37)%80,
      reason:state==='off'?'Revisar conexión':n===23?'Pieza despegada':'Filamento agotado'};
  });
  let filter='all',view=location.hash==='#detallada'?'detail':Taller.pref('density','list',['cards','dense','list','detail']),search='',area='Todos los sectores';
  window.addEventListener('hashchange',()=>{if(location.hash==='#detallada')view='detail';});
  function setDensity(mode){
    if(!['list','dense','cards','detail'].includes(mode))return;
    view=mode;Taller.remember('density',mode);
    if(location.hash==='#detallada'&&mode!=='detail')window.history?.replaceState(null,'',location.pathname+location.search);
  }
  const attention=m=>['warn','off','error'].includes(m.state)||!!m.problem;
  function notifyAlerts(available=true){
    document.dispatchEvent(new CustomEvent('granja:alertas',{detail:{
      available,
      machines:machines.map(m=>({key:m.id??m.n,n:m.n,name:m.name,zone:m.zone,
        state:m.state,reason:attention(m)?m.reason||states[m.state][0]:null}))
    }}));
  }
  if(!live){Taller.flota={machines,notifyAlerts,setDensity,reset(){filter='all';search='';area='Todos los sectores';}};notifyAlerts();}
  const matches=(m,k)=>k==='all'||(k==='attention'?attention(m):k==='available'?['ready','done'].includes(m.state):m.state===k);
  function part(m){
    if(m.state==='ready'||attention(m))return `<span class="part">${icon(m.state==='ready'?'check':'alert')}</span>`;
    const shapes=[
      '<path fill="currentColor" d="M4 14 23 4l20 10-20 10z"/><path fill="currentColor" opacity=".8" d="m4 14 19 10v19L4 33z"/><path fill="currentColor" opacity=".55" d="M43 14 23 24v19l20-10z"/><path fill="#13111d" opacity=".65" d="m12 14 11-6 12 6-12 6z"/>',
      '<path fill="currentColor" opacity=".64" d="M6 10v24l15 9 21-11V23L23 33V18z"/><path fill="currentColor" d="m6 10 8-4 16 8-7 4zm17 23 19-10-10-5-9 5z"/><path fill="currentColor" opacity=".45" d="M30 14v8l-7 4v-8z"/>',
      '<path d="M7 16v16a17 10 0 0 0 34 0V16" fill="currentColor" opacity=".65"/><ellipse cx="24" cy="16" rx="17" ry="10" fill="currentColor"/><ellipse cx="24" cy="16" rx="8" ry="4.6" fill="#17171e" opacity=".72"/>'
    ];
    return `<span class="part" style="--tone:${m.color}"><svg aria-hidden="true" viewBox="0 0 48 48">${shapes[m.n%3]}</svg></span>`;
  }
  let canAdd=false,serverDemo=false,remote=false,selected=null;
  function values(m){
    const [label,tone,glyph]=states[m.state]||states.unknown,idle=m.state==='ready',off=m.state==='off';
    const progress=idle||off?null:m.progress;
    const data=!live&&progress!=null;
    const eta=m.order?m.eta:data&&m.state==='run'?(100-progress)*2:m.eta;
    const heating=data&&m.state==='run'&&progress===0;
    const cold=!live&&(m.state==='service'||idle||m.state==='done');
    const nozzle=cold?26:data?(heating?162:215):m.nozzle,bed=cold?24:data?(heating?53:60):m.bed;
    const cause=attention(m)?m.problem||m.reason||'':'';
    const detail=cause!==label?cause:'';
    return {label,tone,glyph,detail,idle,off,progress,eta,heating,
      piece:m.state==='service'?m.serviceNote||'En revisión':idle?'Cama libre':m.part||'—',material:idle||off||m.state==='service'?'—':m.material||'—',
      pct:progress==null?'—':Math.round(progress)+' %',
      time:idle||off||eta==null?'—':eta+' min',
      layer:m.order?'—':data?Math.round(progress*3.6)+'/360':m.layer!=null?m.layer+'/'+(m.layers??'—'):'—',
      nozzle:nozzle==null?'—':Math.round(nozzle)+'°',bed:bed==null?'—':Math.round(bed)+'°'};
  }
  function stateBadge(v,showCause=false){
    const cause=showCause&&v.detail;
    const hint=[v.label,cause].filter(Boolean).join(' · ');
    return `<span class="fleet-state state-${v.glyph}" style="--tone:var(--${v.tone})" title="${esc(hint)}">${icon(v.glyph)}<span>${esc(v.label)}${cause?'<small>'+esc(cause)+'</small>':''}</span></span>`;
  }
  const bar=v=>`<span class="track"><i style="width:${v.progress??0}%"></i></span>`;
  const displayName=m=>esc(m.asset?'#'+m.asset+' · '+m.name:m.name);
  function card(m){
    const v=values(m);
    return `<button class="machine ${attention(m)?'attention':''}" style="--tone:var(--${v.tone})" data-action="machine:${m.n}">
    <div class="between"><strong>${displayName(m)}</strong>${stateBadge(v)}</div>
    <div class="model sub">${esc(m.model)} · ${Taller.organizar?.badge(m.zone)||esc(m.zone)}</div>
    <div class="identity">${part(m)}<div><b style="color:${attention(m)?'var(--tone)':'inherit'}">${esc(v.detail||v.piece)}</b><div class="sub">${esc(v.idle?'Lista para asignar':v.off?'Revisá la red del taller':v.material)}</div></div></div>
    <div class="between"><span>${v.pct}</span><span class="sub">${v.time==='—'?esc(v.label):v.time+' restantes'}</span></div>
    ${bar(v)}</button>`;
  }
  const editable=()=>Taller.organizar&&(!Taller.session||Taller.session.manage);
  function line(m){
    const v=values(m);
    const main=`<button class="fleet-line" style="--tone:var(--${v.tone})" data-action="machine:${m.n}">
      <strong title="${displayName(m)}">${displayName(m)}</strong><span>${esc(m.model)}</span>
      ${stateBadge(v,true)}
      <span title="${esc(v.piece)}">${esc(v.piece)}</span>
      <span title="${esc(v.material)}">${!live&&v.material!=='—'?'<i class="swatch" style="background:'+m.color+'"></i>':''}${esc(v.material)}</span>
      <span class="pct">${bar(v)}${v.pct}</span><span>${v.time}</span><span>${v.layer}</span>
      <span title="Boquilla / cama">${v.nozzle} / ${v.bed}</span></button>`;
    return editable()?'<div class="line-edit">'+main+'<button class="quick-edit" title="Editar impresora" aria-label="Editar '+esc(m.name)+'" data-action="editDevice:'+m.n+'">'+icon('edit')+'</button></div>':main;
  }
  const zones=()=>Taller.organizar?.names()||[...new Set(machines.map(m=>m.zone))].sort((a,b)=>a.localeCompare(b,'es',{numeric:true}));
  function filterInfo(){
    return Taller.filters([{run:'Imprimiendo',attention:'Con alertas',ready:'Disponibles',done:'Por retirar',available:'Libres o por retirar'}[filter],area==='Todos los sectores'?'':area,search&&'“'+search+'”'],'clearPanel');
  }
  on('clearPanel',()=>{filter='all';search='';area='Todos los sectores';draw();});
  function cards(){
    const list=machines.filter(m=>matches(m,filter)&&(area==='Todos los sectores'||m.zone===area)&&
        [m.name,m.asset,m.model,m.part,m.material,m.zone,m.serviceNote,states[m.state]?.[0],attention(m)?m.reason:''].join(' ').toLowerCase().includes(search.toLowerCase()));
    if(!list.length)return '<p>'+(machines.length?'Sin coincidencias. Probá otro filtro.':canAdd?'Agregá la primera Bambu para empezar.':live?'Esperando datos del servidor…':'Agregá una impresora para empezar.')+'</p>';
    if(view==='detail'&&Taller.detalleFlota)return Taller.detalleFlota({list,zones:zones(),values,stateBadge,displayName,attention,live});
    if(view!=='list')return list.map(card).join('');
    const labels=['Impresora','Modelo','Estado','Trabajo','Material','Avance','Restan','Capa','Boq. / cama'];
    return zones().map((zone,i)=>{
      const group=list.filter(m=>m.zone===zone);
      if(!group.length)return '';
      return `<section class="sector" style="--zone:${Taller.organizar?.color(zone)||'var(--accent)'}">
        <h2>${Taller.organizar?.badge(zone)||esc(zone)}<small>${group.length} ${group.length===1?'impresora':'impresoras'}</small>${editable()?'<button class="quick-zone" data-action="editZone:'+i+'" aria-label="Editar '+esc(zone)+'">'+icon('edit')+'</button>':''}</h2>
        <div class="fleet-line labels ${editable()?'has-edits':''}">${labels.map(t=>'<span>'+t+'</span>').join('')}</div>
        ${group.map(line).join('')}</section>`;
    }).join('');
  }
  add('panel','Panel de granja','home','Operación',()=>{
    if(!zones().includes(area))area='Todos los sectores';
    const stats=[['all','Impresoras','printer','accent'],['run','Imprimiendo','stack','mint'],['attention','Con alertas','alert','warn'],['available','Libres o por retirar','check','blue']];
    return title('Panel de granja','',live?(canAdd?btn('Agregar Bambu','alta','primary','plus'):''):'<div class="job-actions">'+(editable()?btn('Agregar impresora','editDevice','secondary','printer'):'')+btn('Nueva impresión','newJob','primary desktop','plus')+'</div>')+
      `<div class="stats">${stats.map(([k,label,ico,tone])=>`<button class="stat" style="--tone:var(--${tone})" data-action="filter:${k}" aria-pressed="${k===filter}"><span>${label}</span><b>${machines.filter(m=>matches(m,k)).length}</b>${symbol(ico,tone)}</button>`).join('')}</div>
      <div class="toolbar"><div class="row"><label class="search">${icon('search')}<input id="find" aria-label="Buscar impresora o pieza" placeholder="Buscar máquina o pieza" value="${Taller.esc(search)}"></label>
      <select id="area" aria-label="Sector">${['Todos los sectores',...zones()].map(v=>`<option ${area===v?'selected':''}>${esc(v)}</option>`).join('')}</select></div>
      <div class="segment">${btn('Tarjetas','density:cards',view==='cards'?'selected':'','home')}${btn('Compacta','density:dense',view==='dense'?'selected':'','compact')}${btn('Lista','density:list',view==='list'?'selected':'','queue')}${Taller.detalleFlota?btn('Detallada','density:detail',view==='detail'?'selected':'','printer'):''}</div></div>
      <div id="fleetFilters" aria-live="polite">${filterInfo()}</div><div id="cards" class="machines ${view}">${cards()}</div>`;
  },'Revisá avance, alertas y disponibilidad por sector.');
  document.addEventListener('input',e=>{
    if(e.target.id==='find')search=e.target.value;
    else if(e.target.id==='area')area=e.target.value;
    else return;
    $('#cards').innerHTML=cards();$('#fleetFilters').innerHTML=filterInfo();
  });
  on('filter',k=>{filter=filter===k?'all':k;draw();});
  on('density',mode=>{setDensity(mode);draw();});
  function information(m){
    const v=values(m);
    const action={error:'Confirmar retiro y liberar cama',run:'Pausar',warn:live?'Reanudar':'Resolver y reanudar',done:'Confirmar retiro',off:'Reintentar conexión',ready:'Elegir trabajo'}[m.state];
    const can=!!action&&(!live||(m.control&&['run','warn'].includes(m.state)&&!m.pending));
    return `${stateBadge(v)}<p>${esc(m.model)} · ${esc(m.zone)}${live&&m.seen?' · Última lectura '+new Date(m.seen).toLocaleTimeString('es-AR'):''}</p>`+
      (v.detail?row('alert',esc(v.detail),v.off?'Verificá la red del taller.':'Revisá el equipo antes de continuar.','','red'):'')+
      (!v.idle?row('box',esc(v.piece),esc(v.material)):'')+
      (!v.idle&&!v.off?row('stack',v.pct==='—'?'Sin avance informado':v.pct+' completado','Capa '+v.layer+' · Restan '+v.time,'','mint'):'')+
      (!v.off?row('thermometer','Boquilla '+v.nozzle+' · Cama '+v.bed,!live||serverDemo?'Lecturas de ejemplo':'Temperatura en °C','','blue'):'')+
      (editable()?btn('Editar impresora','editDevice:'+m.n,'secondary order-result','gear'):'')+
      (m.order&&m.state!=='off'?btn('P-'+m.order+' · Registrar resultado','result:'+m.order,'secondary order-result','report'):'')+
      (m.order&&m.state==='run'?'<div class="job-links">'+btn('Simular avance','telemetry:'+m.order+':progress')+btn('Sin filamento','telemetry:'+m.order+':filament')+btn('Simular corte de red','telemetry:'+m.order+':offline')+'</div>':'')+
      (m.state==='service'?(Taller.inspeccion?btn('Ver mantenimiento','inspect:'+m.n,'secondary','gear'):''):can?btn(action,'switch:'+m.n,'primary '+(m.state==='run'?'pause-action':''),m.state==='run'?'pause':m.state==='warn'?'play':''):
        '<p>'+(m.pending?'Esperando confirmación de la impresora…':m.control?'':'Solo lectura')+'</p>');
  }
  on('machine',id=>{
    const m=machines.find(x=>x.n===+id);if(!m)return;
    selected=m.id;
    modal(displayName(m),'<div class="viewer-grid"><div id="machineCamera"></div><div id="readings">'+information(m)+'</div></div>');
    window.CamaraGranja?.mount($('#machineCamera'),{...m,remote},!live||serverDemo&&!remote);
  });
  on('switch',async id=>{
    const m=machines.find(x=>x.n===+id);
    if(!m)return;
    if(live){
      if(!m?.control||m.pending||!['run','warn'].includes(m.state))return;
      const pause=m.state==='run';
      if(!confirm('¿'+(pause?'Pausar':'Reanudar')+' la impresión en '+m.name+'?'))return;
      m.pending=true;$('#readings').innerHTML=information(m);
      try{
        const res=await fetch('/api/accion/'+(pause?'pause':'resume')+'/'+encodeURIComponent(m.id),{method:'POST',headers:{'X-Quiron-Action':'operario'},signal:AbortSignal.timeout(10000)});
        if(!res.ok)throw Error();
        toast('Orden enviada. Esperando datos de la impresora.');
      }catch{toast('Orden sin confirmar. Revisá la máquina antes de repetir.');}
      return;
    }
    if(m.state==='service')return;
    if(m.order&&m.state==='off'){
      Taller.simular?.(m.order,'restore');return;
    }
    if(m.state==='ready'){Taller.produccion?.resetQueue?.('waiting',m.zone);return go('cola');}
    if(m.state==='run')m.reason='Pausa del operario';
    m.state={error:'ready',run:'warn',warn:'run',off:'ready',done:'ready'}[m.state];
    if(m.state==='ready'){m.part='';m.reason='';m.progress=null;}
    notifyAlerts();close();draw();toast(m.name+' · '+states[m.state][0]+' en la demo');
  });
  add('alertas','Alertas','alert','',()=>title('Alertas','Máquinas que necesitan atención')+'<div class="panel">'+
    (machines.filter(attention).map(m=>row('alert',esc(m.reason),esc(m.name+' · '+m.zone),btn('Revisar','machine:'+m.n),states[m.state][1])).join('')||(machines.length?'Todo en orden.':'Sin datos del servidor.'))+'</div>');
  if(live){
    on('alta',()=>{
      if(!canAdd)return;
      modal('Agregar Bambu',`<form id="alta" autocomplete="off">
        <p>La impresora debe estar encendida y conectada a la red del taller.</p>
        <div class="pair-fields">
        <label>Nombre<input required name="name" placeholder="Bambu 01" maxlength="60"></label>
        <label>Sector<input required name="zone" placeholder="Sector A" maxlength="60"></label>
        <label>Modelo<input required name="model" placeholder="P1S" maxlength="60"></label>
        <label>IP de la impresora<input required name="host" placeholder="192.168.1.50"></label>
        <label>Número de serie<input required name="serial" maxlength="40"></label>
        <label>Código LAN<input type="password" required name="code" maxlength="32" autocomplete="new-password"></label>
        </div>
        <label>Certificado de confianza de la impresora (PEM)<input name="ca" type="file" required accept=".pem,.crt,.cer"></label>
        <label><input type="checkbox" name="camera"> Cámara JPEG compatible</label>
        <label><input type="checkbox" name="control"> Permitir pausa y reanudación desde esta PC</label>
        <p role="status">Se guarda en tu cuenta de Windows si recibimos una lectura.</p>
        <button class="primary" type="submit">Probar conexión y guardar</button>
      </form>`);
      const form=$('#alta'),status=form.querySelector('[role=status]'),submit=form.querySelector('button');
      form.onsubmit=async e=>{
        e.preventDefault();if(submit.disabled)return;
        const data=Object.fromEntries(new FormData(form));
        const dialog=$('#sheet'),controller=new AbortController();
        const cancel=()=>controller.abort();
        dialog.addEventListener('close',cancel,{once:true});
        submit.disabled=true;status.textContent='Verificando identidad y esperando la primera lectura…';
        try{
          if(data.ca.size>40000){status.textContent='Usá un certificado PEM de hasta 40 KB.';return;}
          data.ca=await data.ca.text();
          for(const k of ['name','zone','model','host','serial'])data[k]=data[k].trim();
          data.control=!!data.control;data.camera=!!data.camera;
          const res=await fetch('/api/alta',{method:'POST',headers:{'Content-Type':'application/json','X-Quiron-Action':'operario'},body:JSON.stringify(data),signal:controller.signal});
          status.textContent=await res.text();
          if(res.ok&&form.isConnected&&dialog.open){
            filter='all';search='';area='Todos los sectores';close();toast(status.textContent);
          }
        }catch{status.textContent='Conexión interrumpida. Verificá la lista antes de repetir.';}
        finally{dialog.removeEventListener('close',cancel);submit.disabled=false;}
      };
      $('#sheet').addEventListener('close',()=>form.reset(),{once:true});
    });
    async function refresh(){
      const badge=$('.trial');
      try{
        const res=await fetch('/api/estado',{cache:'no-store',signal:AbortSignal.timeout(4500)});
        if(!res.ok)throw Error();
        const data=await res.json();
        remote=data.remote;serverDemo=data.demo;
        const map={'Imprimiendo':'run','En pausa':'warn','Pausada':'warn','Detenida':'error','Terminada':'done','Libre':'ready','Disponible':'ready','Preparando':'prep','Fallida':'error','Cancelada':'error'};
        const next=data.machines.map((m,i)=>({...m,n:i+1,state:m.online?map[m.state]||'unknown':'off',
          reason:m.problem||(m.online?m.state:'Revisar conexión'),part:m.job,status:m.state,color:'var(--accent)'}));
        badge.textContent=(remote?'Cliente conectado · ': 'Servidor · ')+(serverDemo?'Prueba':'En línea')+(remote?' · Solo lectura':'');
        badge.style.color='var(--mint)';
        const available=!!data.canAdd;
        if(!machines.length&&!next.length)notifyAlerts();
        if(canAdd===available&&JSON.stringify(next)===JSON.stringify(machines))return;
        canAdd=available;
        machines=next;notifyAlerts();
        const sheet=$('#sheet');
        if(sheet.open&&$('#readings')){
          const m=machines.find(m=>m.id===selected);
          if(!m)close();
          else{
            if(!m.online)window.CamaraGranja?.stop();
            $('#readings').innerHTML=information(m);
          }
        }
      }catch{
        badge.textContent='Sin conexión al servidor';badge.style.color='var(--red)';
        notifyAlerts(false);
        if(!machines.length&&!canAdd)return;
        canAdd=false;machines=[];window.CamaraGranja?.stop();close();
      }finally{setTimeout(refresh,2500);}
      const active=document.activeElement,field=active?.id,caret=active?.selectionStart;
      const action=active?.dataset.action;
      draw();
      if(field==='find'||field==='area'){
        $('#'+field)?.focus({preventScroll:true});
        if(field==='find')$('#find')?.setSelectionRange(caret,caret);
      }else if(action&&!active.closest('#avisos'))$('[data-action="'+CSS.escape(action)+'"]')?.focus({preventScroll:true});
    }
    window.addEventListener('DOMContentLoaded',refresh);
    return;
  }
  const sectorMachines=i=>machines.filter(m=>m.zone===zones()[i]);
  const eligible=(m,resume)=>!m.problem&&(resume?m.state==='warn'&&m.reason==='Pausa de grupo':m.state==='run');
  function zoneCard(zone,i){
    const group=sectorMachines(i);
    const count=k=>group.filter(m=>matches(m,k)).length;
    const paused=group.filter(m=>eligible(m,true)).length;
    const metric=(state,label,glyph,tone)=>`<button style="--tone:var(--${tone})" data-action="viewZone:${i}:${state}">${icon(glyph)}<b>${count(state)}</b> ${label}</button>`;
    const pending=Taller.produccion?.jobs.filter(q=>q.sector===zone&&q.status==='waiting').length||0;
    return `<section class="panel sector-actions" style="--zone:${Taller.organizar?.color(zone)||'var(--accent)'}">
      <div class="between"><h2>${Taller.organizar?.badge(zone)||esc(zone)}</h2>${btn('Ver impresoras ('+group.length+')','viewZone:'+i+':all','plain','arrow')}</div>
      <div class="sector-counts">${metric('run','Imprimiendo','play','mint')+metric('ready','Disponibles','available','blue')+metric('done','Por retirar','unload','accent')+metric('attention','Con alertas','alert','warn')}</div>
      <div class="job-actions">${Taller.produccion?btn('Ver cola ('+pending+')','zoneQueue:'+i,'secondary','queue'):''}
      ${editable()&&group.some(m=>eligible(m,false))?btn('Pausar impresiones…','batch:'+i+':pause','sector-pause','pause'):''}
      ${editable()&&paused?btn('Reanudar grupo ('+paused+')…','batch:'+i+':resume','sector-resume','play'):''}</div></section>`;
  }
  add('flota','Acciones por sector','stack','Operación',()=>title('Acciones por sector','Elegí un estado para ver las impresoras de ese sector.',editable()?btn('Editar impresoras y sectores','go:organizar','secondary','gear'):'')+
    '<div class="sector-grid">'+zones().map(zoneCard).join('')+'</div>',
    'Consultá las impresoras y la cola de cada sector. Las pausas grupales requieren confirmación.');
  on('viewZone',(i,k)=>{area=zones()[i];search='';filter=k;go('panel');});
  let batch=null;
  on('batch',(i,action)=>{
    if(!editable()||!['pause','resume'].includes(action))return;
    const resume=action==='resume',zone=zones()[i],group=sectorMachines(i),list=group.filter(m=>eligible(m,resume));
    if(!list.length)return toast('No hay impresoras para esta acción.');
    batch={zone,action,ids:list.map(m=>m.n)};
    const verb=resume?'Reanudar':'Pausar';
    modal(verb+' impresiones · '+esc(zone),`<p><b>Simulación · ${list.length} de ${group.length} impresoras</b></p>
      <p>${resume?'Solo se reanudan las que pausaste en grupo. Las pausas individuales y las fallas quedan sin cambios.':'Solo se pausarán estas impresiones en curso. Los trabajos pendientes conservan su lugar en la cola.'}</p>
      <div class="batch-list">${list.map(m=>'<span>'+esc(m.name)+'</span>').join('')}</div>
      <div class="job-actions">${btn('Cancelar','close')+btn(verb+' '+list.length+(list.length===1?' impresora':' impresoras'),'confirmZoneBatch','primary '+(resume?'':'pause-action'),resume?'play':'pause')}</div>`);
  });
  on('confirmZoneBatch',()=>{
    if(!editable()||!batch)return;
    const {zone,action,ids}=batch,resume=action==='resume';
    const list=machines.filter(m=>m.zone===zone&&eligible(m,resume));
    if(!list.length||list.length!==ids.length||list.some(m=>!ids.includes(m.n))){
      batch=null;close();draw();return toast('El sector cambió. Revisá de nuevo la lista.');
    }
    if(Taller.session)return Taller.session.command({type:resume?'resumeGroup':'pauseGroup',zone,ids});
    for(const m of list){m.state=resume?'run':'warn';m.reason=resume?'':'Pausa de grupo';}
    batch=null;notifyAlerts();close();draw();toast(zone+' · '+ids.length+(resume?' impresoras reanudadas':' impresoras pausadas'));
  });
  add('movil','Vista móvil','phone','Operación',()=>title('Vista móvil','Accesos rápidos del operario')+`<div class="panel" style="max-width:410px;margin:auto">${row('alert','Alertas',machines.filter(attention).length+' por revisar',btn('Abrir','go:alertas'),'warn')}${row('queue','Cola','Consultar pendientes',btn('Abrir','go:cola'))}${machines.length?card(machines[0]):''}</div>`,'Consultá máquinas, avisos y trabajos pendientes.');
  add('vision','Detección de fallas','camera','Operación',()=>title('Detección de fallas','Escenario de revisión visual')+'<div class="panel">'+(machines.length?row('camera',esc((machines.find(m=>m.n===23)||machines[0]).name)+' · Posible desprendimiento','Ejemplo de aviso pendiente de revisión',btn('Revisar','machine:'+(machines.find(m=>m.n===23)||machines[0]).n),'warn'):'Sin impresoras')+field('Ante una detección',['Notificar al operario','Pausar y pedir revisión'])+btn('Probar aviso','example','primary')+'</div>','Probá el flujo de revisión de una alerta visual.');
})();