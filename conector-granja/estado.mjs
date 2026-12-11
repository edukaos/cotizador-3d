import { DatabaseSync } from 'node:sqlite';

const states = {RUNNING:'Imprimiendo', PREPARE:'Preparando', PAUSE:'En pausa', FINISH:'Terminada', FAILED:'Fallida', CANCELLED:'Cancelada', IDLE:'Libre'};
export const staleMs = 90000;
function number(value, max) {
  if (value === null || value === '' || !Number.isFinite(Number(value))) return null;
  const n = Number(value);
  return n >= 0 && n <= max ? n : null;
}
export class Monitor {
  constructor(file, machines, clock = Date.now) {
    this.clock = clock;
    this.machines = new Map(machines.map(m => [m.id,{id:m.id,name:m.name,online:false,seen:null,state:'Sin datos'}]));
    this.db = new DatabaseSync(file);
    this.db.exec('PRAGMA journal_mode=WAL; CREATE TABLE IF NOT EXISTS events (id INTEGER PRIMARY KEY, machine TEXT NOT NULL, at INTEGER NOT NULL, state TEXT NOT NULL, job TEXT); CREATE INDEX IF NOT EXISTS machine_events ON events(machine,id)');
  }
  event(m) {
    this.db.prepare('INSERT INTO events(machine,at,state,job) VALUES(?,?,?,?)').run(m.id,this.clock(),m.state,m.job || '');
  }
  offline(id) {
    const m=this.machines.get(id);
    if (!m?.online) return;
    m.online=false; m.state='Sin conexión'; this.event(m);
    for (const key of ['job','progress','eta','bed','nozzle','layer','layers']) delete m[key];
  }
  report(id, data) {
    const m=this.machines.get(id);
    if (!m || !data || typeof data!=='object') return;
    const fields = {mc_percent:['progress',100],mc_remaining_time:['eta',100000],nozzle_temper:['nozzle',600],bed_temper:['bed',250],layer_num:['layer',1000000],total_layer_num:['layers',1000000]};
    if (!['gcode_state','subtask_name',...Object.keys(fields)].some(k=>Object.hasOwn(data,k))) return;
    const now=this.clock();
    if(m.online && now-m.seen>staleMs) this.offline(id);
    const before=m.state, previousJob=m.job, wasOnline=m.online;
    if (!m.online) m.state='Sin datos';
    m.online=true; m.seen=now;
    if ('subtask_name' in data && typeof data.subtask_name==='string') m.job=data.subtask_name.slice(0,240);
    if ('gcode_state' in data) m.state=states[data.gcode_state] || 'Sin datos';
    if (m.state==='Libre') m.job='';
    if (previousJob!==m.job || m.state==='Libre') {
      for(const key of ['progress','eta','layer','layers']) delete m[key];
    }
    for(const [k,[key,max]] of Object.entries(fields)) if(k in data) m[key]=number(data[k],max);
    if(!wasOnline || before!==m.state || previousJob!==m.job) this.event(m);
  }
  snapshot() {
    for (const m of this.machines.values()) if(m.online && this.clock()-m.seen>staleMs) this.offline(m.id);
    return {machines:[...this.machines.values()],events:this.db.prepare('SELECT * FROM events ORDER BY id DESC LIMIT 300').all()};
  }
}
