'use strict';
(() => {
  const state=document.getElementById('state');
  if(!state)throw Error('Falta la sesión');
  const s=window.QuironSession=JSON.parse(state.textContent);state.remove();
  s.manage=['Administrador','Supervisor'].includes(s.role);
  async function api(route,body){
    const r=await fetch('/api/'+route,{method:body?'POST':'GET',cache:'no-store',signal:AbortSignal.timeout(12000),
      headers:{'X-Quiron':'taller','X-Cuenta':String(s.uid),'Content-Type':'application/json'},body:body?JSON.stringify(body):undefined});
    if(r.status===401){document.body.replaceChildren();location.replace('/');throw Error('Sesión cerrada.');}
    const result=await r.json();
    if(!r.ok)throw Object.assign(Error(result.error),{status:r.status});
    return result;
  }
  s.api=api;
  let saving=false,reading=false,offline=false,prefs=Promise.resolve();
  s.remember=(key,value)=>{prefs=prefs.then(()=>api('preference',{key,value})).catch(()=>Taller.toast('No se pudo guardar la preferencia.'));};
  window.addEventListener('pageshow',e=>{if(e.persisted)location.reload();});
  window.addEventListener('DOMContentLoaded',()=>{
    const {on,go,draw,close,toast,$,produccion:p,flota}=Taller;
    const status=()=>{$('.trial').textContent=offline?'Sin conexión · Revisar':s.role+' · Piloto en red';};
    status();
    const error=msg=>{
      if(!$('#sheet').open)return toast(msg);
      let feedback=$('#sharedError');
      if(!feedback){feedback=document.createElement('p');feedback.id='sharedError';feedback.className='form-error';feedback.role='alert';$('#sheet').append(feedback);}
      feedback.textContent=msg;feedback.scrollIntoView({block:'nearest'});
    };
    function sync(next){
      if(next.uid!==s.uid||s.role!==next.role)return location.reload();
      if(next.version<s.version)return;
      const f=next.factory;
      if(p&&f){
        for(const k of ['machines','jobs','spools','movements','history']){
          p[k].length=0;for(const item of f[k])p[k].push(item);
        }
        p.catalog=f.catalog;Taller.organizar.replace(f);
        flota.notifyAlerts();
      }
      Object.assign(s,{version:next.version,company:next.company,connection:next.connection,orders:next.orders});
      Taller.brand();
    }
    async function poll(){
      if(reading||saving)return;
      reading=true;
      try{
        const {version}=await api('version');
        if(offline){offline=false;status();flota?.notifyAlerts();}
        if(version>s.version&&!saving&&!$('#sheet').open&&!document.activeElement?.matches('input,textarea,select')){
          const next=await api('state');
          if(!saving&&!$('#sheet').open&&next.version>s.version){sync(next);draw();}
        }
      }catch{offline=true;status();flota?.notifyAlerts(false);}
      finally{reading=false;}
    }
    setInterval(poll,3500);
    document.addEventListener('visibilitychange',()=>{if(!document.hidden)poll();});
    s.command=async(action,dest)=>{
      if(saving)return;
      saving=true;
      try{
        const next=await api('action',{version:s.version,request:crypto.randomUUID(),action});
        sync(next);
        if(dest==='cola')p?.resetQueue?.(action.type==='start'||action.type==='saveJob'&&action.n?'active':action.type==='finish'&&action.failed?'retry':'waiting');
        close();if(dest)go(dest);else draw();toast('Guardado en el servidor');return true;
      }catch(e){
        if(e.status===409){
          close();try{sync(await api('state'));draw();}catch{offline=true;status();}
          toast(e.message);
        }else error(e.status?e.message:'Sin confirmación. Revisá el estado antes de volver a intentar.');
      }finally{saving=false;}
    };
    on('logout',async()=>{
      try{await api('logout',{});document.body.replaceChildren();location.replace('/');}
      catch{toast('No se confirmó el cierre. Volvé a intentarlo.');}
    });
    if(s.orders)commercial();
    if(!p)return;
    const v=id=>$('#'+id).value.trim(),num=id=>Number(v(id)),decimal=id=>Number(v(id).replace(',','.'));
    const handlers={
      start:(id,n)=>({id:+id,n:+n,sector:v('destination')}),
      destination:id=>({id:+id,sector:v('destination')}),
      saveJob:()=>({part:v('part'),qty:num('qty'),material:v('material'),unit:num('unit'),minutes:num('duration'),nozzle:decimal('nozzle'),sector:v('dest'),size:num('size')}),
      up:id=>({id:+id}),retry:id=>({id:+id}),telemetry:(id,event)=>({id:+id,event}),
      finish:id=>({id:+id,failed:!!$('#outcome').selectedIndex,reason:v('cause'),used:num('used'),minutes:num('duration'),pause:num('pauseMin')}),
      changeLot:id=>({id,delta:num('grams')*($('#choice').selectedIndex?-1:1)}),
      createRoll:()=>({material:v('material'),g:num('grams')}),
      saveTray:slot=>({id:v('roll'),n:p.selected(),slot:+slot}),
      routeJobs:()=>({sector:v('choice')}),
      saveZone:i=>({index:i==='new'?-1:+i,name:v('zoneName'),tone:$('input[name=tone]:checked').value,glyph:$('input[name=glyph]:checked').value}),
      dropZone:i=>({index:+i,to:v('transfer')}),
      saveDevice:n=>({n:+n,name:v('deviceName'),asset:v('deviceNumber'),model:v('deviceModel'),zone:v('deviceZone'),nozzleMm:decimal('deviceNozzle'),bedMm:num('deviceBed')}),
      dropDevice:n=>({n:+n})
    };
    for(const [type,collect] of Object.entries(handlers))on(type,(...args)=>{
      if($('#sheet').open&&![...document.querySelectorAll('#sheet input')].every(x=>x.reportValidity()))return;
      return s.command({type,...collect(...args)},['saveJob','start','finish','retry','routeJobs'].includes(type)?'cola':null);
    });
    on('switch',n=>{const m=p.machine(+n);if(m?.state==='ready'){p.resetQueue?.('waiting',m.zone);return go('cola');}return s.command({type:'switch',n:+n});});
  });

  function commercial(){
    const {add,on,modal,title,esc,btn,row,$,close,toast,draw,cash}=Taller;
    let records=[],loading=false,loaded=false;
    const account=id=>records.find(r=>r.job===id);
    async function refresh(){
      if(loading)return;
      loading=true;
      try{records=await api('business');loaded=true;if(Taller.current==='operaciones')draw();}
      catch(e){toast(e.message);}finally{loading=false;}
    }
    add('operaciones','Gestión comercial','bill','',()=>{
      if(!loaded)refresh();
      return title('Gestión comercial','Cotizaciones, comprobantes externos y cobros de prueba · Sin emisión fiscal',btn('Actualizar','refreshBusiness','secondary','sync'))+
      '<div class="panel">'+s.orders.map(q=>{
        const a=account(q.id);
        return row('bill','P-'+q.id+' · '+esc(q.part),a?esc(a.company)+' · Cotizado '+cash(a.quote/100)+' · Cobrado '+cash(a.received/100)+' · Saldo '+cash((a.quote-a.received)/100):'Sin cotización',
          btn('Abrir','business:'+q.id));
      }).join('')+'</div>';
    });
    on('refreshBusiness',refresh);
    function input(id,label,value='',money=false){
      return `<label class="field">${label}<input id="${id}" maxlength="80" value="${esc(value)}" ${money?'type="number" min="0" step="0.01" required':''}></label>`;
    }
    on('business',id=>{
      if(!loaded)return toast('Actualizá los datos primero.');
      const a=account(+id)||{quote:0,received:0,version:0};
      modal('Pedido P-'+id,input('client','Empresa',a.company)+input('quote','Importe cotizado ($)',a.quote/100,true)+input('invoice','Referencia de factura',a.invoice)+input('received','Total acreditado ($)',a.received/100,true)+
        '<p>Ingresá el acumulado acreditado. Los cheques pendientes quedan fuera de este total.</p><p id="moneyError" class="form-error" role="alert"></p>'+btn('Guardar','saveBusiness:'+id+':'+a.version,'primary'));
    });
    on('saveBusiness',async(id,version)=>{
      if(![...document.querySelectorAll('#sheet input')].every(x=>x.reportValidity()))return;
      try{
        records=await api('business',{job:+id,version:+version,company:$('#client').value,invoice:$('#invoice').value,quote:Math.round(Number($('#quote').value)*100),received:Math.round(Number($('#received').value)*100)});
        close();draw();toast('Registro guardado');
      }catch(e){if(e.status===409){close();await refresh();toast(e.message);}else $('#moneyError').textContent=e.message;}
    });
  }
})();
