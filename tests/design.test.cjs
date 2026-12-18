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
async function setup(data=fixture(),viewport={width:1280,height:900}){const context=await browser.newContext({viewport,locale:'es-AR',serviceWorkers:'block'});await context.addInitScript(data=>{if(!localStorage.getItem('flow-seed')){localStorage.setItem('flow-seed','1');localStorage.setItem('quiron-cotizador-3d-v3',JSON.stringify(data));localStorage.setItem('quiron-cotizador-3d-copia',JSON.stringify({prompted:true}));}},data);const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto(base);await page.waitForFunction(()=>!document.getElementById('storagePick').disabled);return{context,page,errors};}
async function read(page){return page.evaluate(()=>JSON.parse(localStorage.getItem('quiron-cotizador-3d-v3')));}
async function add(page,name){await page.locator('#nav-quote').click();await page.locator('#q-name').fill(name);await page.locator('#q-grams').fill('100');await page.locator('#q-hours').fill('2');await page.locator('#addBtn').click();await page.waitForFunction(()=>document.getElementById('q-name').value==='');}
async function orderForm(page){await page.locator('#nav-prices').click();await page.locator('#tbody input[type=checkbox]').first().check();await page.locator('#mkOrder').click();await page.locator('#oform').waitFor({state:'visible'});}


const JSZip=require('../js/lib/jszip-3.10.1.min.js');

test('price sorting handles legacy dates, both directions and displayed prices without rewriting data',async()=>{
 const data=fixture();data.list=[{...quote,id:'old',name:'Zeta',date:'01/11/2026',form:{...quote.form,grams:'200'}},{...quote,id:'new',name:'Alfa',createdAt:'2026-12-04T10:00:00Z',form:{...quote.form,grams:'50'}},{...quote,id:'mid',name:'Beta',date:'20/11/2026'}];
 const{context,page,errors}=await setup(data);try{
  await page.locator('#nav-prices').click();
  for(const [sort,expected]of[['newest','Alfa'],['oldest','Zeta'],['low','Alfa'],['high','Zeta'],['az','Alfa'],['za','Zeta']]){await page.locator('#priceSort').selectOption(sort);assert.match(await page.locator('#tbody tr').first().innerText(),new RegExp(expected));}
  await page.reload();await page.locator('#nav-prices').click();assert.equal(await page.locator('#priceSort').inputValue(),'za');assert.deepEqual((await read(page)).list.map(x=>x.id),['old','new','mid']);assert.deepEqual(errors,[]);
 }finally{await context.close();}
});

test('client tab retains contact editing, stable colors after rename and order links',async()=>{
 const data=fixture();data.orders=[{id:'order',client:'Ana',clientId:'a',due:today,status:'Confirmado',items:[{name:'Soporte',qty:1,priceUnit:7000,costUnit:3000}],payments:[]}];
 const{context,page,errors}=await setup(data);try{
  await page.locator('#nav-clients').click();const color=await page.locator('.cn').filter({hasText:'Ana'}).getAttribute('class');
  await page.getByRole('button',{name:'Editar a Ana',exact:true}).click();await page.locator('#cf-name').fill('Ana Torres');await page.locator('#genOk').click();await page.waitForFunction(()=>document.querySelector('#cList').textContent.includes('Ana Torres'));
  assert.equal(await page.locator('.cn').filter({hasText:'Ana Torres'}).getAttribute('class'),color);assert.equal((await read(page)).clients.find(c=>c.id==='a').whatsapp,'5491111111111');
  await page.getByRole('button',{name:'Ver pedidos',exact:true}).click();assert.equal(await page.locator('#view-orders').isVisible(),true);assert.equal(await page.locator('.ocard').count(),1);assert.equal(await page.locator('.ocard .cl').getAttribute('class'),'cl '+color.replace('cn ',''));
  await page.locator('#nav-clients').click();await page.locator('#newClient').click();await page.locator('#cf-name').fill('Nuevo cliente');await page.locator('#genOk').click();await page.waitForFunction(()=>document.querySelector('#cList').textContent.includes('Nuevo cliente'));assert.equal((await read(page)).clients.length,3);assert.deepEqual(errors,[]);
 }finally{await context.close();}
});

