/* Recuperación de solo lectura: sin Firebase, sin sincronización, sin escrituras de datos.
   Los archivos descargados son resguardos de evidencia, no copias para restaurar a ciegas. */
(function(){
 'use strict';
 var $=function(id){return document.getElementById(id);},sources=[],copies=[],warnings=[],scanEpoch=0,identity=null,scanning=false;
 var groups=['list','orders','clients','expenses','inventory','mats','printers'];
 var allowedLocal=/^quiron-cotizador-3d-(?:v3(?:$|-)|cuenta-(?!activa$)|cache(?:$|-img$)|borrador-|pago-pendiente:|sincronizar-)/;
 var allowedDisk=/^(?:local(?::|$)|account-queue:|recovery:)/;
 function node(tag,text,cls){var n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;}
 function parse(raw){if(typeof raw!=='string')return raw;try{return JSON.parse(raw);}catch(e){return null;}}
 function array(value){return Array.isArray(value)?value:[];}
 function stamp(value){if(typeof value==='number')return Number.isFinite(value)&&value>0?value:0;if(typeof value==='string'){var n=Date.parse(value);return Number.isFinite(n)&&n>0?n:0;}return 0;}
 function dateOf(data){var at=stamp(data.at)||stamp(data.exportedAt);groups.concat(['quotes']).forEach(function(k){array(data[k]).forEach(function(r){if(r&&typeof r==='object')at=Math.max(at,stamp(r.updatedAt),stamp(r.createdAt));});});return at;}
 function dateText(at){return at?new Date(at).toLocaleString('es-AR'):'Sin fecha disponible';}
 function workspace(data){return data&&typeof data==='object'&&!Array.isArray(data)&&(data.t&&typeof data.t==='object'||data.taller&&typeof data.taller==='object'||['list','quotes','orders','clients'].some(function(k){return Array.isArray(data[k]);}));}
 function titleOf(source){if(source.location==='archivo')return 'Archivo elegido';if(source.key.indexOf('cache')!==-1)return 'Copia de la planilla guardada aquí';if(source.key.indexOf('cuenta-')!==-1)return 'Copia local de una cuenta';if(source.key.indexOf('borrador')!==-1)return 'Trabajo de otra sesión';return 'Guardado de este navegador';}
 function addCopy(source,data,label,partial,path){
  var clients=array(data.clients),orders=array(data.orders),pieces=array(data.list||data.quotes);
  var names=clients.map(function(x){return x&&x.name;}).concat(orders.map(function(x){return x&&x.client;})).filter(function(x){return typeof x==='string'&&x;});names=Array.from(new Set(names));
  copies.push({id:copies.length+1,source:source,data:data,label:label,partial:!!partial,path:path||'',at:dateOf(data),clients:clients.length,orders:orders.length,pieces:pieces.length,names:names,search:names.concat(pieces.map(function(x){return x&&x.name||'';})).join(' ').toLocaleLowerCase('es')});
 }
 function inspect(source,depth){
  depth=depth||0;if(depth>4)return;
  var data=parse(source.value);if(!data||typeof data!=='object')return;
  if(workspace(data))addCopy(source,data,titleOf(source),false,'');
  if(data.order&&typeof data.order==='object'||data.quote&&typeof data.quote==='object')addCopy(source,{at:data.at,orders:data.order?[data.order]:[],list:data.quote?[data.quote]:[],clients:[]},'Trabajo en preparación, sin confirmar',true,'draft');
  if(data.app==='quiron-cotizador-3d-resguardo'){
   if(workspace(data.selected))addCopy(source,data.selected,'Versión examinada anteriormente',!!data.partial,'selected');
   else array(data.sources).slice(0,2000).forEach(function(item){if(item&&typeof item.key==='string')inspect({location:'archivo resguardado',key:item.key,value:item.value},depth+1);});
  }
  ['local','base','remote'].forEach(function(k){if(workspace(data[k]))addCopy(source,data[k],{local:'Versión conservada de tus cambios',base:'Versión anterior al cambio',remote:'Versión recibida durante el cambio'}[k],false,k);});
  if(source.key.indexOf('account-queue:')===0){
   ['after','before'].forEach(function(side){var subset={list:[],orders:[],clients:[],expenses:[],inventory:[],mats:[],printers:[]};var count=0;
    Object.keys(data).forEach(function(key){var change=data[key];if(!change||!groups.includes(change.group)||!change[side]||typeof change[side]!=='object')return;subset[change.group].push(change[side]);count++;});
    if(count)addCopy(source,subset,side==='after'?'Cambios pendientes de sincronizar':'Registros anteriores a los cambios pendientes',true,side);
   });
  }
 }
 function source(location,key,value){return {location:location,key:String(key),value:value};}
 function readLocal(){var out=[];try{
   var profile=parse(localStorage.getItem('quiron-cotizador-3d-cuenta-activa'));identity=profile&&typeof profile.email==='string'?{email:profile.email,uid:typeof profile.uid==='string'?profile.uid:''}:null;
   for(var i=0;i<localStorage.length;i++){var key=localStorage.key(i);if(allowedLocal.test(key))out.push(source('navegador',key,localStorage.getItem(key)));}
  }catch(e){warnings.push('No se pudo leer todo el guardado del navegador. La revisión puede estar incompleta.');}return out;}
 async function readDisk(){
  if(!window.indexedDB){warnings.push('Este navegador no permite revisar el almacenamiento de copias completas.');return [];}
  try{if(typeof indexedDB.databases==='function'){var dbs=await indexedDB.databases();if(!dbs.some(function(d){return d.name==='quiron-cotizador-3d';}))return [];}}catch(e){/* Se intenta abrir la base existente, abortando si no existe. */}
  return new Promise(function(resolve){
   var settled=false,request,timer=setTimeout(function(){finish([],true);},5000);
   function finish(rows,error){if(settled)return;settled=true;clearTimeout(timer);if(error)warnings.push('No se pudo leer la base de copias completas. Conservamos lo que sí pudimos revisar; no damos esta búsqueda por completa.');resolve(rows);}
   try{request=indexedDB.open('quiron-cotizador-3d');}catch(e){finish([],true);return;}
   var absent=false;
   request.onupgradeneeded=function(event){absent=true;event.target.transaction.abort();};
   request.onerror=function(event){event.preventDefault();finish([],!absent);};
   request.onblocked=function(){finish([],true);};
   request.onsuccess=function(){var db=request.result;if(settled){db.close();return;}db.onversionchange=function(){db.close();};
    if(!db.objectStoreNames.contains('kv')){db.close();finish([],true);return;}
    var rows=[],tx;
    try{tx=db.transaction('kv','readonly');var cursor=tx.objectStore('kv').openCursor();cursor.onsuccess=function(){var c=cursor.result;if(!c)return;var key=String(c.key);
      if(allowedDisk.test(key))rows.push(source('copias completas',key,c.value));
      else if(/^bk(?::|$)/.test(key)&&c.value&&c.value.handle)rows.push(source('archivo recordado',key,{fileName:String(c.value.handle.name||''),last:c.value.last||null,notice:'Referencia al archivo, no su contenido. No se abrió ni modificó.'}));
      else if(/^draftfiles(?::|$)/.test(key)&&Array.isArray(c.value))rows.push(source('adjuntos de un borrador',key,c.value.map(function(f){return {name:String(f.name||''),size:f.size,type:f.type,lastModified:f.lastModified};})));
      c.continue();};
    }catch(e){db.close();finish([],true);return;}
    tx.oncomplete=function(){db.close();finish(rows,false);};tx.onabort=tx.onerror=function(){db.close();finish([],true);};
   };
  });
 }
 function pack(){return {app:'quiron-cotizador-3d-resguardo',version:1,capturedAt:new Date().toISOString(),origin:location.origin,accountRemembered:identity,warnings:warnings.slice(),sources:sources,notice:'Resguardo de solo lectura. No importar directamente como copia del cotizador; comparar primero.'};}
 function download(value,name){var blob=new Blob([JSON.stringify(value,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=node('a');a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(function(){URL.revokeObjectURL(url);},60000);}
 function summary(){var lines=['Revisión local del cotizador',location.origin,'Cuenta recordada: '+(identity?identity.email:'no disponible'),sources.length+' fuentes leídas · '+copies.length+' versiones examinables'];
  copies.slice().sort(function(a,b){return b.at-a.at;}).forEach(function(c){lines.push('Copia '+c.id+' · '+c.label+(c.partial?' (parcial)':'')+' · '+c.clients+' clientes · '+c.orders+' pedidos · '+c.pieces+' piezas · '+dateText(c.at));});
  warnings.forEach(function(w){lines.push('Aviso: '+w);});return lines.join('\n');
 }
 function render(){
  var box=$('copies');box.replaceChildren();var query=$('search').value.trim().toLocaleLowerCase('es'),visible=copies.filter(function(c){return !query||c.search.includes(query);}).slice().sort(function(a,b){return b.at-a.at;});
  $('filterStatus').textContent=query?visible.length+' copias coinciden con el nombre buscado.':'';
  visible.forEach(function(c){var card=node('article',undefined,'copy'),head=node('div',undefined,'copy-head'),info=node('div');info.append(node('h3','Copia '+c.id+' · '+c.label),node('p',dateText(c.at),'source'));head.appendChild(info);var button=node('button','Descargar esta copia','secondary');button.type='button';button.onclick=function(){download({app:'quiron-cotizador-3d-resguardo',version:1,origin:location.origin,capturedAt:new Date().toISOString(),source:c.source,path:c.path,partial:c.partial,selected:c.data,notice:'Versión para comparar antes de restaurar. No se aplica automáticamente.'},'cotizador-copia-encontrada-'+c.id+'.json');};head.appendChild(button);card.append(head,node('p',c.clients+' clientes · '+c.orders+' pedidos · '+c.pieces+' piezas','counts'));
   if(c.partial)card.appendChild(node('p','Copia parcial: contiene registros de una operación pendiente, no todos los datos de la cuenta.','partial'));
   if(c.names.length)card.appendChild(node('p','Clientes: '+c.names.slice(0,8).join(', ')+(c.names.length>8?'…':''),'names'));
   var details=node('details');details.append(node('summary','Ver origen de esta copia'),node('p',c.source.location+' · '+c.source.key+(c.path?' · '+c.path:'')));card.appendChild(details);box.appendChild(card);
  });
  $('empty').hidden=!!copies.length||scanning;$('warnings').hidden=!warnings.length;$('warnings').textContent=warnings.join(' ');$('download').disabled=scanning||!sources.length;$('summary').disabled=scanning;$('identity').textContent='Cuenta recordada en este navegador: '+(identity?identity.email:'no disponible');
 }
 async function scan(){
  var epoch=++scanEpoch;scanning=true;$('rescan').disabled=true;$('status').textContent='Revisando las copias guardadas…';$('summaryWrap').hidden=true;$('fileStatus').textContent='';warnings=[];identity=null;copies=[];var local=readLocal();sources=local;render();var disk=await readDisk();if(epoch!==scanEpoch)return;sources=local.concat(disk);sources.forEach(function(item){inspect(item);});scanning=false;$('rescan').disabled=false;
  $('status').textContent=warnings.length?'Revisión parcial: leímos '+sources.length+' fuentes. Revisá los avisos y descargá lo encontrado.':copies.length?'Encontramos '+copies.length+' versiones en '+sources.length+' fuentes. Descargá el resguardo antes de elegir qué recuperar.':'Revisión terminada. No encontramos versiones examinables en este navegador.';render();
 }
 $('context').textContent='Dirección de estas copias: '+location.origin;
 $('download').onclick=function(){download(pack(),'cotizador-resguardo-local-'+new Date().toISOString().slice(0,10)+'.json');$('status').textContent='Se solicitó la descarga del resguardo. Verificá que el archivo aparezca en Descargas; los datos originales siguen sin modificarse.';};
 $('rescan').onclick=scan;$('search').addEventListener('input',render);
 $('summary').onclick=function(){$('summaryWrap').hidden=false;$('summaryText').value=summary();$('summaryText').focus();$('summaryText').select();};
 $('file').onchange=async function(){var epoch=scanEpoch,files=Array.from($('file').files);$('file').value='';var added=0,failed=0;for(var f of files){try{if(f.size>32*1024*1024)throw new Error('size');var raw=await f.text(),data=parse(raw);if(!data||typeof data!=='object')throw new Error('json');if(epoch!==scanEpoch)return;var item=source('archivo',f.name,raw),before=copies.length;inspect(item);if(copies.length===before)throw new Error('format');sources.push(item);added++;}catch(e){failed++;}}
  $('fileStatus').textContent=added+' archivo(s) examinados sin restaurar.'+(failed?' No se pudo examinar '+failed+': usá una copia JSON del cotizador de hasta 32 MB.':'');render();};
 scan();
})();
