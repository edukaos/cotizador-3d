import {test} from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {randomUUID} from 'node:crypto';
import {mkdtempSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {createFarm} from '../conector-granja/taller.mjs';
import {initial,apply} from '../conector-granja/operaciones.mjs';

test('rechaza direcciones LAN sin TLS',()=>{
  assert.throws(()=>createFarm({origin:'http://192.168.1.20:49322',file:':memory:'}),/HTTPS/);
});
test('dos puestos, cuatro roles y reinicio de la PC servidor',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'granja-')),file=join(dir,'ensayo.sqlite');
  let server,origin;
  const password=randomUUID(),code=randomUUID();
  async function start(){
    const port=30000+Math.floor(Math.random()*22000);
    origin='http://127.0.0.1:'+port;
    ({server}=createFarm({origin,file,bootstrap:code}));
    server.listen(port,'127.0.0.1');await once(server,'listening');
  }
  async function stop(){
    server.close();server.closeAllConnections();await once(server,'close');
  }
  await start();
  t.after(async()=>{if(server.listening)await stop();rmSync(dir,{recursive:true,force:true});});
  function client(uid){
    let cookie='';
    const send=async (route,body,headers={})=>{
      const r=await fetch(origin+route,{method:body?'POST':'GET',headers:{cookie,origin,'X-Cuenta':String(uid),'X-Quiron':'taller','Content-Type':'application/json',...headers},body:body?JSON.stringify(body):undefined});
      if(r.headers.has('set-cookie'))cookie=r.headers.get('set-cookie').split(';')[0];
      return {status:r.status,data:r.headers.get('content-type').includes('application/json')?await r.json():await r.text()};
    };
    send.ok=async(route,body)=>{
      const res=await send(route,body);assert.equal(res.status,200,route+' '+JSON.stringify(res.data).slice(0,120));return res.data;
    };
    send.cmd=(action,version=1,request=randomUUID())=>send('/api/action',{action,version,request});
    return send;
  }
  const [root,op,sup,sales]=[1,2,3,4].map(client);
  const login=async(c,login)=>c.ok('/api/login',{login,password,code});
  await t.test('alta inicial protegida y usuarios individuales',async()=>{
    assert.equal((await root('/api/state')).status,401);
    assert.equal((await root('/api/login',{login:'root',password})).status,403);
    await login(root,'root');
    for(const [login,role,c] of [['operario','Operario',op],['jefe','Supervisor',sup],['ventas','Comercial',sales]]){
      await root.ok('/api/users',{id:0,login,password,role,enabled:true});
      await c.ok('/api/login',{login,password});
    }
    const users=await root.ok('/api/users');assert.equal(users.length,4);
    assert.doesNotMatch(JSON.stringify(users),/secret|salt|password/);
    await op.ok('/api/preference',{key:'guide_cola',value:true});
    assert.equal((await op.ok('/api/state')).preferences.guide_cola,true);
    assert.equal((await sup.ok('/api/state')).preferences.guide_cola,undefined);
    assert.equal((await op('/api/preference',{key:'guide_fake',value:true})).status,400);
    assert.equal((await op('/api/preference',{key:'light',value:true},{origin:'https://example.org'})).status,403);
    assert.equal((await op('/api/state',null,{'X-Cuenta':'1'})).status,401);
  });
  await t.test('operación y supervisión sin información comercial, ni siquiera en el HTML inicial',async()=>{
    await sales.ok('/api/business',{job:104,company:'Secreto comercial',quote:12345678,invoice:'COM-X',received:800,version:0});
    assert.equal((await root.ok('/api/business'))[0].received,800);
    for(const c of [op,sup]){
      for(const path of ['business','users','audit'])assert.equal((await c('/api/'+path)).status,403);
      assert.equal((await c('/api/business',{job:104})).status,403);
      assert.equal((await c('/api/users',{role:'Administrador'})).status,403);
      const html=await c.ok('/');
      assert.doesNotMatch(html+JSON.stringify(await c.ok('/api/state')),/Secreto comercial|12345678|COM-X|facturacion\.js|empresas\.js|"sale"|"price"|"cost"/);
      assert.equal((await c('/modulos/empresas.js')).status,404);
      for(const [,src] of html.matchAll(/(?:src|href)="([^"]+)"/g))await c.ok('/'+src);
    }
    assert.ok(!(await sales.ok('/api/state')).factory);
    assert.equal((await sales.cmd({type:'start',id:104,n:6,sector:'Sector A'})).status,403);
    assert.equal((await op.cmd({type:'dropDevice',n:6})).status,403);
    assert.equal((await sup.cmd({type:'company'})).status,403);
  });
  await t.test('dos asignaciones simultáneas, solo una reserva y una acción',async()=>{
    const start={type:'start',n:6,id:104,sector:'Sector A'};
    const [a,b]=await Promise.all([op.cmd(start),sup.cmd(start)]);
    assert.deepEqual([a.status,b.status].sort(),[200,409]);
    const {factory:f}=await op.ok('/api/state');
    assert.equal(f.spools[0].reserved,576);assert.equal(f.jobs[0].attempt,1);
    assert.equal((await op.cmd(start,2)).status,409);
    assert.equal((await sup.cmd({type:'dropDevice',n:6},2)).status,409);
    const finish={type:'finish',id:104,used:459,minutes:100,pause:4,failed:false};
    const rid=randomUUID();
    for(let i=0;i<2;i++)assert.equal((await op.cmd(finish,2,rid)).status,200);
    const next=await sup.ok('/api/state');assert.equal(next.factory.spools[0].g,541);
    assert.equal(next.factory.history.length,1);assert.equal(next.version,3);
    assert.equal((await root.ok('/api/audit')).filter(l=>l.action==='start').length,1);
  });
  await t.test('configuración compartida y preferencias individuales',async()=>{
    await op.ok('/api/preference',{key:'density',value:'dense'});
    assert.equal((await op.ok('/api/state')).preferences.density,'dense');
    assert.equal((await sup.ok('/api/state')).preferences.density,undefined);
    const company={type:'company',name:'Taller Sur',email:'admin@example.org',address:'Oficina',phone:'123',logo:''};
    assert.equal((await root.cmd(company,3)).status,200);
    const state=await op.ok('/api/state');
    assert.deepEqual(state.company,{name:'Taller Sur',logo:''});
    assert.equal((await sup.cmd({type:'saveZone',index:0,name:'Zona norte',tone:'blue',glyph:'box'},4)).status,200);
    assert.equal((await op.ok('/api/state')).factory.machines[5].zone,'Zona norte');
  });
  await t.test('desactivación revoca la sesión y el reinicio conserva el historial',async()=>{
    await root.ok('/api/users',{login:'operario',id:2,version:1,role:'Operario',enabled:false});
    assert.equal((await op('/api/state')).status,401);
    await stop();await start();await login(root,'root');
    assert.equal((await root.ok('/api/state')).factory.history.length,1);
    assert.equal((await root.ok('/api/business'))[0].invoice,'COM-X');
    await root.ok('/api/logout',{});assert.equal((await root('/api/state')).status,401);
  });
});
test('edición de zonas, equipos y movimientos desde el modelo compartido',()=>{
  const state=initial(),edit=a=>apply(state,{role:'Supervisor'},a);
  edit({type:'saveZone',index:-1,name:'Taller',glyph:'roll',tone:'mint'});
  edit({type:'saveDevice',n:0,name:'A1 81',zone:'Taller',model:'A1',bedMm:256,nozzleMm:0.4});
  edit({type:'createRoll',material:'PLA negro',g:500});
  edit({type:'saveTray',id:'B-05',n:81,slot:1});
  edit({type:'dropZone',index:4,to:'Sector A'});
  assert.equal(state.machines.at(-1).zone,'Sector A');
  edit({type:'dropDevice',n:81});assert.equal(state.spools.at(-1).machine,null);
});

