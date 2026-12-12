import {connect} from 'node:tls';
import {readFileSync} from 'node:fs';
import {once} from 'node:events';

const maxFrame = 4 * 1024 * 1024;
const isJPEG = buf => buf.length >= 4 && buf.readUInt16BE(0) === 0xffd8 && buf.readUInt16BE(buf.length-2) === 0xffd9;

export async function* bambuFrames(source) {
  let data = Buffer.alloc(0);
  for await (const chunk of source) {
    data = Buffer.concat([data,chunk]);
    while (data.length >= 16) {
      const length = data.readUInt32LE(0);
      if (length < 4 || length > maxFrame) throw Error('Tamaño de imagen inválido');
      if (data.length < 16 + length) break;
      const jpeg = data.subarray(16,16 + length);
      if (!isJPEG(jpeg)) throw Error('Imagen dañada');
      yield jpeg;
      data = data.subarray(16 + length);
    }
  }
}

async function* fromBambu(machine,signal) {
  const code = process.env[machine.accessCodeEnv];
  if (!code || Buffer.byteLength(code)>32) throw Error('Falta la configuración LAN');
  const socket = connect({
    host:machine.host,port:6000,ca:readFileSync(machine.caFile),
    servername:machine.tlsName || machine.serial,rejectUnauthorized:true,signal
  });
  try {
    await once(socket,'secureConnect',{signal});
    const auth = Buffer.alloc(80);
    auth.writeUInt32LE(64,0);
    auth.writeUInt32LE(0x3000,4);
    auth.write('bblp',16);
    auth.write(code,48);
    socket.write(auth);
    yield* bambuFrames(socket);
  } finally {
    socket.destroy();
  }
}

async function* fromMjpeg(camera,signal) {
  const url = new URL(camera.url);
  if (!['http:','https:'].includes(url.protocol) || url.username || url.password) throw Error('Fuente inválida');
  const headers = {};
  if (camera.tokenEnv) {
    if(url.protocol!=='https:') throw Error('La clave requiere HTTPS');
    const token=process.env[camera.tokenEnv];
    if (!token) throw Error('Falta la clave de la cámara');
    headers.Authorization='Bearer '+token;
  }
  const response = await fetch(url,{signal,redirect:'error',headers});
  if (!response.ok || !response.headers.get('content-type')?.toLowerCase().startsWith('multipart/x-mixed-replace')) throw Error('Video no disponible');
  let data=Buffer.alloc(0);
  const start=Buffer.from([0xff,0xd8]), end=Buffer.from([0xff,0xd9]);
  for await (const bytes of response.body) {
    data=Buffer.concat([data,bytes]);
    while(data.length){
      const offset=data.indexOf(start);
      if(offset<0){data=data.subarray(-1);break;}
      data=data.subarray(offset);
      const stop=data.indexOf(end,2);
      if(stop<0)break;
      if(stop+2>maxFrame)throw Error('Imagen demasiado grande');
      yield data.subarray(0,stop+2);
      data=data.subarray(stop+2);
    }
    if(data.length>maxFrame)throw Error('Flujo inválido');
  }
}

export function supportsCamera(m){
  return (m.camera?.type==='bambu-jpeg' && (!m.type || m.type==='bambu')) ||
    (m.camera?.type==='mjpeg' && Boolean(m.camera.url));
}

export function cameraService(config){
  let occupied = false;
  return async function stream(req,res,id){
    const machine = config.find(m=>m.id===id);
    res.setHeader('Cache-Control','no-store');
    res.setHeader('Cross-Origin-Resource-Policy','same-origin');
    if(req.headers['x-quiron-camera']!=='view' || (req.headers.origin && req.headers.origin!=='http://'+req.headers.host)){
      res.writeHead(403).end();return;
    }
    if(!machine || !supportsCamera(machine)){res.writeHead(404).end();return;}
    if(occupied){res.writeHead(409).end();return;}
    occupied=true;
    const controller=new AbortController();
    const {signal}=controller;
    const stop=()=>controller.abort();
    res.once('close',stop);
    const timeout=setTimeout(stop,12000);
    try{
      const frames=machine.camera.type==='mjpeg'?fromMjpeg(machine.camera,signal):fromBambu(machine,signal);
      for await(const frame of frames){
        if(signal.aborted)break;
        timeout.refresh();
        if(!res.headersSent)res.writeHead(200,{'Content-Type':'application/octet-stream','X-Content-Type-Options':'nosniff'});
        const length=Buffer.alloc(4);
        length.writeUInt32BE(frame.length);
        if(!res.write(Buffer.concat([length,frame])))await once(res,'drain',{signal});
      }
    }catch{
      // No exponer datos de configuración ni credenciales en el navegador.
    }finally{
      clearTimeout(timeout);
      controller.abort();
      occupied=false;
      if(!res.destroyed){
        if(!res.headersSent)res.writeHead(502);
        res.end();
      }
    }
  };
}
