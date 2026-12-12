/* Piloto local: lee información para planificar, nunca ejecuta G-code ni controla impresoras. */
(function (root) {
  'use strict';
  const normalize = v => String(v ?? '').toUpperCase().trim();
  const modelKey = v => normalize(v).replace(/^BAMBU\s+(?:LAB\s+)?/, '').replace(/[^A-Z0-9]/g, '');
  const clean = v => String((Array.isArray(v) ? v[0] : v) ?? '').trim().slice(0, 160);
  const positive = v => Number.isFinite(Number(v)) && Number(v) > 0 ? Number(v) : null;
  function nextMachineName(name, machines) {
    const existing=new Set(machines.map(m=>normalize(m.name)));
    const base=String(name || '').trim(), suffix=base.match(/^(.*?)(\d{1,6})$/);
    const prefix=suffix?suffix[1]:base+' ', width=suffix?suffix[2].length:2;
    let n=suffix?Number(suffix[2])+1:2, candidate;
    do {
      const digits=String(n++).padStart(width,'0');
      candidate=prefix.slice(0,80-digits.length)+digits;
    } while(existing.has(normalize(candidate)));
    return candidate;
  }
  function compatible(job, machine) {
    return !!(modelKey(job.model) && positive(job.nozzle) && modelKey(job.model) === modelKey(machine.model)
      && positive(job.nozzle) === positive(machine.nozzle));
  }
  const active = j => j.status === 'En cola' || j.status === 'Imprimiendo';
  const orderIssue = (id,orders) => {
    if(!id)return '';
    const o=orders.find(o=>o.id===id);
    return !o ? 'El pedido vinculado no está disponible.' : o.status==='Cancelado' ? 'El pedido vinculado fue cancelado.' : o.status==='Entregado' ? 'El pedido vinculado ya fue entregado.' : '';
  };
  function loadHours(jobs, id) {
    return jobs.filter(j => j.machine === id && active(j)).reduce((n,j) => n + (Number(j.hours) || 0), 0);
  }
  function candidates(job, data) {
    const loads=new Map();
    for (const task of data.jobs) {
      if(task.id!=null&&task.id===job.id||!active(task)||!task.machine)continue;
      loads.set(task.machine,(loads.get(task.machine)||0)+(Number(task.hours)||0));
    }
    return data.machines.filter(m => !m.maintenance && compatible(job,m))
      .sort((a,b) => (loads.get(a.id)||0)-(loads.get(b.id)||0) || a.name.localeCompare(b.name,'es'));
  }
  function fromGcode(t, parse) {
    const meta = key => clean(new RegExp('^;\\s*'+ key +'\\s*[:=]\\s*([^\\r\\n]+)','im').exec(t)?.[1]);
    const p = parse(t);
    return {label:'Placa 1', model:meta('printer_model'), nozzle:positive(meta('nozzle_diameter')),
      profile:meta('print_settings_id'), layer:positive(meta('layer_height')), material:meta('filament_type'),
      hours:p.sec && p.sec / 3600, grams:positive(p.g), source:p.source || 'G-code'};
  }
  function from3mf(settings, xml, parseXml) {
    const doc = xml ? parseXml(xml) : null;
    if (doc?.querySelector('parsererror')) throw new Error('El 3MF tiene datos de laminado ilegibles.');
    const plates = doc ? [...doc.querySelectorAll('plate')].slice(0, 100) : [];
    const general = {model:clean(settings.printer_model), nozzle:positive(clean(settings.nozzle_diameter)),
      profile:clean(settings.print_settings_id), layer:positive(settings.layer_height),
      material:(Array.isArray(settings.filament_type) ? settings.filament_type : [settings.filament_type]).map(clean).filter(Boolean).join(' / ').slice(0,160),
      source:'3MF'};
    return (plates.length ? plates : [null]).map((plate,i) => {
      const byKey = Object.fromEntries(plate ? [...plate.children].filter(n => n.localName === 'metadata').map(n => [n.getAttribute('key'),n.getAttribute('value')]) : []);
      const id = /^\d{1,3}$/.test(byKey.plater_id || '') ? byKey.plater_id : i+1;
      return {...general,label:'Placa '+id, hours:positive(byKey.prediction) ? Number(byKey.prediction)/3600 : null, grams:positive(byKey.weight)};
    });
  }
  async function inspect(file) {
    if (/\.gcode$/i.test(file.name)) {
      const t = await file.slice(0, 600000).text()+'\n'+await file.slice(-600000).text();
      return [fromGcode(t, root.CotizadorFileParser.parseGcode)];
    }
    if (!/\.3mf$/i.test(file.name) || file.size > 50*1024*1024) throw new Error('Elegí un G-code o un 3MF de hasta 50 MB.');
    const zip = await root.JSZip.loadAsync(await file.arrayBuffer());
    async function meta(name) {
      const entry = zip.file(name);
      if (!entry) return '';
      if (!Number.isFinite(entry._data?.uncompressedSize) || entry._data.uncompressedSize > 2*1024*1024) throw new Error('Los datos del laminado son demasiado grandes.');
      const result=await entry.async('string');
      if(result.length>2*1024*1024) throw new Error('Los datos del laminado son demasiado grandes.');
      return result;
    }
    const [config, xml] = await Promise.all([meta('Metadata/project_settings.config'),meta('Metadata/slice_info.config')]);
    return from3mf(config ? JSON.parse(config) || {} : {},xml, v => new DOMParser().parseFromString(v,'application/xml'));
  }
  function backup(data) {return {app:'quiron-cotizador-granja',version:1,exportedAt:new Date().toISOString(),data};}
  const jobStates = ['En cola', 'Imprimiendo', 'Terminada', 'Cancelada'];

  function recordChanges(previous, jobs, at) {
    const before = new Map(previous.map(job => [job.id, job]));
    for (const job of jobs) {
      const old = before.get(job.id);
      if (old && old.status === job.status && old.machine === job.machine && old.order === job.order) continue;
      const event = {at, status: job.status, machine: job.machine, order: job.order};
      job.history = [...(old?.history || []), event];
    }
  }

  function recordedMinutes(job) {
    const events = job.history || [];
    let minutes = 0;
    for (let i = 1; i < events.length; i++) {
      if (events[i - 1].status === 'Imprimiendo') {
        minutes += Math.max(0, Date.parse(events[i].at) - Date.parse(events[i - 1].at)) / 60000;
      }
    }
    return minutes;
  }

  function checkReceipt(r){
    const validStates=['Preparando','Imprimiendo','En pausa','Terminada','Fallida','Cancelada','Sin conexión'];
    if(r?.type!=='quiron-intento-v1'||typeof r.attempt!=='string'||!/^[0-9a-f-]{36}$/.test(r.attempt)||
       typeof r.name!=='string'||r.name.length>240||typeof r.machine!=='string'||!r.machine||r.machine.length>120||
       typeof r.demo!=='boolean'||!Array.isArray(r.events)||!r.events.length||r.events.length>10000)
      throw new RangeError('Archivo de impresión inválido.');
    let previous=0;
    const events=r.events.map(e=>{
      if(!Number.isSafeInteger(e?.at)||e.at<previous||e.at>8640000000000000||!validStates.includes(e.state))throw new RangeError('Historial de impresión inválido.');
      previous=e.at;return {at:e.at,state:e.state};
    });
    if(events.length<2 || events.slice(0,-1).some(e=>!validStates.slice(0,3).includes(e.state)) || !['Terminada','Fallida','Cancelada','Sin conexión'].includes(events.at(-1).state))throw new RangeError('El registro todavía está abierto.');
    return {type:r.type,attempt:r.attempt,machine:r.machine,name:r.name,demo:r.demo,events};
  }
  function attemptStats(receipt) {
    const totals = {print:0, pause:0, prepare:0};
    const fields = {'Imprimiendo':'print','En pausa':'pause','Preparando':'prepare'};
    for (let i=1; i<receipt.events.length; i++) {
      const from = receipt.events[i-1];
      const to = receipt.events[i];
      const field = fields[from.state];
      if (field) totals[field] += (to.at-from.at)/60000;
    }
    return {...totals, outcome:receipt.events.at(-1).state};
  }

  function receiptReport(jobs, group) {
    const groups = new Map();
    for (const job of jobs) {
      for (const receipt of job.receipts || []) {
        if (receipt.demo) continue;
        const key = group==='order' ? job.order : receipt.machine;
        const totals = groups.get(key) || {print:0, pause:0, prepare:0, done:0, failed:0, cancelled:0, interrupted:0};
        const stats = attemptStats(receipt);
        totals.print += stats.print;
        totals.pause += stats.pause;
        totals.prepare += stats.prepare;
        const outcomeField = {'Terminada':'done','Fallida':'failed','Cancelada':'cancelled','Sin conexión':'interrupted'}[stats.outcome];
        totals[outcomeField]++;
        groups.set(key,totals);
      }
    }
    return groups;
  }

  function attachReceipt(data,jobId,raw){
    const receipt=checkReceipt(raw),job=data.jobs.find(j=>j.id===jobId);
    if(!job)throw new RangeError('La ficha ya no está disponible.');
    const used=data.jobs.find(j=>j.receipts?.some(r=>r.attempt===receipt.attempt));
    if(used && used!==job)throw new RangeError('Este intento ya está vinculado a otra ficha.');
    if(!used)(job.receipts ||= []).push(receipt);
  }

  function remainingGrams(data, lotId) {
    const lot = (data.lots || []).find(item => item.id === lotId);
    if (!lot) return 0;
    const used = (data.usage || []).filter(item => item.lot === lotId).reduce((sum,item) => sum+item.grams,0);
    return Math.round((lot.grams-used)*100)/100;
  }

  function consumeMaterial(data, jobId, lotId, grams, basis, at) {
    const job=data.jobs.find(item => item.id===jobId);
    const lot=(data.lots || []).find(item => item.id===lotId);
    if(!job || !lot || !['pesado','estimado'].includes(basis) || !Number.isFinite(grams) || grams<0.01 ||
        grams>remainingGrams(data,lotId)) throw new RangeError('Revisá la ficha, el lote y los gramos disponibles.');
    data.usage ||= [];
    data.usage.push({job:jobId,lot:lotId,grams,basis,at});
  }

  function fromBackup(raw) {
    const fail=()=>{throw new RangeError('La copia de Granja no es válida o no es compatible. No se cambió ningún dato.');};
    const parsed=JSON.parse(raw), d=parsed?.data;
    if(parsed?.app!=='quiron-cotizador-granja'||parsed.version!==1||!d||typeof d.enabled!=='boolean'||!Array.isArray(d.machines)||!Array.isArray(d.jobs)||d.machines.length>160||d.jobs.length>500)fail();
    const str=(s,len,required=false)=>{if(typeof s!=='string'||s.length>len||(required&&!s.trim()))fail();return s;};
    const num=(v,min,max,optional=false)=>{if(optional&&v==null)return null;if(!Number.isFinite(v)||v<min||v>max)fail();return v;};
    const ids=new Set(), unique=(v)=>{str(v,120,true);if(ids.has(v))fail();ids.add(v);return v;};
    const machines=d.machines.map(m=>{
      if(!m||typeof m.maintenance!=='boolean')fail();
      return {id:unique(m.id),name:str(m.name,80,true),model:str(m.model,100,true),nozzle:num(m.nozzle,.1,2),maintenance:m.maintenance};
    });
    const busy=new Set();
    const jobs=d.jobs.map(j=>{
      if(!j||!['En cola','Imprimiendo','Terminada','Cancelada'].includes(j.status))fail();
      const task={id:unique(j.id),name:str(j.name,120,true),model:str(j.model,100,true),nozzle:num(j.nozzle,.1,2),order:str(j.order,160),
        material:str(j.material,160),profile:str(j.profile,160),hours:num(j.hours,.01,999,true),grams:num(j.grams,.1,99999,true),notes:str(j.notes,600),
        source:str(j.source,240),layer:num(j.layer,.001,5,true),machine:str(j.machine,120),status:j.status};
      if (j.history !== undefined) {
        if (!Array.isArray(j.history)) fail();
        task.history = j.history.map(event => {
          if (!event || !jobStates.includes(event.status) || typeof event.at !== 'string' ||
              !Number.isFinite(Date.parse(event.at))) fail();
          return {at: new Date(event.at).toISOString(), status: event.status,
            machine: str(event.machine,120), order: str(event.order,160)};
        });
      }
      if(j.receipts!==undefined){
        if(!Array.isArray(j.receipts))fail();
        task.receipts=j.receipts.map(r=>{const result=checkReceipt(r);unique(result.attempt);return result;});
      }
      if(j.urgent!==undefined){if(typeof j.urgent!=='boolean')fail();task.urgent=j.urgent;}
      if(j.repeatOf!==undefined)task.repeatOf=str(j.repeatOf,120,true);
      if(task.machine&&!machines.some(m=>m.id===task.machine))fail();
      if(task.status==='Imprimiendo'){
        const machine=machines.find(m=>m.id===task.machine);
        if(!machine||machine.maintenance||!compatible(task,machine)||busy.has(machine.id))fail();
        busy.add(machine.id);
      }
      return task;
    });
    const clean={enabled:d.enabled,machines,jobs};
    if (d.lots !== undefined) {
      if (!Array.isArray(d.lots)) fail();
      clean.lots = d.lots.map(lot => {
        if (!lot) fail();
        return {id:unique(lot.id),name:str(lot.name,100,true),grams:num(lot.grams,.01,1000000),price:num(lot.price,0,1000000000)};
      });
    }
    if (d.usage !== undefined) {
      if (!Array.isArray(d.usage)) fail();
      clean.usage=[];
      for(const use of d.usage) {
        if(!use || typeof use.at!=='string' || !Number.isFinite(Date.parse(use.at))) fail();
        consumeMaterial(clean,use.job,use.lot,use.grams,use.basis,new Date(use.at).toISOString());
      }
    }
    if(d.logo!==undefined){
      if(typeof d.logo!=='string'||d.logo.length>=300000||!/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(d.logo))fail();
      clean.logo=d.logo;
    }
    return clean;
  }
  const api = {attemptStats,receiptReport,attachReceipt,checkReceipt,remainingGrams,consumeMaterial,recordChanges,recordedMinutes,nextMachineName,compatible,candidates,loadHours,active,orderIssue,backup,fromBackup,fromGcode,from3mf,inspect};
  if (typeof module !== 'undefined') module.exports=api;
  else root.CotizadorFarm=api;
})(typeof window !== 'undefined' ? window : globalThis);
