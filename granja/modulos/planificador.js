'use strict';
// Modelo de producción. No envía órdenes. Los identificadores de equipo y bobina
// se conservan en cada intento junto con los costos del momento.
function crearPlanificador({machines,spools,jobs,history=[],rate=1200}){
  const movements=[];
  const findJob=id=>jobs.find(q=>q.id===Number(id));
  const machine=id=>machines.find(m=>m.n===Number(id));
  const spool=id=>spools.find(s=>s.id===id);
  const grams=q=>q.qty*q.unit;
  const available=s=>s.g-(s.reserved||0);
  const active=q=>q.status==='active';
  const waiting=q=>q.status==='waiting';
  const explain=(q,m)=>{
    const loaded=spools.filter(s=>s.machine===m.n&&s.material===q.material);
    const best=loaded.sort((a,b)=>available(b)-available(a))[0];
    const issues=[];
    if(m.state!=='ready'||m.order)issues.push(({service:'En mantenimiento',off:'Sin conexión',warn:'En pausa',done:'Retirá la pieza',error:'Revisá el fallo'})[m.state]||'En uso');
    if(q.printer&&m.model!==q.printer)issues.push('Requiere '+q.printer);
    if(m.zone!==q.sector)issues.push('Otro sector');
    if(m.nozzleMm!==q.nozzle)issues.push('Boquilla de '+m.nozzleMm+' mm');
    if(m.bedMm<q.size)issues.push('Cama de '+m.bedMm+' mm');
    if(!best)issues.push('Cargá '+q.material);
    else if(available(best)<grams(q))issues.push('Faltan '+(grams(q)-available(best))+' g');
    return {m,spool:best,issues};
  };
  function candidates(q){
    return machines.map(m=>explain(q,m)).sort((a,b)=>
      Number(a.m.zone!==q.sector)-Number(b.m.zone!==q.sector)||
      Number(a.m.state!=='ready')-Number(b.m.state!=='ready')||
      a.issues.length-b.issues.length||Number(!a.spool)-Number(!b.spool)||a.m.n-b.m.n);
  }
  function start(id,n){
    const q=findJob(id),m=machine(n);
    if(!q||!waiting(q)||!m)throw Error('Este pedido ya no está pendiente.');
    const {issues,spool:s}=explain(q,m);
    if(issues.length)throw Error(issues.join(' · '));
    s.reserved=grams(q);
    Object.assign(q,{status:'active',machine:m.n,attempt:(q.attempt||0)+1,seq:0,spool:s.id,...(rate===null?{}:{price:s.cost,rate})});
    Object.assign(m,{order:q.id,state:'run',part:q.part,material:q.material,progress:0,eta:q.minutes,
      color:s.color,reason:''});
  }
  // Un corte de telemetría no confirma que la impresión haya fallado.
  function report(id,{machine:n,attempt,seq,event,progress}){
    const q=findJob(id),m=machine(n);
    if(!q||!active(q)||!m||m.order!==q.id||q.attempt!==attempt||
      !Number.isSafeInteger(seq)||seq<=q.seq)return false;
    if(event==='offline'){
      if(m.state!=='off')m.beforeLoss={state:m.state,reason:m.reason};
      m.state='off';m.reason='Sin señal · P-'+q.id+' pendiente de confirmar';
    }else if(event==='restore'&&m.state==='off'&&m.beforeLoss){
      Object.assign(m,m.beforeLoss);delete m.beforeLoss;
    }else if(event==='progress'&&m.state==='run'&&Number.isFinite(progress)&&progress>=m.progress&&progress<100){
      m.progress=progress;m.eta=Math.ceil(q.minutes*(1-progress/100));
    }else if(event==='filament'&&m.state==='run'){
      m.state='warn';m.reason='Filamento agotado';
    }else return false;
    q.seq=seq;
    (q.events??=[]).unshift({event,seq,attempt,at:Date.now(),machine:n,progress:m.progress});
    return true;
  }
  function finish(id,{used,minutes,pause,failed,reason}){
    const q=findJob(id);
    if(!q||!active(q))throw Error('El intento ya se cerró.');
    const s=spool(q.spool),m=machine(q.machine);
    if(m?.state==='off')throw Error('Restablecé la conexión y verificá el estado primero.');
    if(!s||!m||s.machine!==m.n||m.order!==q.id)throw Error('Revisá la máquina y la bobina del intento.');
    if(!Number.isInteger(used)||used<0||used>s.g||(!failed&&used===0))throw Error('Revisá el consumo. Quedan '+s.g+' g en la bobina.');
    if(![minutes,pause].every(t=>Number.isInteger(t)&&t>=0&&t<=100000))throw Error('Revisá los tiempos.');
    if(failed&&!reason)throw Error('Indicá la causa de la falla.');
    const log={id:q.id,qty:q.qty,attempt:q.attempt,part:q.part,machine:m.n,name:m.name,spool:s.id,material:s.material,used,minutes,pause,
      failed,reason:failed?reason:'',at:Date.now(),...(rate===null?{}:{sale:q.sale,materialCost:used*q.price/1000,timeCost:minutes*q.rate/60})};
    history.unshift(log);
    s.reserved=0;s.g-=used;
    movements.unshift({id:s.id,delta:-used,balance:s.g,at:log.at,kind:failed?'waste':'use',desc:'P-'+q.id+(failed?' · Fallo':' · Terminada')});
    m.state=failed?'error':'done';m.progress=failed?m.progress:100;m.reason=failed?reason:'';m.eta=null;
    delete m.order;
    q.status=failed?'retry':'done';
    return log;
  }
  function retry(id){
    const q=findJob(id);
    if(q?.status!=='retry')throw Error('El pedido ya está en cola o terminado.');
    q.status='waiting';delete q.machine;delete q.spool;
  }
  function move(id,delta,kind=delta>0?'in':'use',note=''){
    const s=spool(id);
    if(!s||!Number.isInteger(delta)||!delta||s.g+delta>100000||available(s)+delta<0)throw Error('Revisá los gramos disponibles y las reservas.');
    s.g+=delta;
    movements.unshift({id,delta,balance:s.g,kind,at:Date.now(),desc:({in:'Ingreso manual',waste:'Merma',adjust:'Ajuste de peso',use:'Consumo manual'})[kind]+(note?' · '+note:'')});
  }
  function load(id,n,slot){
    const m=machine(n),old=spools.find(s=>s.machine===n&&s.slot===slot),s=spool(id);
    if(!m||m.state!=='ready'||!Number.isInteger(slot)||slot<1||slot>4)throw Error('Elegí un equipo libre y una ranura válida.');
    if(m.order||old?.reserved)throw Error('Hay una reserva activa en esta impresora.');
    if(s?.diameter&&s.diameter!=='1.75')throw Error('El AMS de este piloto usa filamento de 1,75 mm.');
    if(id&&(!s||!s.g||s.reserved||s.machine&&(machine(s.machine)?.state!=='ready'||machine(s.machine)?.order)))throw Error('Esa bobina no está disponible.');
    if(old){old.machine=null;old.slot=null;}
    if(s){s.machine=n;s.slot=slot;}
  }
  function maintenance(n,start,note=''){
    const m=machine(n);
    if(!m||m.state!==(start?'ready':'service')||m.order||m.problem||spools.some(s=>s.machine===m.n&&s.reserved))
      throw Error('Revisá el estado de la máquina y las reservas antes de continuar.');
    if(start){
      if(typeof note!=='string'||!note.trim()||note.trim().length>100||/[<>\x00-\x1f]/.test(note))throw Error('Indicá un motivo válido de hasta 100 caracteres.');
      m.serviceNote=note.trim();
    }else delete m.serviceNote;
    m.state=start?'service':'ready';
  }
  return {maintenance,jobs,machines,spools,history,movements,findJob,machine,spool,grams,available,active,waiting,explain,candidates,start,report,finish,retry,move,load};
}
if(typeof module!=='undefined')module.exports=crearPlanificador;
