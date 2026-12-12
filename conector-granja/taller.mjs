import {DatabaseSync} from 'node:sqlite';
import {randomBytes,scrypt,timingSafeEqual,createHash} from 'node:crypto';
import {promisify} from 'node:util';
import http from 'node:http';
import https from 'node:https';
import {readFileSync,mkdirSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {homedir} from 'node:os';
import {initial,apply,view,check,roles,admin,finance,text} from './operaciones.mjs';

const read=file=>readFileSync(new URL('../granja/'+file,import.meta.url),'utf8');
const hash=token=>createHash('sha256').update(token).digest('hex');
const random=()=>randomBytes(32).toString('hex');
const derive=(pass,salt)=>promisify(scrypt)(pass,salt,64,{N:131072,r:8,p:1,maxmem:192*1024*1024});
const loginName=value=>{
  const v=text(value,40).toLowerCase();check(/^[a-z0-9][a-z0-9._-]{1,39}$/.test(v),400,'Usá un usuario de 2 a 40 letras sin espacios, números, puntos o guiones.');return v;
};
const newPassword=async pass=>{
  check(typeof pass==='string'&&pass.trim().length>=12&&pass.length<=128,400,'La contraseña debe tener entre 12 y 128 caracteres.');
  const salt=random();return [salt,(await derive(pass,salt)).toString('hex')];
};
const json=JSON.stringify;
const guideKeys=new Set('panel alertas cola flota stock codigos biblioteca informes estudio herramientas configuracion organizar usuarios operaciones empresas facturacion ams placas reglas auto movil vision nube orca bambu comparar asistente param sku serie tiendas qr api mcp'.split(' ').map(id=>'guide_'+id));
const rolesFields={density:['cards','dense','list','detail'],group:['machine','pedido'],sort:['id','failed','ok','minutes','lost','waste'],light:[true,false],mini:[true,false]};
export function createFarm({file,origin,tls,bootstrap=random()}){
  const url=new URL(origin);
  if(url.origin!==origin||(!tls&&(url.hostname!=='127.0.0.1'||url.protocol!=='http:'))||(tls&&url.protocol!=='https:'))throw Error('Usá HTTPS para acceso desde la red.');
  const db=new DatabaseSync(file);
  db.exec(`PRAGMA journal_mode=WAL;PRAGMA busy_timeout=3000;
    CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY,login TEXT UNIQUE,role TEXT,enabled INTEGER DEFAULT 1,salt TEXT,secret TEXT,prefs TEXT DEFAULT '{}',version INTEGER DEFAULT 1);
    CREATE TABLE IF NOT EXISTS sessions(key TEXT PRIMARY KEY,uid INTEGER,expires INTEGER);
    CREATE TABLE IF NOT EXISTS farm(id INTEGER PRIMARY KEY,version INTEGER,body TEXT);
    CREATE TABLE IF NOT EXISTS business(job INTEGER PRIMARY KEY,company TEXT,quote INTEGER,invoice TEXT,received INTEGER,version INTEGER);
    CREATE TABLE IF NOT EXISTS audit(id INTEGER PRIMARY KEY,uid INTEGER,action TEXT,target TEXT,at INTEGER,station TEXT,request TEXT,UNIQUE(uid,request));`);
  const run=(sql,...v)=>db.prepare(sql).run(...v),one=(sql,...v)=>db.prepare(sql).get(...v),all=(sql,...v)=>db.prepare(sql).all(...v);
  run('INSERT OR IGNORE INTO farm VALUES(1,1,?)',json(initial()));
  const setup=()=>!one('SELECT id FROM users LIMIT 1');
  const transaction=f=>{db.exec('BEGIN IMMEDIATE');try{const result=f();db.exec('COMMIT');return result;}catch(e){db.exec('ROLLBACK');throw e;}};
  const cookie=t=>'qfarm='+t+'; HttpOnly; SameSite=Strict; Path=/; Max-Age='+(t?28800:0)+(tls?'; Secure':'');
  const lookup=k=>one('SELECT u.id,u.login,u.role,u.prefs,u.version FROM users u JOIN sessions s ON u.id=s.uid WHERE s.key=? AND s.expires>? AND u.enabled=1',k,Date.now());
  const snapshot=u=>{
    const {version,body}=one('SELECT * FROM farm WHERE id=1');
    return {version,login:u.login,uid:u.id,role:u.role,preferences:JSON.parse(u.prefs),...view(JSON.parse(body),u)};
  };
  const accounts=()=>all('SELECT id,login,role,enabled,version FROM users ORDER BY login');
  const files=new Set([...read('index.html').matchAll(/(?:src|href)="([^"]+)"/g)].map(v=>v[1]));
  for(const f of ['modulos/empresas.js','modulos/facturacion.js','modulos/equipo.js','modulos/catalogo.js'])files.delete(f);
  files.add('js/compartido.js');files.add('js/acceso.js');files.add('css/acceso.css');
  const page=u=>read('index.html').replace(/<script defer src="([^"]+)"><\/script>/g,(tag,f)=>files.has(f)&&(u.role!=='Comercial'||['js/taller.js','modulos/ayuda.js','modulos/configuracion.js'].includes(f))?tag:'')
    .replace('<head>',()=>'<head><script id="state" type="application/json">'+json(snapshot(u)).replaceAll('<','\\u003c')+'</script><script defer src="js/compartido.js"></script>');
  const attempts=new Map();let deriving=0;
  const handler=async(req,res)=>{
    const path=req.url,post=req.method==='POST',ip=req.socket.remoteAddress;
    res.setHeader('Cache-Control','private, no-store');
    res.setHeader('X-Content-Type-Options','nosniff');
    res.setHeader('Referrer-Policy','no-referrer');
    res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; base-uri 'none'; object-src 'none'; frame-ancestors 'none'; form-action 'self'");
    const send=(code,data,type='application/json')=>{res.writeHead(code,{'Content-Type':type+'; charset=utf-8'});res.end(type==='application/json'?json(data):data);};
    try{
      check(req.headers.host===url.host&&['GET','POST'].includes(req.method),403);
      let body={};
      if(post){
        check(req.headers.origin===origin&&req.headers['content-type']==='application/json'&&req.headers['x-quiron']==='taller',403);
        const chunks=[];let len=0;
        for await(const b of req){len+=b.length;check(len<=380000,413);chunks.push(b);}
        try{body=JSON.parse(Buffer.concat(chunks).toString());}catch{check(false);}
        check(body&&typeof body==='object'&&!Array.isArray(body));
      }
      const k=hash(req.headers.cookie?.match(/(?:^|; )qfarm=([0-9a-f]{64})\b/)?.[1]||'');
      const u=lookup(k);
      if(!post&&path==='/')return send(200,u?page(u):read('acceso.html').replace('data-setup="no"','data-setup="'+(setup()?'yes':'no')+'"'),'text/html');
      if(!post&&files.has(path.slice(1))){
        const f=path.slice(1);
        check(u||['js/acceso.js','css/acceso.css','imagenes/marca.svg'].includes(f),401);
        return send(200,read(f),f.endsWith('.js')?'text/javascript':f.endsWith('.svg')?'image/svg+xml':'text/css');
      }
      if(post&&path==='/api/login'){
        const times=(attempts.get(ip)||[]).filter(t=>Date.now()-t<60000);
        check(times.length<10&&deriving<3,429,'Esperá un minuto para volver a ingresar.');
        attempts.set(ip,[...times,Date.now()]);
        const login=loginName(body.login);check(typeof body.password==='string'&&body.password.length<=128);
        deriving++;
        let uid;
        try{
          if(setup()){
            check(body.code===bootstrap,403,'Código de instalación incorrecto.');
            const [salt,secret]=await newPassword(body.password);check(setup(),409);
            uid=run('INSERT INTO users(login,role,salt,secret) VALUES(?,?,?,?)',login,'Administrador',salt,secret).lastInsertRowid;
          }else{
            const user=one('SELECT * FROM users WHERE login=?',login);
            const actual=await derive(body.password,user?.salt||bootstrap);
            check(user?.enabled&&timingSafeEqual(actual,Buffer.from(user.secret,'hex'))&&one('SELECT id FROM users WHERE id=? AND enabled=1 AND version=?',user.id,user.version),401,'Usuario o contraseña incorrectos.');
            uid=user.id;
          }
        }finally{deriving--;}
        attempts.delete(ip);
        const token=random();run('DELETE FROM sessions WHERE expires<=? OR key=?',Date.now(),k);
        run('INSERT INTO sessions VALUES(?,?,?)',hash(token),uid,Date.now()+28800000);
        res.setHeader('Set-Cookie',cookie(token));return send(200,{ok:true});
      }
      check(u,401,'Volvé a iniciar sesión.');
      if(post&&path==='/api/logout'){
        run('DELETE FROM sessions WHERE key=?',k);res.setHeader('Set-Cookie',cookie(''));return send(200,{ok:true});
      }
      // Vincula cada pestaña a la identidad con la que abrió la página.
      check(req.headers['x-cuenta']===String(u.id),401,'La cuenta cambió. Volvé a ingresar.');
      const audit=(action,target,request=null)=>run('INSERT INTO audit(uid,action,target,at,station,request) VALUES(?,?,?,?,?,?)',u.id,action,String(target),Date.now(),ip,request);
      if(!post&&path==='/api/state')return send(200,snapshot(u));
      if(!post&&path==='/api/version')return send(200,one('SELECT version FROM farm WHERE id=1'));
      if(post&&path==='/api/preference'){
        const {key,value}=body;
        check(Object.hasOwn(rolesFields,key)&&rolesFields[key].includes(value)||guideKeys.has(key)&&value===true);
        run('UPDATE users SET prefs=? WHERE id=?',json({...JSON.parse(u.prefs),[key]:value}),u.id);return send(200,{ok:true});
      }
      if(post&&path==='/api/password'){
        check(typeof body.previous==='string'&&body.previous.length<=128&&deriving<3);
        const user=one('SELECT * FROM users WHERE id=?',u.id);
        deriving++;
        try{
          const pass=await derive(body.previous,user.salt);
          check(timingSafeEqual(pass,Buffer.from(user.secret,'hex')),400,'Contraseña actual incorrecta.');
          const secret=await newPassword(body.password);
          transaction(()=>{
            check(lookup(k)&&run('UPDATE users SET salt=?,secret=?,version=version+1 WHERE id=? AND version=?',...secret,u.id,user.version).changes,409);
            run('DELETE FROM sessions WHERE uid=?',u.id);audit('Cambiar contraseña',u.login);
          });
        }finally{deriving--;}
        res.setHeader('Set-Cookie',cookie(''));return send(200,{ok:true});
      }
      if(path==='/api/users'){
        check(admin(u),403);
        if(post){
          const {id,role,enabled,version}=body;
          check(roles.includes(role)&&typeof enabled==='boolean'&&Number.isSafeInteger(id)&&id!==u.id);
          const login=loginName(body.login);
          const secret=!id||body.password?await newPassword(body.password):null;
          check(lookup(k)?.role==='Administrador',403);
          transaction(()=>{
            check(!one('SELECT id FROM users WHERE login=? AND id<>?',login,id),409,'El usuario ya existe.');
            if(id){
              check(run('UPDATE users SET login=?,role=?,enabled=?,version=version+1 WHERE id=? AND version=?',login,role,+enabled,id,version).changes,409,'La cuenta cambió. Actualizá la página.');
              if(secret)run('UPDATE users SET salt=?,secret=? WHERE id=?',...secret,id);
              run('DELETE FROM sessions WHERE uid=?',id);
            }else run('INSERT INTO users(login,role,enabled,salt,secret) VALUES(?,?,?,?,?)',login,role,+enabled,...secret);
            audit(id?'Editar cuenta':'Crear cuenta',login);
          });
        }
        return send(200,accounts());
      }
      if(!post&&path==='/api/audit'){
        check(admin(u),403);
        return send(200,all('SELECT u.login,a.action,a.target,a.at,a.station FROM audit a JOIN users u ON a.uid=u.id ORDER BY a.id DESC LIMIT 80'));
      }
      if(path==='/api/business'){
        check(finance(u),403);
        if(post)transaction(()=>{
          const {job,quote,received,version}=body;
          check(Number.isSafeInteger(job)&&JSON.parse(one('SELECT body FROM farm').body).jobs.some(q=>q.id===job));
          check(Number.isSafeInteger(quote)&&quote>=0&&Number.isSafeInteger(received)&&received>=0&&received<=quote);
          check((one('SELECT version FROM business WHERE job=?',job)?.version||0)===version,409,'Otro puesto actualizó este registro.');
          run('INSERT OR REPLACE INTO business VALUES(?,?,?,?,?,?)',job,text(body.company),quote,text(body.invoice,80,true),received,version+1);
          audit('Registro comercial',job);
        });
        return send(200,all('SELECT * FROM business'));
      }
      if(post&&path==='/api/action'){
        const {request,version,action:a}=body;
        check(typeof request==='string'&&/^[0-9a-f-]{36}$/.test(request)&&a&&typeof a.type==='string');
        transaction(()=>{
          if(one('SELECT id FROM audit WHERE uid=? AND request=?',u.id,request))return;
          const current=one('SELECT * FROM farm');
          check(current.version===version,409,'Otro puesto hizo un cambio. Verificá la versión actualizada antes de repetir.');
          const data=JSON.parse(current.body);
          try{apply(data,u,a);}catch(e){if(e.status)throw e;check(false,409,'Revisá equipo, pedido y material. No se guardó el cambio.');}
          run('UPDATE farm SET body=?,version=version+1 WHERE id=1',json(data));
          audit(a.type,[a.id,a.n,a.index,a.zone].filter(x=>typeof x==='number'||typeof x==='string').join(' · ').slice(0,90),request);
        });
        return send(200,snapshot(u));
      }
      send(404,{error:'Recurso inexistente.'});
    }catch(e){
      if(!res.headersSent)send(e.status||500,{error:e.status===403?'Acceso denegado.':e.status?e.message:'No se completó la operación.'});
    }
  };
  const server=tls?https.createServer(tls,handler):http.createServer(handler);
  server.on('close',()=>db.close());
  return {server,setup:setup()?bootstrap:null};
}
if(resolve(process.argv[1]||'')===fileURLToPath(import.meta.url)){
  const env=process.env,origin=env.QUIRON_ORIGIN||'http://127.0.0.1:49322';
  const url=new URL(origin),folder=env.QUIRON_DATA_DIR||join(homedir(),'.quiron-granja');
  mkdirSync(folder,{mode:0o700,recursive:true});
  const tls=url.protocol==='https:'?{cert:readFileSync(env.QUIRON_CERT),key:readFileSync(env.QUIRON_KEY),minVersion:'TLSv1.2'}:null;
  const {server,setup}=createFarm({file:join(folder,'taller-piloto.sqlite'),origin,tls});
  server.listen(Number(url.port||(tls?443:80)),tls?(env.QUIRON_BIND||'127.0.0.1'):'127.0.0.1',()=>{
    console.log('Quirón · Piloto compartido',origin);
    if(setup)console.log('Código de instalación para el primer administrador',setup);
  });
}
