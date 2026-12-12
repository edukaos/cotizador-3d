(() => {
  const {add,on,title,icon,btn,row,modal,symbol,$,esc,field,draw,toast,close,session:s}=Taller;
  const owner=!s||s.role==='Administrador',manager=!s||s.manage;
  const key='quiron.configuracion.1';
  const roles=['Operario','Supervisor','Comercial','Administrador'];
  const info=['Panel, cola, filamento y estadísticas de producción.','Operación, edición de equipos, sectores y conexión.','Gestión de clientes, presupuestos y pagos.','Acceso completo, empresa, usuarios y registro de actividad.'];
  const data=s||{company:{name:'Sólidos',address:'',phone:'',email:'',logo:''},connection:{host:'',port:8883},
    users:[{login:'responsable',id:1,role:'Administrador',enabled:true},{login:'turno.manana',id:2,role:'Operario',enabled:true}]};
  if(!s)try{
    const stored=JSON.parse(localStorage.getItem(key));
    if(stored?.company?.name&&stored.connection&&Array.isArray(stored.users))Object.assign(data,stored);
  }catch{}
  const logo=()=>/^data:image\/png;base64,[\w+/=]+$/.test(data.company.logo)?data.company.logo:'imagenes/marca.svg';
  function brand(){
    $('.brand b').textContent=data.company.name;
    $('.brand b').title=data.company.name;
    $('.logo img').src=logo();
    $('#settings').innerHTML=icon('settings');
  }
  Taller.brand=brand;
  window.addEventListener('DOMContentLoaded',brand);
  const input=(label,id,value='',max=80,type='text',attr='')=>`<label class="field">${label}<input type="${type}" id="${id}" maxlength="${max}" value="${esc(value)}" ${attr}></label>`;
  const val=id=>$('#'+id).value.trim();
  const error='<p id="settingsError" class="form-error" role="alert"></p>';
  const reject=msg=>{$('#settingsError').textContent=msg;};
  const valid=()=>[...document.querySelectorAll('#sheet input')].every(x=>x.reportValidity());
  const back=()=>btn('Configuración','go:configuracion','secondary','settings');
  function persist(){
    try{localStorage.setItem(key,JSON.stringify(data));}
    catch{return reject('No hay espacio disponible en este navegador.');}
    brand();close();draw();toast('Configuración guardada en este navegador');
  }
  const tile=(ico,color,label,desc,action)=>`<button class="setting-item" data-action="${action}">${symbol(ico,color)}<span><b>${label}</b><small>${desc}</small></span>${icon('arrow')}</button>`;
  add('configuracion','Configuración','settings','',()=>{
    const company=data.company;
    return title('Configuración',s?esc(s.login)+' · '+s.role:'Prueba local · Usá datos ficticios',s?btn('Cerrar sesión','logout','secondary'):btn('Volver al panel','go:panel','secondary','home'))+
    `<section class="panel farm-brand"><div class="identity"><img src="${logo()}" width="58" height="58" alt=""><div><h2>${esc(company.name)}</h2><p>${esc(owner?[company.email,company.phone,company.address].filter(Boolean).join(' · ')||'Personalizá el logo y los datos de tu empresa.':'Modo Granja')}</p></div></div>
      ${owner?btn('Editar empresa','company','secondary','edit'):''}</section>
    <div class="settings-grid">
      ${manager?'<section class="panel"><h2>Granja</h2>'+
        tile('printer','blue','Impresoras y sectores',Taller.flota.machines.length+' impresoras · '+Taller.organizar.names().length+' sectores','go:organizar')+
        tile('sync','mint','Conexión',data.connection.host?esc(data.connection.host)+' · Sin verificar':'Servidor y parámetros de red','connection')+'</section>':''}
      <section class="panel"><h2>Mi espacio</h2>
      ${tile('theme','accent','Apariencia','Tema, vista inicial y menú lateral','appearance')}
      ${s?tile('users','blue','Mi cuenta',esc(s.login)+' · '+s.role,'myAccount'):tile('box','blue','Almacenamiento','Qué se guarda en este navegador','storageInfo')}</section>
      ${owner?'<section class="panel"><h2>Equipo</h2>'+tile('users','accent','Usuarios y roles',s?'Crear, editar o desactivar cuentas':'Probar la asignación de roles','go:usuarios')+
      tile('report','warn','Registro de actividad',s?'Acciones por usuario, fecha y puesto':'Disponible en el servidor del taller','audit')+'</section>':''}
    </div>`;
  });
  on('storageInfo',()=>modal('Almacenamiento','<p>Las preferencias, los archivos, las impresoras, los sectores y la configuración se guardan en este navegador. La cola y los resultados simulados se reinician al recargar. Guardá copias aparte.</p>'));
  function appearance(){
    const mode=Taller.pref('density','list',['list','cards','dense','detail']);
    const buttons=(values,current,key)=>'<div class="segment">'+values.map(([k,v])=>btn(v,key+':'+k,current===k?'selected':'')).join('')+'</div>';
    modal('Apariencia','<div class="appearance"><h3>Tema</h3>'+buttons([['dark','Oscuro'],['light','Claro suave']],document.documentElement.classList.contains?.('light')?'light':'dark','setTheme')+
      (Taller.flota?'<h3>Vista de la granja</h3>'+buttons([['list','Lista'],['cards','Tarjetas'],['dense','Compacta'],['detail','Detallada']],mode,'setDensity'):'')+
      '<h3>Menú lateral</h3>'+buttons([['open','Expandido'],['mini','Plegado']],document.documentElement.classList.contains?.('mini')?'mini':'open','setMenu')+
      '<p>Se recuerda la última vista que uses. Al recargar se limpian los filtros.</p></div>');
  }
  on('appearance',appearance);
  on('setTheme',v=>{document.documentElement.classList.toggle('light',v==='light');Taller.remember('light',v==='light');appearance();});
  on('setMenu',v=>{document.documentElement.classList.toggle('mini',v==='mini');Taller.remember('mini',v==='mini');appearance();});
  on('setDensity',v=>{Taller.flota.setDensity(v);appearance();});
  on('myAccount',()=>modal('Mi cuenta',row('users',esc(s.login),s.role)+
    input('Contraseña actual','oldPass','',128,'password','autocomplete="current-password" required')+
    input('Nueva contraseña · Mínimo 12 caracteres','newPass','',128,'password','autocomplete="new-password" required minlength="12"')+
    error+btn('Cambiar y volver a ingresar','changePassword','primary')));
  on('changePassword',async()=>{
    if(!valid())return;
    try{await s.api('password',{previous:$('#oldPass').value,password:$('#newPass').value});location.replace('/');}catch(e){reject(e.message);}
  });
  if(manager){
    on('connection',()=>modal('Conexión',row('sync',s?'Servidor del taller':'Demo en el navegador',s?esc(location.origin):'Sin conexión a máquinas físicas','','blue')+
      '<p>Perfil de red para el futuro conector. Guardar estos datos no inicia una conexión.</p>'+
      input('Dirección de prueba del conector','networkHost',data.connection.host,120,'text','placeholder="Ej. taller.local"')+
      input('Puerto del servicio','networkPort',data.connection.port,5,'number','min="1" max="65535" required')+
      '<p>No ingreses códigos LAN ni contraseñas.</p>'+error+btn('Guardar parámetros','saveConnection','primary')));
    on('saveConnection',()=>{
      if(!valid())return;
      const host=val('networkHost'),port=+val('networkPort');
      if(!/^[a-z0-9.-]*$/i.test(host)||!Number.isInteger(port)||port<1||port>65535)return reject('Revisá la dirección y el puerto.');
      if(s)return s.command({type:'connection',host,port});
      data.connection={host,port};persist();
    });
  }
  if(!owner)return;
  let pendingLogo,reading=false;
  on('company',()=>{
    const c=data.company;pendingLogo=c.logo;reading=false;
    modal('Datos de la empresa','<div class="logo-form"><img id="logoPreview" src="'+logo()+'" alt="Logo" width="64" height="64">'+
      '<input id="companyFile" type="file" accept="image/png,image/jpeg,image/webp" hidden>'+btn('Subir logo','pickLogo','secondary','plus')+btn('Quitar','clearLogo','delete-copy')+'</div>'+
      '<p>PNG, JPG o WebP de hasta 4 MB. Se adapta al encabezado.</p>'+
      input('Nombre de la empresa o granja','companyName',c.name,55,'text','required')+'<div class="prod-grid">'+input('Teléfono','companyPhone',c.phone,40,'tel')+input('Correo','companyMail',c.email,100,'email')+'</div>'+
      input('Dirección','companyAddress',c.address,120)+error+btn('Guardar empresa','saveCompany','primary'));
    const picker=$('#companyFile');
    picker.onchange=async()=>{
      const f=picker.files[0];picker.value='';if(!f||reading)return;
      if(!['image/png','image/jpeg','image/webp'].includes(f.type)||f.size>4194304)return reject('Elegí una imagen válida de hasta 4 MB.');
      reading=true;
      try{
        const img=await createImageBitmap(f);
        if(!picker.isConnected){img.close();return;}
        const canvas=document.createElement('canvas'),ratio=Math.min(240/img.width,240/img.height,1);
        canvas.width=Math.max(1,Math.round(img.width*ratio));canvas.height=Math.max(1,Math.round(img.height*ratio));
        canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);img.close();
        pendingLogo=canvas.toDataURL('image/png');$('#logoPreview').src=pendingLogo;reject('');
      }catch{if(picker.isConnected)reject('No se pudo leer la imagen.');}finally{reading=false;}
    };
  });
  on('pickLogo',()=>$('#companyFile').click());
  on('clearLogo',()=>{pendingLogo='';$('#logoPreview').src='imagenes/marca.svg';});
  on('saveCompany',()=>{
    if(reading)return reject('Esperá a que se procese el logo.');
    if(!valid())return;
    const c={name:val('companyName'),phone:val('companyPhone'),email:val('companyMail'),address:val('companyAddress'),logo:pendingLogo};
    if(!c.name)return reject('Ingresá el nombre de la empresa.');
    if(s)return s.command({type:'company',...c});
    data.company=c;persist();
  });
  let users=data.users||[],loading=false;
  async function reloadUsers(){
    if(!s||loading)return;
    loading=true;
    try{users=await s.api('users');if(Taller.current==='usuarios')draw();}
    catch(e){toast(e.message);}finally{loading=false;}
  }
  add('usuarios','Usuarios y roles','users','',()=>{
    if(!users.length&&s)reloadUsers();
    return title('Usuarios y roles',s?'Cada persona ingresa con su propia cuenta.':'Solo ejemplos locales. Estos perfiles no crean accesos reales.',
      '<div class="job-actions">'+back()+btn('Nuevo usuario','editUser','primary','plus')+'</div>')+
      '<div class="panel">'+users.map(u=>row('users',esc(u.login)+(u.id===(s?.uid||1)?' · Vos':''),esc(u.role)+' · '+(u.enabled?'Activo':'Inactivo'),
      u.id===(s?.uid||1)?'':btn('Editar','editUser:'+u.id,'secondary','edit'),u.enabled?'mint':'warn')).join('')+'</div>'+
      '<section class="panel"><h2>Permisos por rol</h2>'+roles.map((r,i)=>row(['printer','gear','bill','settings'][i],r,info[i])).join('')+'</section>';
  });
  on('editUser',id=>{
    const u=users.find(x=>x.id===+id);
    modal(u?'Editar usuario':'Nuevo usuario',input('Nombre de usuario','userName',u?.login||'',40,'text','required autocomplete="off"')+
      field('Rol',u?[u.role,...roles.filter(r=>r!==u.role)]:roles,'userRole')+'<p id="roleHint">'+info[roles.indexOf(u?.role||roles[0])]+'</p>'+
      field('Estado',u&&!u.enabled?['Inactivo','Activo']:['Activo','Inactivo'],'userState')+
      (s?input(u?'Nueva contraseña opcional':'Contraseña inicial · 12 caracteres o más','userPass','',128,'password','minlength="12" autocomplete="new-password" '+(u?'':'required')):'<p>En la demo usá solo nombres ficticios. No se generan contraseñas.</p>')+
      error+btn('Guardar usuario','saveUser:'+(u?.id||0),'primary'));
    $('#userRole').onchange=()=>$('#roleHint').textContent=info[roles.indexOf(val('userRole'))];
  });
  on('saveUser',async id=>{
    const login=val('userName').toLowerCase(),role=val('userRole'),enabled=val('userState')==='Activo';
    if(!valid())return;
    if(!/^[a-z0-9][a-z0-9._-]{1,39}$/.test(login)||users.some(x=>x.id!==+id&&x.login===login))return reject('Usá un nombre único de 2 a 40 caracteres, sin espacios ni acentos.');
    const existing=users.find(x=>x.id===+id);
    if(s){
      try{users=await s.api('users',{id:+id,login,role,enabled,version:existing?.version,password:$('#userPass').value});close();draw();toast('Cuenta actualizada');}
      catch(e){reject(e.message);}
    }else{
      if(existing)Object.assign(existing,{login,role,enabled});else users.push({id:users.length+1,login,role,enabled});
      persist();
    }
  });
  on('audit',async()=>{
    if(!s)return modal('Registro de actividad','<p>El servidor guarda quién realizó cada cambio, desde qué puesto y a qué hora. La prueba pública no registra actividad de otros usuarios.</p>');
    try{
      const logs=await s.api('audit');
      modal('Últimos cambios',logs.map(l=>row('report',esc(l.login+' · '+l.action),esc([l.target,l.station,new Date(l.at).toLocaleString('es-AR')].join(' · ')))).join('')||'<p>No hay cambios.</p>');
    }catch(e){toast(e.message);}
  });
})();
