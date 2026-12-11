import http from 'node:http';
import {readFileSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {homedir} from 'node:os';
import {Monitor} from './estado.mjs';

const demo=process.argv.includes('--demo');
const folder=process.env.QUIRON_DATA_DIR || join(homedir(),'.quiron-granja');
if (!demo) mkdirSync(folder,{recursive:true});
const configPath=process.env.QUIRON_FARM_CONFIG || join(folder,'impresoras.json');
let config;
if(demo) config=[{id:'m1',name:'Banco 01'},{id:'m2',name:'Banco 02'},{id:'m3',name:'Banco 03'}];
else {
  try {config=JSON.parse(readFileSync(configPath,'utf8'));} catch {throw Error('Revisá el archivo de configuración: '+configPath);}
}
if(!Array.isArray(config)||!config.length||new Set(config.map(m=>m.id)).size!==config.length) throw Error('Se necesitan impresoras con identificadores únicos.');
for (const m of config) {
  if (!/^[A-Za-z0-9_-]+$/.test(m.id) || !m.name) throw Error('Falta el identificador o el nombre de una máquina.');
  if(!demo && (!/^[a-zA-Z0-9.-]+$/.test(m.host)||!m.serial?.match(/^[A-Za-z0-9]+$/)||!process.env[m.accessCodeEnv]||!m.caFile)) throw Error('Revisá dirección, serie, certificado y variable de código LAN de '+m.name);
}
const monitor=new Monitor(demo?':memory:':join(folder,'historial.sqlite'),config);
const clients=new Map();
if(demo) {
  monitor.report('m1',{gcode_state:'RUNNING',subtask_name:'Soporte',mc_percent:32,mc_remaining_time:47,layer_num:80,total_layer_num:250,nozzle_temper:215,bed_temper:60});
  monitor.report('m2',{gcode_state:'PAUSE',subtask_name:'Carcasa',mc_percent:61});
  setInterval(()=>{monitor.report('m1',{mc_percent:32});monitor.report('m2',{mc_percent:61});},20000).unref();
} else {
  const {connect}=await import('mqtt');
  for(const m of config) {
    const client=connect('mqtts://'+m.host+':8883',{username:'bblp',password:process.env[m.accessCodeEnv],ca:readFileSync(m.caFile),servername:m.tlsName||m.host,rejectUnauthorized:true,reconnectPeriod:5000});
    clients.set(m.id,{client,serial:m.serial});
    client.on('connect',()=>client.subscribe('device/'+m.serial+'/report',(err,grants)=>{
      if(!err && grants?.[0]?.qos!==128) client.publish('device/'+m.serial+'/request',JSON.stringify({pushing:{sequence_id:'0',command:'pushall'}}));
    }));
    client.on('message',(_topic,payload)=>{try{monitor.report(m.id,JSON.parse(payload).print);} catch(e){console.error(m.name+': informe no procesado ('+e.name+')');}});
    client.on('close',()=>monitor.offline(m.id));
    client.on('error',e=>console.error(m.name+': '+(e.code||e.name)));
  }
}
setInterval(()=>monitor.snapshot(),15000).unref();
const port=Number(process.env.QUIRON_PORT||49321);
const address='127.0.0.1:'+port;
const files={'/':['monitor.html','text/html'],'/monitor.html':['monitor.html','text/html'],'/monitor.js':['monitor.js','text/javascript'],'/monitor.css':['monitor.css','text/css']};
const server=http.createServer((req,res)=>{
  const send=(code,type,value)=>{res.writeHead(code,{'Content-Type':type+'; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(value);};
  if(req.headers.host!==address) return send(403,'text/plain','Origen desconocido');
  if(req.method==='GET' && req.url==='/api/estado') return send(200,'application/json',JSON.stringify({...monitor.snapshot(),demo}));
  const cmd=/^\/api\/accion\/(pause|resume)\/([^/]+)$/.exec(req.url);
  if(req.method==='POST' && cmd) {
    if(req.headers.origin!=='http://'+address || req.headers['x-quiron-action']!=='operario') return send(403,'text/plain','Origen desconocido');
    const [,action,id]=cmd;
    const m=monitor.snapshot().machines.find(m=>m.id===id);
    const link=clients.get(id);
    if(demo || !link?.client.connected || !m?.online || m.state!==(action==='pause'?'Imprimiendo':'En pausa')) return send(409,'text/plain','La máquina no está lista para esa acción');
    link.client.publish('device/'+link.serial+'/request',JSON.stringify({print:{sequence_id:String(Date.now()),command:action,param:''}}),{qos:0},err=>send(err?503:202,'text/plain',err?'Error de envío':'Orden enviada. Revisá el estado informado por la impresora.'));
    return;
  }
  if(req.method==='GET' && Object.hasOwn(files,req.url)) {
    const [path,type]=files[req.url]; return send(200,type,readFileSync(new URL(path,import.meta.url)));
  }
  send(404,'text/plain','Recurso desconocido');
});
server.listen(port,'127.0.0.1',()=>console.log('Monitor de Quirón: http://'+address));
