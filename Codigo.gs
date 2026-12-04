/**
 * Cotizador 3D · Quirón 3D — servidor en Google Apps Script
 *
 * Guarda cotizaciones y pedidos en esta planilla, sube los archivos (STL, fotos, gcode)
 * a una carpeta de tu Drive y agenda las entregas en tu Google Calendar.
 *
 * Instalación (una sola vez):
 *  1. Elegí la función «configurar» arriba y tocá «Ejecutar». Aceptá los permisos.
 *  2. En el «Registro de ejecución» aparece tu CLAVE (se genera sola). Guardala.
 *  3. Implementar › Nueva implementación › Tipo: Aplicación web.
 *     Ejecutar como: Yo · Quién tiene acceso: Cualquier usuario.
 *  4. Copiá la URL que termina en /exec y pegala en el cotizador (botón «Conectar con Google»)
 *     junto con tu CLAVE. Si la olvidás, volvé a ejecutar «configurar» y se muestra de nuevo.
 *
 * Si cambiás este código, volvé a implementar: Implementar › Gestionar implementaciones ›
 * Editar (lápiz) › Versión: Nueva versión › Implementar. La URL no cambia.
 */

const CLAVE = '';                           // vacío = se genera sola al ejecutar «configurar»
const CARPETA = 'Quirón 3D – Pedidos';      // carpeta de Drive para los archivos
const CALENDARIO = '';                      // vacío = tu calendario principal
const PLANILLA_ID = '';                     // vacío = la planilla del script (o se crea una)

const HOJAS = {
  Cotizaciones: ['id', 'Fecha', 'Pieza', 'Material', 'Impresora', 'Piezas/placa', 'Gramos', 'Tiempo (h)', 'Costo u.', 'Precio u.', 'Archivos', 'Actualizado', 'datos'],
  Pedidos: ['id', 'Cliente', 'Contacto', 'Entrega', 'Estado', 'Total', 'Cobrado', 'Saldo', 'Envío', 'Piezas', 'Notas', 'Evento Calendar', 'Actualizado', 'datos'],
  Clientes: ['id', 'Nombre', 'WhatsApp', 'Instagram', 'Mail', 'Dirección', 'Notas', 'Actualizado', 'datos'],
  Gastos: ['id', 'Fecha', 'Concepto', 'Monto', 'Notas', 'Actualizado', 'datos'],
  Avisos: ['id', 'Fecha', 'Cliente', 'Monto', 'Nota', 'Comprobante', 'Estado', 'Actualizado', 'datos'],
  Config: ['clave', 'datos'],
  Imagenes: ['id', 'parte1', 'parte2', 'parte3', 'parte4']
};

/** Ejecutala una vez para crear las hojas, la carpeta y dar permisos. */
function configurar() {
  Object.keys(HOJAS).forEach(hoja);
  carpeta();
  cal().getName();
  MailApp.getRemainingDailyQuota();          // pide el permiso para avisarte por mail
  const p = PropertiesService.getScriptProperties();
  if (!clave()) p.setProperty('clave', Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().slice(0, 8));
  Logger.log('Tu CLAVE para el cotizador es: ' + clave());
  Logger.log('Listo. Ahora implementá como aplicación web.');
}
/** Si tu clave se filtró (por ejemplo, alguien vio el QR), ejecutá esta función: crea una clave nueva y la muestra
 *  en el «Registro de ejecución». La anterior deja de funcionar al instante; conectá tus dispositivos con la nueva.
 *  (Si escribiste una clave fija arriba, en CLAVE, cambiala ahí en lugar de usar esta función.) */
function nuevaClave() {
  if (CLAVE) { Logger.log('Tenés la clave escrita arriba (const CLAVE). Cambiala ahí y guardá.'); return; }
  PropertiesService.getScriptProperties().setProperty('clave', Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().slice(0, 8));
  Logger.log('Tu CLAVE nueva es: ' + clave() + '  (la anterior ya no funciona)');
}
function clave() { return CLAVE || PropertiesService.getScriptProperties().getProperty('clave') || ''; }

