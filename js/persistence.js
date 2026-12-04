/* Persistencia local: las transacciones serializan las escrituras de todas las pestañas. */
(function(root,factory){var api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.CotizadorStore=api;})(typeof window!=='undefined'?window:globalThis,function(){
  'use strict';
  var arrays=['mats','printers','list','orders','clients','expenses','inventory'];
  function copy(v){return v==null?v:JSON.parse(JSON.stringify(v));}
  function equal(a,b){if(a===b)return true;if(a==null||b==null||typeof a!=='object'||typeof b!=='object'||Array.isArray(a)!==Array.isArray(b))return false;var ak=Object.keys(a).sort(),bk=Object.keys(b).sort();return ak.length===bk.length&&ak.every(function(k,i){return k===bk[i]&&equal(a[k],b[k]);});}
  function diff(base,local){
    function flat(data){var out={};Object.keys(data.t||{}).forEach(function(k){if(!['__proto__','constructor','prototype'].includes(k))out['t:'+encodeURIComponent(k)]={group:'t',id:k,value:data.t[k]};});arrays.forEach(function(group){(data[group]||[]).forEach(function(x){out[group+':'+encodeURIComponent(x.id)]={group:group,id:x.id,value:x};});});return out;}
    var before=flat(base||{}),after=flat(local||{}),changes={};Object.keys(Object.assign({},before,after)).forEach(function(k){var a=before[k],b=after[k];if(equal(a&&a.value,b&&b.value))return;var info=b||a;changes[k]={group:info.group,id:info.id,before:a?copy(a.value):null,after:b?copy(b.value):null};});return changes;
  }
  function addChanges(queue,changes){Object.keys(changes).forEach(function(k){var old=queue[k];queue[k]=copy(changes[k]);if(old)queue[k].before=old.before;});return queue;}
  function merge(base,local,remote,force){
    base=base||{};local=local||{};var out=copy(remote||{}),conflicts=[];
    arrays.forEach(function(key){
      var old=Object.create(null),next=Object.create(null),latest=Object.create(null);
      (base[key]||[]).forEach(function(x){old[x.id]=x;});(local[key]||[]).forEach(function(x){next[x.id]=x;});(out[key]||[]).forEach(function(x){latest[x.id]=x;});
      Object.keys(old).concat(Object.keys(next)).filter(function(id,i,all){return all.indexOf(id)===i;}).forEach(function(id){
        if(equal(old[id],next[id]))return;
        if(!equal(latest[id],old[id])&&!equal(latest[id],next[id]))conflicts.push({collection:key,id:id});
        if(next[id])latest[id]=copy(next[id]);else delete latest[id];
      });
      // Mantener el orden de la vista local y sumar lo que creó otra pestaña.
      var ids=(local[key]||[]).map(function(x){return x.id;});Object.keys(latest).forEach(function(id){if(ids.indexOf(id)<0)ids.push(id);});
      out[key]=ids.filter(function(id){return latest[id];}).map(function(id){return latest[id];});
    });
    out.t=out.t||{};
    Object.keys(Object.assign({},base.t,local.t)).forEach(function(key){
      if(['__proto__','prototype','constructor'].includes(key))return;
      var a=(base.t||{})[key],b=(local.t||{})[key];if(equal(a,b))return;
      if(!equal(out.t[key],a)&&!equal(out.t[key],b))conflicts.push({collection:'t',id:key});
      if(b===undefined)delete out.t[key];else out.t[key]=copy(b);
    });
    if(conflicts.length&&!force){var e=new Error('Los mismos datos cambiaron en otra pestaña.');e.code='conflict';e.conflicts=conflicts;e.remote=copy(remote);throw e;}
    out.at=Math.max(Date.now(),(remote&&remote.at||0)+1);return out;
  }
  function transact(base,local,key,uid){
    return new Promise(function(resolve,reject){
      var request=indexedDB.open('quiron-cotizador-3d',1);
      request.onupgradeneeded=function(){request.result.createObjectStore('kv');};request.onerror=function(){reject(request.error);};
      request.onsuccess=function(){
        var db=request.result,tx=db.transaction('kv','readwrite'),store=tx.objectStore('kv'),result,error;
        var recordKey=key==='quiron-cotizador-3d-v3'?'local':'local:'+key;
        var get=store.get(recordKey),queued=uid?store.get('account-queue:'+uid):null,loaded=false,queueLoaded=!uid;
        function commit(){if(!loaded||!queueLoaded)return;try{var disk=get.result?JSON.parse(get.result):null,ls=null;try{ls=JSON.parse(localStorage.getItem(key)||'null');}catch(ignore){}
          if(!disk||ls&&(ls.at||0)>(disk.at||0))disk=ls;
          result=merge(base,local,disk||base,false);
          // La copia y su cola se confirman juntas o se revierten juntas.
          if(uid)store.put(addChanges(copy(queued.result||{}),diff(base,local)),'account-queue:'+uid);
          store.put(JSON.stringify(result),recordKey);
        }catch(e){error=e;tx.abort();}};
        get.onsuccess=function(){loaded=true;commit();};if(queued)queued.onsuccess=function(){queueLoaded=true;commit();};
        tx.oncomplete=function(){db.close();try{localStorage.setItem(key,JSON.stringify(result));}catch(ignore){}resolve(result);};
        tx.onabort=tx.onerror=function(){db.close();reject(error||tx.error||new Error('No se pudo guardar.'));};
      };
    });
  }
  function write(base,local,key){return transact(base,local,key).catch(function(error){
    if(error.code==='conflict')throw error;
    // Sin IndexedDB, Web Locks mantiene la misma exclusión entre pestañas.
    if(typeof navigator!=='undefined'&&navigator.locks)return navigator.locks.request('cotizador-local',function(){var latest=JSON.parse(localStorage.getItem(key)||'null');var data=merge(base,local,latest||base,false);localStorage.setItem(key,JSON.stringify(data));return data;});
    throw error;
  });}
  function updateQueue(uid,fn){return new Promise(function(resolve,reject){var request=indexedDB.open('quiron-cotizador-3d',1);request.onupgradeneeded=function(){request.result.createObjectStore('kv');};request.onerror=function(){reject(request.error);};request.onsuccess=function(){var db=request.result,tx=db.transaction('kv','readwrite'),store=tx.objectStore('kv'),result,error,get=store.get('account-queue:'+uid);get.onsuccess=function(){try{result=fn(copy(get.result||{}));store.put(result,'account-queue:'+uid);}catch(e){error=e;tx.abort();}};tx.oncomplete=function(){db.close();resolve(result);};tx.onabort=tx.onerror=function(){db.close();reject(error||tx.error);};};});}
  return {merge:merge,write:write,writeAccount:transact,copy:copy,equal:equal,diff:diff,
    mergeQueue:function(uid,changes){return updateQueue(uid,function(q){return addChanges(q,changes);});},
    ackQueue:function(uid,sent){return updateQueue(uid,function(q){Object.keys(sent).forEach(function(k){if(equal(q[k],sent[k]))delete q[k];else if(q[k]&&equal(q[k].before,sent[k].before))q[k].before=copy(sent[k].after);});return q;});},
    resolveQueue:function(uid,conflicts,keep,sent){return updateQueue(uid,function(q){conflicts.forEach(function(c){if(!q[c.key])return;if(keep)q[c.key].before=copy(c.current);else if(equal(q[c.key],sent[c.key]))delete q[c.key];});return q;});}
  };
});