test('monthly hierarchy preserves totals and debt actions filter exactly the selected month',async()=>{
 const data=fixture(),month=today.slice(0,7),previous=new Date(new Date().getFullYear(),new Date().getMonth()-1,15).toISOString().slice(0,10);
 data.orders=[{id:'current',client:'Ana',clientId:'a',due:today,status:'Confirmado',items:[{name:'Soporte',qty:2,priceUnit:10000,costUnit:3000}],feePct:5,payments:[{date:today,amount:4000}]},{id:'previous',client:'Bruno',clientId:'b',due:previous,status:'Confirmado',items:[{name:'Pieza',qty:1,priceUnit:10000,costUnit:3000}],payments:[{date:today,amount:1000}]},{id:'budget',client:'Ana',due:today,status:'Presupuesto',items:[{name:'Borrador',qty:1,priceUnit:99999}],payments:[]}];data.expenses=[{id:'expense',date:today,concept:'Gasto',amount:15000}];
 const{context,page,errors}=await setup(data);try{
  await page.locator('#nav-summary').click();assert.match(await page.locator('.monthly-sales .v').innerText(),/20\.000/);assert.match(await page.locator('.monthly-profit .v').innerText(),/^-.*2\.000/);assert.equal(await page.locator('.monthly-profit.loss').count(),1);assert.match(await page.locator('.monthly-receivable .v').innerText(),/16\.000/);assert.match(await page.locator('#mDebts').innerText(),/Ana/);assert.doesNotMatch(await page.locator('#mDebts').innerText(),/Bruno/);
  await page.locator('.month-debt-action').click();assert.equal(await page.locator('.ocard').count(),1);assert.match(await page.locator('.ocard').innerText(),/Ana/);assert.match(await page.locator('#orderFocusText').innerText(),new RegExp(month.slice(0,4)));await page.locator('#clearOrderFocus').click();assert.equal(await page.locator('.ocard').count(),3);
  await page.locator('#nav-summary').click();await page.locator('#mPrev').click();await page.locator('#monthUnpaid').click();assert.equal(await page.locator('.ocard').count(),1);assert.match(await page.locator('.ocard').innerText(),/Bruno/);assert.deepEqual(errors,[]);
 }finally{await context.close();}
});

async function modelZip(triangles=1){const zip=new JSZip();zip.file('Metadata/slice_info.config','<config><metadata key="prediction" value="7200"/><metadata key="weight" value="100"/></config>');zip.file('3D/3dmodel.model','<model unit="inch"><resources><object id="1"><mesh><vertices><vertex x="0" y="0" z="0"/><vertex x="1" y="0" z="0"/><vertex x="0" y="1" z="1"/></vertices><triangles>'+('<triangle v1="0" v2="1" v3="2"/>'.repeat(triangles))+'</triangles></mesh></object></resources><build><item objectid="1" transform="2 0 0 0 1 0 0 0 1 5 0 0"/></build></model>');return zip.generateAsync({type:'nodebuffer',compression:'DEFLATE'});}

test('real 3MF worker retains slicer metadata, unit transforms and an accessible completion state',async()=>{
 const{context,page,errors}=await setup();try{
  await page.locator('#fileIn').setInputFiles({name:'Soporte.3mf',mimeType:'application/octet-stream',buffer:await modelZip()});await page.waitForFunction(()=>document.querySelector('#fileProgress').dataset.state==='done');assert.equal(await page.locator('#q-grams').inputValue(),'100');assert.equal(await page.locator('#q-hours').inputValue(),'2');assert.match(await page.locator('#stlKv').innerText(),/50,8.*25,4.*25,4/);assert.equal(await page.locator('#cancelFileAnalysis').isVisible(),false);assert.match(await page.locator('#fileProgressStatus').innerText(),/Listo/);assert.deepEqual(errors,[]);
 }finally{await context.close();}
});