function doGet(e) {
  // Ojo: Google reserva el parámetro «c» en las aplicaciones web, por eso el token viaja como «t».
  const c = e && e.parameter && (e.parameter.t || e.parameter.c);
  if (c) {
    try { return json(seguimiento(String(c), !!e.parameter.ni)); } catch (err) { return json({ ok: false, error: 'servidor' }); }
  }
  return json({ ok: true, app: 'quiron-cotizador-3d', seguimiento: 1, avisos: 1, version: 3, mensaje: 'El servidor del cotizador está funcionando.' });
}

/* ---------- aviso de pago que manda el cliente desde su link ----------
 * Queda «pendiente» hasta que lo aceptás o rechazás en el cotizador. No descuenta nada solo. */
const AVISO_MAX_MB = 5, AVISOS_PENDIENTES_MAX = 3;
function clientePorToken(t) {
  if (!/^[A-Za-z0-9_-]{20,64}$/.test(String(t || ''))) return null;
  return filas('Clientes').map(r => leer(r[r.length - 1], r[0])).filter(Boolean).find(x => x.token === t) || null;
}
function guardarAviso(id, d) {
  guardar('Avisos', id, [id, d.date ? "'" + d.date : '', d.client || '', Number(d.amount) || 0, d.note || '',
    d.receipt ? d.receipt.url : '', d.status || '', new Date(), JSON.stringify(d)]);
}
function avisarPago(req) {
  const cli = clientePorToken(req.t);
  if (!cli) return { ok: false, error: 'link' };
  const amount = Math.round(Number(req.amount) || 0);
  if (amount <= 0 || amount > 100000000) return { ok: false, error: 'monto' };
  const mime = String(req.mime || '');
  if (!/^image\/(jpeg|png|webp|heic|heif)$/.test(mime) && mime !== 'application/pdf') return { ok: false, error: 'archivo' };
  const b64 = String(req.b64 || '');
  if (!b64 || b64.length > AVISO_MAX_MB * 1024 * 1024 * 4 / 3 + 16) return { ok: false, error: 'grande' };
  const pend = filas('Avisos').map(r => leer(r[r.length - 1], r[0])).filter(a => a && a.clientId === cli.id && a.status === 'pendiente');
  if (pend.length >= AVISOS_PENDIENTES_MAX) return { ok: false, error: 'muchos' };
  const tz = Session.getScriptTimeZone(), ahora = new Date();
  const date = Utilities.formatDate(ahora, tz, 'yyyy-MM-dd');
  const ext = mime === 'application/pdf' ? 'pdf' : mime.split('/')[1].replace('jpeg', 'jpg');
  const blob = Utilities.newBlob(Utilities.base64Decode(b64), mime, 'Comprobante ' + cli.name + ' ' + date + '.' + ext);
  const f = carpeta().createFile(blob);
  const id = 'av' + ahora.getTime().toString(36) + Math.random().toString(36).slice(2, 6);
  const note = String(req.note || '').slice(0, 200);
  const d = { clientId: cli.id, client: cli.name, amount: amount, note: note, date: date, at: ahora.toISOString(),
    receipt: { name: f.getName(), url: f.getUrl(), id: f.getId() }, status: 'pendiente' };
  guardarAviso(id, d);
  try {
    const yo = Session.getEffectiveUser().getEmail();
    const plata = '$ ' + amount.toLocaleString('es-AR');
    if (yo) MailApp.sendEmail(yo, cli.name + ' te avisó un pago de ' + plata,
      cli.name + ' avisó desde su link que te pagó ' + plata + ' el ' + date + '.' + (note ? '\nNota: ' + note : '') +
      '\n\nComprobante: ' + f.getUrl() + '\n\nRevisalo en Mercado Pago o en tu banco y después aceptalo o rechazalo en el cotizador. Hasta que lo aceptes, no se descuenta del saldo.');
  } catch (err) {}
  return { ok: true };
}

