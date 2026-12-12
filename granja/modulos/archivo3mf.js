'use strict';
// Inspección del índice ZIP sin descomprimir ni ejecutar el contenido.
// Solo preclasifica archivos, no valida la geometría ni el G-code.
async function indice3mf(file){
  const invalid=()=>{throw Error('El índice del 3MF está dañado o no es compatible.');};
  const tail=new DataView(await file.slice(-65557).arrayBuffer());
  let i=tail.byteLength-22;
  while(i>=0&&(tail.getUint32(i,true)!==0x06054b50||i+22+tail.getUint16(i+20,true)!==tail.byteLength))i--;
  if(i<0||tail.getUint32(i+4,true))invalid();
  const count=tail.getUint16(i+10,true),bytes=tail.getUint32(i+12,true),offset=tail.getUint32(i+16,true);
  if(!count||count>10000||bytes>4194304||offset+bytes!==file.size-tail.byteLength+i)invalid();
  const index=new DataView(await file.slice(offset,offset+bytes).arrayBuffer());
  const decoder=new TextDecoder();
  let pos=0,models=0,plates=0;
  for(let k=0;k<count;k++){
    if(pos+46>bytes||index.getUint32(pos,true)!==0x02014b50||index.getUint16(pos+8,true)&1)invalid();
    const length=index.getUint16(pos+28,true),size=index.getUint32(pos+24,true);
    const next=pos+46+length+index.getUint16(pos+30,true)+index.getUint16(pos+32,true);
    if(next>bytes||index.getUint32(pos+42,true)+30>offset)invalid();
    const path=decoder.decode(new Uint8Array(index.buffer,pos+46,length));
    if(size&&/^3D\/.+\.model$/i.test(path))models++;
    if(size&&/^Metadata\/plate_\d+\.gcode$/i.test(path))plates++;
    pos=next;
  }
  if(pos!==bytes)invalid();
  return {models,plates};
}
if(typeof module!=='undefined')module.exports=indice3mf;
