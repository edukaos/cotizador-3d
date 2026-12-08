/* Análisis aislado: terminar el Worker cancela lectura, descompresión y geometría. */
'use strict';
importScripts('lib/jszip-3.10.1.min.js','lib/xmldom-0.9.12.min.js');
self.DOMParser=function(){this.parseFromString=function(xml,type){
  if(/<!DOCTYPE/i.test(xml))throw new Error('El modelo contiene una declaración XML no admitida.');
  return new QuironXML.DOMParser({onError:function(){throw new Error('Modelo XML inválido.');}}).parseFromString(xml,type);
};};
importScripts('model3mf.js','file-parser.js');
self.onmessage=async function(event){
  var file=event.data.file,kind=event.data.kind;
  try{
    if(!(file instanceof Blob)||!['3mf','stl','gcode'].includes(kind))throw new Error('Tipo de archivo no admitido.');
    if(file.size>250*1024*1024)throw new Error('El archivo supera los 250 MB. Exportá una versión más liviana para analizarla.');
    var stage=function(n){self.postMessage({type:'stage',stage:n});},result={};stage(0);
    if(kind==='3mf')result=await CotizadorFileParser.parse3mf(file,stage);
    else if(kind==='stl'){var buffer=await file.arrayBuffer();stage(1);result.mesh=CotizadorFileParser.parseSTL(buffer);stage(2);}
    else{var text=await CotizadorFileParser.readEnds(file);stage(1);result=CotizadorFileParser.parseGcode(text);result.thumb=CotizadorFileParser.gcodeThumb(text);stage(2);
      // La vista 3D sale de las líneas del gcode; si falla, igual quedan el tiempo y el peso.
      try{result.path=CotizadorFileParser.parseGcodePath(file.size<=1200*1024?text:await file.text());}catch(e){result.path=null;}}
    var transfer=[];if(result.mesh)transfer.push(result.mesh.positions.buffer);if(result.path)transfer.push(result.path.positions.buffer);
    self.postMessage({type:'result',result:result},transfer);
  }catch(e){self.postMessage({type:'error',message:/^(El |Tipo |Modelo |Falta |Unidad |Componentes |Triángulo |Vértice |Transformación )/.test(e.message||'')?e.message:'No se pudo leer el archivo. Comprobá que sea un archivo de impresión válido o completá peso y tiempo a mano.'});}
};