/* ---------- link de seguimiento para clientes (solo lectura) ----------
 * Cada cliente de la agenda puede tener un «token» largo y al azar. Con ese token se ven solo
 * sus pedidos: piezas, precios, estado, entrega y pagos. Nunca costos, notas ni otros clientes. */
function seguimiento(t, sinImagenes) {   // sinImagenes: el link ya las tiene, solo manda los datos
  if (!/^[A-Za-z0-9_-]{20,64}$/.test(t)) return { ok: false, error: 'link' };
  const cli = clientePorToken(t);
  if (!cli) return { ok: false, error: 'link' };
  const n = s => String(s || '').trim().toLowerCase(), quien = n(cli.name);
  const cfg = {};
  filas('Config').forEach(r => { try { cfg[r[0]] = JSON.parse(r[1]); } catch (e) {} });
  const taller = cfg.settings || {};
  // Los pedidos nuevos guardan el id del cliente de la agenda; los viejos (sin id) se buscan por nombre.
  // (si el id es de un cliente que ya borraste de la agenda, también se busca por nombre).
  const ids = {};
  filas('Clientes').forEach(r => { ids[String(r[0])] = 1; });
  const pedidos = filas('Pedidos').map(r => leer(r[r.length - 1], r[0]))
    .filter(o => o && o.status !== 'Cancelado' && (o.clientId && ids[o.clientId] ? o.clientId === cli.id : n(o.client) === quien));
  const quiere = {};
  pedidos.forEach(o => (o.items || []).forEach(i => { if (!i.thumb && i.quoteId) quiere[i.quoteId] = 1; }));
  const imgs = {};
  if (Object.keys(quiere).length) filas('Imagenes').forEach(r => { if (quiere[r[0]]) imgs[r[0]] = r.slice(1).join(''); });
  const num = v => Number(v) || 0, thumbs = {};
  const orders = pedidos.map(o => {
    let pays = Array.isArray(o.payments) ? o.payments : [];
    if (!pays.length && num(o.deposit)) pays = [{ date: String(o.createdAt || '').slice(0, 10), amount: num(o.deposit), note: 'Seña' }];
    return {
      id: o.id, status: o.status || 'Presupuesto', due: o.due || '', created: String(o.createdAt || '').slice(0, 10),
      delivered: o.deliveredAt || '', shipping: num(o.shipping),
      items: (o.items || []).map(i => {
        const q = Math.max(1, Math.round(num(i.qty)) || 1), d = num(i.discPct), u = num(i.priceUnit) * (1 - d / 100);
        let img = '';
        const src = i.thumb || imgs[i.quoteId] || '';
        if (src) { img = i.thumb ? o.id + ':' + i.name : String(i.quoteId); thumbs[img] = src; }
        // Se conserva la precisión de cada renglón y se redondea una sola vez al total,
        // igual que el cotizador. Redondear antes cambiaba el saldo del cliente.
        return { name: i.name || 'Pieza', qty: q, unit: u, disc: d, line: u * q, img: img };
      }),
      payments: pays.filter(p => num(p.amount)).map(p => ({ date: p.date || '', amount: num(p.amount), note: p.note || '', group: p.group || '' }))
    };
  });
  const hace30 = new Date(Date.now() - 30 * 864e5).toISOString();
  const notices = filas('Avisos').map(r => leer(r[r.length - 1], r[0]))
    .filter(a => a && a.clientId === cli.id && (a.status === 'pendiente' || (a.status === 'rechazado' && (a.resolvedAt || '') > hace30)))
    .map(a => ({ amount: a.amount, date: a.date, note: a.note || '', status: a.status }));
  return {
    ok: true, client: cli.name, notices: notices, notify: 1, biz: taller.bizName || 'Quirón 3D', contact: taller.bizContact || '', payInfo: taller.payInfo || '',
    orders: orders, thumbs: sinImagenes ? {} : thumbs, at: new Date().toISOString()
  };
}

