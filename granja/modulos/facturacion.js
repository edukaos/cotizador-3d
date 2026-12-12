(() => {
  if(!Taller.demoAdmin||!Taller.comercial)return;
  const {add,on,title,modal,btn,esc,cash,draw,close,toast,$,row,produccion,comercial}=Taller;
  const {account,date,today,addEvent,paid}=comercial;
  add('facturacion','Facturación','bill','Administración',()=>title('Facturación','Registro de prueba de comprobantes externos · Sin emisión fiscal')+
    '<div class="panel">'+produccion.jobs.map(q=>{
      const a=account(q),doc=a.invoice;
      return row('bill','P-'+q.id+' · '+esc(a.name||'Empresa por asignar'),
        (doc?esc(doc.ref)+' · '+date(doc.at):'Pendiente de registro')+' · '+cash(q.sale)+' · Saldo '+cash(q.sale-paid(a)),
        btn(doc?'Ver comprobante':'Registrar','invoice:'+q.id),doc?'mint':'warn');
    }).join('')+'</div>','Asociá comprobantes de ejemplo a los pedidos.');
  on('invoice',id=>{
    const q=produccion.findJob(id),a=account(q);
    if(!a.name)return modal('Falta la empresa','<p>Completá los datos del cliente antes de asociar un comprobante.</p>'+btn('Editar empresa','client:'+id,'primary'));
    const summary=row('users',esc(a.name),'P-'+id+' · '+cash(q.sale));
    if(a.invoice)return modal('Comprobante registrado',summary+row('bill',esc(a.invoice.ref),date(a.invoice.at))+
      btn('Abrir pedido','business:'+id,'primary'));
    modal('Registrar comprobante',summary+'<p>Usá una referencia ficticia. Registrar no modifica los cobros ni genera una factura fiscal.</p>'+
      '<label class="field">Referencia del comprobante<input id="invRef" maxlength="60" required></label>'+
      `<label class="field">Fecha<input id="invDate" type="date" value="${today()}" required></label>`+
      '<p class="form-error" role="status"></p>'+btn('Guardar referencia','registerInvoice:'+id,'primary'));
  });
  on('registerInvoice',id=>{
    const a=account(produccion.findJob(id)),ref=$('#invRef').value.trim(),at=$('#invDate').value;
    if(!ref||!at||a.invoice||produccion.jobs.some(q=>account(q).invoice?.ref.toLowerCase()===ref.toLowerCase())){
      $('.form-error').textContent='Completá la fecha y elegí una referencia única.';return;
    }
    a.invoice={ref,at};addEvent(a,'Comprobante registrado',ref+' · '+date(at));
    close();draw();toast('Referencia de prueba registrada');
  });
})();
