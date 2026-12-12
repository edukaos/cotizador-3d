(() => {
  const {produccion:model,add,on,title,btn,row,modal,esc,cash,draw,close,toast,$,field}=Taller;
  if(!model||!Taller.demoAdmin)return;
  const {jobs,findJob}=model;
  const clients=new Map();
  const today=(days=0)=>{
    const d=new Date();d.setDate(d.getDate()+days);
    return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
  };
  const date=d=>d?d.split('-').reverse().join('/'):'Sin fecha';
  const input=(label,id,value='',type='text',extra='')=>`<label class="field">${label}<input id="${id}" type="${type}" value="${esc(value)}" ${extra}></label>`;
  const note=(label,id,value='')=>`<label class="field">${label}<textarea id="${id}" maxlength="1600" rows="5" required>${esc(value)}</textarea></label>`;
  const value=id=>$('#'+id).value.trim();
  const error='<p role="status" class="form-error"></p>';
  const reject=msg=>{$('.form-error').textContent=msg;};
  function valid(){return [...document.querySelectorAll('#sheet input,#sheet textarea')].every(x=>x.reportValidity());}
  function account(q){
    if(!clients.has(q.id))clients.set(q.id,{name:'',contact:'',email:'',phone:'',ref:'',due:'',follow:'',events:[],payments:[],delivered:0});
    return clients.get(q.id);
  }
  const example=account(jobs[0]);
  Object.assign(example,{name:'Industrias del Sur · Ejemplo',contact:'Compras',ref:'OC-310',email:'compras@example.com',due:today(3),follow:today(1)});
  example.payments.push({kind:'Cheque',ref:'CH-01',sum:15000,status:'Recibido',due:today(1)});
  example.events.push({at:today(),type:'Correo',body:'El cliente confirmó la orden de compra y pidió una entrega parcial.'},{at:today(),type:'Cheque recibido',body:'CH-01 · $ 15.000 · Pendiente de depósito.'});
  const amount=(a,status)=>a.payments.filter(p=>p.status===status).reduce((t,p)=>t+p.sum,0);
  const paid=a=>amount(a,'Acreditado'),pending=a=>amount(a,'Recibido')+amount(a,'Depositado');
  const outstanding=q=>Math.round(100*(q.sale-paid(account(q))-pending(account(q))))/100;
  const addEvent=(a,type,body)=>a.events.unshift({at:today(),type,body});
  const label=q=>'P-'+q.id+' · '+q.part;
  const sum=fn=>jobs.reduce((v,q)=>v+fn(q,account(q)),0);
  const status=q=>({waiting:'En cola',active:'En producción',retry:'Reimpresión pendiente',done:'Terminada'})[q.status];
  const cashText=n=>cash(n);
  function alerts(q,a){
    const notices=[];
    if(a.due&&a.due<=today()&&a.delivered<q.qty)notices.push(a.due===today()?'Entrega hoy':'Entrega vencida');
    if(a.follow&&a.follow<=today())notices.push('Contactar al cliente');
    if(a.payments.some(p=>p.status==='Recibido'&&p.due<=today()))notices.push('Depositar cheque');
    if(a.payments.some(p=>p.status==='Rechazado')&&outstanding(q)>0)notices.push('Revisar rechazo');
    if(q.status==='retry')notices.push('Revisar plazo por fallo');
    return notices;
  }
  function overview(){
    const metrics=[['Acordado',sum(q=>q.sale),'accent'],['Cheques recibidos',sum((q,a)=>amount(a,'Recibido')),'warn'],['En depósito',sum((q,a)=>amount(a,'Depositado')),'blue'],['Cobrado',sum((q,a)=>paid(a)),'mint']];
    return title('Empresas y cobros','Simulación de la sesión · Usá datos ficticios. No se envían correos ni se realizan operaciones bancarias.')+
      '<div class="stats financial">'+metrics.map(([txt,n,color])=>`<div class="stat"><span>${txt}</span><b style="color:var(--${color})">${cashText(n)}</b></div>`).join('')+'</div>'+
      '<div class="panel jobs"><h2>Pedidos y entregas</h2>'+jobs.map(q=>{
        const a=account(q),issues=alerts(q,a);
        return `<article class="job-row"><div><h3>${esc(a.name||'Empresa por asignar')}</h3><p>${esc(label(q))} · ${status(q)}</p>
          <p>${a.delivered}/${q.qty} entregadas · ${date(a.due)}</p></div><div><b>${cash(q.sale-paid(a))} por cobrar</b>
          <p>${cash(pending(a))} en cheques pendientes</p>${issues.length?'<span class="issue">'+issues.join(' · ')+'</span>':''}</div>
          <div class="job-actions">${btn('Abrir pedido','business:'+q.id,'secondary','arrow')}</div></article>`;
      }).join('')+'</div><p class="work-note">El saldo por cobrar incluye los cheques sin acreditar. El total cobrado suma solo importes confirmados.</p>';
  }
  add('empresas','Empresas y cobros','users','Catálogo y ventas',overview,'Registrá acuerdos, correos, llamadas, entregas y cheques por pedido.');
  Taller.comercial={account,paid,date,today,addEvent};
  function details(id){
    const q=findJob(id),a=account(q);
    const controls=btn('Comprobante','invoice:'+id,'secondary','bill')+btn('Editar datos','client:'+id,'secondary','users')+btn('Correo o llamada','communication:'+id,'secondary','phone')+
      btn('Registrar cobro','payment:'+id,'secondary','report')+btn('Entrega','delivery:'+id,'secondary','box');
    modal(esc(label(q)),`<div class="business"><h3>${esc(a.name||'Empresa por asignar')}</h3><p>${esc([a.ref,a.contact,a.email,a.phone].filter(Boolean).join(' · ')||'Agregá los datos del contacto.')}</p>
      <div class="job-actions">${controls}</div>
      <h3>Producción y entrega</h3><p>${status(q)} · Entregadas ${a.delivered} de ${q.qty} · Compromiso ${date(a.due)}</p>
      ${a.follow?'<p>Próximo contacto · '+date(a.follow)+'</p>':''}
      <h3>Cobros</h3><p>Acordado ${cash(q.sale)} · Cobrado ${cash(paid(a))} · Por cobrar ${cash(q.sale-paid(a))}</p>
      ${a.payments.map((p,i)=>row('report',esc(p.kind+' '+p.ref+' · '+cash(p.sum)),p.status+(p.kind==='Cheque'?' · Depósito previsto '+date(p.due):''),
        ['Recibido','Depositado'].includes(p.status)?btn('Actualizar','check:'+id+':'+i):'',p.status==='Rechazado'?'red':p.status==='Acreditado'?'mint':'warn')).join('')}
      <h3>Historial del pedido</h3>
      ${a.events.map(e=>`<div class="business-log"><b>${esc(e.type)} · ${date(e.at)}</b><p>${esc(e.body)}</p></div>`).join('')||'<p>Sin movimientos comerciales.</p>'}</div>`);
  }
  on('business',details);
  function saved(id){draw();details(id);$('#sheet').scrollTop=0;}
  const actions=(id,handler,txt)=>error+'<div class="job-actions">'+btn('Volver','business:'+id)+btn(txt,handler+':'+id,'primary')+'</div>';
  on('client',id=>{
    const a=account(findJob(id));
    modal('Empresa · P-'+id,'<p>Usá datos ficticios en esta demo.</p><div class="prod-grid">'+
      input('Empresa','company',a.name,'text','required maxlength="80"')+input('Orden de compra','ref',a.ref,'text','maxlength="50"')+
      input('Contacto','contact',a.contact)+input('Teléfono','phone',a.phone,'tel')+input('Correo formal','mail',a.email,'email')+input('Entrega acordada','due',a.due,'date')+
      '</div>'+actions(id,'saveClient','Guardar datos'));
  });
  on('saveClient',id=>{
    if(!valid())return;
    if(!value('company'))return reject('Ingresá el nombre de la empresa.');
    const a=account(findJob(id));Object.assign(a,{name:value('company'),ref:value('ref'),contact:value('contact'),phone:value('phone'),email:value('mail'),due:value('due')});
    addEvent(a,'Datos actualizados',[a.name,a.ref,'Entrega '+date(a.due)].filter(Boolean).join(' · '));saved(id);
  });
  on('communication',id=>{
    const q=findJob(id),a=account(q);
    const draft='Asunto · Seguimiento del pedido P-'+id+(a.ref?' · '+a.ref:'')+'\n\nBuen día,\n\nLes informamos el estado del pedido de '+q.qty+' unidades de '+q.part+'.\nEstado de producción · '+status(q)+'.\nUnidades entregadas · '+a.delivered+'.'+(a.due?'\nFecha acordada · '+date(a.due)+'.':'')+'\n\nQuedamos a disposición para cualquier consulta.\nSaludos cordiales.';
    modal('Comunicación · P-'+id,'<p>'+esc([a.email,a.phone].filter(Boolean).join(' · ')||'Contacto pendiente')+'</p>'+
      field('Tipo de registro',['Borrador de correo','Correo enviado por fuera del sistema','Correo recibido','Llamada'],'channel')+
      note('Mensaje o resumen del acuerdo','memo',draft)+input('Próximo contacto (opcional)','follow',a.follow,'date')+
      '<p>Podés copiar el texto a tu correo. Guardar solo agrega una nota al historial.</p>'+actions(id,'saveMemo','Registrar'));
    $('#channel').onchange=()=>{if($('#memo').value===draft||!$('#memo').value)$('#memo').value=$('#channel').selectedIndex?'':draft;};
  });
  on('saveMemo',id=>{
    if(!valid()||!value('memo'))return reject('Completá el mensaje o resumen.');
    const a=account(findJob(id));a.follow=value('follow');addEvent(a,value('channel'),value('memo'));saved(id);
  });
  on('payment',id=>{
    const q=findJob(id),max=outstanding(q);
    if(!max)return modal('Importe cubierto','<p>Ya hay pagos o cheques por el total acordado. Actualizá los cheques pendientes desde el pedido.</p>'+btn('Volver','business:'+id));
    modal('Registrar cobro · P-'+id,field('Medio',['Cheque','Transferencia acreditada','Efectivo recibido'],'kind')+
      input('Importe ($)','amount',max,'number','min="0.01" step="0.01" max="'+max+'" required')+
      '<div id="paper">'+input('Referencia ficticia del cheque','paperRef','','text','maxlength="45"')+input('Depósito previsto','deposit',today(),'date')+
      '<p>Se registra como recibido. Todavía no suma al dinero cobrado.</p></div>'+actions(id,'savePayment','Registrar cobro'));
    $('#kind').onchange=()=>{$('#paper').hidden=!!$('#kind').selectedIndex;};
  });
  on('savePayment',id=>{
    if(!valid())return;
    const q=findJob(id),a=account(q),sum=Number(value('amount')),kind=value('kind'),isCheck=kind==='Cheque';
    const ref=isCheck?value('paperRef'):'';
    if(sum<=0||sum>outstanding(q))return reject('El importe supera el saldo sin cubrir.');
    if(isCheck&&(!ref||!value('deposit')))return reject('Completá la referencia y fecha del cheque.');
    if(isCheck&&[...clients.values()].some(x=>x.payments.some(p=>p.ref.toLowerCase()===ref.toLowerCase())))return reject('Esa referencia ya se registró. Verificá el cheque.');
    a.payments.push({kind,ref,sum,status:isCheck?'Recibido':'Acreditado',due:isCheck?value('deposit'):''});
    addEvent(a,isCheck?'Cheque recibido':kind,[ref,cash(sum)].filter(Boolean).join(' · '));saved(id);
  });
  on('check',(id,i)=>{
    const p=account(findJob(id)).payments[i];
    if(!['Recibido','Depositado'].includes(p.status))return;
    modal(esc(p.kind+' '+p.ref),'<p>'+cash(p.sum)+' · '+p.status+' · Depósito previsto '+date(p.due)+'</p>'+
      field('Nuevo estado',p.status==='Recibido'?['Depositado','Rechazado']:['Acreditado','Rechazado'],'next')+
      input('Comprobante o motivo del rechazo','comment')+'<p>La acreditación requiere confirmación del banco. Este registro es de prueba.</p>'+
      actions(id,'updateCheck:'+i,'Guardar estado'));
  });
  on('updateCheck',(i,id)=>{
    const a=account(findJob(id)),p=a.payments[i],next=value('next');
    if(next==='Rechazado'&&!value('comment'))return reject('Anotá el motivo del rechazo.');
    if(!({Recibido:['Depositado','Rechazado'],Depositado:['Acreditado','Rechazado']})[p.status]?.includes(next))return reject('Revisá el estado del cheque.');
    p.status=next;addEvent(a,'Cheque '+p.status.toLowerCase(),[p.ref,cash(p.sum),value('comment')].filter(Boolean).join(' · '));saved(id);
  });
  on('delivery',id=>{
    const q=findJob(id),a=account(q),left=q.qty-a.delivered;
    if(q.status!=='done'||!left)return modal('Entrega · P-'+id,'<p>'+(left?'Primero registrá la tanda terminada desde la cola.':'Se entregaron todas las unidades.')+'</p>'+btn('Volver','business:'+id));
    modal('Registrar entrega · P-'+id,input('Unidades entregadas ahora','units',left,'number','min="1" max="'+left+'" required')+
      input('Referencia de entrega o remito','receipt')+actions(id,'saveDelivery','Confirmar entrega'));
  });
  on('saveDelivery',id=>{
    if(!valid())return;
    const q=findJob(id),a=account(q),qty=Number(value('units'));
    if(q.status!=='done'||!Number.isInteger(qty)||qty<1||qty>q.qty-a.delivered)return reject('Revisá las unidades pendientes.');
    a.delivered+=qty;
    addEvent(a,a.delivered===q.qty?'Entrega completada':'Entrega parcial',qty+' u. · Restan '+(q.qty-a.delivered)+' u. '+value('receipt'));saved(id);
  });
})();
