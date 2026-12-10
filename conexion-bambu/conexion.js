'use strict';
const $=s=>document.querySelector(s);
const token=location.hash.slice(1);
const local=location.origin==='http://127.0.0.1:8765';
const origin='http://127.0.0.1:8765';
const phases={IDLE:'Disponible',INIT:'Preparando',PREPARE:'Preparando',RUNNING:'Imprimiendo',PAUSE:'En pausa',FINISH:'Impresión terminada',FAILED:'Impresión fallida',SLICING:'Preparando'};
const valid=/^[A-Za-z0-9_-]{43}$/.test(token);
let last=null;
function show(data){
  const p=data.report;
  const current=data.link==='live'&&p&&data.secondsAgo<35;
  $('#phase').textContent=current?(phases[p.phase]||'Estado no informado'):data.link==='blocked'?'Conexión rechazada':data.link==='disconnected'?'Sin conexión':data.link==='live'?'Sin datos recientes':'Esperando la impresora';
  $('#connection').textContent=current?'Recibiendo datos reales de la impresora.':data.link==='live'?'No llegó un reporte nuevo. Estos son los últimos datos recibidos.':data.note;
  $('#last').textContent=p?'Último reporte recibido hace '+data.secondsAgo+' s.':'Todavía no se recibió un reporte de la impresora.';
  $('#reading').hidden=p?.percent==null;
  if(p?.percent!=null){
    const height=34*p.percent/100;
    $('#piece').setAttribute('height',String(height));$('#piece').setAttribute('y',String(88-height));
    $('#drawing').dataset.phase=!current?'stale':p.phase==='RUNNING'?'printing':p.phase==='FAILED'||p.error>0?'error':p.phase==='FINISH'?'finished':'paused';
    $('#percent').textContent=p.percent+'%';$('#progress').value=p.percent;
    $('#eta').textContent=!current?'Último avance recibido':p.phase==='RUNNING'&&p.minutes!=null?p.minutes+' min estimados':p.phase==='FINISH'?'Completada':'Avance informado por la impresora';
  }
  const fault=current&&(p.error>0||p.phase==='FAILED');
  $('#warning').hidden=!fault;
  if(fault){
    $('#warningTitle').textContent='Revisá la impresora';
    $('#warningDetail').textContent=p.error>0?'Código 0x'+p.error.toString(16).toUpperCase()+'. Confirmá la causa en la pantalla de la impresora.':'La impresora informó una falla. Revisá su pantalla.';
  }
}
async function poll(){
  try{
    const reply=await fetch(origin+'/api/estado',{headers:{Authorization:'Bearer '+token},cache:'no-store',credentials:'omit',signal:AbortSignal.timeout(5000)});
    if(!reply.ok)throw Error('sin acceso');
    last=await reply.json();show(last);
  }catch{
    show({link:'disconnected',note:local?'No responde el puente. Abrilo de nuevo desde la carpeta.':'No responde el puente local. Si el navegador bloqueó el acceso, usá el panel que abrió el puente.',report:last?.report,secondsAgo:last?.secondsAgo});
    if(last?.report)$('#last').textContent='Se muestra el último avance conocido; no es un dato en vivo.';
  }
  setTimeout(poll,1800);
}
if(valid){
  history.replaceState(null,'',location.pathname);
  $('#setup').hidden=true;$('#live').hidden=false;
  if(local){
    $('#online').href='https://cotizador.quiron3d.com/conexion-bambu/conexion.html#'+token;
    $('#online').target='_blank';$('#online').rel='noopener noreferrer';$('#online').hidden=false;
  }else{$('#tip').hidden=false;}
  poll();
} else if(local){
  $('#setup').hidden=true;$('#live').hidden=false;
  $('#connection').textContent='Abrí en el navegador el enlace que te mostró el puente al arrancar.';
}
