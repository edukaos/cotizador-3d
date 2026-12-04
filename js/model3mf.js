/* Interpreta unidades, componentes e instancias del build de un 3MF. */
(function(){
  'use strict';
  var factors={micron:0.001,millimeter:1,centimeter:10,inch:25.4,foot:304.8,meter:1000};
  function nodes(parent,name){return Array.from(parent.childNodes||[]).filter(function(n){return n.localName===name;});}
  function child(parent,name){return nodes(parent,name)[0];}
  function pathOf(from,target){var bits=(target[0]==='/'?target:from.slice(0,from.lastIndexOf('/')+1)+target).replace(/^\//,'').split('/'),out=[];bits.forEach(function(x){if(x==='..')out.pop();else if(x&&x!=='.')out.push(x);});return out.join('/');}
  function transform(point,text,factor){if(!text)return point;var m=text.trim().split(/\s+/).map(Number);if(m.length!==12||!m.every(Number.isFinite))throw new Error('Transformación 3MF inválida.');var x=point[0],y=point[1],z=point[2];return [x*m[0]+y*m[3]+z*m[6]+m[9]*factor,x*m[1]+y*m[4]+z*m[7]+m[10]*factor,x*m[2]+y*m[5]+z*m[8]+m[11]*factor];}
  (typeof self!=='undefined'?self:window).Cotizador3MF=function(files){
    var models={},output=[];
    files.forEach(function(file){var doc=new DOMParser().parseFromString(file.xml,'application/xml');if(doc.getElementsByTagName('parsererror').length)throw new Error('Modelo 3MF inválido.');var model=doc.documentElement,factor=factors[model.getAttribute('unit')||'millimeter'];if(!factor)throw new Error('Unidad 3MF desconocida.');var resources=child(model,'resources'),objects={};if(resources)nodes(resources,'object').forEach(function(o){objects[o.getAttribute('id')]=o;});models[file.path.replace(/^\//,'')]={model:model,factor:factor,objects:objects};});
    function buildObject(path,id,chain,transforms){
      var key=path+'#'+id;if(chain.indexOf(key)>=0||chain.length>32)throw new Error('Componentes 3MF circulares.');var record=models[path],object=record&&record.objects[id];if(!object)throw new Error('Falta un componente del archivo 3MF.');
      var mesh=child(object,'mesh'),components=child(object,'components');
      if(mesh){var vs=child(mesh,'vertices'),ts=child(mesh,'triangles');if(!vs||!ts)return;var vertices=nodes(vs,'vertex').map(function(v){return ['x','y','z'].map(function(k){var n=Number(v.getAttribute(k))*record.factor;if(!Number.isFinite(n))throw new Error('Vértice 3MF inválido.');return n;});});
        nodes(ts,'triangle').forEach(function(t){['v1','v2','v3'].forEach(function(k){var p=vertices[Number(t.getAttribute(k))];if(!p)throw new Error('Triángulo 3MF inválido.');transforms.forEach(function(tr){p=transform(p,tr.text,tr.factor);});output.push(p[0],p[1],p[2]);if(output.length>9000000)throw new Error('El modelo es demasiado grande para la vista previa.');});});
      }
      if(components)nodes(components,'component').forEach(function(c){var attr=Array.from(c.attributes).find(function(a){return a.localName==='path';}),target=attr?pathOf(path,attr.value):path;buildObject(target,c.getAttribute('objectid'),chain.concat(key),[{text:c.getAttribute('transform'),factor:record.factor}].concat(transforms));});
    }
    var root=Object.keys(models).find(function(p){return /^3d\/3dmodel\.model$/i.test(p);})||Object.keys(models).find(function(p){return child(models[p].model,'build');});if(!root)return new Float32Array();var record=models[root],build=child(record.model,'build');if(!build)return new Float32Array();
    nodes(build,'item').forEach(function(item){buildObject(root,item.getAttribute('objectid'),[],[{text:item.getAttribute('transform'),factor:record.factor}]);});
    return new Float32Array(output);
  };
})();
