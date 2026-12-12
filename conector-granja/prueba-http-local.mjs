import http from 'node:http';
import assert from 'node:assert/strict';
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
const folder=mkdtempSync(join(tmpdir(),'quiron-integracion-'));
const actions=[];
const stub=http.createServer((req,res)=>{
  res.setHeader('Content-Type','application/json');
  if(req.method==='POST'){actions.push(req.url);res.end('{}');return;}
  res.end(JSON.stringify(req.url==='/api/job'?{state:'Printing',progress:{completion:50},job:{file:{name:'Octo'}}}:{result:{status:{print_stats:{state:'paused',filename:'Moon'}}}}));
});
stub.listen(0,'127.0.0.1');await once(stub,'listening');
const url='http://127.0.0.1:'+stub.address().port;
const config=join(folder,'config.json');
writeFileSync(config,JSON.stringify(['octoprint','moonraker'].map(type=>({id:type,name:type,url,type}))));
const port='49323',base='http://127.0.0.1:'+port;
const child=spawn(process.execPath,['servidor.mjs'],{env:{...process.env,QUIRON_FARM_CONFIG:config,QUIRON_DATA_DIR:folder,QUIRON_PORT:port},stdio:'ignore'});
try{
 let d;
 for(let i=0;i<60;i++){try{d=await (await fetch(base+'/api/estado')).json();if(d.machines.every(m=>m.online))break;}catch{}await new Promise(r=>setTimeout(r,100));}
 assert.equal(d.demo,false);assert.equal(d.machines[0].progress,50);assert.equal(d.machines[1].state,'En pausa');
 for(const [act,id] of [['pause','octoprint'],['resume','moonraker']]){
   const r=await fetch(base+'/api/accion/'+act+'/'+id,{method:'POST',headers:{Origin:base,'X-Quiron-Action':'operario'}});assert.equal(r.status,202);
 }
 assert.deepEqual(actions,['/api/job','/printer/print/resume']);
 const invalid=await fetch(base+'/api/accion/resume/octoprint',{method:'POST',headers:{Origin:base,'X-Quiron-Action':'operario'}});assert.equal(invalid.status,409);
 console.log('OK integraci�n de 2 conectores con equipos de prueba: consulta, pausa, reanudaci�n y rechazo de estado incompatible.');
}finally{child.kill();await once(child,'exit');stub.close();rmSync(folder,{force:true,recursive:true});}