test('catálogo compartido, recepción y permisos de inventario',()=>{
  const data=initial(),operator={role:'Operario'},supervisor={role:'Supervisor'};
  const scan={type:'inventory',kind:'scan',items:[{code:'ZIJL61049',units:3}],place:'Rack B'};
  assert.throws(()=>apply(data,{role:'Comercial'},scan));
  apply(data,operator,scan);
  assert.equal(data.spools.length,7);
  assert.equal(data.spools.at(-1).material,'PLA tan');
  assert.equal(data.movements.length,3);
  const daily={type:'inventory',kind:'daily',g:100000};
  assert.throws(()=>apply(data,operator,daily));apply(data,supervisor,daily);
  assert.equal(data.catalog.daily,100000);
});

test('pausa por sector exige permisos y lista exacta, reanuda solo pausas del grupo',()=>{
  const d=initial(),sup={role:'Supervisor'},op={role:'Operario'};
  const action={type:'pauseGroup',zone:'Sector A',ids:[1,2]};
  d.machines[0].state=d.machines[1].state='run';
  Object.assign(d.machines[2],{state:'warn',reason:'Filamento agotado'});
  assert.throws(()=>apply(d,op,action));assert.throws(()=>apply(d,sup,{...action,ids:[1]}));
  apply(d,sup,action);assert.equal(d.machines[0].state,'warn');
  assert.throws(()=>apply(d,op,{...action,type:'resumeGroup'}));
  apply(d,sup,{...action,type:'resumeGroup'});assert.equal(d.machines[0].state,'run');
  assert.equal(d.machines[2].state,'warn');
});
