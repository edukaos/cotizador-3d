import Inventario from '../granja/modulos/inventario.js';
import crearPlanificador from '../granja/modulos/planificador.js';

export function check(ok,status=400,message='Revisá los datos ingresados.'){
  if(!ok)throw Object.assign(new Error(message),{status});
}
export const roles=['Operario','Supervisor','Comercial','Administrador'];
export const admin=u=>u.role==='Administrador';
export const finance=u=>admin(u)||u.role==='Comercial';
export const manage=u=>admin(u)||u.role==='Supervisor';
const operational=u=>u.role!=='Comercial';
const integer=(v,min=1,max=100000)=>{check(Number.isSafeInteger(v)&&v>=min&&v<=max);return v;};
export function text(s,max=80,optional=false){
  check(typeof s==='string'&&s.trim().length<=max&&(optional||s.trim())&&!/[<>\x00-\x1f]/.test(s));
  return s.trim().normalize('NFC');
}
const name=s=>{
  const v=text(s,44);
  check(/^[\p{L}\p{N}][\p{L}\p{N}\p{M} ._()#/+·-]*$/u.test(v)&&!['all','todos los sectores'].includes(v.toLowerCase()));return v;
};
const materials=['PLA negro','PETG naranja','PLA menta'];
const colors=['#969bae','#ff9f54','#64daae'];
const nozzles=[0.2,0.4,0.6,0.8];
const unique=(list,current,value)=>check(!list.some(x=>x!==current&&x.name.toLowerCase()===value.toLowerCase()),400,'Ese nombre ya existe.');
export function initial(){
  const zones=['A','B','C','D'].map((v,i)=>({name:'Sector '+v,tone:['accent','blue','mint','warn'][i],glyph:['stack','printer','box','gear'][i]}));
  const machines=Array.from({length:80},(_,i)=>({n:i+1,name:'Bambu '+String(i+1).padStart(2,'0'),model:'P1S',zone:zones[Math.floor(i/20)].name,nozzleMm:0.4,bedMm:256,state:'ready'}));
  const spools=[6,24,42,72].map((machine,i)=>({id:'B-0'+(i+1),material:materials[0],slot:1,machine,g:1000,color:colors[0]}));
  const jobs=[{id:104,part:'Soporte angular',qty:24,unit:24,minutes:192,nozzle:0.4,size:185,material:materials[0],status:'waiting',sector:'Sector A'}];
  return {zones,machines,spools,jobs,history:[],movements:[],next:81,company:{name:'Mi granja',phone:'',email:'',address:'',logo:''},connection:{host:'',port:8883}};
}
// Nunca mezclar las cuentas comerciales con los eventos de la planta.
export function view(data,u){
  Inventario.prepare(data);
  const {company,connection,...factory}=data;
  return {company:admin(u)||finance(u)?company:{name:company.name,logo:company.logo},
    ...(manage(u)?{connection}:{}),...(operational(u)?{factory}:{}),
    ...(finance(u)?{orders:data.jobs.map(({id,part,status,qty})=>({id,part,status,qty}))}:{})};
}
export function apply(data,u,a){
  const catalog=Inventario.prepare(data);
  const {machines,spools,zones,jobs}=data;
  const p=crearPlanificador({...data,rate:null});
  const {type,id,n}=a,m=p.machine(n),q=p.findJob(id);
  const has=z=>zones.some(x=>x.name===z);
  const setting=['saveZone','dropZone','saveDevice','dropDevice','connection','maintenance','pauseGroup','resumeGroup','routeJobs'];
  if(type==='company')check(admin(u),403);
  else if(setting.includes(type))check(manage(u),403);
  else check(operational(u),403);
  switch(type){
    case 'company':{
      const logo=a.logo;
      check(typeof logo==='string'&&(!logo||(logo.length<=340000&&/^data:image\/png;base64,iVBORw0KGgo[A-Za-z0-9+/=]+$/.test(logo))));
      const email=text(a.email,100,true);check(!email||/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email));
      data.company={name:text(a.name,55),phone:text(a.phone,40,true),address:text(a.address,120,true),email,logo};break;
    }
    case 'connection':{
      const host=text(a.host,120,true);check(/^[a-zA-Z0-9.-]*$/.test(host));
      data.connection={host,port:integer(a.port,1,65535)};break;
    }
    case 'saveZone':case 'dropZone':{
      const z=a.index===-1?null:zones[integer(a.index,0,zones.length-1)];
      const old=z?.name;
      if(type==='dropZone'){
        check(z&&zones.length>1&&a.to!==old&&has(a.to));
        zones.splice(a.index,1);
      }else{
        const value=name(a.name);unique(zones,z,value);
        check(['accent','blue','mint','warn','rose','aqua','neutral'].includes(a.tone)&&['stack','printer','box','gear','roll','spark','home','none'].includes(a.glyph));
        const item={name:value,tone:a.tone,glyph:a.glyph};
        if(z)Object.assign(z,item);else zones.push(item);
      }
      const dest=type==='dropZone'?a.to:z?.name;
      if(old){
        for(const x of machines)if(x.zone===old)x.zone=dest;
        for(const job of jobs)if(job.sector===old)job.sector=dest;
      }
      break;
    }
    case 'saveDevice':{
      check((n===0||m)&&has(a.zone)&&nozzles.includes(a.nozzleMm));
      const asset=text(a.asset??'',6,true);check(!asset||(/^\d{1,6}$/.test(asset)&&!machines.some(x=>x!==m&&x.asset&&+x.asset===+asset)),400,'Número inválido o repetido.');
      const item={asset,name:name(a.name),model:name(a.model),zone:a.zone,nozzleMm:a.nozzleMm,bedMm:integer(a.bedMm,50,2000)};
      if(m?.order)check(['zone','model','bedMm','nozzleMm'].every(k=>m[k]===item[k]),409,'Esperá a que termine el pedido para modificar esta configuración.');
      unique(machines,m,item.name);
      if(m)Object.assign(m,item);else machines.push({...item,n:data.next++,state:'ready'});
      break;
    }
    case 'dropDevice':
      check(m&&m.state==='ready'&&!m.order,409,'Primero liberá la máquina.');
      for(const s of spools)if(s.machine===m.n){s.machine=null;s.slot=null;}
      machines.splice(machines.indexOf(m),1);break;
    case 'saveJob':{
      check(has(a.sector)&&catalog.variants.some(v=>v.material===a.material)&&nozzles.includes(a.nozzle));
      const job={id:Math.max(103,...jobs.map(j=>j.id))+1,part:text(a.part,200),material:a.material,qty:integer(a.qty,1,500),unit:integer(a.unit),size:integer(a.size,1,2000),minutes:integer(a.minutes),nozzle:a.nozzle,sector:a.sector,status:'waiting'};
      if(a.printer)job.printer=name(a.printer);
      jobs.push(job);if(n)p.start(job.id,integer(n));break;
    }
    case 'start':case 'destination':
      check(q&&p.waiting(q)&&has(a.sector),409,'Revisá el pedido y su destino.');
      q.sector=a.sector;if(type==='start')p.start(id,integer(n));break;
    case 'up':check(q&&p.waiting(q));jobs.splice(jobs.indexOf(q),1);jobs.unshift(q);break;
    case 'finish':
      check(typeof a.failed==='boolean');
      p.finish(id,{used:a.used,minutes:a.minutes,pause:a.pause,failed:a.failed,reason:a.failed?text(a.reason):''});break;
    case 'retry':p.retry(id);break;
    case 'inventory':
      if(['minimum','daily'].includes(a.kind))check(manage(u),403);
      Inventario.add(data,a);break;
    case 'changeLot':p.move(id,integer(a.delta,-100000));break;
    case 'createRoll':{
      const i=materials.indexOf(a.material);check(i>=0);
      const s={id:'B-'+String(spools.length+1).padStart(2,'0'),material:a.material,color:colors[i],g:0};
      spools.push(s);p.move(s.id,integer(a.g));break;
    }
    case 'maintenance':
      check(typeof a.start==='boolean'&&m,400);
      check(m.state===(a.start?'ready':'service')&&!m.order,409,'Cambió la disponibilidad de la impresora.');
      p.maintenance(integer(n),a.start,a.start?text(a.note,100):'');
      break;
    case 'saveTray':check(typeof id==='string');p.load(id,integer(n),integer(a.slot,1,4));break;
    case 'switch':
      check(m);if(m.state==='off'&&m.order){
        const j=p.findJob(m.order);check(p.report(j.id,{machine:n,attempt:j.attempt,seq:j.seq+1,event:'restore'}));break;
      }
      check(['error','run','warn','done'].includes(m.state),409,'Estado actualizado. Revisá la impresora.');
      m.state=({error:'ready',run:'warn',warn:'run',done:'ready'})[m.state];m.reason=m.state==='warn'?'Pausa del operario':'';
      if(m.state==='ready'){m.part='';m.progress=null;}break;
    case 'telemetry':
      check(q&&['progress','offline','filament'].includes(a.event)&&p.active(q));
      check(p.report(id,{machine:q.machine,attempt:q.attempt,seq:q.seq+1,event:a.event,progress:Math.min(99,p.machine(q.machine).progress+25)}));break;
    case 'pauseGroup':
    case 'resumeGroup':{
      check(has(a.zone));
      const resume=type==='resumeGroup';
      const list=machines.filter(x=>x.zone===a.zone&&!x.problem&&(resume?x.state==='warn'&&x.reason==='Pausa de grupo':x.state==='run'));
      check(Array.isArray(a.ids)&&list.length>0&&list.length===a.ids.length&&list.every(x=>a.ids.includes(x.n)),409,'Cambió el grupo. Revisá la lista.');
      for(const x of list){x.state=resume?'run':'warn';x.reason=resume?'':'Pausa de grupo';}
      break;
    }
    case 'routeJobs':
      check(has(a.sector));for(const job of jobs)if(p.waiting(job)&&job.material===materials[0])job.sector=a.sector;break;
    default:check(false,403);
  }
  data.movements.unshift(...p.movements);
}
