/* Interpreta unidades, componentes e instancias del build de un 3MF. */
(function(){
  'use strict';
  var factors={micron:0.001,millimeter:1,centimeter:10,inch:25.4,foot:304.8,meter:1000};
  var MAX_FLOATS=45000000; // 5 millones de triángulos
  function nodes(parent,name){return Array.from(parent.childNodes||[]).filter(function(n){return n.localName===name;});}
  function child(parent,name){return nodes(parent,name)[0];}
  function pathOf(from,target){var bits=(target[0]==='/'?target:from.slice(0,from.lastIndexOf('/')+1)+target).replace(/^\//,'').split('/'),out=[];bits.forEach(function(x){if(x==='..')out.pop();else if(x&&x!=='.')out.push(x);});return out.join('/');}
  function matrix(text){if(!text)return null;var m=text.trim().split(/\s+/).map(Number);if(m.length!==12||!m.every(Number.isFinite))throw new Error('Transformación 3MF inválida.');return m;}
  function attrOf(tag,name){var m=new RegExp('\\s'+name+'\\s*=\\s*"([^"]*)"').exec(tag)||new RegExp('\\s'+name+"\\s*=\\s*'([^']*)'").exec(tag);return m?m[1]:null;}
  /* Las mallas se leen aparte, con expresiones simples: armar un árbol XML con millones de vértices gasta demasiada memoria. */
  function readMesh(xml){
    var vs=[],tri=[],re=/<(?:\w+:)?vertex\b([^>]*)>/g,m;
    var vblock=/<(?:\w+:)?vertices\b[^>]*>([\s\S]*?)<\/(?:\w+:)?vertices>/.exec(xml),tblock=/<(?:\w+:)?triangles\b[^>]*>([\s\S]*?)<\/(?:\w+:)?triangles>/.exec(xml);
    if(!vblock||!tblock)return null;
    while((m=re.exec(vblock[1]))){var x=Number(attrOf(m[1],'x')),y=Number(attrOf(m[1],'y')),z=Number(attrOf(m[1],'z'));if(!Number.isFinite(x)||!Number.isFinite(y)||!Number.isFinite(z))throw new Error('Vértice 3MF inválido.');vs.push(x,y,z);}
    var rt=/<(?:\w+:)?triangle\b([^>]*)>/g;
    while((m=rt.exec(tblock[1]))){tri.push(Number(attrOf(m[1],'v1')),Number(attrOf(m[1],'v2')),Number(attrOf(m[1],'v3')));}
    return {vertices:new Float64Array(vs),triangles:tri};
  }
  (typeof self!=='undefined'?self:window).Cotizador3MF=function(files){
    var models={},out=new Float32Array(1<<20),used=0;
    function grow(n){if(used+n<=out.length)return;if(used+n>MAX_FLOATS)throw new Error('El modelo supera los 5 millones de triángulos. Exportá una versión más liviana para la vista previa.');var next=new Float32Array(Math.min(MAX_FLOATS,Math.max(out.length*2,used+n)));next.set(out.subarray(0,used));out=next;}
    files.forEach(function(file){
      var meshes=[];
      var xml=file.xml.replace(/<((?:\w+:)?mesh)\b(?:[^>]*[^\/>])?>[\s\S]*?<\/\1>/g,function(block){meshes.push(block);return '<mesh data-k="'+(meshes.length-1)+'"/>';});
      var doc=new DOMParser().parseFromString(xml,'application/xml');if(doc.getElementsByTagName('parsererror').length)throw new Error('Modelo 3MF inválido.');var model=doc.documentElement,factor=factors[model.getAttribute('unit')||'millimeter'];if(!factor)throw new Error('Unidad 3MF desconocida.');var resources=child(model,'resources'),objects={};if(resources)nodes(resources,'object').forEach(function(o){objects[o.getAttribute('id')]=o;});models[file.path.replace(/^\//,'')]={model:model,factor:factor,objects:objects,meshes:meshes,cache:{}};});
    function buildObject(path,id,chain,transforms){
      var key=path+'#'+id;if(chain.indexOf(key)>=0||chain.length>32)throw new Error('Componentes 3MF circulares.');var record=models[path],object=record&&record.objects[id];if(!object)throw new Error('Falta un componente del archivo 3MF.');
      var mesh=child(object,'mesh'),components=child(object,'components');
      if(mesh){
        var k=mesh.getAttribute('data-k'),data=record.cache[k];
        if(data===undefined)data=record.cache[k]=record.meshes[Number(k)]!==undefined?readMesh(record.meshes[Number(k)]):null;
        if(data){
          var V=data.vertices,T=data.triangles,f=record.factor,nv=V.length/3;grow(T.length*3);
          var mats=transforms.map(function(tr){return {m:matrix(tr.text),f:tr.factor};});
          for(var i=0;i<T.length;i++){var vi=T[i];if(!(vi>=0&&vi<nv&&vi===Math.floor(vi)))throw new Error('Triángulo 3MF inválido.');
            var x=V[vi*3]*f,y=V[vi*3+1]*f,z=V[vi*3+2]*f;
            for(var j=0;j<mats.length;j++){var M=mats[j].m;if(!M)continue;var g=mats[j].f,nx=x*M[0]+y*M[3]+z*M[6]+M[9]*g,ny=x*M[1]+y*M[4]+z*M[7]+M[10]*g,nz=x*M[2]+y*M[5]+z*M[8]+M[11]*g;x=nx;y=ny;z=nz;}
            out[used++]=x;out[used++]=y;out[used++]=z;}
        }
      }
      if(components)nodes(components,'component').forEach(function(c){var attr=Array.from(c.attributes).find(function(a){return a.localName==='path';}),target=attr?pathOf(path,attr.value):path;buildObject(target,c.getAttribute('objectid'),chain.concat(key),[{text:c.getAttribute('transform'),factor:record.factor}].concat(transforms));});
    }
    var root=Object.keys(models).find(function(p){return /^3d\/3dmodel\.model$/i.test(p);})||Object.keys(models).find(function(p){return child(models[p].model,'build');});if(!root)return new Float32Array();var record=models[root],build=child(record.model,'build');if(!build)return new Float32Array();
    nodes(build,'item').forEach(function(item){buildObject(root,item.getAttribute('objectid'),[],[{text:item.getAttribute('transform'),factor:record.factor}]);});
    return out.slice(0,used);
  };
})();
