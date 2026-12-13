import {randomUUID} from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';

const states = {RUNNING:'Imprimiendo', PREPARE:'Preparando', PAUSE:'En pausa', FINISH:'Terminada', FAILED:'Fallida', CANCELLED:'Cancelada', IDLE:'Libre'};
export const staleMs = 90000;
function number(value, max) {
  if (!['string','number'].includes(typeof value) || !String(value).trim() || !Number.isFinite(Number(value))) return null;
  const n = Number(value);
  return n >= 0 && n <= max ? n : null;
}
// Solo campos operativos. No se reenvían identificadores RFID ni números de serie.
function units(raw,previous=[]){
  if(!Array.isArray(raw))return previous;
  if(!raw.length)return [];
  const all=new Map(previous.map(u=>[u.id,u]));
  for(const u of raw.slice(0,16)){
    const id=number(u?.id,255);
    if(!Number.isInteger(id))continue;
    const unit=all.get(id)||{id,name:'AMS '+(id+1),slots:[]};
    if('temp' in u)unit.temp=number(u.temp,150);
    if('humidity_raw' in u)unit.humidity=number(u.humidity_raw,100);
    if('humidity' in u)unit.level=number(u.humidity,5);
    if(Array.isArray(u.tray)){
      const slots=new Map(unit.slots.map(s=>[s.slot,s]));
      for(const t of u.tray.slice(0,4)){
        const pos=number(t?.id,3);
        if(!Number.isInteger(pos))continue;
        const slot=pos+1;
        if(t.exists===false || t.state===9 || Object.keys(t).length===1){slots.delete(slot);continue;}
        const s=slots.get(slot)||{slot};
        if('tray_type' in t)s.material=typeof t.tray_type==='string'?t.tray_type.slice(0,36):'';
        if('tray_color' in t)s.color=typeof t.tray_color==='string'&&/^[a-f0-9]{6}([a-f0-9]{2})?$/i.test(t.tray_color)?'#'+t.tray_color.slice(0,6):null;
        if('remain' in t)s.remain=number(t.remain,100);
        if(s.material||t.exists===true||[10,11].includes(t.state)||slots.has(slot))slots.set(slot,s);
      }
      unit.slots=[...slots.values()].sort((a,b)=>a.slot-b.slot);
    }
    if(all.has(id)||all.size<16)all.set(id,unit);
  }
  return [...all.values()];
}
// La API informa índices globales. No adivinar una ranura si falta el dato.
function trayLabel(raw){
  const id=number(raw,254);
  if(!Number.isInteger(id))return null;
  if(id===254)return 'Bobina externa';
  if(id>=128&&id<=135)return 'AMS HT '+(id-127);
  return id<16?'AMS '+(1+Math.floor(id/4))+' · Ranura '+(id%4+1):null;
}
function external(raw){
  return (Array.isArray(raw)?raw:raw?[raw]:[]).slice(0,2).flatMap(t=>{
    if(!t||t.exists===false||t.state===9||(!t.tray_type&&t.exists!==true))return [];
    const id=number(t.id,255);
    const slots=units([{id:0,tray:[{...t,id:0}]}])[0].slots;
    return slots.length?[{...slots[0],name:id===254?'Externa':id===253?'Externa 2':'Externa sin identificar'}]:[];
  });
}
export class Monitor {
  constructor(file, machines, clock = Date.now) {
    this.clock = clock;
    this.machines = new Map(machines.map(m => [m.id,{id:m.id,name:m.name,online:false,seen:null,state:'Sin datos'}]));
    this.db = new DatabaseSync(file);
    this.db.exec('PRAGMA journal_mode=WAL; CREATE TABLE IF NOT EXISTS events (id INTEGER PRIMARY KEY, machine TEXT NOT NULL, at INTEGER NOT NULL, state TEXT NOT NULL, job TEXT); CREATE INDEX IF NOT EXISTS machine_events ON events(machine,id)');
    if(!this.db.prepare('PRAGMA table_info(events)').all().some(col=>col.name==='attempt')) this.db.exec('ALTER TABLE events ADD COLUMN attempt TEXT');
    this.db.exec('CREATE INDEX IF NOT EXISTS attempt_events ON events(attempt,id)');
  }
  receipt(attempt) {
    const events=this.db.prepare('SELECT at,state,job,machine FROM events WHERE attempt=? ORDER BY id').all(attempt);
    if (!events.length) return null;
    const last=events.at(-1);
    if(!['Terminada','Fallida','Cancelada','Sin conexión'].includes(last.state))return null;
    return {type:'quiron-intento-v1',attempt,machine:last.machine,name:events.find(e=>e.job)?.job||'',events:events.map(({at,state})=>({at,state}))};
  }
  event(m, at=this.clock()) {
    this.db.prepare('INSERT INTO events(machine,at,state,job,attempt) VALUES(?,?,?,?,?)').run(m.id,at,m.state,m.job || '',m.attempt || null);
  }
  offline(id) {
    const m=this.machines.get(id);
    if (!m?.online) return;
    m.online=false; m.state='Sin conexión'; this.event(m,m.seen); delete m.attempt;
    for (const key of ['job','progress','eta','bed','nozzle','layer','layers','nozzleTarget','bedTarget','chamber','wifi','fan','ams','problem','activeTray','expectedTray','previousTray','external','chamberLight','doorOpen','wired']) delete m[key];
  }
  report(id, data) {
    const m=this.machines.get(id);
    if (!m || !data || typeof data!=='object') return;
    const fields = {mc_percent:['progress',100],mc_remaining_time:['eta',100000],nozzle_temper:['nozzle',600],bed_temper:['bed',250],bed_target_temper:['bedTarget',250],nozzle_target_temper:['nozzleTarget',600],chamber_temper:['chamber',150],coolingPercent:['fan',100],layer_num:['layer',1000000],total_layer_num:['layers',1000000]};
    if (!['gcode_state','subtask_name','wifi_signal','cooling_fan_speed','ams','vt_tray',...Object.keys(fields)].some(k=>Object.hasOwn(data,k))) return;
    const now=this.clock();
    if(m.online && now-m.seen>staleMs) this.offline(id);
    const before=m.state, previousJob=m.job, wasOnline=m.online;
    if (!m.online) m.state='Sin datos';
    m.online=true; m.seen=now;
    if ('subtask_name' in data && typeof data.subtask_name==='string') m.job=data.subtask_name.slice(0,240);
    if ('gcode_state' in data) m.state=Object.hasOwn(states,data.gcode_state)?states[data.gcode_state]:'Sin datos';
    if (m.state==='Libre') m.job='';
    if (previousJob!==m.job || m.state==='Libre') {
      for(const key of ['progress','eta','layer','layers']) delete m[key];
    }
    for(const [k,[key,max]] of Object.entries(fields)) if(k in data) m[key]=number(data[k],max);
    if('wifi_signal' in data){
      const signal=/^(-\d{1,3})(?:\s*dBm)?$/i.exec(String(data.wifi_signal).trim());
      m.wifi=signal&&Number(signal[1])>=-127?Number(signal[1]):null;
    }
    if('cooling_fan_speed' in data){
      const speed=number(data.cooling_fan_speed,255);
      m.fan=speed==null?null:Math.round(speed*100/(speed<=15?15:255));
    }
    if(Array.isArray(data.ams?.ams))m.ams=units(data.ams.ams,data.fullSnapshot===true?[]:m.ams);
    if(data.ams && Object.hasOwn(data.ams,'tray_now'))m.activeTray=trayLabel(data.ams.tray_now);
    if('vt_tray' in data)m.external=external(data.vt_tray);
    if(data.fullSnapshot===true){
      for(const key of ['chamberLight','doorOpen','wired'])m[key]=typeof data[key]==='boolean'?data[key]:null;
      m.expectedTray=m.state==='En pausa'?trayLabel(data.expectedTray):null;
      m.previousTray=m.state==='En pausa'?trayLabel(data.previousTray):null;
    }
    if(Array.isArray(data.faults)){
      const codes=data.faults.filter(s=>typeof s==='string'&&/^[a-f0-9_-]{1,32}$/i.test(s)).slice(0,16);
      if(codes.length)m.problem='HMS · '+codes.join(', ');
      else delete m.problem;
    }
    const active=['Imprimiendo','En pausa','Preparando'];
    if (active.includes(m.state) && (!active.includes(before) || !m.attempt || (previousJob && m.job && previousJob!==m.job))) m.attempt=randomUUID();
    if(!active.includes(m.state) && !['Terminada','Fallida','Cancelada'].includes(m.state)) delete m.attempt;
    if(!wasOnline || before!==m.state || previousJob!==m.job) this.event(m,now);
    if(['Terminada','Fallida','Cancelada'].includes(m.state)) delete m.attempt;
  }
  snapshot() {
    for (const m of this.machines.values()) if(m.online && this.clock()-m.seen>staleMs) this.offline(m.id);
    return {machines:[...this.machines.values()],events:this.db.prepare('SELECT * FROM events ORDER BY id DESC LIMIT 300').all()};
  }
}
