const {test,before,after}=require('node:test');
const assert=require('node:assert/strict');
const http=require('node:http'),fs=require('node:fs/promises'),path=require('node:path'),vm=require('node:vm');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..');let browser,server,base;
const today=new Date().toISOString().slice(0,10);
const quote={id:'q1',name:'Soporte',material:'PLA',materialId:'pla',printerId:'p1',form:{grams:'100',hours:'2',perPlate:'1',kgPrice:'25000',watts:'150',kwh:'150',printerCost:'800000',lifeHours:'5000',laborRate:'8000',failPct:'10',marginPct:'100',roundTo:'100'},attachments:[]};
function fixture(){return {at:Date.now(),t:{bizName:'Taller',profileReady:true},mats:[{id:'pla',name:'PLA',kgPrice:'25000',density:'1.24',priceAt:today},{id:'petg',name:'PETG',kgPrice:'',density:'1.27'}],printers:[{id:'p1',name:'Impresora',watts:'150',printerCost:'800000',lifeHours:'5000'}],list:[quote],orders:[],clients:[{id:'a',name:'Ana',whatsapp:'5491111111111'},{id:'b',name:'Bruno',whatsapp:'5492222222222'}],expenses:[],inventory:[]};}
before(async()=>{server=http.createServer(async(req,res)=>{const file=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname.replace(/\/$/,'/index.html'));if(!file.startsWith(root+path.sep)){res.writeHead(403).end();return;}try{res.setHeader('Content-Type',({'.html':'text/html','.css':'text/css','.js':'text/javascript','.woff2':'font/woff2'})[path.extname(file)]||'application/octet-stream');res.end(await fs.readFile(file));}catch{res.writeHead(404).end();}});await new Promise(r=>server.listen(0,'127.0.0.1',r));base='http://127.0.0.1:'+server.address().port;browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox'],headless:true});});
after(async()=>{await browser?.close();await new Promise(r=>server.close(r));});
async function setup(data=fixture(),viewport={width:1280,height:900}){const context=await browser.newContext({viewport,locale:'es-AR',serviceWorkers:'block'});await context.addInitScript(()=>{window.COTIZADOR_GOOGLE_CLIENT_ID='';});await context.addInitScript(data=>{if(!localStorage.getItem('flow-seed')){localStorage.setItem('flow-seed','1');localStorage.setItem('quiron-cotizador-3d-v3',JSON.stringify(data));localStorage.setItem('quiron-cotizador-3d-copia',JSON.stringify({prompted:true}));}},data);const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto(base);await page.waitForFunction(()=>!document.getElementById('storagePick').disabled);return{context,page,errors};}
async function read(page){return page.evaluate(()=>JSON.parse(localStorage.getItem('quiron-cotizador-3d-v3')));}
async function add(page,name){await page.locator('#nav-quote').click();await page.locator('#q-name').fill(name);await page.locator('#q-grams').fill('100');await page.locator('#q-hours').fill('2');await page.locator('#addBtn').click();await page.waitForFunction(()=>document.getElementById('q-name').value==='');}
async function orderForm(page){await page.locator('#nav-prices').click();await page.locator('#tbody input[type=checkbox]').first().check();await page.locator('#mkOrder').click();await page.locator('#oform').waitFor({state:'visible'});}


// Cuentas del resumen del mes: costo de producción sin tu trabajo, tu trabajo aparte, comisión por pedido
// (sobre piezas + envío) y ganancia = ventas − costo − tu trabajo − comisiones − gastos.
async function stat(page,label){return (await page.locator('#mStats .stat').filter({has:page.locator('.hint',{hasText:new RegExp('^'+label+'$')})}).first().locator('.v').innerText()).replace(/\s/g,'');}
const money=n=>'$'+Math.round(n).toLocaleString('es-AR').replace(/\s/g,'');

test('monthly summary separates your work, charges each order its own fee and adds up',async()=>{
 const data=fixture();
 data.orders=[
  {id:'mp',client:'Ana',clientId:'a',due:today,status:'Entregado',deliveredAt:today,shipping:'1000',feePct:10,items:[{name:'Soporte',qty:2,priceUnit:10000,costUnit:4000,laborUnit:1000}],payments:[]},
  {id:'transfer',client:'Bruno',clientId:'b',due:today,status:'Confirmado',feePct:0,items:[{name:'Llavero',qty:1,priceUnit:5000,costUnit:2000,laborUnit:500}],payments:[]},
  {id:'budget',client:'Ana',due:today,status:'Presupuesto',feePct:10,items:[{name:'Borrador',qty:1,priceUnit:99999,costUnit:1}],payments:[]},
  {id:'cancel',client:'Ana',due:today,status:'Cancelado',feePct:10,items:[{name:'Anulado',qty:1,priceUnit:50000,costUnit:1}],payments:[]}];
 data.expenses=[{id:'e1',date:today,concept:'Publicidad',amount:3000},{id:'e2',date:today,concept:'Rollo PLA negro',amount:1000}];
 const{context,page,errors}=await setup(data);try{
  await page.locator('#nav-summary').click();
  // ventas 25000; costo 8000+2000=10000, sin trabajo 7500; trabajo 2500; comisión (20000+1000)×10% = 2100; gastos 4000
  assert.equal(await stat(page,'Ventas'),money(25000));
  assert.equal(await stat(page,'Costo de producción'),money(7500));
  assert.equal(await stat(page,'Tu trabajo'),money(2500));
  assert.equal(await stat(page,'Comisiones'),money(2100));
  assert.equal(await stat(page,'Gastos del taller'),money(4000));
  assert.equal(await stat(page,'Ganancia'),money(25000-7500-2500-2100-4000));
  assert.match((await page.locator('#mStats .monthly-profit').innerText()).replace(/\s/g,''),new RegExp('Contutrabajo:'+money(11400).replace('$','\\$')));
  assert.equal(await page.locator('.exp-fil').count(),1);
  const waiting=page.waitForEvent('download');await page.locator('#mCsv').click();const csv=await fs.readFile(await (await waiting).path(),'utf8');
  assert.match(csv,/Ganancia \(ya descuenta[^;]*\);;;;;8900/);assert.match(csv,/Ganancia \+ tu trabajo;;;;;11400/);assert.match(csv,/Comisiones;;;;;2100/);
  assert.deepEqual(errors,[]);
 }finally{await context.close();}
});

test('older orders without saved work estimate it from the piece in the list',async()=>{
 const data=fixture();data.list=[{...quote,form:{...quote.form,postMin:'30'}}];
 // material 2500 + luz 45 + desgaste 320 + trabajo 4000 = 6865; con 10% de fallo = 7551,5. Trabajo con su fallo: 4400.
 data.orders=[{id:'old',client:'Ana',due:today,status:'Confirmado',feePct:0,items:[{quoteId:'q1',name:'Soporte',qty:1,priceUnit:16000,costUnit:7552}],payments:[]}];
 const{context,page,errors}=await setup(data);try{
  await page.locator('#nav-summary').click();
  assert.equal(await stat(page,'Tu trabajo'),money(4400));
  assert.equal(await stat(page,'Costo de producción'),money(7552-4400));
  assert.equal(await stat(page,'Ganancia'),money(16000-7552));
  assert.deepEqual(errors,[]);
 }finally{await context.close();}
});

test('each order keeps its own fee, starting from the workshop value',async()=>{
 const data=fixture();data.t.feePct='8';const{context,page,errors}=await setup(data);try{
  await orderForm(page);assert.equal(await page.locator('#o-fee').inputValue(),'8');
  await page.locator('#o-client').fill('Ana');await page.locator('#o-fee').fill('0');
  await page.locator('#oSave').click();await page.waitForFunction(()=>document.getElementById('oform').hidden);
  const saved=(await read(page)).orders[0];assert.equal(saved.feePct,0);assert.equal(saved.feeManual,true);assert.ok(saved.items[0].laborUnit>=0);
  assert.deepEqual(errors,[]);
 }finally{await context.close();}
});

test('changing the workshop fee offers to apply it to every order except manual ones',async()=>{
 const data=fixture();data.t.feePct='8';
 data.orders=[
  {id:'a1',client:'Ana',due:today,status:'Entregado',deliveredAt:today,feePct:8,items:[{name:'Soporte',qty:1,priceUnit:10000,costUnit:4000}],payments:[]},
  {id:'a2',client:'Bruno',due:today,status:'Confirmado',feePct:8,items:[{name:'Soporte',qty:1,priceUnit:10000,costUnit:4000}],payments:[]},
  {id:'m1',client:'Ana',due:today,status:'Confirmado',feePct:5,feeManual:true,items:[{name:'Soporte',qty:1,priceUnit:10000,costUnit:4000}],payments:[]}];
 const{context,page,errors}=await setup(data);try{
  await page.locator('#nav-summary').click();assert.equal(await stat(page,'Comisiones'),money(800+800+500));
  await page.locator('#openTaller').click();await page.locator('[data-taller-tab=prices]').click();
  await page.locator('#t-feePct').fill('0');await page.locator('#t-feePct').press('Tab');
  await page.locator('#genDlg').waitFor({state:'visible'});assert.match(await page.locator('#genBody').innerText(),/2 pedidos guardados/);assert.match(await page.locator('#genBody').innerText(),/1 pedido tiene una comisión puesta a mano/);
  await page.locator('#genOk').click();
  await page.waitForFunction(()=>JSON.parse(localStorage.getItem('quiron-cotizador-3d-v3')).orders.filter(o=>o.feePct===0).length===2);
  const orders=(await read(page)).orders;assert.equal(orders.find(o=>o.id==='m1').feePct,5);assert.equal(orders.find(o=>o.id==='a1').status,'Entregado');
  await page.locator('#closeTaller').click();await page.locator('#nav-summary').click();assert.equal(await stat(page,'Comisiones'),money(500));
  assert.deepEqual(errors,[]);
 }finally{await context.close();}
});

test('the summary offers to fix orders whose fee differs from the workshop even without retyping it',async()=>{
 const data=fixture();data.t.feePct='0';
 data.orders=[{id:'a1',client:'Ana',due:today,status:'Entregado',deliveredAt:today,feePct:8,items:[{name:'Soporte',qty:1,priceUnit:10000,costUnit:4000}],payments:[]}];
 const{context,page,errors}=await setup(data);try{
  await page.locator('#nav-summary').click();assert.equal(await stat(page,'Comisiones'),money(800));
  await page.locator('#mFeeFix').waitFor({state:'visible'});assert.match(await page.locator('#mFeeFixText').innerText(),/1 pedido tiene otra comisión/);
  await page.locator('#mFeeFixBtn').click();await page.locator('#genDlg').waitFor({state:'visible'});await page.locator('#genOk').click();
  await page.waitForFunction(()=>JSON.parse(localStorage.getItem('quiron-cotizador-3d-v3')).orders[0].feePct===0);
  await page.waitForFunction(()=>document.getElementById('mFeeFix').hidden);assert.equal(await stat(page,'Comisiones'),money(0));
  assert.deepEqual(errors,[]);
 }finally{await context.close();}
});
