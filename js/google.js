/* Permisos de Google para guardar en Drive y agendar en Calendar, sin script.
   Se piden al iniciar sesión con Google (o después, desde «Mi cuenta»). El permiso de Drive es «drive.file»:
   el cotizador solo ve los archivos que él mismo crea, nunca el resto del Drive. El de Calendar («calendar.app.created») solo maneja el calendario «Cotizador 3D» que crea la app, nunca los demás.
   El acceso dura una hora; se renueva solo en el próximo clic (Google abre y cierra una ventanita). */
(function(){
  'use strict';
  var SCOPE={drive:'https://www.googleapis.com/auth/drive.file',calendar:'https://www.googleapis.com/auth/calendar.app.created'};
  var KEY='quiron-cotizador-3d-google',FOLDER='Cotizador 3D';
  var tok=null,exp=0,granted={drive:false,calendar:false},asked=false,hint='',owner='',gisTask=null,pendingReq=null,listeners=[],folderId=null,calId=null,calStore={get:function(){return '';},set:function(){}};
  function clientId(){return window.COTIZADOR_GOOGLE_CLIENT_ID||'';}
  function save(){try{sessionStorage.setItem(KEY,JSON.stringify({tok:tok,exp:exp}));localStorage.setItem(KEY+'-permisos',JSON.stringify({granted:granted,asked:asked,hint:hint,owner:owner}));}catch(e){}}
  function load(){try{var s=JSON.parse(sessionStorage.getItem(KEY)||'null');if(s&&s.exp>Date.now()){tok=s.tok;exp=s.exp;}var p=JSON.parse(localStorage.getItem(KEY+'-permisos')||'null');if(p){granted=Object.assign({drive:false,calendar:false},p.granted||{});asked=!!p.asked;hint=p.hint||'';owner=p.owner||'';}}catch(e){}}
  function emit(){var s=api.status();listeners.forEach(function(f){try{f(s);}catch(e){}});}
  function scopesFrom(str){str=' '+String(str||'')+' ';return {drive:str.indexOf(' '+SCOPE.drive+' ')!==-1,calendar:str.indexOf(' '+SCOPE.calendar+' ')!==-1};}
  async function setToken(access,seconds,scopes){
    if(!access)return api.status();tok=access;exp=Date.now()+Math.max(60,(Number(seconds)||3600)-120)*1000;asked=true;
    if(scopes==null){try{var r=await fetch('https://oauth2.googleapis.com/tokeninfo?access_token='+encodeURIComponent(access),{credentials:'omit'});var j=await r.json();scopes=j.scope||'';if(j.email)hint=j.email;}catch(e){scopes=null;}}
    if(scopes!=null)granted=scopesFrom(scopes);
    save();emit();return api.status();
  }
  function loadGis(){
    if(window.google&&google.accounts&&google.accounts.oauth2)return Promise.resolve();
    if(gisTask)return gisTask;
    return gisTask=new Promise(function(res,rej){var s=document.createElement('script');s.src='https://accounts.google.com/gsi/client';s.async=true;s.onload=function(){res();};s.onerror=function(){gisTask=null;rej(new Error('gis'));};document.head.appendChild(s);});
  }
  /* Pide (o renueva) el acceso. Tiene que llamarse desde un clic: Google abre una ventanita. */
  function request(prompt){
    if(!clientId())return Promise.reject({code:'sin-configurar'});
    if(pendingReq)return pendingReq;
    pendingReq=loadGis().then(function(){return new Promise(function(res,rej){
      var client=google.accounts.oauth2.initTokenClient({client_id:clientId(),scope:SCOPE.drive+' '+SCOPE.calendar,include_granted_scopes:true,hint:hint||undefined,prompt:prompt,
        callback:function(r){if(!r||r.error){rej({code:r&&r.error||'denegado'});return;}setToken(r.access_token,r.expires_in,r.scope||'').then(res,rej);},
        error_callback:function(e){rej({code:e&&e.type||'cerrado'});}});
      client.requestAccessToken();
    });}).finally(function(){pendingReq=null;});
    return pendingReq;
  }
  function valid(){return !!tok&&Date.now()<exp;}
  async function call(url,opts){
    if(!valid())throw {code:'sin-acceso'};
    opts=Object.assign({},opts||{});opts.headers=Object.assign({Authorization:'Bearer '+tok},opts.headers||{});opts.credentials='omit';
    var r=await fetch(url,opts);
    if(r.status===401){tok=null;exp=0;save();emit();throw {code:'sin-acceso'};}
    if(r.status===403){throw {code:'permiso'};}
    if(r.status===404||r.status===410)throw {code:'no-existe'};
    if(!r.ok)throw {code:'google',status:r.status};
    return r.status===204?null:r.json();
  }
  async function folder(){
    if(folderId)return folderId;
    try{folderId=localStorage.getItem(KEY+'-carpeta')||null;}catch(e){}
    if(folderId){try{var f=await call('https://www.googleapis.com/drive/v3/files/'+encodeURIComponent(folderId)+'?fields=id,trashed');if(f&&!f.trashed)return folderId;}catch(e){if(e.code==='sin-acceso')throw e;}folderId=null;}
    var q=encodeURIComponent("name='"+FOLDER+"' and mimeType='application/vnd.google-apps.folder' and trashed=false");
    var found=await call('https://www.googleapis.com/drive/v3/files?q='+q+'&fields=files(id)&spaces=drive');
    folderId=found&&found.files&&found.files[0]?found.files[0].id:(await call('https://www.googleapis.com/drive/v3/files?fields=id',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:FOLDER,mimeType:'application/vnd.google-apps.folder'})})).id;
    try{localStorage.setItem(KEY+'-carpeta',folderId);}catch(e){}
    return folderId;
  }
  /* Calendario secundario «Cotizador 3D»: el permiso solo alcanza a calendarios creados por la app. */
  async function cal(){
    if(calId)return calId;
    var saved='';try{saved=calStore.get()||localStorage.getItem(KEY+'-calendario')||'';}catch(e){}
    if(saved){try{await call('https://www.googleapis.com/calendar/v3/calendars/'+encodeURIComponent(saved));calId=saved;}catch(e){if(e.code!=='no-existe'&&e.code!=='permiso')throw e;}}
    if(!calId){var tz='';try{tz=Intl.DateTimeFormat().resolvedOptions().timeZone||'';}catch(e){}
      var c=await call('https://www.googleapis.com/calendar/v3/calendars',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(Object.assign({summary:FOLDER,description:'Entregas de pedidos del Cotizador 3D (cotizador.quiron3d.com).'},tz?{timeZone:tz}:{}))});
      calId=c.id;}
    try{localStorage.setItem(KEY+'-calendario',calId);}catch(e){}
    if(calId!==saved)try{await calStore.set(calId);}catch(e){}
    return calId;
  }
  function evBase(id){return 'https://www.googleapis.com/calendar/v3/calendars/'+encodeURIComponent(id)+'/events';}
  var api={
    SCOPE:SCOPE,
    configured:function(){return !!clientId();},
    status:function(){return {configured:!!clientId(),connected:valid(),drive:granted.drive,calendar:granted.calendar,asked:asked};},
    can:function(what){return !!clientId()&&!!granted[what];},
    ready:function(what){return api.can(what)&&valid();},
    onChange:function(f){listeners.push(f);},
    setToken:setToken,
    connect:function(){return request(asked?'':'consent');},
    renew:function(){return request('');},
    needsRenew:function(){return !!clientId()&&(granted.drive||granted.calendar)&&!pendingReq&&(!tok||exp-Date.now()<5*60000);},
    owner:function(){return owner;},
    /* Al cambiar de cuenta se olvida el acceso de la anterior. */
    forget:function(uid){tok=null;exp=0;granted={drive:false,calendar:false};asked=false;hint='';folderId=null;calId=null;owner=uid||'';try{sessionStorage.removeItem(KEY);localStorage.removeItem(KEY+'-permisos');localStorage.removeItem(KEY+'-carpeta');localStorage.removeItem(KEY+'-calendario');}catch(e){}save();emit();},
    drive:{
      upload:async function(blob,name,mime){
        var parent=await folder(),boundary='cotizador'+Math.random().toString(36).slice(2);
        var meta=JSON.stringify({name:name,parents:[parent],mimeType:mime||blob.type||'application/octet-stream'});
        var body=new Blob(['--'+boundary+'\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n'+meta+'\r\n--'+boundary+'\r\nContent-Type: '+(mime||blob.type||'application/octet-stream')+'\r\n\r\n',blob,'\r\n--'+boundary+'--']);
        var f=await call('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,webViewLink',{method:'POST',headers:{'Content-Type':'multipart/related; boundary='+boundary},body:body});
        return {id:f.id,url:f.webViewLink||('https://drive.google.com/file/d/'+f.id+'/view')};
      }
    },
    calendar:{
      store:function(get,set){calStore={get:get,set:set};},
      /* Evento de día completo para la entrega. Devuelve el id del evento. */
      upsert:async function(id,ev){
        var d=String(ev.date||'').slice(0,10),p=d.split('-'),next=new Date(+p[0],+p[1]-1,+p[2]+1),end=next.getFullYear()+'-'+String(next.getMonth()+1).padStart(2,'0')+'-'+String(next.getDate()).padStart(2,'0');
        var body=JSON.stringify({summary:ev.title,description:ev.desc,start:{date:d},end:{date:end},reminders:{useDefault:false,overrides:[{method:'popup',minutes:900}]}});
        var base=evBase(await cal());
        id=String(id||'').replace(/@google\.com$/,'');
        if(id)try{return (await call(base+'/'+encodeURIComponent(id),{method:'PATCH',headers:{'Content-Type':'application/json'},body:body})).id;}catch(e){if(e.code!=='no-existe')throw e;}
        return (await call(base,{method:'POST',headers:{'Content-Type':'application/json'},body:body})).id;
      },
      remove:async function(id){id=String(id||'').replace(/@google\.com$/,'');if(!id)return;try{await call(evBase(await cal())+'/'+encodeURIComponent(id),{method:'DELETE'});}catch(e){if(e.code!=='no-existe')throw e;}}
    }
  };
  load();
  window.CotizadorGoogle=api;
})();
