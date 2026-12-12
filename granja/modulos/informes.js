(() => {
  const {produccion:model,add,on,title,btn,modal,cash,esc,row,draw}=Taller;
  if(!model)return;
  const admin=Taller.demoAdmin;
  const {history,findJob}=model;
  const sum=(logs,key)=>logs.reduce((total,l)=>total+l[key],0);
  const total=logs=>sum(logs,'materialCost')+sum(logs,'timeCost');
  const failures=logs=>logs.filter(l=>l.failed);
  const {metricas,icon}=Taller;
  if(!metricas)return;
  let grouping=Taller.pref('group','machine',['machine','pedido']),period=7,zone='all',device=0,limit=10,sort=Taller.pref('sort','id',['id','failed','ok','minutes','lost','waste']);
  const nf=new Intl.NumberFormat('es-AR',{maximumFractionDigits:1});
  const num=n=>nf.format(n);
  const hours=n=>n==null||n<0?'—':num(n/60)+' h';
  const pct=n=>n==null?'—':num(n)+' %';
  const weight=n=>n>=1000?num(n/1000)+' kg':n+' g';
  const date=n=>new Date(n).toLocaleDateString('es-AR',{day:'2-digit',month:'2-digit'});
  const select=()=>metricas.select(period,zone,device);
  const zones=model.sectors;
  const option=(key,label,value)=>`<option value="${key}" ${value===key?'selected':''}>${esc(label)}</option>`;
  const dd=(key,label,options)=>`<select id="${key}" aria-label="${label}">${options}</select>`;
  function controls(){
    return '<div class="report-controls">'+dd('reportZone','Sector',option('all','Toda la granja',zone)+zones.map(z=>option(z,z,zone)).join(''))+
      dd('reportMachine','Impresora',option(0,'Todas las máquinas',device)+model.machines.filter(m=>zone==='all'||m.zone===zone).map(m=>option(m.n,m.name,device)).join(''))+
      '<div class="segment">'+[1,7,30].map(d=>btn(d===1?'Hoy':d+' días','period:'+d,d===period?'selected':'')).join('')+'</div></div>';
  }
  const stat=(label,value,hint,ico,tone)=>`<div class="panel metric"><div>${Taller.symbol(ico,tone)}${label}</div><b>${value}</b><p>${hint}</p></div>`;
  const detail=(label,value)=>`<div class="between"><span>${label}</span><b>${value}</b></div>`;
  const bars=(list,max)=>list.map(([name,n,tone,extra])=>`<div class="meter">${detail(esc(name),extra||num(n))}<div><i style="width:${100*n/(max||1)}%;background:var(--${tone})"></i></div></div>`).join('');
  function chart(series){
    const peak=Math.max(1,...series.map(d=>d.ok+d.failed));
    return `<section class="panel production-plot"><div class="between"><h2>Piezas por día</h2><small><i></i>Completadas <i></i>Fallidas</small></div>
      <div class="day-bars">${series.map((d,i)=>{
        const label=date(d.date)+' · '+num(d.ok)+' completadas · '+num(d.failed)+' fallidas';
        return `<button aria-label="${label}" title="${label}" data-action="reportDay:${i}">
          <span>${series.length<10?num(d.ok+d.failed):''}</span>
          <i style="height:${d.failed/peak*106}px"></i><i style="height:${d.ok/peak*106}px"></i>
          <small>${series.length<10?date(d.date):i%5===0||i===29?date(d.date).slice(0,2):''}</small></button>`;
      }).join('')}</div></section>`;
  }
  const group=(rows,fn)=>{
    const groups=new Map();
    for(const l of rows){const key=fn(l);if(!groups.has(key))groups.set(key,[]);groups.get(key).push(l);}
    return [...groups];
  };
  function breakdown(data){
    const s=data.totals,err=failures(data.rows);
    const reasons=group(err,l=>l.reason).sort((a,b)=>b[1].length-a[1].length);
    const materials=group(data.rows,l=>l.material).sort((a,b)=>sum(b[1],'used')-sum(a[1],'used'));
    return `<div class="more-stats">
      <section class="panel"><h3>Resultados de impresión</h3>
      ${detail('Intentos cerrados',num(s.count))}${detail('Intentos fallidos',num(s.faults))}${detail('Reimpresiones',num(s.repeat))}
      ${detail('Duración media',s.count?num(s.minutes/s.count)+' min':'—')}${detail('Piezas buenas por hora',s.minutes?num(s.ok*60/s.minutes):'—')}
      ${admin?detail('Costo de impresión',cash(total(data.rows)))+detail('Costo de fallos',cash(total(err))):''}</section>
      <section class="panel"><h3>Causas de fallos · intentos</h3>${bars(reasons.map(([key,r])=>[key,r.length,'warn']),s.faults)||'<p>Sin fallos en el período</p>'}</section>
      <section class="panel"><h3>Filamento utilizado</h3>${bars(materials.map(([key,r])=>[key,sum(r,'used'),'blue',weight(sum(r,'used'))]),s.used)||'<p>Sin consumo registrado</p>'}
      ${detail('Perdido en fallos',weight(s.waste))}</section></div>`;
  }
  function table(data){
    const byMachine=grouping==='machine',orders=byMachine?[]:group(data.rows,l=>l.id);
    const count=byMachine?data.fleet.length:orders.length;
    const ordered=data.fleet.slice().sort((a,b)=>sort==='id'?a.m.n-b.m.n:b[sort]-a[sort]);
    const cells=values=>values.map(v=>'<td>'+v+'</td>').join('');
    const content=byMachine?ordered.slice(0,limit).map(s=>'<tr>'+cells([
      btn(esc(s.m.name),'machineCosts:'+s.m.n,'plain'),esc(s.m.zone),num(s.ok),num(s.failed),pct(s.efficiency),hours(s.on),hours(s.minutes),hours(s.pause),hours(s.idle),hours(s.lost),weight(s.used),weight(s.waste)])+'</tr>').join(''):
      orders.slice(0,limit).map(([id,r])=>'<tr>'+cells([btn('P-'+id,'cost:'+id,'plain'),esc(r[0].part),date(r[0].at),esc(r[0].name),r.length,failures(r).length,hours(sum(r,'minutes')),weight(sum(r,'used'))])+'</tr>').join('');
    const headers=byMachine?['Impresora','Sector','Buenas','Fallidas','Éxito','Encendida','Impresión','Pausa','Libre','Sin señal','Usado','Perdido']:['Pedido','Pieza','Último cierre','Máquina','Intentos','Fallos','Impresión','Material'];
    return `<section class="panel metrics-table"><div class="between"><div class="segment">${btn('Máquinas · '+data.fleet.length,'group:machine',byMachine?'selected':'')}${btn('Pedidos','group:pedido',byMachine?'':'selected')}</div>
      ${byMachine?dd('reportSort','Ordenar por',[['id','Número de máquina'],['failed','Más piezas fallidas'],['ok','Más completadas'],['minutes','Más horas de impresión'],['lost','Más tiempo sin señal'],['waste','Más desperdicio']].map(([k,l])=>option(k,l,sort)).join('')):'<small>'+num(count)+' pedidos</small>'}</div>
      <div class="scroll-table"><table><thead><tr>${headers.map(h=>'<th>'+h+'</th>').join('')}</tr></thead><tbody>${content}</tbody></table></div>
      ${!count?'<p>Sin intentos en este período.</p>':count>limit?btn('Mostrar más · '+limit+' de '+num(count),'moreReports','secondary'):''}</section>`;
  }
  add('informes','Estadísticas','report','',()=>{
    if(!zones.includes(zone))zone='all';
    if(!model.machines.some(m=>m.n===device&&(zone==='all'||m.zone===zone)))device=0;
    const data=select(),s=data.totals;
    const times=[['Imprimiendo',s.minutes,'mint'],['En pausa',s.pause,'warn'],['Libre',s.idle,'blue'],['Apagada',s.off,'accent'],['Sin señal',s.lost,'red']];
    return '<div class="report">'+title('Estadísticas',data.fleet.length+' de '+model.machines.length+' impresoras · '+date(data.series[0].date)+' al '+date(data.series.at(-1).date)+' · Datos simulados',controls())+
      Taller.filters([zone==='all'?'':zone,device&&model.machine(device)?.name,period===7?'':period===1?'Hoy':'30 días'],'clearStats')+
      '<div class="stats">'+stat('Completadas',num(s.ok),pct(s.efficiency)+' de éxito en piezas','check','mint')+
      stat('Piezas fallidas',num(s.failed),num(s.faults)+' intentos fallidos','alert','red')+
      stat('Tiempo encendida',hours(s.on),hours(s.minutes)+' de impresión','printer','blue')+
      stat('Material',weight(s.used),weight(s.waste)+' en fallos','roll','accent')+'</div>'+
      '<div class="chart-pair">'+chart(data.series)+'<section class="panel"><div class="between"><h2>Tiempo de máquina</h2><small>'+pct(s.util)+' en uso</small></div>'+
      (s.util===null?'<p>Sin base horaria suficiente para calcular la utilización.</p>':'<div class="time-band">'+times.map(([k,n,tone])=>'<i style="background:var(--'+tone+');flex:'+n+'"></i>').join('')+'</div>')+
      '<div class="time-values">'+times.map(([k,n,tone])=>detail('<i style="background:var(--'+tone+')"></i>'+k,hours(n))).join('')+'</div></section></div>'+
      table(data)+breakdown(data)+
      '<div class="report-foot"><p>Se suman horas de todas las máquinas. Encendida incluye impresión, pausa y tiempo libre. Sin señal queda sin clasificar. Cada intento cerrado cuenta todas las unidades de la tanda como buenas o fallidas. Los reintentos se cuentan por separado. El día de hoy es parcial.</p>'+btn('Exportar CSV','reportCsv','secondary','report')+'</div></div>';
  });
  on('clearStats',()=>{zone='all';device=0;period=7;limit=10;draw();});
  on('period',d=>{period=+d;limit=10;draw();});
  on('moreReports',()=>{limit+=grouping==='machine'?70:50;draw();});
  document.addEventListener('change',e=>{
    const {id,value}=e.target;
    if(id==='reportZone'){zone=value;device=0;}
    else if(id==='reportMachine')device=+value;
    else if(id==='reportSort'){sort=value;Taller.remember('sort',value);}
    else return;
    limit=10;draw();
  });
  on('reportDay',i=>{
    const d=select().series[i];if(!d)return;
    modal('Producción · '+date(d.date),row('check',num(d.ok)+' completadas',num(d.failed)+' fallidas · '+num(d.count)+' intentos')+
      row('printer',hours(d.minutes)+' de impresión',hours(d.pause)+' en pausa · '+hours(d.lost)+' sin señal')+
      row('roll',weight(d.used)+' utilizados',weight(d.waste)+' en fallos'));
  });
  on('reportCsv',()=>{
    const {fleet}=select();
    const data=[['Desde','Hasta','Máquina','Sector','Completadas','Fallidas','Intentos','Fallos','Reimpresiones','Encendida min','Impresión min','Pausa min','Libre min','Apagada min','Sin señal min','Material g','Perdido g'],
      ...fleet.map(s=>[date(metricas.day(period-1)),date(metricas.day(0)),s.m.name,s.m.zone,s.ok,s.failed,s.count,s.faults,s.repeat,s.on,s.minutes,s.pause,s.idle<0?'':s.idle,s.off,s.lost,s.used,s.waste])];
    const a=document.createElement('a');
    a.href=URL.createObjectURL(new Blob(['\uFEFF'+data.map(r=>r.join(';')).join('\r\n')],{type:'text/csv;charset=utf-8'}));
    a.download='granja-simulada-'+period+'d.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
  });
  function details(logs,byJob){
    if(!logs.length)return modal('Sin intentos','<p>No hay trabajos cerrados en el período.</p>');
    const first=logs[0],q=findJob(first.id);
    const summary=logs.slice(0,30).map(l=>row(l.failed?'alert':'check',esc('P-'+l.id+' · '+l.name+' · '+(l.failed?l.reason:'Terminada')),
      esc(date(l.at)+' · '+l.qty+' u. · '+l.spool+' · '+l.material+' · '+l.used+' g · '+l.minutes+' min + '+l.pause+' min en pausa'+(admin?' · '+cash(total([l])):'')), '',l.failed?'red':'mint')).join('');
    modal(byJob?'Pedido P-'+first.id:esc(first.name),(byJob?'':btn('Ver máquina','machine:'+first.machine,'secondary','printer'))+'<p>'+logs.length+' intentos'+(logs.length>30?' · Últimos 30 en pantalla':'')+'</p>'+summary+
      (admin?row('roll','Material · '+cash(sum(logs,'materialCost')),'Incluye el consumo de los fallos')+
      row('gear','Máquina · '+cash(sum(logs,'timeCost')),'Tarifa simulada de $ 1.200 por hora de impresión')+
      row('report','Costo acumulado · '+cash(total(logs)),'Costo de fallos incluido · '+cash(total(failures(logs))))+
      (byJob&&first.sale!=null?row('box','Saldo parcial · '+cash(first.sale-total(logs)),'Precio acordado '+cash(first.sale)+' menos material y máquina. Excluye otros gastos.'):''):'')+
      (byJob&&q?.status==='retry'?btn('Reimprimir','retry:'+first.id,'primary','sync'):''));
  }
  on('group',value=>{grouping=value;Taller.remember('group',value);limit=10;draw();});
  on('cost',id=>details(history.filter(l=>l.id===+id),true));
  on('machineCosts',id=>details(select().rows.filter(l=>l.machine===+id),false));
})();
