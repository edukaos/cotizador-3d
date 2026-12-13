// Una sola zona montada. Ni la grilla ni los selectores solicitan video.
(() => {
  const {on,btn,icon,esc,draw}=Taller;
  let zone=null,visibleZones=[];
  on('detailZone',i=>{
    if(!visibleZones[+i])return;
    zone=visibleZones[+i];draw();
    document.querySelector('[data-action="detailZone:'+i+'"]')?.focus({preventScroll:true});
  });
  const shapes={
    nozzle:'M6 3h12v4H6zM5 10h14v5l-5 4h-4l-5-4zM12 19v3',
    plate:'M3 15h18v4H3zM6 11c3-3-3-4 0-7m6 7c3-3-3-4 0-7m6 7c3-3-3-4 0-7',
    fan:'M14 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0M12 10C3 9 10-1 15 4q2 2-2 6M14 12c1-9 11-2 6 3q-2 2-6-2M12 14c9 1 2 11-3 6q-2-2 2-6M10 12C9 21-1 14 4 9q2-2 6 2',
    signal:'M2 8a16 16 0 0 1 20 0M5 12a11 11 0 0 1 14 0M8 16a6 6 0 0 1 8 0M12 20h.1'
  };
  const svg=k=>shapes[k]?`<svg class="ico" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.75"><path d="${shapes[k]}"/></svg>`:icon(k);
  function sensor(key,label,color,current,target,active){
    return `<div class="fd-sensor${active?' fd-'+key:''}" style="--sensor:var(--${color})">${svg(key)}
      <span>${label}</span><b>${esc(current)}${Number.isFinite(target)?'<small> / '+Math.round(target)+'°</small>':''}</b></div>`;
  }
  function telemetry(m,v,live){
    const demo=!live&&!v.off,run=m.state==='run',warm=run||m.state==='warn';
    const nozzle=demo?(warm?215:0):m.nozzleTarget,bed=demo?(warm?60:0):m.bedTarget;
    const fan=demo?(run&&!v.heating?60+m.n%5*10:0):m.fan;
    const chamber=demo?(/^(A1|P1)/.test(m.model)?null:warm?31+m.n%6:24):m.chamber;
    const rising=(val,target)=>(run||m.state==='prep')&&Number.isFinite(val)&&target>val+2;
    return `<div class="fd-sensors">
      ${sensor('nozzle','Boquilla','warn',v.nozzle,nozzle,v.heating||rising(m.nozzle,nozzle))}
      ${sensor('plate','Cama','accent',v.bed,bed,v.heating||rising(m.bed,bed))}
      ${sensor('thermometer','Recinto','blue',Number.isFinite(chamber)?Math.round(chamber)+'°':'—')}
      ${sensor('fan','Ventilador','mint',Number.isFinite(fan)?fan+' %':'—',null,run&&fan>0)}
    </div>`;
  }
  function reel(slot,index,n,active){
    const color=/^#[a-f0-9]{6}$/i.test(slot?.color)?slot.color:'var(--muted)';
    const weight=Number.isFinite(slot?.g)?slot.g+' g':Number.isFinite(slot?.remain)?slot.remain+' %':'—';
    const title=slot?[slot.id,slot.brand,slot.material,weight,slot.reserved?slot.reserved+' g reservados':''].filter(Boolean).join(' · '):'Vacía';
    const fill=slot?.capacity?Math.round(slot.g/slot.capacity*100):slot?.remain;
    const action=n&&Taller.inspeccion?' data-action="inspectSlot:'+n+':'+index+'" aria-label="Ranura '+index+' · '+esc(title)+(active?' · En uso':'')+'"':'';
    const tag=action?'button':'div';
    return `<${tag} class="fd-slot${active?' fd-current':''}"${action} title="Ranura ${index} · ${esc(title)}">
      <span class="fd-reel ${slot?'':'fd-empty'}" style="--fil:${color};--fill:${Number.isFinite(fill)?Math.max(0,Math.min(100,fill)):100}%">${index}</span>
      <b>${esc(slot?.material?.split(' ')[0]||(slot?'Sin identificar':'Libre'))}</b><small>${active?'En uso · ':''}${weight}</small></${tag}>`;
  }
  function rolls(m,v,live,stock){
    if(v.off)return '<p class="fd-missing">AMS · Sin conexión</p>';
    if((live&&!m.ams?.length)||(!live&&!stock))return '<p class="fd-missing">AMS · Sin datos</p>';
    const units=live?m.ams:[{name:'AMS',humidity:21+m.n%13,temp:25+m.n%5,slots:stock}];
    const used=!live&&m.state==='run'?(m.order?Taller.produccion?.findJob(m.order)?.spool:stock.find(s=>s.slot===1)?.id):null;
    return units.map(u=>{
      const ambient=[Number.isFinite(u.humidity)?u.humidity+' % HR':'',Number.isFinite(u.temp)?Math.round(u.temp)+' °C':''].filter(Boolean).join(' · ');
      return `<div class="fd-ams"><div class="fd-row"><strong>${esc(u.name)}</strong><span>${ambient}</span>
        ${live?'':btn('Ver bobinas','machineAMS:'+m.n,'fd-link','roll')}</div>
        <div class="fd-slots">${[1,2,3,4].map(i=>reel(u.slots.find(s=>s.slot===i),i,live?null:m.n,!!used&&u.slots.some(s=>s.slot===i&&s.id===used))).join('')}</div></div>`;
    }).join('');
  }
  function panel(m,ctx,stock){
    const {values,stateBadge,displayName,live}=ctx,v=values(m),run=m.state==='run';
    const filament=!live&&stock?.length&&!m.order?stock.find(s=>s.slot===1)?.material:null;
    const wifi=v.off?null:live?m.wifi:-42-m.n*7%28;
    const eta=run&&Number.isFinite(v.eta)?new Date(Date.now()+v.eta*60000).toLocaleTimeString('es-AR',{hour:'2-digit',minute:'2-digit',hour12:false}):'';
    const service=m.state==='service';
    const job=v.off?'Sin lectura':v.heating?'Calentando · '+v.piece:v.piece;
    const spec=[m.model,m.nozzleMm?String(m.nozzleMm).replace('.',',')+' mm':''].filter(Boolean).join(' · ');
    return `<article class="fd-card" style="--status:var(--${v.tone})">
      <div class="fd-row fd-top"><button class="fd-name" data-action="machine:${m.n}">${displayName(m)}</button>${stateBadge(v)}</div>
      <div class="fd-row fd-meta"><span>${esc(spec)}</span>${Number.isFinite(wifi)?'<span>'+svg('signal')+' '+wifi+' dBm</span>':''}</div>
      <div class="fd-print">
        <div class="fd-row"><strong>${esc(job)}</strong><b>${v.pct}</b></div>
        <span class="track"><i style="width:${Math.min(100,Math.max(0,Number(v.progress)||0))}%"></i></span>
        <div class="fd-row"><span>${v.off||v.idle||service?'—':'Capa '+esc(v.layer)}</span><span>${eta?'Restan '+v.time+' · Fin '+eta:v.idle?'Lista para cargar':v.label}</span></div>
        <div class="fd-material">${service?icon('gear')+'Fuera de producción':v.detail?icon('alert')+esc(v.detail):icon('roll')+esc(v.idle?'Cama libre':filament||v.material)}</div>
      </div>
      ${v.off?'<p class="fd-missing">Temperaturas sin actualizar</p>':telemetry(m,v,live)}
      ${rolls(m,v,live,stock)}
      <div class="fd-controls">
        ${!live&&Taller.inspeccion?btn(service?'Revisión':'Diagnóstico','inspect:'+m.n,'secondary','gear'):''}
        ${btn(v.detail?'Revisar':'Ver ficha','machine:'+m.n,'secondary','printer')}
        ${!live&&run?btn('Pausar','switch:'+m.n,'primary pause-action','pause'):!live&&v.idle&&Taller.produccion?btn('Elegir trabajo','switch:'+m.n,'primary','plus'):''}
      </div></article>`;
  }
  Taller.detalleFlota=ctx=>{
    const {list,zones,attention,live}=ctx,p=live?null:Taller.produccion;
    visibleZones=zones.filter(z=>list.some(m=>m.zone===z));
    const current=visibleZones.includes(zone)?zone:visibleZones[0];
    const tabs=visibleZones.map((z,i)=>{
      const all=list.filter(m=>m.zone===z),alerts=all.filter(attention).length;
      return `<button data-action="detailZone:${i}" aria-pressed="${current===z}">${Taller.organizar?.badge(z)||esc(z)}
        <b>${all.length}</b>${alerts?'<span class="fd-alert">'+icon('alert')+' '+alerts+'</span>':''}</button>`;
    }).join('');
    const group=list.filter(m=>m.zone===current),stock=new Map();
    if(p)for(const s of p.spools){
      if(!s.machine)continue;
      if(!stock.has(s.machine))stock.set(s.machine,[]);
      stock.get(s.machine).push(s);
    }
    const maintenance=group.filter(m=>m.state==='service').length;
    const queue=p?.jobs.filter(q=>p.waiting(q)&&q.sector===current);
    const next=group.filter(m=>m.state==='run'&&Number.isFinite(ctx.values(m).eta)).sort((a,b)=>ctx.values(a).eta-ctx.values(b).eta)[0];
    return `<div class="fd-tabs" role="group" aria-label="Sectores">${tabs}</div>
      <div class="fd-row fd-summary"><span>${next?'Próxima en terminar · '+ctx.displayName(next)+' · '+ctx.values(next).time:'Sin finalizaciones previstas'}${maintenance?' · '+maintenance+' en mantenimiento':''}</span>
        ${queue?btn(queue.length+' en cola · '+esc(current),'zoneQueue:'+zones.indexOf(current),'fd-link','queue'):''}</div>
      <div class="fd-grid">${group.map(m=>panel(m,ctx,p?stock.get(m.n)||[]:null)).join('')}</div>`;
  };
})();