test('heavy 3MF analysis keeps inputs responsive and cancellation rejects late results',async()=>{
 const{context,page,errors}=await setup();try{
  await page.locator('#fileIn').setInputFiles({name:'Pesado.3mf',mimeType:'application/octet-stream',buffer:await modelZip(120000)});await page.waitForFunction(()=>document.querySelector('#fileProgressStatus').textContent.includes('Preparando'));
  await page.locator('#q-name').fill('Sigo trabajando');await page.locator('#cancelFileAnalysis').click();assert.equal(await page.locator('#fileProgress').getAttribute('data-state'),'cancelled');await page.waitForTimeout(800);assert.equal(await page.locator('#q-grams').inputValue(),'');assert.equal(await page.locator('#q-name').inputValue(),'Sigo trabajando');assert.equal(await page.locator('#pending li').count(),1);assert.equal(await page.locator('#retryFileAnalysis').isVisible(),true);assert.deepEqual(errors,[]);
 }finally{await context.close();}
});

test('invalid file displays a lasting error and allows retry without duplicating attachments',async()=>{
 const{context,page,errors}=await setup();try{
  await page.locator('#fileIn').setInputFiles({name:'Roto.3mf',mimeType:'application/octet-stream',buffer:Buffer.from('not a zip')});await page.waitForFunction(()=>document.querySelector('#fileProgress').dataset.state==='error');assert.match(await page.locator('#fileProgressStatus').innerText(),/No se pudo leer/);await page.locator('#retryFileAnalysis').click();await page.waitForFunction(()=>document.querySelector('#fileProgress').dataset.state==='error');assert.equal(await page.locator('#pending li').count(),1);assert.deepEqual(errors,[]);
 }finally{await context.close();}
});

test('mobile tabs stay below the quote actions and all workspaces fit at 320px',async()=>{
 const data=fixture();data.orders=[{id:'current',client:'Ana',clientId:'a',due:today,status:'Confirmado',items:[{name:'Soporte',qty:2,priceUnit:10000,costUnit:3000}],payments:[]}];
 const{context,page,errors}=await setup(data,{width:320,height:720});try{
  for(const theme of ['light','dark']){
   await page.locator('#openTaller').click();await page.locator('[data-taller-tab=settings]').click();
   await page.locator('#themeSel').selectOption(theme);await page.locator('#closeTaller').click();
   for(const view of ['quote','prices','orders','clients','summary']){
    await page.locator('#nav-'+view).click();
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,theme+' '+view);
   }
   await page.locator('#nav-quote').click();
   await page.locator('#q-name').fill('Soporte de pared');
   await page.locator('#q-grams').fill('63');
   await page.locator('#q-hours').fill('2');
   await page.locator('#mAdd').waitFor({state:'visible'});
   const dockFits=await page.evaluate(()=>{
    window.scrollTo(0,document.body.scrollHeight);
    const nav=document.querySelector('.appnav').getBoundingClientRect(), price=document.getElementById('mbar').getBoundingClientRect();
    const footer=document.querySelector('.qfoot').getBoundingClientRect(), dock=document.getElementById('appDock').getBoundingClientRect();
    return price.bottom<=nav.top && nav.bottom<=innerHeight && footer.bottom<=dock.top;
   });
   assert.equal(dockFits,true,theme+' dock overlaps the quote or footer');
   await page.locator('#nav-prices').click();
   assert.equal(await page.locator('#mbar').isVisible(),false);
   await page.locator('#nav-quote').click();
   assert.equal(await page.locator('#mbar').isVisible(),true);
  }
  await page.locator('#quoteSettings summary').click();
  await page.locator('#q-extras').fill('250');
  await page.locator('#mAdd').click();
  await page.waitForFunction(()=>document.getElementById('quoteHeading').textContent==='Nueva cotización');
  assert.equal((await read(page)).list.some(item=>item.name==='Soporte de pared'),true);
  assert.deepEqual(errors,[]);
 }finally{await context.close();}
});

