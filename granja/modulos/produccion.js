(() => {
  const {add,on,btn,title,modal,close,draw,toast,row,field,$,cash,esc}=Taller;
  const queue=[
    {part:'Soporte angular',qty:24,material:'PLA negro',id:104,sector:'Sector A'},
    {part:'Carcasa de sensor',qty:10,material:'PETG naranja',id:105,sector:'Sector C'},
    {part:'Guía de cable',qty:32,material:'PLA menta',id:106,sector:'Sector B'}
  ];
  const lots=[{name:'PLA negro',g:3750,cost:18900,tone:'mint'},{name:'PETG naranja',g:175,cost:21600,tone:'warn'},{name:'PLA menta',g:920,cost:19750,tone:'mint'}];
  function issue(q){
    const l=lots.find(l=>l.name===q.material);
    return !l||l.g<q.qty*24?'Faltan '+(q.qty*24-(l?.g||0))+' g':'Material disponible';
  }
  add('cola','Cola de impresión','queue','Operación',()=>title('Cola de impresión',queue.length+' trabajos pendientes',btn('Nueva impresión','newJob','primary desktop','plus'))+
    '<div class="panel">'+queue.map((q,i)=>row('box',esc(q.part)+' × '+q.qty,'P-'+q.id+' · '+q.material+' · '+q.sector+' · '+issue(q),`<div class="row">${i?btn('Priorizar','up:'+i):''}${btn('Ver ficha','job:'+i)}</div>`,issue(q).startsWith('Faltan')?'warn':'accent')).join('')+'</div>','Agregá trabajos, priorizá pedidos y detectá faltantes.');
  on('up',i=>{queue.unshift(...queue.splice(+i,1));draw();toast('Ahora está primero en la cola');});
  on('job',i=>{
    const q=queue[i];
    modal('Pedido P-'+q.id,row('box',esc(q.part),q.qty+' piezas · '+q.material)+row('roll',issue(q),q.qty*24+' g previstos · 24 g por unidad')+
      field('Destino',[q.sector,...['Sector A','Sector B','Sector C','Sector D'].filter(v=>v!==q.sector)])+
      btn('Guardar destino','destination:'+i,'primary'));
  });
  on('destination',i=>{queue[i].sector=$('#choice').value;close();draw();});
  on('newJob',()=>modal('Nueva impresión',field('Pieza',['Soporte angular','Carcasa de sensor','Guía de cable','Base hexagonal'])+
    '<label class="field">Unidades<input type="number" id="qty" value="1" min="1" max="500"></label>'+
    field('Material',lots.map(l=>l.name),'material')+field('Destino',['Sector A','Sector B','Sector C','Sector D'],'dest')+btn('Agregar a la cola','saveJob','primary')));
  on('saveJob',()=>{
    if(!$('#qty').value||!$('#qty').reportValidity())return;
    queue.push({part:$('#choice').value,qty:Number($('#qty').value),material:$('#material').value,sector:$('#dest').value,id:104+queue.length});
    Taller.go('cola');toast('Trabajo agregado a la cola de prueba');
  });
  add('stock','Filamento','roll','Operación',()=>title('Inventario de filamento','Disponibilidad y costo por kilo')+
    '<div class="panel">'+lots.map((l,i)=>row('roll',l.name+' · '+l.g+' g',cash(l.cost)+'/kg · '+(l.g<250?'Reponer pronto':'Stock disponible'),btn('Movimiento','lot:'+i),l.g<250?'warn':'mint')).join('')+'</div>','Registrá ingresos y consumo por tipo y color.');
  on('lot',i=>modal(lots[i].name,field('Movimiento',['Ingreso','Consumo'])+'<label class="field">Gramos<input id="grams" type="number" min="1" max="100000" value="1000"></label>'+btn('Actualizar stock','changeLot:'+i,'primary')));
  on('changeLot',i=>{
    const input=$('#grams'),amount=Number(input.value)*($('#choice').value==='Ingreso'?1:-1);
    input.setCustomValidity(lots[i].g+amount<0?'Supera los gramos disponibles.':'');
    if(!amount||!input.reportValidity())return;
    lots[i].g+=amount;close();draw();toast('La cola ya refleja el nuevo saldo');
  });
  const trays=lots.map(l=>l.name).concat('Vacía');
  add('ams','Materiales y AMS','roll','Operación',()=>title('Materiales y AMS','Bambu 01 · P1S · Boquilla de 0,4 mm')+
    '<div class="panel">'+trays.map((t,i)=>row('roll','Ranura '+(i+1),t,btn('Cambiar','tray:'+i),['accent','warn','mint','blue'][i])).join('')+'</div>','Indicá qué tiene cargado cada alimentador.');
  on('tray',i=>modal('Ranura '+(+i+1),field('Bobina',[...lots.map(l=>l.name),'Vacía'])+btn('Asignar','saveTray:'+i,'primary')));
  on('saveTray',i=>{trays[i]=$('#choice').value;close();draw();});
  add('placas','Combinar placas','stack','Operación',()=>title('Combinar placas','Seleccioná dos trabajos para comprobar su material.')+
    '<div class="panel">'+field('Primer trabajo',queue.map(q=>'P-'+q.id+' · '+q.part+' · '+q.material))+
    field('Segundo trabajo',queue.map(q=>'P-'+q.id+' · '+q.part+' · '+q.material),'second')+btn('Revisar combinación','comparePlate','primary')+'</div>','Compará dos pedidos antes de compartir cama.');
  on('comparePlate',()=>{
    const a=queue[$('#choice').selectedIndex],b=queue[$('#second').selectedIndex];
    modal('Compatibilidad',a===b?'Elegí dos trabajos distintos.':a.material!==b.material?'Los materiales difieren. Probá con dos trabajos del mismo material.':'Coincide el material. Falta validar dimensiones, perfil y espacio en la placa.');
  });
  let rule='Sector A';
  add('reglas','Reglas de asignación','gear','Operación',()=>title('Reglas de asignación','Preferencia de sector para PLA negro')+
    '<div class="panel">'+field('Sector preferido',[rule,...['Sector A','Sector B','Sector C','Sector D'].filter(v=>v!==rule)])+btn('Aplicar a pendientes','routeJobs','primary')+'</div>','Probá una regla de destino por material.');
  on('routeJobs',()=>{rule=$('#choice').value;for(const q of queue)if(q.material==='PLA negro')q.sector=rule;Taller.go('cola');toast('Preferencia aplicada a PLA negro');});
  add('auto','Producción continua','sync','Operación',()=>title('Producción continua','Secuencia de ejemplo con retiro manual')+
    '<div class="panel">'+row('check','Tanda terminada','Esperando que el operario retire la pieza','','mint')+row('alert','Confirmación de cama libre','Revisá la superficie antes de continuar.','','warn')+btn('Simular retiro de pieza','clearBed','primary')+'</div>','Ensayá la confirmación de cama libre.');
  on('clearBed',()=>modal('Cama libre',row('queue','Próximo trabajo',queue[0].part+' · '+issue(queue[0]))+btn('Revisar cola','go:cola','primary')));
  const orders=[
    {id:104,part:'Soporte angular',logs:[['Bambu 07',42,8,38,'Fallida'],['Bambu 01',96,3,112,'Terminada']],sale:17500},
    {id:105,part:'Carcasa de sensor',logs:[['Bambu 23',62,12,73,'Fallida'],['Bambu 09',120,0,152,'Terminada']],sale:24900},
    {id:106,part:'Guía de cable',logs:[['Bambu 02',135,0,180,'Terminada']],sale:18400}
  ];
  function activity(o){
    const segments=o.logs.flatMap(l=>[[l[1],l[4]==='Fallida'?'red':'mint'],[l[2],'warn']]).filter(([min])=>min>0);
    return `<div class="timebar" aria-hidden="true">${segments.map(([min,tone])=>`<i style="flex:${min};--tone:var(--${tone})"></i>`).join('')}</div>`;
  }
  add('informes','Estadísticas','report','',()=>title('Estadísticas','Ejemplo de tres pedidos · Abrí uno para ver sus intentos')+
    '<div class="stats">'+[['Impresión','455 min'],['En pausa','23 min'],['Intentos fallidos','2 de 5'],['Material perdido','111 g']].map(([k,v])=>`<div class="stat"><span>${k}</span><b>${v}</b></div>`).join('')+'</div>'+
    '<div class="panel"><h2>Resultados por pedido</h2><div class="row"><span class="tag" style="--tone:var(--mint)">Impresión exitosa</span><span class="tag" style="--tone:var(--red)">Intento fallido</span><span class="tag" style="--tone:var(--warn)">Pausas</span></div>'+orders.map(o=>row('report','P-'+o.id+' · '+o.part,o.logs.length+' intentos · '+o.logs.reduce((a,l)=>a+l[3],0)+' g',btn('Ver costos','cost:'+o.id),'mint')+activity(o)).join('')+'</div>');
  on('cost',id=>{
    const o=orders.find(v=>v.id===+id),material=o.logs.reduce((a,l)=>a+l[3],0)*18.9,time=o.logs.reduce((a,l)=>a+l[1],0)*20;
    modal('P-'+id+' · '+o.part,o.logs.map(l=>row('printer',l[0]+' · '+l[4],l[1]+' min imprimiendo · '+l[2]+' min de pausa · '+l[3]+' g','',l[4]==='Fallida'?'red':'mint')).join('')+
      row('roll','Filamento · '+cash(material),'Ejemplo a $ 18.900/kg')+row('gear','Tiempo de máquina · '+cash(time),'Ejemplo a $ 1.200/h de impresión')+
      row('report','Saldo parcial · '+cash(o.sale-material-time),'Venta '+cash(o.sale)+' menos material y máquina','','mint'));
  });
})();