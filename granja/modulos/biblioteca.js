(() => {
  const {add,on,title,btn,icon,modal,field,esc,draw,toast,$,go,close}=Taller;
  if(document.documentElement.dataset.monitor)return;
  const examples=['Soporte angular','Carcasa de sensor','Guía de cable','Base hexagonal'].map((name,i)=>({name,ext:'3MF',version:i+1,id:'ej'+i,example:true}));
  let entries=[],db,storage='Abriendo la biblioteca local…';
  const size=n=>n<1048576?Math.ceil(n/1024)+' KB':(n/1048576).toFixed(1)+' MB';
  const channel=()=>[...entries,...examples];
  const find=id=>channel().find(x=>x.id===id);
  function card(f){
    return `<button class="item part-card" data-action="libraryPart:${f.id}">
      <span class="between">${Taller.symbol('box',f.ext==='STL'?'blue':'accent')}<small>${f.sliced?'Laminado · ':''}${f.ext}</small></span>
      <strong>${esc(f.name)}</strong><p>Versión ${f.version} · ${f.example?'Ejemplo':size(f.size)}</p></button>`;
  }
  add('biblioteca','Biblioteca','box','Gestión',()=>title('Biblioteca de piezas','Archivos STL y 3MF · Hasta 100 MB por archivo',
    btn('Importar archivo','importFile','primary','plus'))+
    `<input hidden id="libraryInput" type="file" accept=".stl,.3mf">
    <div class="panel library-note">${icon('box')}<div><strong>${esc(storage)}</strong><p>Drive sin vincular. Conservá el original y usá solo archivos de prueba. Borrar los datos del navegador elimina las copias locales.</p></div></div>
    ${entries.length?'<h2>Mis archivos</h2><div class="tools library">'+entries.map(card).join('')+'</div>':''}
    <h2>Piezas de ejemplo</h2><div class="tools library">${examples.map(card).join('')}</div>`,
    'Importá modelos, conservá versiones y prepará una tanda de prueba.');
  Taller.biblioteca=true;
  const redraw=()=>{if($('#libraryInput'))draw();};
  function storageError(){storage='No se pudo abrir el almacenamiento del navegador.';redraw();}
  function run(mode,exec){
    return new Promise((resolve,reject)=>{
      const tx=db.transaction('files',mode),req=exec(tx.objectStore('files'));
      tx.oncomplete=()=>resolve(req.result);
      tx.onabort=()=>reject(tx.error);
    });
  }
  function refresh(){
    const tx=db.transaction('files'),store=tx.objectStore('files'),rows=[];
    const req=store.openCursor();
    req.onsuccess=()=>{
      const cursor=req.result;
      if(cursor){const {blob,...meta}=cursor.value;rows.push(meta);cursor.continue();}
      else{entries=rows.sort((a,b)=>b.at-a.at);storage='Guardado local en este navegador';redraw();}
    };
    req.onerror=storageError;
  }
  try{
    const req=indexedDB.open('quiron-granja-piloto'+(Taller.session?'-'+Taller.session.uid:''),1);
    req.onupgradeneeded=()=>req.result.createObjectStore('files',{keyPath:'id'});
    req.onsuccess=()=>{db=req.result;refresh();};
    req.onerror=storageError;
  }catch{storageError();}
  async function inspect(file){
    const ext=file.name.split('.').pop().toUpperCase();
    if(!['STL','3MF'].includes(ext)||file.size<10||file.size>100*1024*1024)throw Error('Elegí un STL o 3MF válido de hasta 100 MB.');
    const head=await file.slice(0,1024).arrayBuffer();
    if(ext==='STL'){
      const text=new TextDecoder().decode(head);
      const count=head.byteLength>=84?new DataView(head).getUint32(80,true):0;
      if(!(count>0&&84+50*count===file.size)&&!(/^\s*solid\b/i.test(text)&&/\bfacet\b/i.test(text)))throw Error('No reconocí la estructura STL.');
    }else{
      const {models}=await indice3mf(file);
      if(!models)throw Error('Para importar un laminado, abrí primero el modelo original y elegí Modo experto.');
    }
    return ext;
  }
  on('importFile',()=>{
    if(!db)return toast('El almacenamiento local todavía no está disponible.');
    $('#libraryInput').click();
  });
  document.addEventListener('change',async e=>{
    if(e.target.id!=='libraryInput')return;
    const file=e.target.files[0];e.target.value='';if(!file)return;
    try{
      const ext=await inspect(file);
      const name=file.name.slice(0,-4).trim()||'Pieza';
      const version=1+Math.max(0,...entries.filter(r=>r.name.toLowerCase()===name.toLowerCase()&&r.ext===ext).map(r=>r.version));
      const entry={id:crypto.randomUUID(),name,ext,version,at:Date.now(),size:file.size,blob:file};
      await run('readwrite',s=>s.add(entry));refresh();toast('Versión '+version+' guardada en este navegador');
    }catch(e){toast(e instanceof DOMException?'No se pudo guardar el archivo. Revisá el espacio disponible.':e.message);}
  });
  on('downloadPart',async id=>{
    try{
      const f=await run('readonly',s=>s.get(id));
      const a=document.createElement('a');a.href=URL.createObjectURL(f.blob);a.download=f.blob.name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
    }catch{toast('No se pudo recuperar el archivo.');}
  });
  on('removePart',async id=>{
    if(!confirm('¿Eliminar solo esta versión guardada en el navegador?'))return;
    try{await run('readwrite',s=>s.delete(id));close();refresh();}catch{toast('No se pudo eliminar la copia.');}
  });
  const targets=()=>'<div class="prod-grid">'+field('Impresora',['P1S','A1','X1 Carbon'],'printer')+
    field('Boquilla (mm)',['0,4','0,6'],'nozzle')+field('Material',Taller.produccion.options?.()||['PLA negro','PETG naranja','PLA menta'],'material')+
    field('Sector',Taller.organizar?.names()||['Sector A','Sector B','Sector C','Sector D'],'region')+'</div>';
  on('libraryPart',id=>{
    const f=find(id);if(!f)return;
    const expert=f.sliced;
    modal(esc(f.name),'<p>'+f.ext+' · Versión '+f.version+(f.example?' · Ejemplo':' · '+size(f.size))+'</p>'+
      (!f.example?'<div class="job-actions">'+btn('Descargar archivo','downloadPart:'+id)+btn('Eliminar copia','removePart:'+id,'delete-copy')+'</div>':'')+
      (expert?Taller.row('stack','Laminado externo · '+esc(f.engine),'Original · '+esc(f.source)+' · Revisá el perfil en el laminador.','','warn'):
      Taller.row('stack','Perfil recomendado · Bambu Studio','Estándar de prueba · Capa de 0,20 mm · Relleno del 15 %','','mint'))+
      targets()+(expert?'<div class="prod-grid"><label class="field">Gramos por placa<input id="expertGrams" type="number" min="1" max="100000" required></label><label class="field">Minutos por placa<input id="expertMin" type="number" min="1" max="100000" required></label></div><p>Ingresá los totales del laminador. El piloto no verifica la compatibilidad del G-code.</p>':
      '<p>Simulación · No se genera G-code ni se envían archivos.</p>')+
      btn(expert?'Revisar placa de prueba':'Simular laminado','preparePart:'+id,'primary','stack')+
      (expert?'':btn('Modo experto','expert:'+id,'secondary expert-link','gear')));
  });
  on('expert',id=>{
    const f=find(id);if(!f||f.sliced)return;
    modal('Modo experto','<p>'+esc(f.name)+' · v'+f.version+'</p>'+
      (f.example?'<p>Para probar la ida y vuelta, importá tu propio STL o 3MF desde la biblioteca.</p>'+btn('Volver a biblioteca','go:biblioteca','primary'):
      field('Laminador en tu PC',['Bambu Studio','OrcaSlicer'],'engine')+
      Taller.row('box','1. Descargá el original','Abrilo en el laminador de tu PC.',btn('Descargar','downloadPart:'+id))+
      Taller.row('gear','2. Ajustá el perfil y laminá','Exportá una sola placa como .gcode.3mf. Conservá el proyecto editable.')+
      Taller.row('stack','3. Volvé con el laminado','Se guarda por separado en este navegador.','','mint')+
      '<input id="expertFile" type="file" accept=".3mf" hidden><p class="form-error" role="status"></p>'+btn('Importar placa laminada','pickPlate','primary','plus'))+
      btn('Volver a la pieza','libraryPart:'+id,'secondary expert-link'));
    const picker=$('#expertFile');if(!picker)return;
    picker.onchange=async()=>{
      const file=picker.files[0],engine=$('#engine').value,feedback=$('.form-error');
      if(!file)return;
      picker.value='';
      try{
        if(!/\.3mf$/i.test(file.name)||file.size>104857600)throw Error('Elegí una placa .gcode.3mf de hasta 100 MB.');
        const {plates}=await indice3mf(file);
        if(plates!==1)throw Error('Exportá una sola placa laminada con G-code desde el programa.');
        const version=1+Math.max(0,...entries.filter(r=>r.sourceId===id).map(r=>r.version));
        const entry={id:crypto.randomUUID(),name:f.name+' · Placa',ext:'3MF',version,at:Date.now(),size:file.size,blob:file,
          engine,sliced:true,sourceId:id,source:f.name+' v'+f.version};
        await run('readwrite',s=>s.add(entry));refresh();
        if(picker.isConnected){close();toast('Placa guardada. Abrila para verificar el perfil.');}
      }catch(e){feedback.textContent=e instanceof DOMException?'No se pudo guardar la copia local.':e.message;}
    };
  });
  on('pickPlate',()=>$('#expertFile').click());
  on('preparePart',id=>{
    const f=find(id);if(!f)return;
    if(f.sliced&&!['#expertMin','#expertGrams'].every(k=>$(k).reportValidity()))return;
    const mode=f.engine||'Bambu Studio',layer=f.sliced?'Perfil externo':'0,20 mm · 15 %',printer=$('#printer').value,nozzle=$('#nozzle').value;
    const sector=$('#region').value,material=$('#material').value;
    const minutes=f.sliced?Number($('#expertMin').value):62,unit=f.sliced?Number($('#expertGrams').value):22;
    const model=Taller.produccion;if(!model)return toast('Cola desconectada.');
    const q={part:f.name+' · v'+f.version,fileId:id,profile:{mode,layer,external:!!f.sliced},printer,
      qty:1,material,sector,unit,minutes,size:185,nozzle:Number(nozzle.replace(',','.')),status:'waiting',...(Taller.demoAdmin?{sale:0}:{})};
    const best=model.candidates(q)[0],ready=best&&!best.issues.length;
    modal('Revisar impresión de prueba',Taller.row('box',esc(q.part),mode+' · '+printer+' · '+nozzle+' mm · '+layer)+
      Taller.row('stack',minutes+' min · '+unit+' g · '+material,(f.sliced?'Consumo y tiempo manuales.':'Valores de ejemplo.')+' Tamaño simulado de 185 mm.','','warn')+
      Taller.row('printer',ready?esc(best.m.name+' · '+sector):'Sin equipo compatible',ready?'Se reservará material al iniciar.':esc(best?.issues.join(' · ')||'Revisá el sector.'),'',ready?'mint':'warn')+
      (ready?btn('Iniciar prueba en '+esc(best.m.name),'autoStart','primary','play'):'')+btn('Agregar a la cola de prueba','enqueuePart',ready?'secondary expert-link':'primary','queue'));
    function submit(start){
      if(Taller.session)return Taller.session.command({...q,type:'saveJob',n:start?best.m.n:0},'cola');
      q.id=Math.max(103,...model.jobs.map(job=>job.id))+1;
      model.jobs.push(q);
      if(start){
        try{model.start(q.id,best.m.n);}
        catch(e){model.jobs.pop();close();return toast(e.message);}
      }
      model.resetQueue?.(start?'active':'waiting');go('cola');toast('P-'+q.id+(start?' · Simulación en '+best.m.name:' · En cola'));
    }
    for(const key of ['autoStart','enqueuePart']){
      const b=$('#sheet [data-action="'+key+'"]');
      if(b){b.removeAttribute('data-action');b.onclick=()=>submit(key==='autoStart');}
    }
  });
})();
