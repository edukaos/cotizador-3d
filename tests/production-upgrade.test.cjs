const {test}=require('node:test');
const assert=require('node:assert/strict');
const http=require('node:http'),fs=require('node:fs/promises'),path=require('node:path'),os=require('node:os');
const {execFileSync}=require('node:child_process');
const {chromium}=require('playwright');
const current=path.resolve(__dirname,'..'), legacySha='d27638f36d3f9f81db30ecb1909772f255ac9b44';
const stateKey='quiron-cotizador-3d-v3';
test('same-origin production upgrade preserves old local orders, payments, customers and inventory before and after Granja',async t=>{
  // In a shallow checkout skip this historical fixture, never substitute latest.
  try{execFileSync('git',['cat-file','-e',legacySha+'^{commit}'],{cwd:current,stdio:'ignore'});}
  catch{t.skip('historical baseline not present');return;}
  const tmp=await fs.mkdtemp(path.join(os.tmpdir(),'cotizador-upgrade-'));
  const old=path.join(tmp,'legacy');
  await fs.mkdir(old);
  const tar=path.join(tmp,'legacy.tar');
  execFileSync('git',['archive','-o',tar,legacySha],{cwd:current});
  execFileSync('tar',['-xf',tar,'-C',old]);
  let served=old;
  const server=http.createServer(async(req,res)=>{
    const p=path.resolve(served,'.'+new URL(req.url,'http://localhost').pathname.replace(/\/$/,'/index.html'));
    if(!p.startsWith(served+path.sep))return res.writeHead(403).end();
    const mime={'.html':'text/html','.css':'text/css','.js':'text/javascript','.mjs':'text/javascript','.zip':'application/zip'}[path.extname(p)]||'application/octet-stream';
    try{res.setHeader('Content-Type',mime);res.end(await fs.readFile(p));}catch{res.writeHead(404).end();}
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  let browser;
  try{
    browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox'],headless:true});
    const context=await browser.newContext({serviceWorkers:'block'});
    const page=await context.newPage();
    await context.route('**/js/firebase-config.js', route=>route.fulfill({contentType:'text/javascript',body:'window.COTIZADOR_ACCOUNT_ENABLED=false;window.COTIZADOR_GOOGLE_CLIENT_ID="";'}));
    const data={at:Date.now(),t:{bizName:'Prueba de actualización',profileReady:true},mats:[{id:'pla',name:'PLA',kgPrice:'25000'}],printers:[],list:[],orders:[{id:'pedido-prueba',clientId:'c1',client:'Cliente de prueba',status:'Confirmado',items:[{name:'Pieza de prueba',qty:2,priceUnit:12000,costUnit:4000}],payments:[{id:'anticipo',date:'2026-12-01',amount:6000,method:'Efectivo'}],notes:'No modificar'}],clients:[{id:'c1',name:'Cliente de prueba'}],expenses:[],inventory:[{id:'ingreso-prueba',materialId:'pla',materialName:'PLA',delta:2000,at:'2026-12-01T15:00:00Z'}]};
    await context.addInitScript(({data,key})=>{if(!localStorage.getItem('upgradeSeed')){localStorage.setItem('upgradeSeed','1');localStorage.setItem(key,JSON.stringify(data));localStorage.setItem('quiron-cotizador-3d-copia',JSON.stringify({prompted:true}));}},{data,key:stateKey});
    const url='http://127.0.0.1:'+server.address().port+'/';
    const storage=()=>page.evaluate(key=>{const x=JSON.parse(localStorage.getItem(key));return {orders:x.orders,clients:x.clients,inventory:x.inventory};},stateKey);
    await page.goto(url);
    await page.locator('#nav-orders').click();
    await page.getByText('Cliente de prueba',{exact:true}).first().waitFor();
    const before=await storage();
    served=current;
    await page.reload();
    await page.locator('#nav-orders').click();
    await page.getByText('Cliente de prueba',{exact:true}).first().waitFor();
    await page.locator('#openTaller').click();
    await page.locator('#farmSettings').click();
    await page.locator('#farmEnabled').check();
    await page.getByRole('link',{name:'Conectar una Bambu real · Beta'}).click();
    await page.getByRole('heading',{name:'Conectar una Bambu Lab'}).waitFor();
    assert.ok((await page.request.get(url+'conexion-bambu/quiron-puente-bambu.zip')).ok());
    assert.deepEqual(await storage(),before);
    await page.goto(url+'laboratorio.html');
    await page.getByRole('radio',{name:'Falta de filamento'}).check();
    for(let i=0;i<4;i++)await page.getByRole('button',{name:'Avanzar un paso'}).click();
    await page.getByText('Filamento agotado',{exact:true}).waitFor();
    assert.deepEqual(await storage(),before);
  }finally{await browser?.close();await new Promise(resolve=>server.close(resolve));await fs.rm(tmp,{recursive:true,force:true});}
});
