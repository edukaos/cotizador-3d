(() => {
  const {add,on,btn,title,row,field,modal,$,esc}=Taller;
  const group='Catálogo y ventas';
  const parts=['Soporte angular','Carcasa de sensor','Guía de cable','Base hexagonal'];
  if(!Taller.biblioteca)add('biblioteca','Biblioteca','box',group,()=>title('Biblioteca de piezas','Proyectos y versiones de ejemplo')+
    '<div class="tools">'+parts.map((part,i)=>`<button class="item" data-action="part:${i}">${Taller.symbol('box',['accent','blue','mint','warn'][i])}<h3>${part}</h3><p>3MF · Versión ${i+1} · ${i+1} placas</p></button>`).join('')+'</div>','Consultá versiones y placas de cada pieza.');
  on('part',i=>modal(parts[i],row('stack','Proyecto 3MF','Versión '+(+i+1)+' · Boquilla 0,4 mm')+btn('Preparar en el estudio','go:estudio','primary')));
  add('param','Modelos paramétricos','gear',group,()=>title('Modelos paramétricos','Llavero personalizable')+
    '<div class="panel"><label class="field">Inscripción<input id="inscription" value="Sólidos" maxlength="18"></label>'+field('Largo',['60 mm','80 mm','100 mm'])+btn('Previsualizar','paramView','primary')+'</div>','Probá un texto y una medida antes de generar la pieza.');
  on('paramView',()=>modal('Vista previa · '+$('#choice').value,`<div style="text-align:center;padding:22px;border-radius:32px;background:#7256d9;color:white;font-size:24px;overflow-wrap:anywhere">◉　${esc($('#inscription').value)}</div><p>Vista de la inscripción en dos dimensiones.</p>`));
  add('sku','Variantes','stack',group,()=>title('Variantes de producto','Configurá una variante de soporte')+'<div class="panel">'+field('Tamaño',['S','M','L'])+field('Color',['Negro','Naranja','Menta'],'color')+btn('Ver código de venta','variant','primary')+'</div>','Combiná tamaño y color con un código de venta.');
  on('variant',()=>modal('Variante',row('box','SOP-'+$('#choice').value+'-'+$('#color').value.slice(0,3).toUpperCase(),'Soporte angular · '+$('#color').value)));
  add('serie','Números de serie','queue',group,()=>title('Números de serie','Previsualizá un lote de unidades consecutivas')+'<div class="panel"><label class="field">Primera unidad<input id="first" type="number" min="1" max="99990" value="104" required></label>'+field('Unidades',['3','5','10'])+btn('Ver lote','series','primary')+'</div>','Identificá cada unidad de una tanda.');
  on('series',()=>{if($('#first').reportValidity())modal('Lote de prueba',Array.from({length:+$('#choice').value},(_,i)=>row('box','SOL-'+String(+$('#first').value+i).padStart(5,'0'),'Unidad '+(i+1))).join(''));});
  if(!Taller.demoAdmin)return;
  add('tiendas','Tiendas','sync',group,()=>title('Tiendas y pedidos','Importación de ejemplo')+'<div class="panel">'+['Etsy','Shopify'].map((name,i)=>row('box',name,'1 pedido de prueba',btn('Revisar','shop:'+i))).join('')+'</div>','Revisá un pedido antes de enviarlo a producción.');
  on('shop',i=>modal('Pedido de ejemplo',row('box',parts[i],'Variante negra · 2 unidades')+btn('Configurar impresión','newJob','primary')));
})();