function doPost(e) {
  let req;
  try { req = JSON.parse(e.postData.contents); } catch (err) { return json({ ok: false, error: 'json' }); }
  if (req && req.action === 'informPayment') {            // lo usa el cliente desde su link, sin clave
    const lock = LockService.getScriptLock();
    try { lock.waitLock(25000); return json(avisarPago(req)); }
    catch (err) { return json({ ok: false, error: 'servidor' }); }
    finally { try { lock.releaseLock(); } catch (e2) {} }
  }
  const k = clave();
  if (!req || !k || req.key !== k) return json({ ok: false, error: 'clave' });
  const fn = ACCIONES[req.action];
  if (!fn) return json({ ok: false, error: 'accion' });
  const lectura = req.action === 'load' || req.action === 'thumbs' || req.action === 'ping';
  const lock = LockService.getScriptLock();
  try {
    if (!lectura) lock.waitLock(25000);
    return json(Object.assign({ ok: true }, fn(req) || {}));
  } catch (err) {
    console.error(err);                                   // el detalle queda en «Ejecuciones» del script, no se manda afuera
    const m = String((err && err.message) || '');
    return json({ ok: false, error: m === 'aviso' ? 'aviso' : 'servidor' });
  } finally {
    if (!lectura) try { lock.releaseLock(); } catch (e2) {}
  }
}

