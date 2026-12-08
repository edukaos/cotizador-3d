/* Lectura de archivos compartida con el Worker. No accede a datos de cuentas. */
(function(scope){
'use strict';
function gcodeThumb(t){
  var re=/;\s*thumbnail(_JPG|_PNG)?\s+begin\s+(\d+)x(\d+)[^\n]*\n([\s\S]*?);\s*thumbnail(?:_JPG|_PNG)?\s+end/gi,m,best=null;
  while((m=re.exec(t))){var a=+m[2]*+m[3];if(!best||a>best.a)best={a:a,type:(m[1]||'').toUpperCase()==='_JPG'?'jpeg':'png',data:m[4].replace(/^;\s?/gm,'').replace(/\s+/g,'')};}
  return best?'data:image/'+best.type+';base64,'+best.data:null;
}
function readEnds(file){
  var N=600*1024;
  if(file.size<=N*2)return file.text();
  return Promise.all([file.slice(0,N).text(),file.slice(file.size-N).text()]).then(function(a){return a[0]+'\n'+a[1];});
}
function durToSec(s){
  if(!s)return 0;var t=0,m;
  if((m=/(\d+)\s*d/i.exec(s)))t+=+m[1]*86400;
  if((m=/(\d+)\s*h/i.exec(s)))t+=+m[1]*3600;
  if((m=/(\d+)\s*m(?!s)/i.exec(s)))t+=+m[1]*60;
  if((m=/(\d+)\s*s/i.exec(s)))t+=+m[1];
  if(!t&&/^\s*\d+\s*$/.test(s))t=+s;
  return t;
}
function parseGcode(t){
  var r={},m;
  if(/BambuStudio/i.test(t))r.source='Bambu Studio';else if(/OrcaSlicer/i.test(t))r.source='OrcaSlicer';
  else if(/PrusaSlicer/i.test(t))r.source='PrusaSlicer';else if(/Cura/i.test(t))r.source='Cura';else if(/SuperSlicer/i.test(t))r.source='SuperSlicer';
  if((m=/total estimated time\s*[:=]\s*([0-9dhms ]+)/i.exec(t)))r.sec=durToSec(m[1]);
  else if((m=/estimated printing time(?:\s*\(normal mode\))?\s*[:=]\s*([0-9dhms ]+)/i.exec(t)))r.sec=durToSec(m[1]);
  else if((m=/model printing time\s*[:=]\s*([0-9dhms ]+)/i.exec(t)))r.sec=durToSec(m[1]);
  else if((m=/^;\s*TIME\s*:\s*(\d+)/mi.exec(t)))r.sec=+m[1];
  else if((m=/;\s*PRINT\.TIME\s*:\s*(\d+)/i.exec(t)))r.sec=+m[1];
  if((m=/total filament (?:used|weight)\s*\[g\]\s*[:=]\s*([\d.]+)/i.exec(t)))r.g=+m[1];
  else if((m=/filament used\s*\[g\]\s*[:=]\s*([\d.,\s]+)/i.exec(t)))r.g=m[1].split(/[,\s]+/).reduce(function(a,b){return a+(parseFloat(b)||0);},0);
  else if((m=/;\s*Filament used\s*:\s*([\d.]+)\s*m\b/i.exec(t)))r.meters=+m[1];
  else if((m=/;\s*EXTRUDER_TRAIN\.0\.MATERIAL\.VOLUME_USED\s*:\s*([\d.]+)/i.exec(t)))r.meters=(+m[1])/2405;
  return r;
}
// --- 3mf ---
function attr(s,name){var m=new RegExp('\\b'+name+'="([^"]*)"').exec(s);return m?m[1]:null;}
async function parse3mf(file,onStage){
  onStage=onStage||function(){};onStage(0);
  var zip=await scope.JSZip.loadAsync(file);
  var total=Object.values(zip.files).reduce(function(n,entry){return n+(entry._data&&entry._data.uncompressedSize||0);},0);
  if(total>256*1024*1024)throw new Error('El 3MF expandido supera los 256 MB. Exportá una versión más liviana para analizarla.');
  onStage(1);
  var r={};
  var si=zip.file(/slice_info\.config$/i)[0];
  if(si){
    var x=await si.async('string'),sec=0,g=0,mm,re=/<metadata\b[^>]*>/g;
    while((mm=re.exec(x))){var k=attr(mm[0],'key'),v=parseFloat(attr(mm[0],'value'));if(k==='prediction'&&v)sec+=v;if(k==='weight'&&v)g+=v;}
    if(sec)r.sec=sec;if(g)r.g=g;
    r.source=/Orca/i.test(x)?'OrcaSlicer':'Bambu Studio';
  }
  if(!r.sec&&!r.g){
    var gc=zip.file(/\.gcode$/i);
    if(gc.length){var gt=await gc[0].async('string');var p=parseGcode(gt.slice(0,600000)+'\n'+gt.slice(-600000));Object.assign(r,p);}
  }
  var pngs=zip.file(/Metadata\/plate_\d+\.png$/i);if(!pngs.length)pngs=zip.file(/Metadata\/thumbnail\.png$/i);
  if(pngs.length)r.thumb='data:image/png;base64,'+(await pngs[0].async('base64'));
  onStage(2);
  var models=zip.file(/\.model$/i),files=[];
  for(var i=0;i<models.length;i++)files.push({path:models[i].name,xml:await models[i].async('string')});
  var positions=scope.Cotizador3MF(files);if(positions.length)r.mesh=meshFrom(positions);
  return r;
}
// --- stl ---
function parseSTL(buf){
  var dv=new DataView(buf),pos=null;
  if(buf.byteLength>=84){var n=dv.getUint32(80,true);
    if(84+n*50===buf.byteLength){if(n>5000000)throw new Error('El STL supera los 5 millones de triángulos. Exportá una versión más liviana para la vista previa.');pos=new Float32Array(n*9);for(var t=0;t<n;t++){var o=84+t*50+12;for(var j=0;j<9;j++)pos[t*9+j]=dv.getFloat32(o+j*4,true);}}}
  if(!pos){var txt=new TextDecoder().decode(buf),re=/vertex\s+([-+\d.eE]+)\s+([-+\d.eE]+)\s+([-+\d.eE]+)/g,arr=[],mm;
    while((mm=re.exec(txt))){if(arr.length>=45000000)throw new Error('El STL supera los 5 millones de triángulos. Exportá una versión más liviana para la vista previa.');arr.push(+mm[1],+mm[2],+mm[3]);}pos=new Float32Array(arr.slice(0,Math.floor(arr.length/9)*9));}
  return pos.length?meshFrom(pos):null;
}
function meshFrom(pos){
  var count=pos.length/9,vol=0,mn=[Infinity,Infinity,Infinity],mx=[-Infinity,-Infinity,-Infinity];
  for(var i=0;i<count;i++){
    var b=i*9,ax=pos[b],ay=pos[b+1],az=pos[b+2],bx=pos[b+3],by=pos[b+4],bz=pos[b+5],cx=pos[b+6],cy=pos[b+7],cz=pos[b+8];
    vol+=ax*(by*cz-bz*cy)-ay*(bx*cz-bz*cx)+az*(bx*cy-by*cx);
    for(var k=0;k<9;k++){var a=k%3,v=pos[b+k];if(!Number.isFinite(v))throw new Error('El modelo contiene coordenadas inválidas.');if(v<mn[a])mn[a]=v;if(v>mx[a])mx[a]=v;}
  }
  var view=count>VIEW_MAX?simplify(pos,mn,mx,VIEW_MAX):null;
  return {positions:view||pos,count:count,shown:view?view.length/9:count,simplified:!!view,volume:Math.abs(vol)/6/1000,dims:[mx[0]-mn[0],mx[1]-mn[1],mx[2]-mn[2]]};
}
/* Solo para la vista: junta los puntos que caen en la misma celda de una grilla y descarta los triángulos que quedan aplastados.
   Las medidas y el volumen se calculan antes, con el modelo completo. */
var VIEW_MAX=500000;
function simplify(pos,mn,mx,target){
  var count=pos.length/9,size=Math.max(mx[0]-mn[0],mx[1]-mn[1],mx[2]-mn[2])||1,area=0,best=null;
  // Tamaño de celda según la superficie: quedan unos dos triángulos por celda ocupada.
  for(var a=0;a<pos.length;a+=9){var ux=pos[a+3]-pos[a],uy=pos[a+4]-pos[a+1],uz=pos[a+5]-pos[a+2],vx=pos[a+6]-pos[a],vy=pos[a+7]-pos[a+1],vz=pos[a+8]-pos[a+2],cx=uy*vz-uz*vy,cy=uz*vx-ux*vz,cz=ux*vy-uy*vx;area+=Math.sqrt(cx*cx+cy*cy+cz*cz)/2;}
  var N=Math.max(16,Math.min(1290,Math.floor(size/(Math.sqrt(2*area/target)*1.15)||64)));
  for(var pass=0;pass<4;pass++){
    var cell=size/N,cells=new Map(),rep=[],out=new Float32Array(Math.min(pos.length,target*9*2)),o=0,full=false;
    var ids=[0,0,0];
    for(var t=0;t<count&&!full;t++){
      for(var v=0;v<3;v++){var b=t*9+v*3,ix=Math.min(N-1,Math.floor((pos[b]-mn[0])/cell)),iy=Math.min(N-1,Math.floor((pos[b+1]-mn[1])/cell)),iz=Math.min(N-1,Math.floor((pos[b+2]-mn[2])/cell));
        var key=(ix*N+iy)*N+iz,id=cells.get(key);if(id===undefined){id=rep.length/3;cells.set(key,id);rep.push(pos[b],pos[b+1],pos[b+2]);}ids[v]=id;}
      if(ids[0]===ids[1]||ids[1]===ids[2]||ids[0]===ids[2])continue;
      if(o+9>out.length){full=true;break;}
      for(var w=0;w<3;w++){out[o++]=rep[ids[w]*3];out[o++]=rep[ids[w]*3+1];out[o++]=rep[ids[w]*3+2];}
    }
    var tris=o/9;
    if(!full&&tris<=target){best=out.slice(0,o);break;}
    N=Math.max(16,Math.min(1290,Math.floor(N*Math.sqrt(target/(full?count:tris))*0.9)));
  }
  return best;
}

// --- recorrido del gcode (vista 3D de las líneas que extruyen) ---
/* Devuelve los tramos con extrusión como pares de puntos (x,y,z,x,y,z), sin la purga fuera de la pieza ni los viajes.
   La línea de purga del inicio no se dibuja: si el slicer marca las capas, se empieza desde la primera.
   Tramos muy cortos se juntan, y si quedan demasiados se dibuja una capa de cada tantas para no trabar el navegador. */
var PATH_MAX=1500000,PATH_MIN=0.4;
function parseGcodePath(text){
  var layers=[],cur=null,curZ=NaN,total=0;
  var x=0,y=0,z=0,e=0,absXYZ=true,absE=true,sx=0,sy=0,sz=0,pend=false;
  function flush(){if(pend&&(x!==sx||y!==sy||z!==sz))push(sx,sy,sz,x,y,z);pend=false;}
  function push(ax,ay,az,bx,by,bz){
    if(!cur||(!marked&&az!==curZ)){curZ=az;cur={pts:[]};layers.push(cur);}
    cur.pts.push(ax,ay,az,bx,by,bz);total++;
  }
  var lines=text.split('\n'),n=lines.length,marker=/^\s*;\s*(LAYER:\s*-?\d|LAYER_CHANGE|CHANGE_LAYER)/i,marked=lines.some(function(l){return marker.test(l);}),active=!marked;
  for(var i=0;i<n;i++){
    var raw=lines[i],c=raw.indexOf(';');if(marked&&marker.test(raw)){flush();active=true;cur=null;}var s=(c>=0?raw.slice(0,c):raw).trim();if(!s)continue;
    var cmd=s.split(/\s+/)[0].toUpperCase();
    if(cmd==='G90'){absXYZ=true;absE=true;continue;}
    if(cmd==='G91'){absXYZ=false;absE=false;continue;}
    if(cmd==='M82'){absE=true;continue;}
    if(cmd==='M83'){absE=false;continue;}
    if(cmd==='G92'){var m92=/E\s*(-?[\d.]+)/i.exec(s);if(m92)e=+m92[1];continue;}
    if(cmd!=='G0'&&cmd!=='G1'&&cmd!=='G2'&&cmd!=='G3'&&cmd!=='G00'&&cmd!=='G01')continue;
    var nx=x,ny=y,nz=z,de=0,re=/([XYZE])\s*(-?[\d.]+(?:e-?\d+)?)/gi,m;
    while((m=re.exec(s))){var a=m[1].toUpperCase(),v=+m[2];if(!Number.isFinite(v))continue;
      if(a==='X')nx=absXYZ?v:x+v;else if(a==='Y')ny=absXYZ?v:y+v;else if(a==='Z')nz=absXYZ?v:z+v;
      else{if(absE){de=v-e;e=v;}else{de=v;e+=v;}}}
    var moved=nx!==x||ny!==y||nz!==z;
    if(!moved)continue;
    if(active&&de>0&&(nx!==x||ny!==y)&&Math.abs(nz-z)<2){
      if(!pend){sx=x;sy=y;sz=z;pend=true;}
      x=nx;y=ny;z=nz;
      var dx=x-sx,dy=y-sy,dz=z-sz;if(dx*dx+dy*dy+dz*dz>=PATH_MIN*PATH_MIN)flush();
    }else{flush();x=nx;y=ny;z=nz;}
  }
  flush();
  if(!total)return null;
  var step=Math.max(1,Math.ceil(total/PATH_MAX)),keep=[],count=0;
  for(var L=0;L<layers.length;L++){if(step>1&&L%step&&L!==layers.length-1)continue;keep.push(layers[L]);count+=layers[L].pts.length;}
  var pos=new Float32Array(count),o=0,mn=[Infinity,Infinity,Infinity],mx=[-Infinity,-Infinity,-Infinity];
  keep.forEach(function(l){for(var k=0;k<l.pts.length;k++){var v=l.pts[k];pos[o++]=v;var a=k%3;if(v<mn[a])mn[a]=v;if(v>mx[a])mx[a]=v;}});
  return {positions:pos,segments:count/6,layers:layers.length,dims:[mx[0]-mn[0],mx[1]-mn[1],mx[2]-mn[2]]};
}

scope.CotizadorFileParser={readEnds:readEnds,gcodeThumb:gcodeThumb,parseGcode:parseGcode,parseGcodePath:parseGcodePath,parse3mf:parse3mf,parseSTL:parseSTL};
})(typeof self!=='undefined'?self:window);
