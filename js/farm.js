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
  function loadHours(jobs, id) {
    return jobs.filter(j => j.machine === id && j.status !== 'Terminada').reduce((n,j) => n + (Number(j.hours) || 0), 0);
  }
  function candidates(job, data) {
    return data.machines.filter(m => !m.maintenance && compatible(job,m))
      .sort((a,b) => loadHours(data.jobs,a.id) - loadHours(data.jobs,b.id) || a.name.localeCompare(b.name,'es'));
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
  const api = {nextMachineName,compatible,candidates,loadHours,fromGcode,from3mf,inspect};
  if (typeof module !== 'undefined') module.exports=api;
  else root.CotizadorFarm=api;
})(typeof window !== 'undefined' ? window : globalThis);