const ACCIONES = {
  ping: () => ({}),

  load: () => {
    const quotes = filas('Cotizaciones').map(r => leer(r[r.length - 1], r[0])).filter(Boolean);
    const orders = filas('Pedidos').map(r => leer(r[r.length - 1], r[0])).filter(Boolean);
    const clients = filas('Clientes').map(r => leer(r[r.length - 1], r[0])).filter(Boolean);
    const expenses = filas('Gastos').map(r => leer(r[r.length - 1], r[0])).filter(Boolean);
    const notices = filas('Avisos').map(r => leer(r[r.length - 1], r[0])).filter(Boolean);
    const config = {};
    filas('Config').forEach(r => { try { config[r[0]] = JSON.parse(r[1]); } catch (e) {} });
    return { quotes, orders, clients, expenses, notices, config, version: 3 };
  },

  thumbs: () => {
    const thumbs = {};
    filas('Imagenes').forEach(r => { const s = r.slice(1).join(''); if (r[0] && s) thumbs[r[0]] = s; });
    return { thumbs };
  },

  saveQuote: req => {
    const d = req.data || {}, s = req.summary || {};
    guardar('Cotizaciones', req.id, [req.id, d.date ? "'" + d.date : '', d.name || '', d.material || '', d.printer || '',
      s.perPlate || 1, s.grams || 0, s.hours || 0, s.cost || 0, s.price || 0,
      (d.attachments || []).map(a => a.url).join('\n'), new Date(), JSON.stringify(d)]);
    if (req.thumb) guardar('Imagenes', req.id, [req.id].concat(partes(req.thumb)));
    else if (req.thumb === '') borrar('Imagenes', req.id);
    return {};
  },

  deleteQuote: req => { borrar('Cotizaciones', req.id); borrar('Imagenes', req.id); return {}; },

  saveOrder: req => {
    const d = req.data || {}, s = req.summary || {};
    // Si el cotizador armó el cambio sobre una versión vieja (otro dispositivo guardó antes), no se pisa: se devuelve la actual.
    if (req.base) {
      const sh = hoja('Pedidos'), r = filaDe(sh, req.id);
      const cur = r ? leer(sh.getRange(r, HOJAS.Pedidos.length).getValue(), req.id) : null;
      if (cur && cur.updatedAt && cur.updatedAt !== req.base) return { conflict: 1, current: cur };
    }
    let ev = d.calEventId || '';
    let calendarWarning = '';
    if (req.calOn) try { ev = agendar(d, ev, req.calTitle || 'Entrega', req.calDesc || ''); }
    catch (err) { calendarWarning = 'El pedido se guardó, pero falta agendar la entrega en Google Calendar.'; }
    d.calEventId = ev || null;
    d.calendarPending = calendarWarning || null;
    guardar('Pedidos', req.id, [req.id, d.client || '', d.contact || '', d.due ? "'" + d.due : '', d.status || '',
      s.total || 0, s.paid || 0, s.saldo || 0, Number(d.shipping) || 0, s.itemsText || '', d.notes || '',
      ev || '', new Date(), JSON.stringify(d)]);
    return { calEventId: d.calEventId, calendarWarning };
  },

  deleteOrder: req => {
    const sh = hoja('Pedidos'), r = filaDe(sh, req.id);
    if (r) {
      const d = leer(sh.getRange(r, HOJAS.Pedidos.length).getValue(), req.id);
      if (d && d.calEventId) quitarEvento(d.calEventId);
      sh.deleteRow(r);
    }
    return {};
  },

  saveClient: req => {
    const d = req.data || {};
    guardar('Clientes', req.id, [req.id, d.name || '', d.whatsapp || '', d.instagram || '', d.email || '', d.address || '', d.notes || '',
      new Date(), JSON.stringify(d)]);
    return {};
  },

  deleteClient: req => { borrar('Clientes', req.id); return {}; },

  saveExpense: req => {
    const d = req.data || {};
    guardar('Gastos', req.id, [req.id, d.date ? "'" + d.date : '', d.concept || '', Number(d.amount) || 0, d.notes || '', new Date(), JSON.stringify(d)]);
    return {};
  },

  deleteExpense: req => { borrar('Gastos', req.id); return {}; },

  resolveNotice: req => {
    const fila = filas('Avisos').find(r => String(r[0]) === String(req.id));
    if (!fila) throw new Error('aviso');
    const d = leer(fila[fila.length - 1], req.id) || {};
    d.status = req.status === 'aceptado' ? 'aceptado' : 'rechazado';
    if (req.amount) d.accepted = Number(req.amount) || 0;
    d.resolvedAt = new Date().toISOString();
    delete d.id;
    guardarAviso(req.id, d);
    return {};
  },

  saveConfig: req => {
    const row = filas('Config').find(r => String(r[0]) === String(req.name));
    let current = null; try { if (row) current = JSON.parse(row[1]); } catch (e) {}
    if (Object.prototype.hasOwnProperty.call(req, 'base') && JSON.stringify(req.base) !== JSON.stringify(current)) return { conflict: 1, current };
    guardar('Config', req.name, [req.name, JSON.stringify(req.value)]); return {};
  },

  upload: req => {
    const blob = Utilities.newBlob(Utilities.base64Decode(req.b64), req.mime || 'application/octet-stream', req.name || 'archivo');
    const f = carpeta().createFile(blob);
    return { id: f.getId(), url: f.getUrl() };
  }
};

