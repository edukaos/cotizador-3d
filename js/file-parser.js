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
    if(84+n*50===buf.byteLength){if(n>1000000)throw new Error('El STL supera un millón de triángulos. Simplificá el modelo para su vista previa.');pos=new Float32Array(n*9);for(var t=0;t<n;t++){var o=84+t*50+12;for(var j=0;j<9;j++)pos[t*9+j]=dv.getFloat32(o+j*4,true);}}}
  if(!pos){var txt=new TextDecoder().decode(buf),re=/vertex\s+([-+\d.eE]+)\s+([-+\d.eE]+)\s+([-+\d.eE]+)/g,arr=[],mm;
    while((mm=re.exec(txt))){if(arr.length>=9000000)throw new Error('El STL es demasiado grande para la vista previa.');arr.push(+mm[1],+mm[2],+mm[3]);}pos=new Float32Array(arr.slice(0,Math.floor(arr.length/9)*9));}
  return pos.length?meshFrom(pos):null;
}
function meshFrom(pos){
  var count=pos.length/9,vol=0,mn=[Infinity,Infinity,Infinity],mx=[-Infinity,-Infinity,-Infinity];
  for(var i=0;i<count;i++){
    var b=i*9,ax=pos[b],ay=pos[b+1],az=pos[b+2],bx=pos[b+3],by=pos[b+4],bz=pos[b+5],cx=pos[b+6],cy=pos[b+7],cz=pos[b+8];
    vol+=ax*(by*cz-bz*cy)-ay*(bx*cz-bz*cx)+az*(bx*cy-by*cx);
    for(var k=0;k<9;k++){var a=k%3,v=pos[b+k];if(!Number.isFinite(v))throw new Error('El modelo contiene coordenadas inválidas.');if(v<mn[a])mn[a]=v;if(v>mx[a])mx[a]=v;}
  }
  return {positions:pos,count:count,volume:Math.abs(vol)/6/1000,dims:[mx[0]-mn[0],mx[1]-mn[1],mx[2]-mn[2]]};
}

scope.CotizadorFileParser={readEnds:readEnds,gcodeThumb:gcodeThumb,parseGcode:parseGcode,parse3mf:parse3mf,parseSTL:parseSTL};
})(typeof self!=='undefined'?self:window);
