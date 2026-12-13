'use strict';
const get=id=>document.getElementById(id);
const create=(tag,text,cls)=>{const n=document.createElement(tag);n.textContent=text;if(cls)n.className=cls;return n;};
let data={machines:[],events:[],demo:true},view='all',message='',pending=false;
const sample=new URLSearchParams(location.search).has('ejemplo');
function category(m){
  if(!m.online||m.problem||['Fallida','En pausa','Sin datos'].includes(m.state)) return 'attention';
  return m.state==='Imprimiendo'?'active':'other';
}
function showMachine(machine){
  const detail=get('liveDetail');
  detail.dataset.id=machine.id;
  get('machineTitle').textContent=machine.name;
  get('liveStatus').textContent=[machine.state,machine.job].filter(Boolean).join(' · ');
  get('liveCamera').replaceChildren();
  detail.showModal();
  window.CamaraGranja?.mount(get('liveCamera'),machine,data.demo);
}
function render(){
  const detail=get('liveDetail');
  if(detail?.open){
    const machine=data.machines.find(m=>m.id===detail.dataset.id);
    if(!machine?.online)window.CamaraGranja?.stop();
    get('liveStatus').textContent=machine?[machine.state,machine.job].filter(Boolean).join(' · '):'Sin conexión';
  }
  const search=get('search').value.toLocaleLowerCase('es').trim();
  const shown=data.machines.filter(m=>(view==='all'||category(m)===view)&&(m.name+' '+(m.job||'')).toLocaleLowerCase('es').includes(search));
  const oldOpen=new Set([...get('cards').querySelectorAll('details[open]')].map(el=>el.dataset.id));
  const cards=get('cards');cards.replaceChildren();
  for(const m of shown){
    const card=create('article','');card.dataset.tone=category(m);
    card.append(create('h3',m.name),create('div',(category(m)==='attention'?'⚠ ':'')+m.state,'state'));
    if(m.readOnly&&!data.demo)card.append(create('small','Bambuddy · Solo lectura'));
    if(m.doorOpen)card.append(create('p','Puerta abierta'));
    if(m.expectedTray)card.append(create('strong','Revisá el filamento · '+m.expectedTray));
    if(m.problem)card.append(create('p',m.problem));
    if(m.job)card.append(create('p',m.job));
    if(m.online && Number.isFinite(m.progress)){
      card.append(create('div',m.progress+' %','metric'));
      const bar=document.createElement('progress');bar.max=100;bar.value=m.progress;bar.setAttribute('aria-label','Avance de '+m.name);card.append(bar);
    }
    if(Number.isFinite(m.eta))card.append(create('span',m.eta+' min restantes','meta'));
    const d=document.createElement('details');d.dataset.id=m.id;d.open=oldOpen.has(m.id);
    d.append(create('summary','Temperaturas y controles'));
    for(const [label,key,unit] of [['Boquilla','nozzle',' °C'],['Objetivo de boquilla','nozzleTarget',' °C'],['Cama','bed',' °C'],['Objetivo de cama','bedTarget',' °C'],['Recinto','chamber',' °C'],['Ventilador','fan',' %'],['Wi-Fi','wifi',' dBm'],['Capa','layer',''],['Total de capas','layers','']]){
      if(Number.isFinite(m[key])) d.append(create('p',label+' · '+m[key]+unit,'meta'));
    }
    if(m.wired)d.append(create('p','Conexión por cable','meta'));
    if(m.chamberLight!=null)d.append(create('p','Luz del recinto · '+(m.chamberLight?'Encendida':'Apagada'),'meta'));
    if(m.activeTray)d.append(create('strong','Selección actual · '+m.activeTray));
    if(m.previousTray)d.append(create('p','Antes de la pausa · '+m.previousTray,'meta'));
    for(const s of m.external||[]){
      d.append(create('p',s.name+' · '+(s.material||'Sin identificar')+(s.remain!=null?' · '+s.remain+' %':''),'meta'));
    }
    for(const unit of m.ams||[]){
      const climate=[unit.name];
      if(unit.temp!=null)climate.push(unit.temp+' °C');
      if(unit.humidity!=null)climate.push(unit.humidity+' % HR');
      else if(unit.level!=null)climate.push('Humedad nivel '+unit.level);
      d.append(create('strong',climate.join(' · ')));
      for(const s of unit.slots){
        const row=create('p','Ranura '+s.slot+' · '+(s.material||'Sin identificar')+(s.remain!=null?' · '+s.remain+' %':''),'meta');
        if(s.color){row.style.borderLeft='6px solid '+s.color;row.style.paddingLeft='8px';}
        d.append(row);
      }
    }
    d.append(create('p',m.seen?'Último dato · '+new Date(m.seen).toLocaleTimeString('es-AR'):'Sin lectura registrada','meta'));
    if(!data.demo && !m.readOnly && m.online && ['Imprimiendo','En pausa'].includes(m.state)){
      const pause=m.state==='Imprimiendo',button=create('button',pause?'Pausar impresión':'Reanudar impresión');button.disabled=pending;
      button.onclick=async()=>{
        if(pending||!confirm(button.textContent+' en '+m.name+'?'))return;
        pending=true;button.disabled=true;
        try{const r=await fetch('/api/accion/'+(pause?'pause':'resume')+'/'+encodeURIComponent(m.id),{method:'POST',headers:{'X-Quiron-Action':'operario'}});message=await r.text();}
        catch{message='No se pudo confirmar el envío.';}finally{pending=false;await refresh();}
      };d.append(button);
    }
    if(window.CamaraGranja && get('liveDetail')){
      const expand=create('button','Ampliar máquina');
      expand.onclick=()=>showMachine(m);
      card.append(expand);
    }
    card.append(d);cards.append(card);
  }
  if(!shown.length)cards.append(create('p','Sin máquinas para este filtro.'));
  const names=new Map(shown.map(m=>[m.id,m.name])),events=get('events');events.replaceChildren();
  for(const e of data.events.filter(e=>names.has(e.machine))){
    const item=create('li',new Date(e.at).toLocaleString('es-AR')+' · '+names.get(e.machine)+' · '+e.state+(e.job?' · '+e.job:''));
    if(e.attempt && ['Terminada','Fallida','Cancelada','Sin conexión'].includes(e.state)){
      const link=create('a','Guardar registro para el pedido');
      link.href='/api/intento/'+encodeURIComponent(e.attempt);link.style.color='#dfbfff';item.append(' · ',link);
    }
    events.append(item);
  }
  if(!events.childElementCount)events.append(create('li','Sin cambios registrados.'));
}
async function refresh(){
  try{
    if(!sample){
      const r=await fetch('/api/estado',{cache:'no-store'});if(!r.ok)throw Error();data=await r.json();
      if(!Array.isArray(data.machines)||!Array.isArray(data.events))throw Error();
    }
    get('connection').textContent=(data.demo?'Vista de prueba · datos de ejemplo':'Conector local · '+data.machines.filter(m=>m.online).length+' de '+data.machines.length+' con datos')+(message?' · '+message:'');
  }catch{data={machines:[],events:[],demo:true};get('connection').textContent='Conector sin respuesta. Abrí el monitor desde la computadora del taller.';}
  render();
}
if(sample){
  const now=Date.now();
  data={demo:true,machines:[
    {id:'a',name:'Banco 01',online:true,state:'Imprimiendo',job:'Soporte P-104',progress:43,eta:37,nozzle:215,bed:60,seen:now},
    {id:'b',name:'Banco 02',online:true,state:'En pausa',job:'Carcasa P-105',progress:71,seen:now},
    {id:'c',name:'Banco 03',online:false,state:'Sin conexión'}],
    events:[{machine:'b',state:'En pausa',job:'Carcasa P-105',at:now-90000},{machine:'a',state:'Imprimiendo',job:'Soporte P-104',at:now-1500000}]};
}
for(const b of document.querySelectorAll('[data-view]'))b.onclick=()=>{view=b.dataset.view;for(const el of document.querySelectorAll('[data-view]'))el.setAttribute('aria-pressed',String(el===b));render();};
get('search').oninput=render;
get('screen').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();}catch{get('connection').textContent='Pantalla completa no disponible en este navegador.';}};
refresh().finally(()=>{if(!sample){const poll=async()=>{await refresh();setTimeout(poll,5000);};setTimeout(poll,5000);}});
