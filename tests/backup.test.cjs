// Run with: node --test tests/backup.test.cjs (requires Playwright and Chromium).
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium } = require('playwright');

let browser, server, base;
const root = path.resolve(__dirname, '..');
before(async () => {
  server = http.createServer(async (req, res) => {
    const file = path.resolve(root, '.' + new URL(req.url, 'http://localhost').pathname.replace(/\/$/, '/index.html'));
    if (!file.startsWith(root + path.sep)) { res.writeHead(403).end(); return; }
    try {
      const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2' };
      res.setHeader('Content-Type', types[path.extname(file)] || 'application/octet-stream');
      res.end(await fs.readFile(file));
    } catch { res.writeHead(404).end(); }
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${server.address().port}`;
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium', headless: true, args: ['--no-sandbox'] });
});
after(async () => { await browser?.close(); await new Promise(resolve => server.close(resolve)); });

async function setup({ unsupported = false } = {}) {
  const context = await browser.newContext({ serviceWorkers: 'block' });
  await context.addInitScript(({ unsupported }) => {
    window.backupPermission = 'granted';
    window.failWrite = false;
    window.pickerCancelled = false;
    window.writeCount = 0;
    // Only the OS chooser/permission prompts are simulated. Reads, writes and
    // IndexedDB persistence use real Chromium FileSystemFileHandle objects.
    const create = FileSystemFileHandle.prototype.createWritable;
    FileSystemFileHandle.prototype.queryPermission = async () => window.backupPermission;
    FileSystemFileHandle.prototype.requestPermission = async () => window.backupPermission;
    FileSystemFileHandle.prototype.createWritable = async function (...args) {
      window.writeCount++;
      if (window.failWrite) throw new DOMException('Access denied', 'NotAllowedError');
      const stream = await create.apply(this, args);
      if (window.holdWrite) {
        const write = stream.write.bind(stream);
        stream.write = async data => { await new Promise(resolve => { window.releaseWrite = resolve; }); return write(data); };
      }
      return stream;
    };
    window.showSaveFilePicker = unsupported ? undefined : async () => {
      if (window.pickerCancelled) throw new DOMException('Cancelled', 'AbortError');
      return (await navigator.storage.getDirectory()).getFileHandle('cotizador-3d-copia.json', { create: true });
    };
  }, { unsupported });
  const page = await context.newPage();
  page.errors = [];
  page.on('pageerror', error => page.errors.push(error.message));
  await page.clock.install();
  await page.goto(base);
  await page.waitForFunction(() => !document.querySelector('#storagePick').disabled);
  return { context, page };
}
async function disk(page) {
  return page.evaluate(async () => {
    const handle = await (await navigator.storage.getDirectory()).getFileHandle('cotizador-3d-copia.json');
    return JSON.parse(await (await handle.getFile()).text());
  });
}
async function waitForBackup(page, name) {
  await page.waitForFunction(async expected => {
    try {
      const handle = await (await navigator.storage.getDirectory()).getFileHandle('cotizador-3d-copia.json');
      return JSON.parse(await (await handle.getFile()).text()).taller.bizName === expected;
    } catch { return false; } // The atomic file replacement may briefly hide the old entry.
  }, name);
}
async function openStorageOptions(page,script=false) {
  if(await page.locator('#openAccount').isVisible()){await page.locator('#openAccount').click();if(script)await page.locator('#accountAdvanced summary').click();await page.locator(script?'#accountScript':'#accountCopy').click();}
  else await page.locator('#openCloud').click();
}
async function activate(page) {
  await page.locator('#storagePick').click();
  await page.waitForFunction(() => !document.querySelector('#storageDlg').open && document.querySelector('#alertTxt').textContent.includes('Guardado automático'));
  assert.equal((await disk(page)).app, 'quiron-cotizador-3d');
}
async function editBusiness(page, name) {
  if (!await page.locator('#tallerDlg').isVisible()) await page.locator('#openTaller').click();
  await page.locator('[data-taller-tab=documents]').click();
  await page.locator('#t-bizName').fill(name);
  await page.clock.runFor(1000);
  await page.waitForFunction(name=>JSON.parse(localStorage.getItem('quiron-cotizador-3d-v3')||'{}').t?.bizName===name,name);
}

test('first visit offers a file, cancellation is harmless, and Google stays optional', async () => {
  const { context, page } = await setup();
  try {
    assert.equal(await page.locator('#storageDlg').evaluate(el => el.open), true);
    assert.equal(await page.locator('#cloudDlg').evaluate(el => el.open), false);
    await page.evaluate(() => { window.pickerCancelled = true; });
    await page.locator('#storagePick').click();
    assert.equal(await page.locator('#storagePick').isVisible(), true);
    assert.match(await page.locator('#alertTxt').textContent(), /solo en este navegador/);
    await page.locator('#storageDlg summary').click();
    await page.locator('#storageGoogle').click();
    assert.equal(await page.locator('#cloudDlg').evaluate(el => el.open), true);
    assert.deepEqual(page.errors, []);
  } finally { await context.close(); }
});

test('updates the same file every minute even during continuous work; no idle writes', async () => {
  const { context, page } = await setup();
  try {
    await activate(page);
    await editBusiness(page, 'Taller uno');
    assert.notEqual((await disk(page)).taller.bizName, 'Taller uno');
    await page.clock.runFor(20000);
    await editBusiness(page, 'Taller dos');
    await page.clock.runFor(20000);
    await editBusiness(page, 'Taller tres');
    await page.clock.runFor(20000);
    await page.waitForFunction(() => window.writeCount === 2);
    await waitForBackup(page, 'Taller tres');
    await page.clock.runFor(120000);
    assert.equal(await page.evaluate(() => window.writeCount), 2);
    assert.deepEqual(page.errors, []);
  } finally { await context.close(); }
});

test('reload remembers the file, waits for complete IndexedDB data, and never overwrites at startup', async () => {
  const { context, page } = await setup();
  try {
    await activate(page);
    const original = await disk(page);
    await page.evaluate(async () => {
      const local = JSON.parse(localStorage.getItem('quiron-cotizador-3d-v3') || '{}');
      local.t = { ...local.t, bizName: 'Datos más nuevos' };
      local.at = Date.now() + 10000;
      local.clients = [{ id: 'c1', name: 'Cliente recuperado' }];
      await new Promise((resolve, reject) => {
        const r = indexedDB.open('quiron-cotizador-3d', 1);
        r.onsuccess = () => { const tx = r.result.transaction('kv', 'readwrite'); tx.objectStore('kv').put(JSON.stringify(local), 'local'); tx.oncomplete = () => { r.result.close(); resolve(); }; tx.onerror = reject; };
      });
    });
    await page.reload();
    await page.waitForFunction(() => document.querySelector('#alertTxt').textContent.includes('Guardado automático'));
    await page.clock.runFor(120000);
    assert.deepEqual(await disk(page), original);
    await openStorageOptions(page);
    await page.locator('#storageNow').click();
    await page.waitForFunction(() => document.querySelector('#toast').textContent === 'Archivo actualizado.');
    const restored = await disk(page);
    assert.equal(restored.taller.bizName, 'Datos más nuevos');
    assert.equal(restored.clients[0].name, 'Cliente recuperado');
    assert.deepEqual(page.errors, []);
  } finally { await context.close(); }
});

test('revoked permission is visible, denied resume does not report success, and granting resumes', async () => {
  const { context, page } = await setup();
  try {
    await activate(page);
    await context.addInitScript(() => { window.backupPermission = 'prompt'; });
    await page.reload();
    await page.waitForFunction(() => !document.querySelector('#bkWarn').hidden);
    assert.match(await page.locator('#bkWarnTxt').textContent(), /no se está actualizando/);
    await page.locator('#bkNow').click();
    assert.match(await page.locator('#toast').textContent(), /Sin permiso/);
    assert.equal(await page.evaluate(() => window.writeCount), 0);
    await page.evaluate(() => { window.backupPermission = 'granted'; });
    await page.locator('#bkNow').click();
    await page.waitForFunction(() => document.querySelector('#bkWarn').hidden);
    assert.equal(await page.evaluate(() => window.writeCount), 1);
    assert.deepEqual(page.errors, []);
  } finally { await context.close(); }
});

test('write failure retains browser data and the last file; retry saves pending changes', async () => {
  const { context, page } = await setup();
  try {
    await activate(page);
    const original = await disk(page);
    await page.evaluate(() => { window.failWrite = true; });
    await editBusiness(page, 'Trabajo protegido');
    await page.clock.runFor(60000);
    await page.waitForFunction(() => !document.querySelector('#abkResume').hidden);
    assert.deepEqual(await disk(page), original);
    assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('quiron-cotizador-3d-v3')).t.bizName), 'Trabajo protegido');
    await page.evaluate(() => { window.failWrite = false; });
    await page.locator('[data-taller-tab=settings]').click();
    await page.locator('#abkResume').click();
    await page.waitForFunction(() => document.querySelector('#toast').textContent === 'Guardado automático activado.');
    assert.equal((await disk(page)).taller.bizName, 'Trabajo protegido');
    assert.deepEqual(page.errors, []);
  } finally { await context.close(); }
});

test('a failed first copy never appears active, including after reopening the app', async () => {
  const { context, page } = await setup();
  try {
    await page.evaluate(() => { window.failWrite = true; });
    await page.locator('#storagePick').click();
    await page.waitForFunction(() => !document.querySelector('#storageResume').hidden);
    assert.match(await page.locator('#storageSt').textContent(), /En pausa/);
    assert.doesNotMatch(await page.locator('#toast').textContent(), /Listo:/);
    await page.reload();
    await page.waitForFunction(() => !document.querySelector('#bkWarn').hidden);
    assert.match(await page.locator('#alertTxt').textContent(), /pausado/);
    await page.locator('#bkNow').click();
    await page.waitForFunction(() => document.querySelector('#toast').textContent === 'Guardado automático activado.');
    assert.equal((await disk(page)).app, 'quiron-cotizador-3d');
    assert.deepEqual(page.errors, []);
  } finally { await context.close(); }
});

test('a missing file shows an action on reopening and can be replaced without technical setup', async () => {
  const { context, page } = await setup();
  try {
    await activate(page);
    await page.evaluate(async () => (await navigator.storage.getDirectory()).removeEntry('cotizador-3d-copia.json'));
    await page.reload();
    await page.waitForFunction(() => !document.querySelector('#bkWarn').hidden);
    assert.match(await page.locator('#alertTxt').textContent(), /pausado/);
    await openStorageOptions(page);
    assert.equal(await page.locator('#storagePick').textContent(), 'Elegir otro archivo');
    await activate(page);
    assert.deepEqual(page.errors, []);
  } finally { await context.close(); }
});

test('restoring a file recovers saved records and the automatic file includes them', async () => {
  const { context, page } = await setup();
  try {
    const backup = {
      app: 'quiron-cotizador-3d', version: 3, exportedAt: '2026-12-03T12:00:00Z',
      taller: { bizName: 'Taller recuperado' },
      materials: [{ id: 'pla', name: 'PLA', kgPrice: '20000', density: '1.24' }],
      printers: [{ id: 'p1', name: 'Mi impresora', watts: '150' }],
      quotes: [{ id: 'q1', name: 'Engranaje', form: { grams: '20', hours: '1', perPlate: '1' }, attachments: [] }],
      orders: [{ id: 'o1', client: 'Ana', status: 'Presupuesto', items: [], payments: [] }],
      clients: [{ id: 'c1', name: 'Ana', whatsapp: '1234' }],
      expenses: [{ id: 'e1', concept: 'Filamento', amount: 1000, date: '2026-12-03' }],
    };
    await page.locator('#bkIn').setInputFiles({ name: 'copia.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(backup)) });
    await page.locator('#genOk').click();
    await page.waitForFunction(() => document.querySelector('#toast').textContent.includes('Copia restaurada'));
    await openStorageOptions(page);
    await activate(page);
    const saved = await disk(page);
    assert.equal(saved.taller.bizName, backup.taller.bizName);
    for (const key of ['materials', 'printers', 'quotes', 'orders', 'clients', 'expenses']) {
      assert.equal(saved[key].length, 1, key);
      assert.equal(saved[key][0].id, backup[key][0].id, key);
    }
    assert.deepEqual(page.errors, []);
  } finally { await context.close(); }
});

test('an existing Google connection still loads and opens its original settings', async () => {
  const { context, page } = await setup();
  try {
    await context.addInitScript(() => localStorage.setItem('quiron-cotizador-3d-nube', JSON.stringify({ url: 'https://script.google.com/macros/s/test/exec', key: 'test-key' })));
    await page.route('https://script.google.com/**', async route => {
      const action = JSON.parse(route.request().postData()).action;
      await route.fulfill({ json: action === 'load' ? { ok: true, config: {}, quotes: [], orders: [], clients: [], expenses: [] } : { ok: true, thumbs: {} } });
    });
    await page.reload();
    await page.waitForFunction(() => document.querySelector('#cloudLbl').textContent === 'Planilla conectada');
    assert.equal(await page.locator('#storageDlg').evaluate(el => el.open), false);
    await openStorageOptions(page,true);
    assert.equal(await page.locator('#c-url').inputValue(), 'https://script.google.com/macros/s/test/exec');
    assert.equal(await page.locator('#c-key').inputValue(), 'test-key');
    assert.deepEqual(page.errors, []);
  } finally { await context.close(); }
});

test('changes made during a write are saved in the following cycle without overlapping writes', async () => {
  const { context, page } = await setup();
  try {
    await activate(page);
    await page.evaluate(() => { window.holdWrite = true; });
    await editBusiness(page, 'Primera versión');
    await page.clock.runFor(60000);
    await page.waitForFunction(() => typeof window.releaseWrite === 'function');
    await editBusiness(page, 'Segunda versión');
    assert.equal(await page.evaluate(() => window.writeCount), 2);
    await page.evaluate(() => { window.holdWrite = false; window.releaseWrite(); });
    await waitForBackup(page, 'Primera versión');
    await page.clock.runFor(60000);
    await page.waitForFunction(() => window.writeCount === 3);
    await waitForBackup(page, 'Segunda versión');
    assert.deepEqual(page.errors, []);
  } finally { await context.close(); }
});

test('existing files require explicit replacement and cancellation keeps their contents', async () => {
  const { context, page } = await setup();
  try {
    await page.evaluate(async () => {
      const h = await (await navigator.storage.getDirectory()).getFileHandle('cotizador-3d-copia.json', { create: true });
      const w = await h.createWritable(); await w.write(JSON.stringify({ protected: true })); await w.close();
    });
    await page.locator('#storagePick').click();
    await page.locator('#genDlg').waitFor({ state: 'visible' });
    await page.locator('#genCancel').click();
    assert.deepEqual(await disk(page), { protected: true });
    assert.match(await page.locator('#alertTxt').textContent(), /solo en este navegador/);
    assert.deepEqual(page.errors, []);
  } finally { await context.close(); }
});

test('unsupported browsers offer a manual download without claiming automatic saving', async () => {
  const { context, page } = await setup({ unsupported: true });
  try {
    await openStorageOptions(page);
    assert.equal(await page.locator('#storagePick').isVisible(), false);
    assert.equal(await page.locator('#storageDownload').isVisible(), true);
    assert.equal(await page.locator('#storageNo').isVisible(), true);
    const downloaded = page.waitForEvent('download');
    await page.locator('#storageDownload').click();
    const download = await downloaded;
    const data = JSON.parse(await fs.readFile(await download.path(), 'utf8'));
    assert.equal(data.app, 'quiron-cotizador-3d');
    assert.deepEqual(page.errors, []);
  } finally { await context.close(); }
});
