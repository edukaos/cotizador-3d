import {initial, receive, connection, scenario} from './telemetry.mjs';
const $=s=>document.querySelector(s);
const names={idle:'Disponible',printing:'Imprimiendo',finished:'Impresión terminada',error:'Requiere atención',paused:'En pausa',waiting:'Esperando datos',stale:'Sin datos recientes',offline:'Desconectada'};
const descriptions={normal:'Seguimiento hasta el final de la impresión.',alert:'Una impresora se queda sin filamento.',offline:'Una impresora deja de informar y luego vuelve.'};
let state, timer, step, now, history;
const limit=5, interval=6200;
function label(p){const c=connection(p,now);return c==='online'?p.state:c}
function node(tag,content){const e=document.createElement(tag); if(content!==undefined)e.textContent=content;return e}
function icon(path){
  const ns='http://www.w3.org/2000/svg';
  const svg=document.createElementNS(ns,'svg');svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('fill','none');svg.setAttribute('stroke','currentColor');svg.setAttribute('stroke-width','1.8');svg.setAttribute('stroke-linecap','round');svg.setAttribute('stroke-linejoin','round');svg.setAttribute('aria-hidden','true');
  const p=document.createElementNS(ns,'path');p.setAttribute('d',path);svg.append(p);return svg;
}
const art=`<svg viewBox="0 0 245 108" aria-hidden="true" fill="none">
  <path class="frame-shadow" d="M50 95H196M65 97l-15 7h146l-16-7"/>
  <path class="frame" d="M63 94V15h119v79M63 20h119M63 44h119M59 94h127"/>
  <path class="bed" d="M81 89h85l9 7H72z"/>
  <path class="ghost" d="M100 88V70h13V54h21v16h13v18z"/>
  <clipPath id="layers"><path d="M100 88V70h13V54h21v16h13v18z"/></clipPath>
  <g clip-path="url(#layers)" class="build"><g class="ink">
    <path fill="currentColor" d="M93 47h61v42H93z"/>
    <path stroke="#242042" stroke-opacity=".6" d="M94 57h61m-61 5h61m-61 5h61m-61 5h61m-61 5h61m-61 5h61m-61 5h61"/>
  </g></g>
  <g class="nozzle"><rect x="114" y="35" width="19" height="16" rx="4"/><path d="M120 51h7l-3.5 5z"/></g>
  <circle class="screen" cx="169" cy="71" r="4"/>
</svg>`;
function illustration(p,key,online){
  const wrap=node('div');wrap.className='printer-art';wrap.dataset.phase=key;
  wrap.innerHTML=art;
  // Unique clip path IDs so every card uses its own figure.
  const id='layers-'+p.id;
  wrap.querySelector('clipPath').id=id;wrap.querySelector('.build').setAttribute('clip-path','url(#'+id+')');
  wrap.style.setProperty('--reveal',(100-p.percent)+'%');
  const overlay=node('span',online?(key==='printing'?'Impresión en curso':key==='error'?'Impresión detenida':key==='finished'?'Pieza lista':'En espera'):key==='waiting'?'Esperando primer reporte':'Sin señal en vivo');
  overlay.className='art-tag';wrap.append(overlay);return wrap;
}
function warning(p,key){
  const isError=key==='error';
  const title=isError?(p.alert||'Revisá la impresora'):key==='offline'?'Impresora desconectada':'No llegan datos nuevos';
  const detail=isError?(p.alert==='Filamento agotado'?'Cargá filamento para reanudar desde la impresora.':'Revisá el aviso en la pantalla de la impresora.'):key==='offline'?'Se perdió la conexión. Mostramos el último avance recibido.':'La conexión todavía no se confirmó como perdida.';
  const box=node('div');box.className='notice';box.dataset.severity=isError?'error':'connection';
  const text=node('div');text.append(node('strong',title),node('p',detail));
  box.append(icon('M10.3 4.1a2 2 0 0 1 3.4 0l8 13.5a2 2 0 0 1-1.7 3H4a2 2 0 0 1-1.7-3z M12 9v4m0 3.5h.01'),text);
  return box;
}
function render(){
  const cards=Object.values(state).map(p=>{
    const key=label(p),online=connection(p,now)==='online',a=node('article');
    a.dataset.state=key;
    const title=node('div');title.className='machine-title';
    const model=node('div');const bank=node('div',p.area);bank.className='small bank';
    model.append(bank,node('h3',p.name));
    const status=node('span',names[key]);status.className='state';
    status.dataset.tone=['error','offline'].includes(key)?'bad':['stale','paused'].includes(key)?'warn':['printing','finished'].includes(key)?'good':'';
    title.append(model,status);a.append(title);
    if(['error','stale','offline'].includes(key))a.append(warning(p,key));
    a.append(illustration(p,key,online));
    if(p.seen&&p.state!=='idle'){
      const progress=node('div');progress.className='progress-block';
      const stats=node('div');stats.className='progress-stats';
      stats.append(node('strong',p.percent+'%'),node('span',!online?'Último avance recibido':p.state==='printing'&&p.minutes!=null?p.minutes+' min estimados':p.state==='finished'?'Completada':'Avance de impresión'));
      const bar=node('progress');bar.max=100;bar.value=p.percent;bar.setAttribute('aria-label','Avance de '+p.name);
      progress.append(stats,bar);a.append(progress);
    }
    if(p.job){
      const job=node('div');job.className='job';job.append(node('strong',p.job),node('div',p.match??'Sin ficha vinculada'));a.append(job);
    }
    if(key==='finished'&&p.match){a.append(node('p','Lista para control de calidad; no marca el pedido como entregado.'));a.lastChild.className='small'}
    return a;
  });
  $('#machines').replaceChildren(...cards);
  $('#log').replaceChildren(...(history.length?history:['Sin actividad todavía.']).map(x=>node('li',x)));
  const kind=$('input[name=scenario]:checked').value;
  $('#summary').textContent=step<0?descriptions[kind]:(step===limit?'Prueba terminada.':'Paso '+(step+1)+' de '+(limit+1)+' · '+descriptions[kind]);
  $('#run').disabled=!!timer; $('#next').disabled=!!timer||step>=limit;
}

function stop(){if(timer)clearInterval(timer);timer=null;}
function reset(){stop();step=-1;now=10000;state=initial();history=[];render()}
function advance(){
  if(step>=limit)return;
  const before=Object.fromEntries(Object.values(state).map(p=>[p.id,label(p)]));
  step++;now+=interval;
  for(const event of scenario($('input[name=scenario]:checked').value,step,now))state=receive(state,event);
  for(const p of Object.values(state)){
    const key=label(p), previous=before[p.id];
    if(previous!==key)history.unshift(p.name+': '+(['stale','offline'].includes(previous)&&connection(p,now)==='online'?'Reconectada · ':'')+names[key]+(key==='error'&&p.alert?' · '+p.alert:''));
  }
  if(step===limit)stop();render()
}
$('#run').addEventListener('click',()=>{reset();timer=setInterval(advance,1500);advance()});
$('#next').addEventListener('click',advance);$('#reset').addEventListener('click',reset);
document.querySelectorAll('input[name=scenario]').forEach(e=>e.addEventListener('change',reset));
reset();