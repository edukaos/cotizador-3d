'use strict';
window.Taller = (() => {
  const $ = selector => document.querySelector(selector);
  const session=window.QuironSession;
  const key='quiron.preferencias.2'+(location.hash==='#demo-administracion'?'.admin':'');
  let preferences=session?.preferences||{};
  if(!session)try{preferences=JSON.parse(localStorage.getItem(key))||{};}catch{}
  const pref=(k,fallback,valid)=>valid.includes(preferences[k])?preferences[k]:fallback;
  function remember(k,value){
    preferences={...preferences,[k]:value};
    if(session)return session.remember(k,value);
    try{localStorage.setItem(key,JSON.stringify(preferences));}catch{toast('Preferencia válida solo en esta sesión.');}
  }
  function filters(labels,action){
    const active=labels.filter(Boolean);
    return active.length?'<div class="active-filters">'+icon('search')+'<b>Filtros activos</b><span>'+active.map(esc).join(' · ')+'</span>'+btn('Limpiar filtros',action,'','close')+'</div>':'';
  }
  // Dos escenarios con datos ficticios. No confieren permisos en el servidor.
  const demoAdmin=!session&&!document.documentElement.dataset.monitor&&location.hash==='#demo-administracion';
  const paths = {
    settings:'M9.5 3 10 1.8h4L14.5 3l.6 1.6 2.3 1.3 1.9-.3 2 3.5-1.3 1.6v2.6l1.3 1.6-2 3.5-1.9-.3-2.3 1.3-.6 1.6-.5 1.2h-4L9.5 21l-.6-1.6-2.3-1.3-1.9.3-2-3.5L4 13.3v-2.6L2.7 9.1l2-3.5 1.9.3 2.3-1.3z M15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0',
    edit:'M4 16 16 4a2.8 2.8 0 0 1 4 4L8 20l-5 1z M14 6l4 4',

    bill:'M5 3h14v18l-3-2-4 2-4-2-3 2zM9 7h6M9 11h6M9 15h3',
    home:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
    queue:'M8 5h13M8 12h13M8 19h13M3 5h.1M3 12h.1M3 19h.1',
    alert:'M10.4 4a1.9 1.9 0 0 1 3.2 0l8 14a2 2 0 0 1-1.6 3H4a2 2 0 0 1-1.6-3zM12 9v5M12 17h.1',
    report:'M4 20V9M11 20V4M18 20v-7',box:'M3 7l9-5 9 5v10l-9 5-9-5zM3 7l9 5 9-5M12 12v10M8 4l9 5',
    stack:'M2 7l10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5',
    thermometer:'M9 14V5a3 3 0 1 1 6 0v9a5 5 0 1 1-6 0M12 9v9M18 5h3M18 9h2',
    pause:'M7 5h3v14H7zM14 5h3v14h-3z',play:'M6 4l13 8-13 8z',
    stop:'M5 5h14v14H5z',
    available:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M8 12h8M12 8v8',
    unload:'M12 15V3M7 8l5-5 5 5M4 14v6h16v-6',
    offline:'M3 3l18 18M2 9q2-2 4-2.5M10 5q7-1 12 4M5 13q3-3 5-3M15 10.5q2 .6 4 2.5M9 17q3-3 6 0M12 20h.1',
    unknown:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M9 9a3 3 0 1 1 4 3q-1 .5-1 2M12 17h.1',
    compact:'M3 3h7v4H3zM14 3h7v4h-7zM3 10h7v4H3zM14 10h7v4h-7zM3 17h7v4H3zM14 17h7v4h-7z',
    gear:'M3 6h4m4 0h10M3 18h10m4 0h4M7 4h4v4H7zM13 16h4v4h-4zM3 12h8m4 0h6M11 10h4v4h-4z',
    roll:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0M19 19h4',
    printer:'M4 3h16v18H4zM8 7h8M12 7v4M7 17h10M10 14h4v3',
    check:'M21 12a9 9 0 1 1-9-9 9 9 0 0 1 9 9M8 12l3 3 5-6',
    full:'M9 3H3v6M15 3h6v6M3 15v6h6M21 15v6h-6',
    theme:'M20 15A9 9 0 0 1 9 3a9 9 0 1 0 11 12',
    side:'M2 4h20v16H2zM9 4v16',plus:'M12 5v14M5 12h14',close:'M6 6l12 12M18 6 6 18',
    search:'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0M15 15l6 6',arrow:'M9 6l6 6-6 6',
    sync:'M20 7a9 9 0 0 0-16 2M20 3v5h-5M4 17a9 9 0 0 0 16-2M4 21v-5h5',
    qr:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h3v3h4v4M14 20h2M21 14v1',
    users:'M14 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0M3 21v-2a7 5 0 0 1 14 0v2M17 5a4 4 0 0 1 0 7M19 15q3 1 3 6',
    camera:'M2 7h5l2-3h6l2 3h5v13H2zM16 13a4 4 0 1 1-8 0 4 4 0 0 1 8 0',
    code:'M8 6l-6 6 6 6M16 6l6 6-6 6M14 3l-4 18',phone:'M6 2h12v20H6zM11 19h2',
    spark:'M10 3l2.5 7L20 13l-7.5 2.5L10 22l-2.5-6.5L1 13l6.5-3zM19 2v6M16 5h6'
  };
  const icon = name => `<svg class="ico" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8"><path d="${paths[name] || paths.box}"/></svg>`;
  const symbol = (name,tone='accent') => `<span class="symbol" style="--tone:var(--${tone})">${icon(name)}</span>`;
  const routes = new Map();
  const actions = new Map();
  const add = (id,title,ico,group,draw,description='') => routes.set(id,{id,title,ico,group,draw,description});
  const on = (name,handler) => actions.set(name,handler);
  const btn = (label,action,cls='secondary',ico='') => `<button class="${cls}" data-action="${action}">${ico?icon(ico):''}${label}</button>`;
  const title = (heading,subtitle='',action='') => `<div class="title"><div><h1>${heading}</h1>${subtitle?`<p>${subtitle}</p>`:''}</div>${action}</div><!--guia-->`;
  const field = (label,values,id='choice') => `<label class="field">${label}<select id="${id}">${values.map(v=>`<option>${v}</option>`).join('')}</select></label>`;
  const row = (ico,label,desc,action='',tone='accent') => `<div class="listrow"><div class="identity">${symbol(ico,tone)}<div><b>${label}</b><p>${desc}</p></div></div>${action}</div>`;
  const esc = value => String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
  const cash = n => '$ '+n.toLocaleString('es-AR',{maximumFractionDigits:2});
  let current='',timer;
  function toast(text){
    const box=$('#notice'); box.hidden=false;box.textContent=text;
    clearTimeout(timer);timer=setTimeout(()=>box.hidden=true,3600);
  }
  const close=()=>$('#sheet').close();
  function modal(label,content){
    $('#sheet').innerHTML=`<div class="between"><h2 id="heading">${label}</h2>${btn('Cerrar','close','','close')}</div>${content}`;
    $('#sheet').scrollTop=0;
    if(!$('#sheet').open)$('#sheet').showModal();
  }
  function directory(){
    const groups = new Set([...routes.values()].map(r=>r.group).filter(Boolean));
    return title('Herramientas',session?'Herramientas habilitadas para tu cuenta.':'Elegí una función para probar su recorrido. El inventario se guarda en este navegador.')+
      [...groups].map(group=>`<h2 style="margin:22px 0 12px">${group}</h2><div class="tools">${[...routes.values()].filter(r=>r.group===group).map(r=>`<button class="item" data-action="go:${r.id}">${symbol(r.ico)}<h3>${r.title}</h3><p>${r.description}</p></button>`).join('')}</div>`).join('');
  }
  function draw(){
    const route=routes.get(current);
    if(!route)return;
    const shortcuts=['panel','alertas','cola','flota','stock','biblioteca','informes','operaciones','empresas','facturacion','estudio','herramientas'];
    const nav=shortcuts.filter(id=>routes.has(id));
    $('#nav').innerHTML=nav.map(id=>{
      const r=routes.get(id);
      const heading={panel:'Operación',stock:'Gestión',empresas:'Administración',estudio:'Preparación'}[id];
      const active=id===current || id==='stock'&&current==='codigos' || (!nav.includes(current)&&!['codigos','usuarios','organizar','configuracion'].includes(current)&&id==='herramientas');
      return `${heading?'<small>'+heading+'</small>':''}<button title="${r.title}" aria-label="${r.title}" class="${active?'current ':''}${['panel','alertas','cola'].includes(id)?'mobile':''}" data-action="go:${id}">${icon(r.ico)}<span>${r.title}</span></button>`;
    }).join('');
    const html=route.draw();
    $('#page').innerHTML=Taller.guide?Taller.guide(route,html):html;
    if($('#settings'))$('#settings').className=['configuracion','usuarios','organizar'].includes(current)?'selected':'';
    document.title=route.title+' · Quirón 3D';
  }
  function go(id){
    if(!routes.has(id))return toast('Este módulo está desconectado.');
    close(); current=id;draw();window.scrollTo(0,0);
  }
  function confirmDemo(text){close();toast(text+' · Solo en esta prueba');}
  on('go',go);on('close',close);on('example',()=>confirmDemo('Vista previa actualizada'));
  document.addEventListener('click',event=>{
    const control=event.target.closest('[data-action]');
    if(!control)return;
    const [name,...args]=control.dataset.action.split(':');
    if(actions.has(name))actions.get(name)(...args);
    else toast('Herramienta desconectada.');
  });
  window.addEventListener('DOMContentLoaded',()=>{
    if(!document.documentElement.dataset.monitor)add('herramientas','Herramientas','gear','',directory);
    const root=document.documentElement;
    if(!root.dataset.monitor&&!session)$('.trial').textContent=demoAdmin?'Demo · Administración':'Demo · Operación';
    if(!root.dataset.monitor&&!session)window.addEventListener('hashchange',()=>{
      if((location.hash==='#demo-administracion')!==demoAdmin)location.reload();
    });
    root.classList.toggle('mini',pref('mini',innerWidth<=1140,[true,false]));
    root.classList.toggle('light',pref('light',false,[true,false]));
    $('#theme').innerHTML=icon('theme');$('#theme').onclick=()=>remember('light',root.classList.toggle('light'));
    $('#full').innerHTML=icon('full');$('#full').onclick=async()=>{
      try{if(document.fullscreenElement)await document.exitFullscreen();else await root.requestFullscreen();}
      catch{toast('Usá F11 para ver el panel en pantalla completa.');}
    };
    $('#collapse').innerHTML=icon('side')+'<span>Plegar menú</span>';
    $('#collapse').onclick=()=>remember('mini',root.classList.toggle('mini'));
    const deepLink=()=>({'#detallada':'panel','#cola':'cola','#flota':'flota','#filamento':'stock','#codigos':'codigos','#configuracion':'configuracion','#estadisticas':'informes','#sectores':'organizar','#biblioteca':'biblioteca'})[location.hash];
    if(!root.dataset.monitor)window.addEventListener('hashchange',()=>{if(deepLink())go(deepLink());});
    go(routes.has(deepLink())?deepLink():routes.has('panel')?'panel':routes.has('operaciones')?'operaciones':'herramientas');
  });
  return {session,pref,remember,filters,get current(){return current;},demoAdmin,$,add,on,btn,icon,symbol,row,title,modal,close,draw,go,field,cash,esc,toast,confirmDemo,routes};
})();
