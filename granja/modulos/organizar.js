(() => {
  const {flota,produccion:p,add,on,btn,field,title,icon,esc,modal,go,toast,$,draw,close}=Taller;
  if(!flota||!p)return;
  const {machines,notifyAlerts}=flota;
  const key='quiron.granja.distribucion.1';
  const tones=['accent','blue','mint','warn','rose','aqua','neutral'];
  const labels=['Violeta','Azul','Verde','Naranja','Rosa','Turquesa','Neutro'];
  const glyphs=['stack','printer','box','gear','roll','spark','home','none'];
  const icons=['Capas','Impresora','Pieza','Ajustes','Bobina','Especial','Taller','Sin ícono'];
  const validName=s=>typeof s==='string'&&/^[\p{L}\p{N}][\p{L}\p{N}\p{M} ._()#/+·-]{0,43}$/u.test(s)&&!['all','todos los sectores'].includes(s.toLowerCase());
  const norm=s=>s.trim().normalize('NFC').toLocaleLowerCase('es');
  const one=(list,name,item)=>!list.some(r=>r!==item&&norm(r.name)===norm(name));
  const zones=Taller.session?.factory.zones||p.sectors.map((name,i)=>({name,tone:tones[i],glyph:glyphs[i]}));
  let next=Taller.session?.factory.next||81;
  const names=()=>p.sectors.slice();
  function spec(m){const {n,name,model,zone,nozzleMm,bedMm,asset}=m;return {n,name,model,zone,nozzleMm,bedMm,asset};}
  const validSpec=m=>(!m.asset||/^\d{1,6}$/.test(m.asset))&&validName(m.name)&&validName(m.model)&&[0.2,0.4,0.6,0.8].includes(m.nozzleMm)&&Number.isInteger(m.bedMm)&&m.bedMm>=50&&m.bedMm<=2000;
  const free=m=>({...spec(m),state:'ready',part:'',progress:null,material:'',reason:'',color:'var(--accent)'});
  const namesSync=()=>p.sectors.splice(0,p.sectors.length,...zones.map(z=>z.name));
  function restore(){
    const raw=localStorage.getItem(key);if(!raw)return;
    const data=JSON.parse(raw),ids=new Set();
    if(!Array.isArray(data.zones)||!data.zones.length||!data.zones.every(z=>validName(z.name)&&tones.includes(z.tone)&&glyphs.includes(z.glyph)&&one(data.zones,z.name,z)))return;
    const areas=data.zones.map(z=>z.name);
    if(!Number.isSafeInteger(data.next)||data.next<81||!Array.isArray(data.devices))return;
    const list=[];
    for(const m of data.devices){
      if(!validSpec(m)||!areas.includes(m.zone)||!Number.isSafeInteger(m.n)||m.n<=0||m.n>=data.next||ids.has(m.n)||!one(list,m.name,null))return;
      ids.add(m.n);
      const base=p.machine(m.n);
      list.push(base?{...base,...spec(m)}:free(m));
    }
    zones.splice(0,zones.length,...data.zones);namesSync();next=data.next;
    machines.splice(0,machines.length,...list);
    for(const s of p.spools)if(!ids.has(s.machine)){s.machine=null;s.slot=null;}
    for(const q of p.jobs)q.sector=areas.includes(data.dest?.[q.id])?data.dest[q.id]:areas.includes(q.sector)?q.sector:areas[0];
    notifyAlerts();
  }
  try{if(!Taller.session)restore();}catch{}
  const get=z=>zones.find(v=>v.name===z);
  const color=z=>'var(--'+(get(z)?.tone||'accent')+')';
  const badge=z=>`<span class="zone-mark" style="--hue:${color(z)}">${get(z)?.glyph==='none'?'<i></i>':icon(get(z)?.glyph)}${esc(z)}</span>`;
  Taller.organizar={names,badge,color,replace(factory){zones.splice(0,zones.length,...factory.zones);next=factory.next;namesSync();}};
  if(Taller.session&&!Taller.session.manage)return;
  function save(message,dest){
    let ok=true;
    try{
      localStorage.setItem(key,JSON.stringify({zones,next,devices:machines.map(spec),dest:Object.fromEntries(p.jobs.filter(q=>q.demo).map(q=>[q.id,q.sector]))}));
    }catch{ok=false;}
    if(dest)flota.reset();notifyAlerts();close();if(dest)go(dest);else draw();
    toast(ok?message+' · Guardado en este navegador':'Solo en esta sesión. El navegador no permitió guardar.');
  }
  const error='<p class="form-error" role="status"></p>';
  const reject=message=>{$('.form-error').textContent=message;};
  const val=id=>$('#'+id).value.trim().normalize('NFC');
  const input=(text,id,value,extra='')=>`<label class="field">${text}<input id="${id}" value="${esc(value)}" maxlength="44" required ${extra}></label>`;
  const order=(list,v)=>list.includes(v)?[v,...list.filter(x=>x!==v)]:list;
  const zoneDevices=z=>machines.filter(m=>m.zone===z.name);
  add('organizar','Impresoras y sectores','gear','',()=>title('Impresoras y sectores',Taller.session?'Configuración compartida del taller.':'Configuración de prueba guardada en este navegador.',
    '<div class="job-actions">'+btn('Agregar impresora','editDevice','secondary','printer')+btn('Nuevo sector','editZone','primary','plus')+'</div>')+
    '<div class="zone-grid">'+zones.map((z,i)=>{
      const group=zoneDevices(z);
      return `<section class="panel zone-box" style="--hue:${color(z.name)}">
        <div class="between"><h2>${badge(z.name)}</h2>${btn('Editar','editZone:'+i,'secondary','gear')}</div>
        <p>${group.length} impresoras · ${group.filter(m=>m.state==='ready').length} disponibles</p>
        <details><summary>Ver y editar impresoras</summary><div class="zone-list">${group.map(m=>btn(esc(m.name)+' · '+esc(m.model),'editDevice:'+m.n,'','printer')).join('')||'<p>Todavía no hay máquinas.</p>'}</div></details>
        <div class="between">${btn('Agregar aquí','editDevice:0:'+i,'','plus')}${btn('Borrar sector','removeZone:'+i,'delete-copy')}</div></section>`;
    }).join('')+'</div>'+btn('Volver a Configuración','go:configuracion','secondary'),
    'Agregá impresoras, cambiá de sector y elegí colores e íconos.');
  const palette=(values,names,selected,key)=>'<div class="palette">'+values.map((v,i)=>
    `<label title="${names[i]}"><input type="radio" name="${key}" value="${v}" aria-label="${names[i]}" ${v===selected?'checked':''}><span>${key==='tone'?'<i style="background:var(--'+v+')"></i>':v==='none'?'—':icon(v)}</span></label>`).join('')+'</div>';
  on('editZone',i=>{
    const z=zones[i];
    modal(z?'Editar sector':'Nuevo sector',input('Nombre del sector','zoneName',z?.name||'','placeholder="Ej. Prototipos"')+
      '<h3>Color</h3>'+palette(tones,labels,z?.tone||tones[zones.length%tones.length],'tone')+
      '<h3>Ícono</h3>'+palette(glyphs,icons,z?.glyph||'stack','glyph')+error+
      btn(z?'Guardar cambios':'Crear sector','saveZone:'+(i??'new'),'primary'));
  });
  const reassign=(from,to)=>{
    for(const m of machines)if(m.zone===from)m.zone=to;
    for(const q of p.jobs)if(q.sector===from)q.sector=to;
  };
  on('saveZone',i=>{
    const z=zones[i],name=val('zoneName'),tone=$('input[name=tone]:checked').value,glyph=$('input[name=glyph]:checked').value;
    if(!validName(name)||!one(zones,name,z))return reject('Usá un nombre único que empiece con una letra o número.');
    if(!tones.includes(tone)||!glyphs.includes(glyph))return;
    if(z){reassign(z.name,name);Object.assign(z,{name,tone,glyph});}
    else zones.push({name,tone,glyph});
    namesSync();save(z?'Sector actualizado':'Sector creado');
  });
  on('removeZone',i=>{
    const z=zones[i];if(!z)return;
    if(zones.length===1)return modal('Último sector','<p>Creá otro sector antes de borrar este para tener un destino disponible.</p>'+btn('Nuevo sector','editZone','primary'));
    const n=zoneDevices(z).length,q=p.jobs.filter(v=>v.sector===z.name).length;
    modal('Borrar '+esc(z.name),'<p>'+n+' impresoras y '+q+' pedidos asociados. Las impresoras y sus trabajos se conservan.</p>'+
      field('Trasladar al sector',names().filter(name=>name!==z.name),'transfer')+btn('Confirmar y borrar sector','dropZone:'+i,'remove-button'));
  });
  on('dropZone',i=>{
    const z=zones[i],to=val('transfer');if(!z||!get(to)||z.name===to)return;
    reassign(z.name,to);zones.splice(+i,1);namesSync();save('Sector eliminado');
  });
  on('editDevice',(n,i)=>{
    const m=p.machine(n);
    modal(m?'Editar impresora':'Agregar impresora',
      '<p>Configuración de la demo. No requiere claves ni se conecta a una impresora física.</p>'+
      '<div class="prod-grid">'+input('Nombre','deviceName',m?.name||'Bambu '+next)+
      input('Número interno (opcional)','deviceNumber',m?.asset||'','inputmode="numeric" pattern="[0-9]{1,6}" placeholder="Ej. 305"').replace(' required ',' ')+
      field('Sector',order(names(),m?.zone||zones[i]?.name),'deviceZone')+
      input('Modelo','deviceModel',m?.model||'P1S','list="models"')+
      '<datalist id="models"><option value="P1S"><option value="A1"><option value="X1 Carbon"><option value="A1 mini"><option value="P2S"></datalist>'+
      field('Boquilla (mm)',order(['0,4','0,2','0,6','0,8'],String(m?.nozzleMm).replace('.',',')),'deviceNozzle')+
      input('Lado útil de cama (mm)','deviceBed',m?.bedMm||256,'type="number" min="50" max="2000"')+'</div>'+error+
      btn(m?'Guardar cambios':'Agregar impresora','saveDevice:'+(m?.n||0),'primary')+
      (m?btn('Borrar impresora','removeDevice:'+m.n,'delete-copy expert-link'):''));
  });
  on('saveDevice',n=>{
    const m=p.machine(n);
    const item={n:m?.n||next,name:val('deviceName'),asset:val('deviceNumber'),model:val('deviceModel'),zone:val('deviceZone'),nozzleMm:Number(val('deviceNozzle').replace(',','.')),bedMm:Number(val('deviceBed'))};
    if(!validSpec(item)||!get(item.zone))return reject('Revisá nombre, modelo, sector y medidas. Usá letras y números al inicio.');
    if(item.asset&&machines.some(x=>x!==m&&x.asset&&+x.asset===+item.asset))return reject('Ese número ya está asignado.');
    if(!one(machines,item.name,m))return reject('Ya hay otra impresora con ese nombre.');
    if(m?.order&&['model','zone','nozzleMm','bedMm'].some(k=>m[k]!==item[k]))return reject('Esperá a que termine el pedido para cambiar su configuración.');
    if(m)Object.assign(m,item);
    else{machines.push(free(item));next++;}
    save(m?'Impresora actualizada':item.name+' agregada',m?null:'organizar');
  });
  on('removeDevice',n=>{
    const m=p.machine(n);if(!m)return;
    if(m.state==='service')return modal('En mantenimiento','<p>Finalizá la revisión antes de borrar la impresora.</p>'+btn('Ver revisión','inspect:'+m.n,'primary'));
    if(m.order)return modal('Pedido en curso','<p>Terminá o registrá el fallo del pedido P-'+m.order+' antes de borrar esta máquina.</p>'+btn('Ver pedido','go:cola','primary'));
    modal('Borrar '+esc(m.name),'<p>Se quitará de la flota de prueba y de sus informes activos. Las bobinas quedarán en depósito. No se envía ninguna orden a la máquina física.</p>'+
      btn('Confirmar y borrar impresora','dropDevice:'+n,'remove-button'));
  });
  on('dropDevice',n=>{
    const m=p.machine(n);if(!m||m.order||m.state==='service')return;
    for(const s of p.spools)if(s.machine===m.n){s.machine=null;s.slot=null;}
    machines.splice(machines.indexOf(m),1);save('Impresora eliminada');
  });
})();
