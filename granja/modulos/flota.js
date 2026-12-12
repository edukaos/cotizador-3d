(() => {
  const {add,on,btn,title,icon,symbol,modal,draw,close,toast,row,field,$,go}=Taller;
  const names=['Carcasa de sensor','Soporte angular','Engranaje 32T','Base hexagonal','Perilla de ajuste','Cubierta de motor','Adaptador de tubo','Guía de cable'];
  const materials=['PLA · Lila','PETG · Naranja','PLA · Menta','PETG · Azul'];
  const colors=['#ab91ff','#ff9f54','#64daae','#72adff'];
  const states={run:['Imprimiendo','mint'],warn:['En pausa','warn'],off:['Sin conexión','red'],ready:['Disponible','blue'],done:['Retirar pieza','accent']};
  const machines=Array.from({length:80},(_,i)=>{
    const n=i+1,part=(n*5)%8;
    const state=[2,7,23].includes(n)?'warn':[32,76].includes(n)?'off':n%11===0?'done':n%6===0?'ready':'run';
    return {n,name:'Bambu '+String(n).padStart(2,'0'),model:['P1S','A1','X1 Carbon'][i%3],zone:'Sector '+['A','B','C','D'][Math.floor(i/20)],
      state,part:names[part],color:colors[part%4],material:materials[part%4],progress:state==='done'?100:18+(n*37)%80,
      reason:state==='off'?'Revisar conexión':n===23?'Pieza despegada':'Filamento agotado'};
  });
  let filter='all',dense=false,search='',area='Todos los sectores';
  const attention=m=>['warn','off'].includes(m.state);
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
  function card(m){
    const [status,tone]=states[m.state];
    const idle=m.state==='ready',offline=m.state==='off';
    const label=attention(m)?m.reason:idle?'Cama libre':m.part;
    const description=offline?'Último dato hace 8 min':idle?'Lista para asignar':m.material;
    const eta=m.state==='run' ? (100-m.progress)*2+' min restantes':m.state==='done'?'Finalizada':m.state==='warn'?'Revisar':'';
    return `<button class="machine ${attention(m)?'attention':''}" style="--tone:var(--${tone})" data-action="machine:${m.n}">
    <div class="between"><strong>${m.name}</strong><span class="tag">${status}</span></div>
    <div class="model sub">${m.model} · ${m.zone}</div>
    <div class="identity">${part(m)}<div><b style="color:${attention(m)?'var(--tone)':'inherit'}">${label}</b><div class="sub">${description}</div></div></div>
    <div class="between"><span>${idle||offline?'—':m.progress+' %'}</span><span class="sub">${eta || (idle?'Disponible':'Sin señal')}</span></div>
    <div class="track"><i style="width:${idle||offline?0:m.progress}%"></i></div></button>`;
  }
  function cards(){
    const list=machines.filter(m=>matches(m,filter)&&(area==='Todos los sectores'||m.zone===area)&&
        [m.name,m.model,m.part,m.material].join(' ').toLowerCase().includes(search.toLowerCase()));
    return list.map(card).join('')||'<p>Sin coincidencias. Probá otro filtro.</p>';
  }
  add('panel','Panel de granja','home','Operación',()=>{
    const stats=[['all','Impresoras','printer','accent'],['run','Imprimiendo','stack','mint'],['attention','Con alertas','alert','warn'],['available','Libres o por retirar','check','blue']];
    return title('Panel de granja','',btn('Nueva impresión','newJob','primary desktop','plus'))+
      `<div class="stats">${stats.map(([k,label,ico,tone])=>`<button class="stat" style="--tone:var(--${tone})" data-action="filter:${k}" aria-pressed="${k===filter}"><span>${label}</span><b>${machines.filter(m=>matches(m,k)).length}</b>${symbol(ico,tone)}</button>`).join('')}</div>
      <div class="toolbar"><div class="row"><label class="search">${icon('search')}<input id="find" aria-label="Buscar impresora o pieza" placeholder="Buscar máquina o pieza" value="${Taller.esc(search)}"></label>
      <select id="area" aria-label="Sector">${['Todos los sectores','Sector A','Sector B','Sector C','Sector D'].map(v=>`<option ${area===v?'selected':''}>${v}</option>`).join('')}</select></div>
      <div class="segment">${btn('Tarjetas','density:cards',dense?'':'selected','home')}${btn('Compacta','density:dense',dense?'selected':'','queue')}</div></div>
      <div id="cards" class="machines ${dense?'dense':''}">${cards()}</div>`;
  },'Revisá avance, alertas y disponibilidad por sector.');
  document.addEventListener('input',e=>{
    if(e.target.id==='find')search=e.target.value;
    else if(e.target.id==='area')area=e.target.value;
    else return;
    $('#cards').innerHTML=cards();
  });
  on('filter',k=>{filter=k;search='';area='Todos los sectores';draw();});
  on('density',mode=>{dense=mode==='dense';draw();});
  on('machine',id=>{
    const m=machines[id-1];
    const [state,tone]=states[m.state];
    const action={run:'Pausar',warn:'Resolver y reanudar',done:'Confirmar retiro',off:'Reintentar conexión',ready:'Elegir trabajo'}[m.state];
    const information=`<span class="tag" style="--tone:var(--${tone})">${state}</span><p>${m.model} · ${m.zone}</p>`+
      (attention(m)?row('alert',m.reason,m.state==='off'?'Verificá la red del taller.':'Revisá el equipo antes de reanudar.','','warn'):'')+
      (m.state!=='ready'?row('box',m.part,m.material):'')+
      (!['ready','off'].includes(m.state)?row('stack',m.progress+' % completado','Capa '+Math.round(m.progress*3.6)+' de 360')+row('gear','Boquilla 215 °C · Cama 60 °C','Lecturas de ejemplo'):'')+
      btn(action,'switch:'+id,'primary');
    if(!window.CamaraGranja)return modal(m.name,information);
    modal(m.name,'<div class="viewer-grid"><div id="machineCamera"></div><div>'+information+'</div></div>');
    window.CamaraGranja.mount($('#machineCamera'),m,true);
  });
  on('switch',id=>{
    const m=machines[id-1];
    if(m.state==='ready')return go('cola');
    if(m.state==='run')m.reason='Pausa del operario';
    m.state={run:'warn',warn:'run',off:'ready',done:'ready'}[m.state];
    close();draw();toast(m.name+' · '+states[m.state][0]+' en la demo');
  });
  add('alertas','Alertas','alert','',()=>title('Alertas','Máquinas que necesitan atención')+'<div class="panel">'+
    (machines.filter(attention).map(m=>row('alert',m.reason,m.name+' · '+m.zone,btn('Revisar','machine:'+m.n),states[m.state][1])).join('')||'Todo en orden.')+'</div>');
  add('flota','Control de flota','printer','Operación',()=>title('Control de flota','Acciones por grupo')+`<div class="panel">${['A','B','C','D'].map(a=>{
    const group=machines.filter(m=>m.zone==='Sector '+a);
    return row('printer','Sector '+a,group.filter(m=>m.state==='run').length+' imprimiendo · '+group.filter(attention).length+' alertas',btn('Revisar grupo','batch:'+a));
  }).join('')}</div>`,'Revisá qué equipos recibirían cada acción.');
  on('batch',a=>{
    const list=machines.filter(m=>m.zone==='Sector '+a&&m.state==='run');
    modal('Sector '+a,`<p>Se pausarán ${list.length} trabajos de ejemplo.</p><p>${list.map(m=>m.name).join(', ')}</p>`+(list.length?btn('Confirmar pausa','pauseGroup:'+a,'primary'):''));
  });
  on('pauseGroup',a=>{
    for(const m of machines)if(m.zone==='Sector '+a&&m.state==='run'){m.state='warn';m.reason='Pausa de grupo';}
    close();draw();toast('Grupo pausado en la demo');
  });
  add('movil','Vista móvil','phone','Operación',()=>title('Vista móvil','Accesos rápidos del operario')+`<div class="panel" style="max-width:410px;margin:auto">${row('alert','Alertas',machines.filter(attention).length+' por revisar',btn('Abrir','go:alertas'),'warn')}${row('queue','Cola','Consultar pendientes',btn('Abrir','go:cola'))}${card(machines[0])}</div>`,'Consultá máquinas, avisos y trabajos pendientes.');
  add('vision','Detección de fallas','camera','Operación',()=>title('Detección de fallas','Escenario de revisión visual')+'<div class="panel">'+row('camera','Bambu 23 · Posible desprendimiento','Ejemplo de aviso pendiente de revisión',btn('Revisar','machine:23'),'warn')+field('Ante una detección',['Notificar al operario','Pausar y pedir revisión'])+btn('Probar aviso','example','primary')+'</div>','Probá el flujo de revisión de una alerta visual.');
})();