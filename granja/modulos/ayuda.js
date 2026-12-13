(() => {
  const {on,esc,icon,pref,remember,$,session}=Taller;
  const sections={
    panel:['¿Qué está pasando en la granja?','Elegí un estado para filtrar las impresoras. En Detallada tocá una ranura del AMS para consultar o cambiar la bobina. En Diagnóstico podés revisar el estado y sacar una impresora libre de producción por mantenimiento. Abrí la ficha de una máquina para ver la cámara o resolver una pausa.'],
    alertas:['¿Qué necesita atención?','Cada aviso indica la máquina y el problema. Tocá Revisar para abrir su ficha y comprobar qué pasó antes de reanudar.'],
    cola:['¿Qué imprimimos después?','En «Por asignar», cada fila es una tanda pendiente. «Asignar» permite elegir una impresora compatible. Si falta material o un equipo libre, abrí «Ver opciones». La pestaña «En máquinas» muestra los trabajos en curso o en pausa.'],
    flota:['¿Cómo manejo un sector completo?',session&&!session.manage?'Abrí las impresoras, los avisos o la cola de un sector sin cambiar el estado de las máquinas.':'Ver impresoras abre el panel filtrado. Pausar impresiones muestra qué equipos se van a pausar y pide confirmación. Reanudar grupo deja en pausa los que ya estaban detenidos por otro motivo.'],
    stock:['¿Cuánto filamento puedo usar?','Disponible descuenta lo reservado. Abrí Bobinas para ver marca, lote y ubicación. Usá Registrar movimiento para recibir material o descontar consumo y merma.'],
    codigos:['¿Cómo registro una etiqueta?','Escaneá una sola etiqueta por envase. Si el código es nuevo, creá una ficha o asocialo a una existente. El stock cambia cuando confirmás el ingreso.'],
    biblioteca:['¿Cómo preparo una pieza?','Elegí un modelo o cargá un STL o 3MF. Revisá el perfil, el material y el destino antes de agregarlo a la cola de prueba.'],
    informes:['¿Cómo comparo el rendimiento?','Elegí un período y un sector o impresora para revisar horas, piezas terminadas, fallas y material consumido. Revisá los filtros al comparar totales.'],
    estudio:['¿Cómo reviso las capas?','Mové el control de capas para explorar el ejemplo. Para preparar tu propio archivo, abrí la biblioteca desde Preparar mi pieza.'],
    herramientas:['¿Dónde encuentro las demás funciones?','Elegí una herramienta por tarea. En cada tarjeta podés leer qué hace antes de abrirla. Las opciones dependen de tu rol.'],
    configuracion:['¿Dónde se configura la granja?','Reunimos acá los ajustes que se usan de vez en cuando. Abrí el apartado que quieras modificar. Las opciones visibles dependen de tus permisos.'],
    organizar:['¿Cómo organizo las máquinas?','Un sector agrupa impresoras de un mismo lugar. Creá o editá sectores y desplegá Ver y editar impresoras para cambiar nombres, modelos o ubicación.'],
    usuarios:['¿Quién puede entrar?',session?'Creá una cuenta por persona y elegí el rol según sus tareas. Podés desactivar el acceso cuando deje de usar la granja.':'Probá los roles de ejemplo y revisá qué secciones debería ver cada persona. En esta demo no se crean cuentas reales.'],
    operaciones:['¿Qué queda por cobrar?','Abrí un pedido para registrar el importe cotizado, la referencia del comprobante y los cobros acreditados. Esta prueba no emite facturas fiscales.'],
    empresas:['¿Cómo sigo un pedido?','Abrí el pedido para registrar contactos, entregas y pagos. Un cheque se considera cobrado cuando se acredita.'],
    facturacion:['¿Qué comprobantes tengo pendientes?','Revisá el estado de cada pedido y sus referencias de facturación. Esta pantalla de prueba no emite comprobantes fiscales.'],
    ams:['¿Qué bobina tiene cada impresora?','Elegí una impresora libre y la ranura que querés modificar. Asigná una bobina del depósito o dejá la ranura vacía.'],
    placas:['¿Puedo combinar dos trabajos?','Elegí dos tandas pendientes para comparar material y boquilla. Verificá después en el laminador que las piezas entren en la placa.'],
    reglas:['¿A qué sector envío los trabajos?','Elegí dónde preparar las tandas pendientes de PLA negro. Aplicar cambia su sector de destino y las deja en la cola.'],
    auto:['¿Qué impresoras puedo volver a usar?','Estas máquinas terminaron su trabajo. Retirá la pieza y confirmá el retiro en la ficha para que la impresora vuelva a estar disponible.'],
    movil:['¿Cómo reviso la granja desde el teléfono?','Usá estos accesos para consultar avisos y trabajos pendientes mientras recorrés los sectores.'],
    vision:['¿Cómo reviso una posible falla?','Abrí la máquina del ejemplo y revisá la pieza. La detección automática que se muestra acá es simulada.'],
    nube:['¿Cómo sigue la preparación?','Revisá qué archivos de ejemplo están preparados y cuáles todavía necesitan un perfil de impresión.'],
    orca:['¿Para qué sirve este perfil?','Elegí la máquina y el proceso para revisar los ajustes de ejemplo de OrcaSlicer antes de laminar.'],
    bambu:['¿Para qué sirve este perfil?','Elegí la máquina y el proceso para revisar los ajustes de ejemplo de Bambu Studio antes de laminar.'],
    comparar:['¿Qué laminador conviene?','Compará las estimaciones de tiempo y material para la misma pieza. Los valores son ilustrativos.'],
    asistente:['¿Qué quiero mejorar?','Elegí tu objetivo para ver una sugerencia de laminado. Revisala en el estudio antes de aplicarla.'],
    param:['¿Cómo personalizo un modelo?','Cambiá los valores del ejemplo para preparar una variante sin rediseñar la pieza desde cero.'],
    sku:['¿Cómo identifico cada variante?','Elegí tamaño y color para ver el código que distingue esa presentación del producto.'],
    serie:['¿Cómo numero las piezas?','Indicá el primer número y cuántas unidades necesitás. Revisá la secuencia antes de identificar el lote.'],
    tiendas:['¿Qué pedidos llegaron?','Abrí un pedido de ejemplo para revisar sus datos antes de prepararlo para producción.'],
    qr:['¿Cómo identifico una impresora?','Elegí una etiqueta de ejemplo y simulá la lectura para abrir la ficha del equipo. Para bobinas usá Filamento.'],
    api:['¿Qué datos se compartirían?','Elegí un evento para revisar el mensaje de ejemplo que recibiría otra aplicación. No se envían datos.'],
    mcp:['¿Qué puedo consultar?','Elegí una pregunta de ejemplo para abrir la sección donde podés encontrar la respuesta.']
  };
  let current='',open=false;
  Taller.guide=(route,html)=>{
    const id=route.id;
    if(current!==id){
      current=id;
      const key='guide_'+id;
      open=!pref(key,false,[true,false]);
      if(open)remember(key,true);
    }
    const [headline,body]=sections[id]||[route.title,route.description||'Elegí una opción para empezar.'];
    const trigger=`<button class="guide-toggle" id="guideToggle" aria-expanded="${open}" aria-controls="sectionGuide" data-action="toggleGuide">${icon('unknown')}Ayuda</button>`;
    const block=`<section class="section-guide" id="sectionGuide" aria-labelledby="guideTitle" ${open?'':'hidden'}>
      ${icon(route.ico)}<div><h2 id="guideTitle">${esc(headline)}</h2><p>${esc(body)}</p></div>
      <button aria-label="Cerrar ayuda" title="Cerrar ayuda" data-action="hideGuide">${icon('close')}</button></section>`;
    if(!html.includes('<!--guia-->'))return trigger+block+html;
    return html.replace('<h1>','<div class="guide-heading"><h1>').replace('</h1>','</h1>'+trigger+'</div>').replace('<!--guia-->',block);
  };
  function setOpen(next){
    open=next;
    $('#sectionGuide').hidden=!open;
    $('#guideToggle').setAttribute('aria-expanded',String(open));
    if(!open)$('#guideToggle').focus();
  }
  on('toggleGuide',()=>setOpen(!open));
  on('hideGuide',()=>setOpen(false));
})();
