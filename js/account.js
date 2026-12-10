/* Cuenta opcional: autenticación Google y sincronización privada por usuario.
   Cada registro se guarda por separado; una transacción detecta cambios concurrentes.
   La cola pendiente se conserva en el dispositivo y se reintenta al volver la red. */
(function(){
  'use strict';
  var config=window.COTIZADOR_FIREBASE_CONFIG||{},hooks={},sdk=null,auth=null,db=null,user=null,unsubscribe=null;
  var records={},pending={},localSnapshot=null,lastEmitted=null,flushTask=null,retry=null,generation=0,firstAuth=null,watchingAuth=false,sdkTask=null,initializeTask=null;
  var groups=['mats','printers','list','orders','clients','expenses','inventory'];
  function copy(v){return v==null?v:JSON.parse(JSON.stringify(v));}
  function equal(a,b){if(a===b)return true;if(a==null||b==null||typeof a!=='object'||typeof b!=='object'||Array.isArray(a)!==Array.isArray(b))return false;var ak=Object.keys(a).sort(),bk=Object.keys(b).sort();return ak.length===bk.length&&ak.every(function(k,i){return k===bk[i]&&equal(a[k],b[k]);});}
  function flatten(data){var result={};Object.keys(data.t||{}).forEach(function(k){result['t:'+encodeURIComponent(k)]={group:'t',id:k,value:copy(data.t[k])};});groups.forEach(function(group){(data[group]||[]).forEach(function(x){result[group+':'+encodeURIComponent(x.id)]={group:group,id:x.id,value:copy(x)};});});return result;}
  function expand(map){var data={t:{}};groups.forEach(function(k){data[k]=[];});Object.keys(map).sort().forEach(function(k){var r=map[k];if(!r||r.deleted||r.value==null)return;if(r.group==='t')data.t[r.id]=copy(r.value);else if(groups.includes(r.group))data[r.group].push(copy(r.value));});return data;}
  function itemImage(item,items){
    var matches=(items||[]).filter(function(x){return item.id?x.id===item.id:(x.quoteId||null)===(item.quoteId||null);});
    if(!item.id&&(!item.quoteId||matches.length!==1))matches=matches.filter(function(x){return x.name===item.name&&(x.material||'')===(item.material||'');});
    var images=matches.map(function(x){return x.thumb;}).filter(Boolean);return images.length===matches.length&&images.every(function(x){return x===images[0];})?images[0]:null;
  }
  function recoverImages(current,source){
    var data=copy(current),images=0,quotes=new Map((source.list||[]).map(function(q){return [q.id,q];})),orders=new Map((source.orders||[]).map(function(o){return [o.id,o];}));
    (data.list||[]).forEach(function(q){var old=quotes.get(q.id);if(!q.thumb&&old&&old.thumb){q.thumb=old.thumb;images++;}});
    var currentQuotes=new Map((data.list||[]).map(function(q){return [q.id,q];}));
    (data.orders||[]).forEach(function(o){var old=orders.get(o.id);(o.items||[]).forEach(function(i){if(i.thumb)return;var image=old&&itemImage(i,old.items),q=quotes.get(i.quoteId);if(!image&&!currentQuotes.has(i.quoteId)&&q)image=q.thumb;if(image){i.thumb=image;images++;}});});
    return {data:data,images:images};
  }
  function recordContent(record){var value=copy(record.value);if(record.group==='list')delete value.thumb;if(record.group==='orders')(value.items||[]).forEach(function(i){delete i.thumb;});return value;}
  function planImport(remote,source,overwrite){
    var restored=recoverImages(remote,source),target=flatten(restored.data),incoming=flatten(source),empty=!Object.keys(target).length,added=0,different=0;
    Object.keys(incoming).forEach(function(k){var next=incoming[k],current=target[k];
      if(next.group==='t'){if(empty||overwrite)target[k]=next;return;}
      if(!current){target[k]=next;added++;}else if(!equal(recordContent(current),recordContent(next))){different++;if(overwrite)target[k]=next;}
    });return {data:recoverImages(expand(target),remote).data,added:added,different:different,images:restored.images};
  }
  function combined(){var result=copy(records);Object.keys(pending).forEach(function(k){var p=pending[k];result[k]={group:p.group,id:p.id,value:p.after,deleted:p.after==null};});return expand(result);}
  function status(error){if(hooks.status)hooks.status({user:user,pending:Object.keys(pending).length,error:error||null});}
  async function emit(){var data=combined();localSnapshot=copy(data);if(equal(data,lastEmitted))return;lastEmitted=copy(data);if(hooks.remote)await hooks.remote(data);}
  function loadSDK(){
    if(sdk)return Promise.resolve(sdk);if(sdkTask)return sdkTask;
    return sdkTask=(async function(){
      var version='https://www.gstatic.com/firebasejs/10.14.1/', urls=['firebase-app.js','firebase-auth.js','firebase-firestore.js'].map(function(name){return version+name;});
      // A failed module fetch is remembered for the lifetime of this page.
      // Check transport first, so an offline boot can retry without reloading.
      await Promise.all(urls.map(async function(url){
        var response=await fetch(url,{mode:'cors',credentials:'omit'});
        if(!response.ok)throw new Error('Firebase no está disponible.');
        await response.arrayBuffer();
      }));
      var modules=await Promise.all(urls.map(function(url){return import(url);})),loaded=Object.assign({},...modules);
      var app=loaded.initializeApp(config);auth=loaded.getAuth(app);db=loaded.getFirestore(app);sdk=loaded;return sdk;
    })().finally(function(){sdkTask=null;});
  }
  function watchAuth(){if(watchingAuth)return;watchingAuth=true;sdk.onAuthStateChanged(auth,function(next){enter(next).then(function(){if(firstAuth){firstAuth(!!next);firstAuth=null;}}).catch(function(){status('No se pudo abrir la cuenta. La copia local se conserva.');if(firstAuth){firstAuth(false);firstAuth=null;}});});}
  async function enter(next){
    generation++;var token=generation;if(unsubscribe)unsubscribe();unsubscribe=null;clearTimeout(retry);records={};pending={};localSnapshot=null;lastEmitted=null;user=next;flushTask=null;
    if(!next){if(hooks.exit)await hooks.exit();status();return;}
    var local=await hooks.enter(next);if(token!==generation)return;localSnapshot=copy(local);pending=await hooks.loadQueue(next.uid)||{};if(token!==generation)return;status();
    await new Promise(function(resolve){var ready=false,receivedServer=false,applyQueue=Promise.resolve(),timeout=setTimeout(function(){if(!ready){ready=true;status('Sin conexión: tus cambios se conservarán en este dispositivo.');if(hooks.ready)hooks.ready();resolve();}},10000);
      unsubscribe=sdk.onSnapshot(sdk.collection(db,'users',next.uid,'records'),{includeMetadataChanges:true},function(snapshot){applyQueue=applyQueue.then(async function(){
        if(token!==generation)return;
        if(snapshot.metadata.fromCache){status('Sin conexión con la cuenta. Se conserva la copia de este dispositivo.');return;}
        try{var first=!receivedServer;receivedServer=true;clearTimeout(timeout);records={};snapshot.forEach(function(doc){records[doc.id]=doc.data();});
          if(first&&hooks.initial){var initial=await hooks.initial(next,local,combined());if(token!==generation)return;if(initial){localSnapshot=combined();await enqueue(initial);}}
          if(token!==generation)return;
          await emit();status();if(!ready){ready=true;clearTimeout(timeout);if(hooks.ready)hooks.ready();resolve();}flush();
        }catch(e){status('No se pudo aplicar la sincronización. Tu copia local se conserva.');if(!ready){ready=true;clearTimeout(timeout);if(hooks.ready)hooks.ready();resolve();}}
      });},function(error){if(token!==generation)return;status(error.code==='permission-denied'?'La cuenta todavía no tiene habilitado el acceso a sus datos.':'No se pudo conectar con la cuenta. Tus datos locales se conservan.');if(!ready){ready=true;clearTimeout(timeout);if(hooks.ready)hooks.ready();resolve();}});
    });
  }
  async function enqueue(data,durable){
    if(!user)return;var uid=user.uid,token=generation,changes=window.CotizadorStore.diff(localSnapshot||data,data);
    var queue=durable?await hooks.loadQueue(uid):await hooks.mergeQueue(uid,changes);if(token!==generation)return;
    pending=queue;localSnapshot=copy(data);status();flush();
  }
  function flush(){
    if(!user||!sdk||flushTask||!Object.keys(pending).length)return flushTask;
    var uid=user.uid,token=generation;
    flushTask=(async function(){
      while(token===generation&&Object.keys(pending).length){
        var keys=Object.keys(pending).slice(0,80),sent={};keys.forEach(function(k){sent[k]=copy(pending[k]);});
        try{await sdk.runTransaction(db,async function(tx){
          var refs=keys.map(function(k){return sdk.doc(db,'users',uid,'records',k);}),docs=await Promise.all(refs.map(function(ref){return tx.get(ref);}));
          var conflicts=[];docs.forEach(function(doc,i){var current=doc.exists()&&!doc.data().deleted?doc.data().value:null,p=sent[keys[i]];if(!equal(current,p.before)&&!equal(current,p.after))conflicts.push({key:keys[i],current:current});});
          if(conflicts.length){var e=new Error('conflict');e.conflicts=conflicts;throw e;}
          refs.forEach(function(ref,i){var p=sent[keys[i]];tx.set(ref,{group:p.group,id:p.id,value:p.after,deleted:p.after==null,updatedAt:sdk.serverTimestamp()});});
        });
          if(token!==generation)return;
          var remaining=await hooks.ackQueue(uid,sent);if(token!==generation)return;pending=remaining;status();
        }catch(e){
          if(token!==generation)return;
          if(e.conflicts&&hooks.conflict){var keep=await hooks.conflict(e.conflicts);if(token!==generation)return;var resolved=await hooks.resolveQueue(uid,e.conflicts,keep,sent);if(token!==generation)return;pending=resolved;status();await emit();continue;}
          status('No se pudo sincronizar con la cuenta. Los cambios pendientes están guardados en este dispositivo.');if(e.code!=='permission-denied')retry=setTimeout(flush,30000);break;
        }
      }
    })().finally(function(){if(token===generation)flushTask=null;});return flushTask;
  }
  var api={
    available:window.COTIZADOR_ACCOUNT_ENABLED!==false&&!!(config.apiKey&&config.authDomain&&config.projectId&&config.appId),
    get user(){return user;},get pending(){return Object.keys(pending).length;},
    prepare:function(callbacks){hooks=callbacks;},
    warmup:loadSDK,
    initialize:function(callbacks){hooks=callbacks;if(!api.available)return Promise.resolve(false);if(initializeTask)return initializeTask;
      return initializeTask=(async function(){try{await loadSDK();}catch(e){var cached=null;try{cached=JSON.parse(localStorage.getItem('quiron-cotizador-3d-cuenta-activa')||'null');}catch(ignore){}if(!cached)throw e;if(!user||user.uid!==cached.uid){user=cached;localSnapshot=await hooks.enter(cached);}pending=await hooks.loadQueue(cached.uid)||{};status('Sin conexión: se conserva la copia de esta cuenta en el dispositivo.');if(hooks.ready)hooks.ready();return true;}
      if(watchingAuth)return !!user;return new Promise(function(resolve){firstAuth=resolve;watchAuth();});})().finally(function(){initializeTask=null;});},
    signIn:async function(){if(!sdk)await loadSDK();watchAuth();var provider=new sdk.GoogleAuthProvider();provider.setCustomParameters({prompt:'select_account'});await sdk.signInWithPopup(auth,provider);},
    signOut:async function(){if(auth)await sdk.signOut(auth);else{generation++;user=null;pending={};if(hooks.exit)await hooks.exit();}},enqueue:enqueue,retry:async function(){if(!user)return;if(!watchingAuth||initializeTask)await api.initialize(hooks);if(!user)return;var token=generation,queue=await hooks.loadQueue(user.uid);if(token!==generation)return;pending=queue;status();return flush();},
    // Página de seguimiento de cada cliente: un documento público por token (solo se puede leer sabiendo el token).
    tracking:{
      publish:async function(token,payload){if(!user||!sdk)throw {code:'unauthenticated'};await sdk.setDoc(sdk.doc(db,'tracking',token),{uid:user.uid,v:1,data:JSON.stringify(payload),at:sdk.serverTimestamp()});},
      remove:async function(token){if(!user||!sdk)throw {code:'unauthenticated'};await sdk.deleteDoc(sdk.doc(db,'tracking',token));},
      notices:async function(token){if(!user||!sdk)throw {code:'unauthenticated'};var snap=await sdk.getDocs(sdk.collection(db,'tracking',token,'notices'));var out=[];snap.forEach(function(d){out.push(Object.assign({},d.data(),{id:d.id}));});return out;},
      resolve:async function(token,id,patch){if(!user||!sdk)throw {code:'unauthenticated'};await sdk.updateDoc(sdk.doc(db,'tracking',token,'notices',id),patch);}
    },
    // Funciones puras compartidas con las pruebas de migración.
    flatten:flatten,expand:expand,planImport:planImport,recoverImages:recoverImages
  };
  window.CotizadorAccount=api;
  window.addEventListener('online',function(){api.retry().catch(function(){status('No se pudo reconectar. Tus cambios pendientes se conservan en este dispositivo.');});});
})();