test('removing a heavy file aborts its analysis and continues with the next queued file',async()=>{
 const{context,page,errors}=await setup();try{
  await page.locator('#fileIn').setInputFiles([{name:'Quitar.3mf',mimeType:'application/octet-stream',buffer:await modelZip(120000)},{name:'Conservar.gcode',mimeType:'text/plain',buffer:Buffer.from('; generated by Cura\n;TIME:3600\n; filament used [g] = 50\nG1 X1 Y1')}]);
  await page.waitForFunction(()=>document.querySelector('#fileProgressStatus').textContent.includes('Preparando'));
  await page.getByRole('button',{name:'Quitar Quitar.3mf',exact:true}).click();await page.waitForFunction(()=>document.querySelector('#fileProgress').dataset.state==='done');
  assert.equal(await page.locator('#q-grams').inputValue(),'50');assert.equal(await page.locator('#q-hours').inputValue(),'1');assert.equal(await page.locator('#pending li').count(),1);assert.match(await page.locator('#pending').innerText(),/Conservar/);assert.deepEqual(errors,[]);
 }finally{await context.close();}
});

test('installed service worker keeps the file analyzer available offline on its first use',async()=>{
 const context=await browser.newContext({viewport:{width:1024,height:900},locale:'es-AR',serviceWorkers:'allow'});
 await context.addInitScript(data=>{localStorage.setItem('quiron-cotizador-3d-v3',JSON.stringify(data));localStorage.setItem('quiron-cotizador-3d-copia',JSON.stringify({prompted:true}));},fixture());
 const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 try{
  await page.goto(base);await page.waitForFunction(()=>!!navigator.serviceWorker.controller);await page.evaluate(()=>navigator.serviceWorker.ready);assert.equal(await page.evaluate(()=>caches.has('cotizador-3d-v42-mesa-impresion')),true);
  await context.setOffline(true);await page.locator('#fileIn').setInputFiles({name:'Sin conexión.3mf',mimeType:'application/octet-stream',buffer:await modelZip()});await page.waitForFunction(()=>document.querySelector('#fileProgress').dataset.state==='done');assert.equal(await page.locator('#q-grams').inputValue(),'100');assert.deepEqual(errors,[]);
 }finally{await context.close();}
});

test('workshop forms align contact and name at desktop width and keep payment on its own row',async()=>{
  const {context,page}=await setup(fixture(),{width:1380,height:900});
  try{
    await page.locator('#openTaller').click();
    await page.locator('[data-taller-tab=documents]').click();
    const boxes=await page.locator('#t-bizName,#t-bizContact,#t-payInfo').evaluateAll(nodes=>nodes.map(x=>x.getBoundingClientRect().top));
    assert.ok(Math.abs(boxes[0]-boxes[1])<2,JSON.stringify(boxes));
    assert.ok(boxes[2]>boxes[1]);
    await page.locator('[data-taller-tab=delivery]').click();
    assert.equal(await page.locator('#taller-delivery').isVisible(),true);
  }finally{await context.close();}
});

test('catalog lets you untick pieces, redraws and remembers the excluded ones',async()=>{
 const data=fixture();data.list=[{...quote,id:'a1',name:'Maceta'},{...quote,id:'t1',name:'Prueba'}];
 const{context,page,errors}=await setup(data);try{
  await page.locator('#nav-prices').click();await page.locator('#catBtn').click();
  await page.waitForFunction(()=>(document.getElementById('catImg').alt||'').includes('2 piezas'));
  await page.getByRole('checkbox',{name:'Mostrar Prueba en el catálogo'}).uncheck();
  await page.waitForFunction(()=>(document.getElementById('catImg').alt||'').includes('con 1 pieza '));
  assert.match(await page.locator('#catCount').innerText(),/1 de 2/);
  await page.waitForTimeout(1500);assert.equal((await read(page)).t.catHide,'t1');
  await page.reload();await page.locator('#nav-prices').click();await page.locator('#catBtn').click();
  assert.equal(await page.getByRole('checkbox',{name:'Mostrar Prueba en el catálogo'}).isChecked(),false);
  await page.locator('#catAll').click();await page.waitForFunction(()=>(document.getElementById('catImg').alt||'').includes('2 piezas'));
  assert.deepEqual(errors,[]);
 }finally{await context.close();}
});
