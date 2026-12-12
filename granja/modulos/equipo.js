(() => {
  const {add,on,btn,title,row,field,modal,$,esc}=Taller;
  const group='Equipo e integraciones';
  add('qr','Operaciones con QR','qr',group,()=>title('Operaciones con QR','Prueba de identificación de equipos')+'<div class="panel">'+field('Etiqueta de prueba',Taller.flota.machines.map(m=>esc(m.name)))+btn('Simular lectura','scan','primary','qr')+'</div>','Abrí la ficha de una máquina desde una etiqueta.');
  on('scan',()=>modal('Equipo identificado',row('qr',esc($('#choice').value),'Etiqueta de ejemplo')+btn('Abrir máquina','machine:'+Taller.flota.machines[$('#choice').selectedIndex]?.n,'primary')));
  if(!Taller.demoAdmin)return;
  add('permisos','Equipo y permisos','users',group,()=>title('Equipo y permisos','Vista previa de permisos por rol')+'<div class="panel">'+field('Rol',['Operario','Supervisor','Administración'])+btn('Ver permisos','role','primary')+'</div>','Revisá el alcance de cada rol antes de invitar.');
  on('role',()=>modal($('#choice').value,['Consultar máquinas','Atender alertas','Asignar trabajos','Consultar costos','Administrar cobros y facturación','Administrar usuarios'].slice(0,[3,3,6][$('#choice').selectedIndex]).map(v=>row('check',v,'Permitido en este ejemplo','','mint')).join('')));
  add('api','API e integraciones','code',group,()=>title('API e integraciones','Eventos de ejemplo para otros sistemas')+'<div class="panel">'+field('Evento',['impresion.finalizada','impresion.fallida','stock.bajo'])+btn('Ver mensaje','payload','primary')+'</div>','Previsualizá el evento que recibiría otro sistema.');
  on('payload',()=>modal('Evento de ejemplo','<pre style="white-space:pre-wrap">'+JSON.stringify({evento:$('#choice').value,equipo:'Bambu 07',pedido:'P-104'},null,2)+'</pre>'));
  add('mcp','Asistentes MCP','spark',group,()=>title('Asistentes MCP','Consultas de ejemplo para Edi')+'<div class="panel">'+field('Consulta',['¿Qué impresoras requieren atención?','¿Qué pedido va primero?','¿Qué material necesito reponer?'])+btn('Consultar la demo','ask','primary')+'</div>','Llegá al panel que responde cada consulta.');
  on('ask',()=>Taller.go(['alertas','cola','stock'][$('#choice').selectedIndex]));
})();