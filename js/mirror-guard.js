/* Una copia incompleta o antigua nunca debe decidir qué borrar o reemplazar en la planilla. */
(function(root){
 'use strict';
 function date(record){var value=record&&(record.updatedAt||record.createdAt),n=Date.parse(value||'');return Number.isFinite(n)?n:0;}
 function inspect(local,remote){
  var result={invalid:false,missing:[],newer:[],safe:true};
  [['clients','clients'],['orders','orders'],['list','quotes']].forEach(function(pair){
   if(!remote||!Array.isArray(remote[pair[1]])){result.invalid=true;return;}
   var current=new Map((local[pair[0]]||[]).filter(Boolean).map(function(r){return [r.id,r];}));
   remote[pair[1]].forEach(function(record){if(!record||typeof record.id!=='string'||!record.id){result.invalid=true;return;}
    var own=current.get(record.id);if(!own)result.missing.push({group:pair[0],id:record.id});else if(date(record)>date(own))result.newer.push({group:pair[0],id:record.id});
   });
  });
  result.safe=!result.invalid&&!result.missing.length&&!result.newer.length;return result;
 }
 var api={inspect:inspect};if(typeof module==='object'&&module.exports)module.exports=api;else root.CotizadorMirrorGuard=api;
})(typeof window!=='undefined'?window:globalThis);