/* ---------- planilla ---------- */
function libro() {
  const act = SpreadsheetApp.getActive();
  if (act) return act;
  const p = PropertiesService.getScriptProperties();
  const id = PLANILLA_ID || p.getProperty('planilla');
  if (id) return SpreadsheetApp.openById(id);
  const nuevo = SpreadsheetApp.create('Cotizador 3D');
  p.setProperty('planilla', nuevo.getId());
  return nuevo;
}
function hoja(nombre) {
  const ss = libro();
  let sh = ss.getSheetByName(nombre);
  if (!sh) {
    sh = ss.insertSheet(nombre);
    sh.getRange(1, 1, 1, HOJAS[nombre].length).setValues([HOJAS[nombre]]).setFontWeight('bold');
    sh.setFrozenRows(1);
    if (nombre === 'Imagenes' || nombre === 'Config') sh.hideSheet();
  }
  return sh;
}
function filaDe(sh, id) {
  if (!id || sh.getLastRow() < 2) return 0;
  const f = sh.getRange(2, 1, sh.getLastRow() - 1, 1).createTextFinder(String(id)).matchEntireCell(true).findNext();
  return f ? f.getRow() : 0;
}
// Un texto que empieza con = + - @ Sheets lo toma como fórmula: se guarda como texto literal.
function texto(v) { return (typeof v === 'string' && /^[=+\-@]/.test(v)) ? "'" + v : v; }
function guardar(nombre, id, valores) {
  valores = valores.map(texto);
  const sh = hoja(nombre);
  let r = filaDe(sh, id);
  if (!r) r = filaLibre(sh);
  sh.getRange(r, 1, 1, valores.length).setValues([valores]);
}
// Primera fila libre debajo de la última que tiene un id. No usa appendRow porque, si la hoja
// está convertida en tabla (Formato › Convertir en tabla), Google cuenta las filas vacías de la tabla.
function filaLibre(sh) {
  const n = sh.getLastRow();
  let r = 2;
  if (n >= 2) {
    const ids = sh.getRange(2, 1, n - 1, 1).getValues();
    for (let i = ids.length - 1; i >= 0; i--) if (String(ids[i][0]).trim() !== '') { r = i + 3; break; }
  }
  if (r > sh.getMaxRows()) sh.insertRowsAfter(sh.getMaxRows(), r - sh.getMaxRows());
  return r;
}
/** Opcional: ejecutala una vez para juntar las filas que quedaron separadas por filas vacías. */
function ordenarFilas() {
  ['Cotizaciones', 'Pedidos', 'Clientes', 'Gastos', 'Avisos'].forEach(function (nombre) {
    const sh = hoja(nombre), n = sh.getLastRow();
    if (n < 2) return;
    const ancho = HOJAS[nombre].length, rango = sh.getRange(2, 1, n - 1, ancho);
    const llenas = rango.getValues().filter(function (f) { return String(f[0]).trim() !== ''; });
    rango.clearContent();
    if (llenas.length) sh.getRange(2, 1, llenas.length, ancho).setValues(llenas.map(function (f) { return f.map(texto); }));
  });
}
function borrar(nombre, id) { const sh = hoja(nombre), r = filaDe(sh, id); if (r) sh.deleteRow(r); }
function filas(nombre) {
  const sh = hoja(nombre), n = sh.getLastRow();
  return n < 2 ? [] : sh.getRange(2, 1, n - 1, HOJAS[nombre].length).getValues();
}
function leer(txt, id) { try { const o = JSON.parse(txt); o.id = String(id); return o; } catch (e) { return null; } }
function partes(s) { const out = []; for (let i = 0; i < s.length && out.length < 4; i += 45000) out.push(s.slice(i, i + 45000)); while (out.length < 4) out.push(''); return out; }

/* ---------- Drive ---------- */
function carpeta() {
  const p = PropertiesService.getScriptProperties(), id = p.getProperty('carpeta');
  if (id) { try { return DriveApp.getFolderById(id); } catch (e) {} }
  const it = DriveApp.getFoldersByName(CARPETA);
  const f = it.hasNext() ? it.next() : DriveApp.createFolder(CARPETA);
  p.setProperty('carpeta', f.getId());
  return f;
}

/* ---------- Calendar ---------- */
function cal() { return CALENDARIO ? CalendarApp.getCalendarById(CALENDARIO) : CalendarApp.getDefaultCalendar(); }
function agendar(d, ev, titulo, desc) {
  try {
    const e0 = ev ? cal().getEventById(ev) : null;
    if (d.status === 'Cancelado' || !d.due) { if (e0) e0.deleteEvent(); return ''; }
    const p = String(d.due).split('-'), fecha = new Date(+p[0], +p[1] - 1, +p[2]);
    if (e0) { e0.setTitle(titulo); e0.setDescription(desc); e0.setAllDayDate(fecha); return ev; }
    const e = cal().createAllDayEvent(titulo, fecha, { description: desc });
    e.removeAllReminders(); e.addPopupReminder(900);   // 9:00 del día anterior
    return e.getId();
  } catch (err) { throw err; }
}
function quitarEvento(ev) { try { const e = cal().getEventById(ev); if (e) e.deleteEvent(); } catch (err) {} }

function json(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
