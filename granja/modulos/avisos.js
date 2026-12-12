(() => {
  const host=document.getElementById('avisos');
  if(!host||!window.Taller)return;
  const {icon,esc}=Taller;
  host.innerHTML=`
    <button id="campana" aria-controls="bandeja" aria-expanded="false" aria-label="Alertas">
      <svg class="ico" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round">
        <path d="M18 9a6 6 0 0 0-12 0c0 6-3 6-3 8a1 1 0 0 0 1 1h16a1 1 0 0 0 1-1c0-2-3-2-3-8ZM10 21q2 2 4 0M12 2v1"/>
      </svg><span id="totalAlertas" aria-hidden="true" hidden></span>
    </button>
    <span class="alert-sr" role="status" aria-atomic="true"></span>
    <section id="bandeja" aria-labelledby="alertasTitulo" hidden>
      <div class="between"><h2 id="alertasTitulo">Alertas</h2><button class="dismiss" aria-label="Cerrar alertas">${icon('close')}</button></div>
      <div class="alert-modes" role="group" aria-label="Mostrar alertas">
        <button aria-pressed="true">Activas</button><button aria-pressed="false">Resueltas</button>
      </div>
      <div id="alertItems"></div>
      <button class="all-alerts" data-action="go:alertas">Ver todas las alertas ${icon('arrow')}</button>
    </section>`;
  const bell=host.querySelector('#campana'),badge=host.querySelector('#totalAlertas');
  const box=host.querySelector('#bandeja'),list=host.querySelector('#alertItems');
  const modes=host.querySelectorAll('.alert-modes button');
  const resolved=[],clock=new Intl.DateTimeFormat('es-AR',{hour:'2-digit',minute:'2-digit',hour12:false});
  let active=new Map(),available=false,historyMode=false,previous;
  function render(){
    modes[0].setAttribute('aria-pressed',String(!historyMode));
    modes[1].setAttribute('aria-pressed',String(historyMode));
    const items=historyMode?resolved:[...active.values()];
    const focused=list.contains(document.activeElement)?document.activeElement.dataset.action:null;
    let html='';
    if(!available)html='<p>Sin conexión al servidor. Esperando datos…</p>';
    else if(!items.length)html='<p>'+icon('check')+(historyMode?'Todavía no resolviste alertas en esta sesión.':'No hay alertas activas.')+'</p>';
    else{
      if(historyMode)html='<small>Resueltas en esta sesión</small>';
      html+=items.map(m=>{
        const tone=historyMode?'mint':m.state==='warn'?'warn':'red';
        const glyph=historyMode?'check':m.state==='off'?'sync':'alert';
        return `<button class="alert-entry" data-action="machine:${m.n}" style="--tone:var(--${tone})">
          <span class="alert-glyph">${icon(glyph)}</span>
          <span><strong>${esc(m.name)}</strong> <small>· ${esc(m.zone)}</small>
          <span class="alert-reason">${esc(m.reason)}</span></span>
          ${historyMode?'<small>'+m.time+'</small>':''}${icon('arrow')}</button>`;
      }).join('');
    }
    list.innerHTML=html;
    if(focused)(list.querySelector('[data-action="'+focused+'"]')||modes[0]).focus({preventScroll:true});
  }
  function update({detail}){
    // Los filtros de la pantalla nunca cambian el total de la granja.
    const signature=JSON.stringify(detail);
    if(previous===signature)return;
    previous=signature;
    available=detail.available;
    if(available){
      const next=new Map(),indices=new Map();
      for(const m of detail.machines){
        indices.set(m.key,m.n);
        if(m.reason&&!active.has(m.key))next.set(m.key,m);
      }
      for(const [key,old] of active){
        const current=detail.machines.find(m=>m.key===key);
        if(current?.reason)next.set(key,current);
        else if(current)resolved.unshift({...old,time:clock.format(new Date())});
      }
      active=next;
      resolved.splice(80);
      for(let i=resolved.length-1;i>=0;i--){
        const m=resolved[i];
        if(indices.has(m.key))m.n=indices.get(m.key);
        else resolved.splice(i,1);
      }
    }
    host.hidden=false;
    const n=active.size;
    const summary=!available?'Alertas sin conexión':n===1?'1 alerta activa':n+' alertas activas';
    badge.hidden=available&&!n;
    badge.textContent=available?String(n):'!';
    bell.title=summary;
    bell.setAttribute('aria-label',summary);
    host.querySelector('.alert-sr').textContent=summary;
    modes[0].textContent=available?'Activas ('+n+')':'Activas';
    if(!box.hidden)render();
  }
  function hide(restore=false){
    box.hidden=true;
    bell.setAttribute('aria-expanded','false');
    if(restore)bell.focus({preventScroll:true});
  }
  bell.onclick=()=>{
    if(!box.hidden)return hide();
    historyMode=false;render();list.scrollTop=0;
    box.hidden=false;bell.setAttribute('aria-expanded','true');
  };
  modes.forEach((b,i)=>b.onclick=()=>{historyMode=i===1;render();list.scrollTop=0;});
  box.onclick=e=>{
    if(e.target.closest('.dismiss,[data-action]'))hide(true);
  };
  document.addEventListener('keydown',e=>{
    if(!box.hidden&&e.key==='Escape'){e.preventDefault();hide(true);}
  });
  for(const event of ['pointerdown','focusin'])document.addEventListener(event,e=>{
    if(!box.hidden&&!host.contains(e.target))hide();
  });
  document.addEventListener('granja:alertas',update);
})();
