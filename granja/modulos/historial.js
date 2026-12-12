(() => {
  const model=Taller.produccion;
  if(!model)return;
  // Jornadas ficticias. La fecha del cierre determina el período del intento.
  const midnight=date=>{const x=new Date(date);x.setHours(0,0,0,0);return +x;};
  const now=Date.now(),today=midnight(now);
  function day(n){
    const x=new Date(today);x.setDate(x.getDate()-n);return +x;
  }
  let seed=41026,id=10000;
  const random=n=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return Math.floor(n*seed/4294967296);};
  const parts=['Soporte angular','Carcasa de sensor','Guía de cable','Base hexagonal','Cubierta de motor','Perilla de ajuste','Clip de fijación','Adaptador de tubo'];
  const materials=['PLA negro','PETG naranja','PLA menta','PETG azul'];
  const causes=['Pieza despegada','Atasco','Filamento agotado','Falla de energía','Primera capa','Error de preparación'];
  const days=[],logs=[];
  for(let d=Taller.session?-1:29;d>=0;d--){
    const date=day(d),elapsed=Math.floor(((d?day(d-1):now)-date)/60000);
    for(const m of model.machines){
      const lost=Math.min(elapsed,random(7)===0?random(68)+1:0);
      const off=Math.min(elapsed-lost,random(6)===0?random(420):random(35));
      const budget=elapsed-lost-off;
      days.push({date,machine:m.n,elapsed,off,lost});
      let t=0,reprint=null;
      const limit=budget*(0.48+random(48)/100);
      while(t+30<limit){
        const minutes=Math.min(Math.floor(limit-t),40+random(212)),pause=random(4)?0:random(24)+1;
        if(t+minutes+pause>budget)break;
        t+=minutes+pause;
        const job=reprint||{id:++id,qty:1+random(6),part:parts[random(parts.length)],material:materials[random(materials.length)],attempt:1};
        const failed=random(100)<(m.n%13===0?21:4+m.n%7);
        const used=Math.ceil(minutes*(0.2+random(36)/100));
        logs.push({...job,at:date+t*60000-1,machine:m.n,name:m.name,minutes,pause,used,failed,
          reason:failed?causes[random(causes.length)]:'',spool:'D-'+m.n+'-'+(30-d),
          ...(Taller.demoAdmin?{materialCost:used*(job.material.startsWith('PLA')?18.9:21.6),timeCost:minutes*20}:{})});
        reprint=failed?{...job,attempt:job.attempt+1}:null;
        t+=6+random(36);
      }
    }
  }
  logs.sort((a,b)=>b.at-a.at);
  model.history.push(...logs);
  const sum=(rows,key)=>rows.reduce((a,b)=>a+b[key],0);
  function summary(rows,calendar){
    const errors=rows.filter(r=>r.failed),minutes=sum(rows,'minutes'),pause=sum(rows,'pause');
    const elapsed=sum(calendar,'elapsed'),lost=sum(calendar,'lost'),off=sum(calendar,'off');
    const on=elapsed-lost-off,failed=sum(errors,'qty'),ok=sum(rows,'qty')-failed;
    const idle=on-minutes-pause;
    return {count:rows.length,failed,ok,faults:errors.length,lost,off,on,idle,...(Taller.session?{lost:null,off:null,on:null,idle:null}:{}),minutes,pause,
      repeat:rows.filter(l=>l.attempt>1).length,used:sum(rows,'used'),waste:sum(errors,'used'),
      efficiency:ok+failed?100*ok/(ok+failed):null,util:on>0&&idle>=0?100*minutes/on:null};
  }
  function select(period,zone='all',machine=0){
    const devices=model.machines.filter(m=>(zone==='all'||m.zone===zone)&&(!machine||m.n===machine));
    const allowed=new Set(devices.map(m=>m.n)),start=day(period-1);
    const rows=model.history.filter(l=>allowed.has(l.machine)&&l.at>=start);
    const calendar=days.filter(d=>allowed.has(d.machine)&&d.date>=start);
    const fleet=devices.map(m=>{
      const group=rows.filter(l=>l.machine===m.n);
      return {m,rows:group,...summary(group,calendar.filter(d=>d.machine===m.n))};
    });
    const series=Array.from({length:period},(_,i)=>{
      const date=day(period-1-i),end=day(period-2-i);
      const subset=rows.filter(r=>r.at>=date&&r.at<end);
      return {date,...summary(subset,calendar.filter(x=>x.date===date))};
    });
    const totals=summary(rows,calendar);
    if(fleet.some(m=>m.idle<0))totals.util=totals.idle=null;
    return {rows,series,fleet,totals};
  }
  Taller.metricas={select,summary,day};
})();
