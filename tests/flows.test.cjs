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

test('simultaneous tabs retain both new quotes and update each other',async()=>{const{context,page,errors}=await setup();try{const other=await context.newPage();await other.goto(base);await other.waitForFunction(()=>!document.getElementById('storagePick').disabled);await Promise.all([add(page,'Pieza A'),add(other,'Pieza B')]);const names=(await read(page)).list.map(x=>x.name);assert.ok(names.includes('Pieza A'));assert.ok(names.includes('Pieza B'));await page.locator('#nav-prices').click();await page.getByText('Pieza B',{exact:true}).waitFor();assert.deepEqual(errors,[]);}finally{await context.close();}});

test('conflicting edits are retained for an explicit choice instead of silently overwriting',async()=>{const{context,page,errors}=await setup();try{const other=await context.newPage();await other.goto(base);await other.waitForFunction(()=>!document.getElementById('storagePick').disabled);await page.locator('#openTaller').click();await other.locator('#openTaller').click();await page.locator('#t-laborRate').fill('10000');await other.locator('#t-laborRate').fill('12000');await page.waitForTimeout(1600);await other.locator('#closeTaller').click();await other.locator('#localNotice').waitFor({state:'visible'});assert.equal((await read(page)).t.laborRate,'10000');await other.locator('#reviewLocal').click();await other.locator('#genOk').click();await other.waitForFunction(()=>JSON.parse(localStorage.getItem('quiron-cotizador-3d-v3')).t.laborRate==='12000');assert.deepEqual(errors,[]);}finally{await context.close();}});

test('quote and order drafts survive reload without becoming confirmed records',async()=>{const{context,page,errors}=await setup();try{await page.locator('#q-name').fill('Trabajo pendiente');await page.locator('#q-grams').fill('120');await page.reload();await page.waitForFunction(()=>document.getElementById('q-name').value==='Trabajo pendiente');assert.equal(await page.locator('#q-grams').inputValue(),'120');await orderForm(page);await page.locator('#o-client').fill('Ana');await page.locator('#o-notes').fill('Azul, todavía sin confirmar');await page.reload();await page.waitForFunction(()=>!document.getElementById('oform').hidden);assert.equal(await page.locator('#o-client').inputValue(),'Ana');assert.equal(await page.locator('#o-notes').inputValue(),'Azul, todavía sin confirmar');assert.equal((await read(page)).orders.length,0);assert.deepEqual(errors,[]);}finally{await context.close();}});

test('changing client updates an auto-filled contact and preserves manual contact edits',async()=>{const{context,page,errors}=await setup();try{await orderForm(page);await page.locator('#o-client').fill('Ana');assert.equal(await page.locator('#o-contact').inputValue(),'5491111111111');await page.locator('#o-client').fill('Bruno');assert.equal(await page.locator('#o-contact').inputValue(),'5492222222222');await page.locator('#o-contact').fill('Contacto acordado');await page.locator('#o-client').fill('Ana');assert.equal(await page.locator('#o-contact').inputValue(),'Contacto acordado');await page.locator('#oSave').click();await page.waitForFunction(()=>document.getElementById('oform').hidden);const saved=(await read(page)).orders[0];assert.equal(saved.client,'Ana');assert.equal(saved.contact,'Contacto acordado');assert.deepEqual(errors,[]);}finally{await context.close();}});

test('CSV preserves a negative monthly profit',async()=>{const data=fixture();data.orders=[{id:'o1',client:'Ana',due:today,status:'Confirmado',items:[{name:'Soporte',qty:3,priceUnit:6400,costUnit:3100,hoursUnit:2}],feePct:5,payments:[]}];data.expenses=[{id:'e1',date:today,concept:'Reparación',amount:25000}];const{context,page,errors}=await setup(data);try{await page.locator('#nav-summary').click();const waiting=page.waitForEvent('download');await page.locator('#mCsv').click();const file=await waiting;const csv=await fs.readFile(await file.path(),'utf8');assert.match(csv,/Ganancia .*;;;;;-16060/);assert.deepEqual(errors,[]);}finally{await context.close();}});

test('offline workshop edits are replayed on reconnection instead of reverting',async()=>{const{context,page,errors}=await setup();let offline=false;const cloud={settings:{bizName:'Taller',laborRate:'8000'}};try{await context.addInitScript(()=>localStorage.setItem('quiron-cotizador-3d-nube',JSON.stringify({url:'https://script.google.com/macros/s/test/exec',key:'test'})));await page.route('https://script.google.com/**',async route=>{if(offline)return route.abort('internetdisconnected');const req=JSON.parse(route.request().postData());if(req.action==='saveConfig')cloud[req.name]=req.value;await route.fulfill({json:req.action==='load'?{ok:true,config:cloud,quotes:[],orders:[],clients:[],expenses:[]}:{ok:true,thumbs:{}}});});await page.reload();await page.waitForFunction(()=>document.getElementById('cloudLbl').textContent==='Planilla conectada');offline=true;await page.locator('#openTaller').click();await page.locator('#t-laborRate').fill('12000');await page.locator('#syncNotice').waitFor({state:'attached'});await page.waitForTimeout(1600);assert.ok(await page.evaluate(()=>Object.keys(localStorage).some(k=>k.includes('-sincronizar-'))));offline=false;await page.reload();await page.waitForFunction(()=>document.getElementById('syncNotice').hidden);await page.locator('#openTaller').click();assert.equal(await page.locator('#t-laborRate').inputValue(),'12000');assert.equal(cloud.settings.laborRate,'12000');assert.deepEqual(errors,[]);}finally{await context.close();}});

test('mobile navigation stays within the viewport and summary hides quote actions',async()=>{const{context,page,errors}=await setup(undefined,{width:390,height:844});try{await page.locator('#q-name').fill('Pieza');await page.locator('#q-grams').fill('20');await page.locator('#q-hours').fill('1');await page.locator('#nav-summary').click();assert.equal(await page.locator('#mbar').isVisible(),false);assert.equal(await page.locator('#view-quote').isVisible(),false);assert.equal(await page.locator('#view-summary').isVisible(),true);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);await page.locator('#nav-summary').press('Home');assert.equal(await page.locator('#nav-quote').getAttribute('aria-selected'),'true');assert.deepEqual(errors,[]);}finally{await context.close();}});

test('incomplete material costs prevent accidentally saving a quote',async()=>{const{context,page,errors}=await setup();try{await page.locator('#q-name').fill('PETG');await page.locator('#q-mat').selectOption('petg');await page.locator('#q-grams').fill('100');await page.locator('#q-hours').fill('2');assert.equal(await page.locator('#addBtn').isEnabled(),false);assert.match(await page.locator('#quoteErrors').innerText(),/precio del material/);assert.deepEqual(errors,[]);}finally{await context.close();}});

test('repeating an order resets payments, state and calendar identity',async()=>{const data=fixture();data.orders=[{id:'old',client:'Ana',contact:'5491111111111',due:today,status:'Entregado',createdAt:'2026-01-01',updatedAt:'2026-01-02',calEventId:'old-event',items:[{name:'Soporte',qty:3,priceUnit:6400,costUnit:3100}],payments:[{date:today,amount:19200}]}];const{context,page,errors}=await setup(data);try{await page.locator('#nav-orders').click();await page.getByRole('button',{name:'Todos',exact:true}).click();await page.getByRole('button',{name:'Repetir pedido de Ana',exact:true}).click();assert.equal(await page.locator('#o-status').inputValue(),'Presupuesto');assert.match(await page.locator('#o-pays').innerText(),/Sin pagos/);await page.locator('#oSave').click();await page.waitForFunction(()=>document.getElementById('oform').hidden);const orders=(await read(page)).orders;assert.equal(orders.length,2);const fresh=orders.find(o=>o.id!=='old');assert.equal(fresh.payments.length,0);assert.equal(fresh.calEventId,null);assert.equal(fresh.status,'Presupuesto');assert.deepEqual(errors,[]);}finally{await context.close();}});

test('3MF units and build transforms produce dimensions in millimeters',async()=>{const{context,page,errors}=await setup();try{const dims=await page.evaluate(()=>{const xml='<model unit="inch"><resources><object id="1"><mesh><vertices><vertex x="0" y="0" z="0"/><vertex x="1" y="0" z="0"/><vertex x="0" y="1" z="1"/></vertices><triangles><triangle v1="0" v2="1" v3="2"/></triangles></mesh></object></resources><build><item objectid="1" transform="2 0 0 0 1 0 0 0 1 5 0 0"/></build></model>';const p=Cotizador3MF([{path:'3D/3dmodel.model',xml}]);const xs=[],ys=[],zs=[];for(let i=0;i<p.length;i+=3){xs.push(p[i]);ys.push(p[i+1]);zs.push(p[i+2]);}return [Math.max(...xs)-Math.min(...xs),Math.max(...ys)-Math.min(...ys),Math.max(...zs)-Math.min(...zs)];});assert.ok(Math.abs(dims[0]-50.8)<0.001);assert.ok(Math.abs(dims[1]-25.4)<0.001);assert.deepEqual(errors,[]);}finally{await context.close();}});

test('backend reports calendar failure without losing the order and guards config versions',async()=>{const code=await fs.readFile(path.join(root,'Codigo.gs'),'utf8'),context=vm.createContext({console});vm.runInContext(code,context);vm.runInContext("cal=()=>({createAllDayEvent(){throw new Error('quota');}});guardar=()=>{};filas=()=>[['settings',JSON.stringify({laborRate:'9000'})]]",context);const result=vm.runInContext("ACCIONES.saveOrder({id:'x',calOn:true,data:{due:'2026-12-04',status:'Confirmado'},summary:{}})",context);assert.match(result.calendarWarning,/falta agendar/);const conflict=vm.runInContext("ACCIONES.saveConfig({name:'settings',base:{laborRate:'8000'},value:{laborRate:'10000'}})",context);assert.equal(conflict.conflict,1);assert.equal(conflict.current.laborRate,'9000');});

test('stock consumption is confirmed once, survives status changes and alerts below threshold',async()=>{const data=fixture();data.inventory=[{id:'initial',materialId:'pla',materialName:'PLA',delta:1000,at:new Date().toISOString()}];data.orders=[{id:'o1',client:'Ana',due:today,status:'Confirmado',items:[{quoteId:'q1',name:'Soporte',material:'PLA',gramsUnit:100,qty:3,priceUnit:6400,costUnit:3100}],payments:[]}];const{context,page,errors}=await setup(data);try{await page.locator('#nav-orders').click();await page.getByRole('combobox',{name:'Estado del pedido de Ana'}).selectOption('En producción');await page.locator('#genDlg').waitFor({state:'visible'});assert.equal(await page.getByRole('spinbutton',{name:'Consumo de PLA en gramos'}).inputValue(),'330');await page.locator('#genOk').click();await page.waitForFunction(()=>JSON.parse(localStorage.getItem('quiron-cotizador-3d-v3')).inventory.length===2);assert.equal((await read(page)).inventory.reduce((n,x)=>n+x.delta,0),670);await page.getByRole('combobox',{name:'Estado del pedido de Ana'}).selectOption('Confirmado');await page.waitForFunction(()=>JSON.parse(localStorage.getItem('quiron-cotizador-3d-v3')).orders[0].status==='Confirmado');await page.getByRole('combobox',{name:'Estado del pedido de Ana'}).selectOption('En producción');await page.waitForTimeout(250);assert.equal(await page.locator('#genDlg').isVisible(),false);assert.equal((await read(page)).inventory.length,2);await page.locator('#openTaller').click();await page.locator('#openStock').click();await page.locator('.stock-card').first().getByRole('button',{name:'Registrar uso',exact:true}).click();await page.locator('#genBody input[type=number]').fill('600');await page.locator('#genOk').click();await page.waitForFunction(()=>JSON.parse(localStorage.getItem('quiron-cotizador-3d-v3')).inventory.length===3);assert.equal((await read(page)).inventory.reduce((n,x)=>n+x.delta,0),70);assert.equal(await page.locator('#inventoryAlert').isVisible(),true);assert.deepEqual(errors,[]);}finally{await context.close();}});

test('setup confirms personal costs including valid zero values',async()=>{const data=fixture();data.t.profileReady=false;const{context,page,errors}=await setup(data);try{await page.locator('#openSetup').click();await page.locator('#setup-business').fill('Mi taller');await page.locator('#setup-kg').fill('30000');await page.locator('#setup-watts').fill('0');await page.locator('#setup-electricity').fill('0');await page.locator('#setup-margin').fill('0');await page.locator('#saveSetup').click();await page.waitForFunction(()=>!document.querySelector('#setupDlg').open);const saved=await read(page);assert.equal(saved.t.profileReady,true);assert.equal(saved.t.marginPct,'0');assert.equal(saved.mats[0].kgPrice,'30000');assert.equal(await page.locator('#setupNotice').isVisible(),false);assert.deepEqual(errors,[]);}finally{await context.close();}});

test('account data, drafts and cross-tab messages are isolated by user',async()=>{const{context,page,errors}=await setup();try{
  // Simulate only Firebase Auth/network at the adapter boundary; the real app,
  // persistence, IndexedDB namespaces and account transitions are exercised.
  const accountCode=await fs.readFile(path.join(root,'js/account.js'),'utf8');
  await page.route('**/js/account.js',route=>route.fulfill({contentType:'text/javascript',body:accountCode+`(function(){let hooks;window.mockUid='A';window.accountUploads=[];window.accountEnterSnapshots=[];window.CotizadorAccount={available:true,user:null,pending:0,flatten:window.CotizadorAccount.flatten,prepare:h=>{hooks=h;},initialize:async h=>{hooks=h;return false;},signIn:async function(){this.user={uid:window.mockUid,email:window.mockUid+'@example.test'};const entered=await hooks.enter(this.user);window.accountEnterSnapshots.push({uid:this.user.uid,data:entered});await hooks.remote({t:{bizName:'Cuenta '+this.user.uid,profileReady:true},mats:[{id:'pla',name:'PLA',kgPrice:'25000',density:'1.24'}],printers:[{id:'p1',name:'Impresora',watts:'150'}],list:[],orders:[],clients:[],expenses:[],inventory:[]});hooks.ready();hooks.status({user:this.user,pending:0});},signOut:async function(){this.user=null;await hooks.exit();},enqueue:async function(data){window.accountUploads.push({uid:this.user.uid,data:JSON.parse(JSON.stringify(data))});},retry:async()=>{}};})();`}));
  await page.reload();await page.locator('#openAccount').click();await page.locator('#accountSignIn').click();await page.waitForFunction(()=>localStorage.getItem('quiron-cotizador-3d-cuenta-activa')?.includes('"A"')&&!document.querySelector('.wrap').inert);await add(page,'Privado A');await page.locator('#q-name').fill('Borrador privado A');await page.locator('#openAccount').click();await page.locator('#accountSignOut').click();await page.waitForFunction(()=>!localStorage.getItem('quiron-cotizador-3d-cuenta-activa'));
  assert.equal((await read(page)).list.some(x=>x.name==='Privado A'),false);await page.evaluate(()=>{window.mockUid='B';});await page.locator('#openAccount').click();await page.locator('#accountSignIn').click();await page.waitForFunction(()=>localStorage.getItem('quiron-cotizador-3d-cuenta-activa')?.includes('"B"')&&!document.querySelector('.wrap').inert);assert.equal(await page.locator('#q-name').inputValue(),'');await add(page,'Privado B');
  const data=await page.evaluate(()=>JSON.parse(localStorage.getItem('quiron-cotizador-3d-cuenta-B')));assert.deepEqual(data.list.map(x=>x.name),['Privado B']);await page.evaluate(()=>{const c=new BroadcastChannel('cotizador-datos');c.postMessage({key:'quiron-cotizador-3d-cuenta-A',data:{t:{bizName:'Ajeno'},list:[{id:'secret',name:'Ajeno'}]}});setTimeout(()=>c.close(),100);});await page.waitForTimeout(200);await page.locator('#nav-prices').click();assert.equal(await page.getByText('Ajeno',{exact:true}).count(),0);assert.equal(await page.getByText('Privado A',{exact:true}).count(),0);
  const snapshots=await page.evaluate(()=>window.accountEnterSnapshots);assert.equal(snapshots.find(x=>x.uid==='A').data.list.length,0);assert.equal(snapshots.find(x=>x.uid==='B').data.list.length,0);
  const uploads=await page.evaluate(()=>window.accountUploads);assert.ok(uploads.some(x=>x.uid==='A'&&x.data.list.some(q=>q.name==='Privado A')));assert.equal(uploads.some(x=>x.uid==='B'&&x.data.list.some(q=>q.name==='Privado A')),false);assert.deepEqual(errors,[]);
}finally{await context.close();}});

test('customer tracking and calculator round once at the same total',async()=>{const source=await fs.readFile(path.join(root,'index.html'),'utf8'),gs=await fs.readFile(path.join(root,'Codigo.gs'),'utf8'),client=await fs.readFile(path.join(root,'js/pedido.js'),'utf8');const order={id:'r1',client:'Ana',clientId:'a',status:'Confirmado',items:[{name:'A',qty:1,priceUnit:1010,discPct:15},{name:'B',qty:1,priceUnit:1010,discPct:15}],payments:[]};const owner=vm.createContext({state:{list:[]},order});vm.runInContext(source.slice(source.indexOf('function num('),source.indexOf('var nf=')),owner);vm.runInContext(source.slice(source.indexOf('function iQty('),source.indexOf('function queueHours(')),owner);const serverContext=vm.createContext({order,console});vm.runInContext(gs,serverContext);vm.runInContext("clientePorToken=()=>({id:'a',name:'Ana'});filas=name=>name==='Clientes'?[['a']]:name==='Pedidos'?[[order.id,JSON.stringify(order)]]:[]",serverContext);const response=vm.runInContext("seguimiento('AAAAAAAAAAAAAAAAAAAA',true)",serverContext);const portal=vm.createContext({order:response.orders[0]});vm.runInContext(client.slice(client.indexOf('function tot('),client.indexOf('/* Todo lo que llega')),portal);assert.equal(vm.runInContext('oTotals(order).total',owner),1717);assert.equal(vm.runInContext('tot(order).total',portal),1717);});

test('real account adapter retains its offline queue across reload and syncs after reconnection',async()=>{const{context,page,errors}=await setup();try{
  await context.addInitScript(()=>{window.fakeCloudListeners=[];window.fakeCloudRead=()=>JSON.parse(localStorage.getItem('fake-cloud-data')||'{}');window.fakeCloudNotify=()=>window.fakeCloudListeners.forEach(f=>f());});
  await page.route('**/js/firebase-config.js',route=>route.fulfill({contentType:'text/javascript',body:"window.COTIZADOR_FIREBASE_CONFIG={apiKey:'public-test',projectId:'test',authDomain:'test.firebaseapp.com',appId:'test'};"}));
  await page.route('https://www.gstatic.com/firebasejs/10.14.1/*',route=>{
    const name=new URL(route.request().url()).pathname.split('/').pop();let body='';
    if(name==='firebase-app.js')body='export function initializeApp(config){return config;}';
    if(name==='firebase-auth.js')body=`let callback;export function getAuth(){return {};}export class GoogleAuthProvider{setCustomParameters(){}}export function onAuthStateChanged(auth,cb){callback=cb;queueMicrotask(()=>cb(JSON.parse(localStorage.getItem('fake-cloud-user')||'null')));}export async function signInWithPopup(){let u={uid:'test-user',email:'test@example.test'};localStorage.setItem('fake-cloud-user',JSON.stringify(u));await callback(u);}export async function signOut(){localStorage.removeItem('fake-cloud-user');await callback(null);}`;
    if(name==='firebase-firestore.js')body=`export function getFirestore(){return {};}export function collection(db,...p){return {uid:p[1]};}export function doc(db,...p){return {uid:p[1],key:p[3]};}export function serverTimestamp(){return {seconds:Date.now()};}export function onSnapshot(ref,options,callback){const notify=()=>{const all=window.fakeCloudRead(),data=all[ref.uid]||{};callback({empty:!Object.keys(data).length,metadata:{fromCache:localStorage.getItem('fake-cloud-offline')==='1'},forEach:fn=>Object.entries(data).forEach(([id,value])=>fn({id,data:()=>JSON.parse(JSON.stringify(value))}))});};window.fakeCloudListeners.push(notify);queueMicrotask(notify);return ()=>{window.fakeCloudListeners=window.fakeCloudListeners.filter(x=>x!==notify);};}export async function runTransaction(db,fn){if(localStorage.getItem('fake-cloud-offline')==='1')throw {code:'unavailable'};const all=window.fakeCloudRead(),writes=[];await fn({get:async ref=>{const value=all[ref.uid]?.[ref.key];return {exists:()=>!!value,data:()=>JSON.parse(JSON.stringify(value))};},set:(ref,value)=>writes.push({ref,value})});for(const {ref,value}of writes){all[ref.uid]=all[ref.uid]||{};all[ref.uid][ref.key]=value;}localStorage.setItem('fake-cloud-data',JSON.stringify(all));queueMicrotask(window.fakeCloudNotify);}`;
    return route.fulfill({contentType:'text/javascript',headers:{'Access-Control-Allow-Origin':'*'},body});
  });
  await page.reload();await page.locator('#openAccount').click();await page.locator('#accountSignIn').click();await page.locator('#genDlg').waitFor({state:'visible'});await page.locator('#genOk').click();await page.waitForFunction(()=>CotizadorAccount.user?.uid==='test-user'&&!document.querySelector('.wrap').inert);await page.waitForFunction(()=>CotizadorAccount.pending===0);
  await page.evaluate(()=>localStorage.setItem('fake-cloud-offline','1'));await add(page,'Pendiente sin conexión');await page.waitForFunction(()=>CotizadorAccount.pending>0);assert.match(await page.locator('#accountNoticeText').innerText(),/pendiente|sincronizar|conexión/);
  // A newer anonymous workspace must never replace an account's own cached data.
  await page.evaluate(async()=>{const request=indexedDB.open('quiron-cotizador-3d',1);await new Promise(resolve=>{request.onsuccess=()=>{const tx=request.result.transaction('kv','readwrite');tx.objectStore('kv').put(JSON.stringify({at:Date.now()+100000,t:{bizName:'Otro modo local'},list:[{id:'unrelated',name:'Ajeno',form:{}}]}),'local');tx.oncomplete=()=>{request.result.close();resolve();};};});});
  await page.clock.install();await page.reload();await page.waitForFunction(()=>CotizadorAccount.user?.uid==='test-user'&&document.getElementById('accountStatus').textContent.includes('test@example.test'));await page.clock.runFor(10500);await page.waitForFunction(()=>!document.querySelector('.wrap').inert);await page.locator('#nav-prices').click();await page.getByText('Pendiente sin conexión',{exact:true}).waitFor();assert.ok(await page.evaluate(()=>CotizadorAccount.pending>0));
  await page.evaluate(()=>{localStorage.removeItem('fake-cloud-offline');window.dispatchEvent(new Event('online'));});await page.waitForFunction(()=>CotizadorAccount.pending===0);const saved=await page.evaluate(()=>window.fakeCloudRead()['test-user']);assert.ok(Object.values(saved).some(x=>x.group==='list'&&x.value.name==='Pendiente sin conexión'));assert.deepEqual(errors,[]);
}finally{await context.close();}});

test('malformed backup is rejected before modifying saved records',async()=>{const{context,page,errors}=await setup();try{const before=await read(page);await page.locator('#bkIn').setInputFiles({name:'bad.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({app:'quiron-cotizador-3d',version:4,orders:'not-an-array'}))});await page.waitForFunction(()=>document.getElementById('toast').textContent.includes('formato inválido'));assert.deepEqual(await read(page),before);assert.deepEqual(errors,[]);}finally{await context.close();}});

test('retrying a lost save response reuses the quote id instead of duplicating it',async()=>{const{context,page,errors}=await setup();const quotes=new Map(),ids=[];let fail=true;try{await context.addInitScript(()=>localStorage.setItem('quiron-cotizador-3d-nube',JSON.stringify({url:'https://script.google.com/macros/s/test/exec',key:'test'})));await page.route('https://script.google.com/**',async route=>{const req=JSON.parse(route.request().postData());if(req.action==='saveQuote'){quotes.set(req.id,{id:req.id,...req.data});ids.push(req.id);if(fail){fail=false;return route.abort('failed');}}await route.fulfill({json:req.action==='load'?{ok:true,config:{settings:{profileReady:true}},quotes:Array.from(quotes.values()),orders:[],clients:[],expenses:[]}:{ok:true,thumbs:{}}});});await page.reload();await page.waitForFunction(()=>document.getElementById('cloudLbl').textContent==='Planilla conectada');await page.locator('#q-name').fill('Guardar una sola vez');await page.locator('#q-grams').fill('20');await page.locator('#q-hours').fill('1');await page.locator('#addBtn').click();await page.waitForFunction(()=>document.getElementById('toast').textContent.includes('No se pudo guardar'));await page.locator('#addBtn').click();await page.waitForFunction(()=>document.getElementById('q-name').value==='');assert.equal(ids.length,2);assert.equal(ids[0],ids[1]);assert.equal(quotes.size,1);assert.deepEqual(errors,[]);}finally{await context.close();}});

// Distinct browser contexts share only the simulated server. No localStorage,
// IndexedDB, Auth persistence or BroadcastChannel is shared between devices.
async function accountDevice(cloud,data,viewport={width:1280,height:900},remembered=false){
  const device=await setup(data,viewport),{page,context}=device;page.setDefaultTimeout(12000);
  await page.exposeFunction('testCloudRead',()=>JSON.parse(JSON.stringify(cloud.records)));
  cloud.tracking=cloud.tracking||{};
  await page.exposeFunction('testTrack',(op,parts,value)=>{const key=parts.join('/');
    if(cloud.trackingDenied)throw new Error('permission-denied');
    if(op==='set')cloud.tracking[key]=JSON.parse(JSON.stringify(value));
    else if(op==='delete')delete cloud.tracking[key];
    else if(op==='update')cloud.tracking[key]=Object.assign({},cloud.tracking[key],value);
    else if(op==='list')return Object.keys(cloud.tracking).filter(k=>k.startsWith(key+'/')&&k.split('/').length===parts.length+1).map(k=>({id:k.split('/').pop(),data:cloud.tracking[k]}));
    return null;});
  await page.exposeFunction('testCloudCommit',({before,writes})=>{
    if(writes.some(({ref})=>JSON.stringify(cloud.records[ref.key]||null)!==JSON.stringify(before[ref.key]||null)))return false;
    for(const {ref,value}of writes)cloud.records[ref.key]=JSON.parse(JSON.stringify(value));return true;
  });
  await context.addInitScript(remembered=>{
    window.testCloudOffline=false;
    if(remembered){const user={uid:'shared-user',email:'same@example.test'};localStorage.setItem('test-cloud-user',JSON.stringify(user));localStorage.setItem('quiron-cotizador-3d-cuenta-activa',JSON.stringify(user));}
  },remembered);
  await page.route('https://www.gstatic.com/firebasejs/10.14.1/*',route=>{
    const name=new URL(route.request().url()).pathname.split('/').pop();let body='';
    if(name==='firebase-app.js')body='export function initializeApp(config){return config;}';
    if(name==='firebase-auth.js')body=`let callback,initial;export function getAuth(){return {};}export class GoogleAuthProvider{setCustomParameters(){}}export function onAuthStateChanged(auth,cb){callback=cb;const user=JSON.parse(localStorage.getItem('test-cloud-user')||'null');initial=Promise.resolve().then(()=>cb(user));}export async function signInWithPopup(){await initial;const user={uid:'shared-user',email:'same@example.test'};localStorage.setItem('test-cloud-user',JSON.stringify(user));await callback(user);}export async function signOut(){localStorage.removeItem('test-cloud-user');await callback(null);}`;
    if(name==='firebase-firestore.js')body=`
      export function getFirestore(){return {};}
      export function collection(db,...parts){return {path:parts};}
      export function doc(db,...parts){return {key:parts[3],path:parts};}
      export async function setDoc(ref,value){await window.testTrack('set',ref.path,value);}
      export async function deleteDoc(ref){await window.testTrack('delete',ref.path);}
      export async function updateDoc(ref,value){await window.testTrack('update',ref.path,value);}
      export async function getDocs(ref){const list=await window.testTrack('list',ref.path);return {forEach:fn=>list.forEach(x=>fn({id:x.id,data:()=>x.data}))};}
      export function serverTimestamp(){return 1;}
      export function onSnapshot(ref,options,callback){
        let active=true,busy=false,last;const notify=async()=>{if(!active||busy)return;busy=true;try{const records=await window.testCloudRead(),signature=JSON.stringify([records,window.testCloudOffline]);if(active&&signature!==last){last=signature;callback({empty:!Object.keys(records).length,metadata:{fromCache:window.testCloudOffline},forEach:fn=>Object.entries(records).forEach(([id,data])=>fn({id,data:()=>data}))});}}finally{busy=false;}};
        const timer=setInterval(notify,60);notify();return()=>{active=false;clearInterval(timer);};
      }
      export async function runTransaction(db,fn){
        if(window.testCloudOffline)throw {code:'unavailable'};
        for(let attempt=0;attempt<5;attempt++){
          const before=await window.testCloudRead(),writes=[];
          await fn({get:async ref=>({exists:()=>!!before[ref.key],data:()=>before[ref.key]}),set:(ref,value)=>writes.push({ref,value})});
          if(await window.testCloudCommit({before,writes}))return;
        }throw {code:'aborted'};
      }`;
    return route.fulfill({contentType:'text/javascript',headers:{'Access-Control-Allow-Origin':'*'},body});
  });
  return device;
}
async function accountRecords(data){const sandbox={window:{addEventListener(){}}};vm.runInNewContext(await fs.readFile(path.join(root,'js/account.js'),'utf8'),sandbox);return JSON.parse(JSON.stringify(sandbox.window.CotizadorAccount.flatten(data)));}
function withOrders(count){const data=fixture();data.orders=Array.from({length:count},(_,i)=>({id:'order-'+i,client:'Cliente '+i,status:'Confirmado',due:today,items:[{name:'Soporte',qty:1,priceUnit:6400,costUnit:3100}],payments:[],notes:'Original'}));return data;}
function emptyDevice(){return {t:{},mats:[],printers:[],list:[],orders:[],clients:[],expenses:[],inventory:[]};}
async function loginDevice(page){await page.reload();await page.locator('#openAccount').click();await page.locator('#accountSignIn').click();}
async function readyOrders(page,count){try{await page.waitForFunction(count=>!!CotizadorAccount.user&&!document.querySelector('.wrap').inert&&JSON.parse(localStorage.getItem('quiron-cotizador-3d-cuenta-shared-user')||'{}').orders?.length===count,count);}catch(e){console.log(await page.evaluate(()=>({user:CotizadorAccount.user,pending:CotizadorAccount.pending,status:document.getElementById('accountStatus').textContent,notice:document.getElementById('accountNoticeText').textContent,modal:document.getElementById('genBody').textContent,orders:JSON.parse(localStorage.getItem('quiron-cotizador-3d-cuenta-shared-user')||'{}').orders?.length})));throw e;}}
async function newAccountOrder(page,name){await orderForm(page);await page.locator('#o-client').fill(name);await page.locator('#oSave').click();await page.waitForFunction(()=>document.getElementById('oform').hidden);}

test('ten desktop orders merge into six cloud orders and two devices receive new orders and offline changes',async()=>{
  const original=withOrders(10),remote=withOrders(6);remote.orders[0].notes='Más reciente en la cuenta';
  const cloud={records:await accountRecords(remote)},desktop=await accountDevice(cloud,original),mobile=await accountDevice(cloud,emptyDevice(),{width:390,height:844});
  try{
    await loginDevice(desktop.page);await desktop.page.locator('#genDlg').waitFor({state:'visible'});
    assert.match(await desktop.page.locator('#genBody').innerText(),/cuenta tiene 6 pedidos.*guardado anterior tiene 10/s);
    await desktop.page.locator('#genOk').click();await readyOrders(desktop.page,10);await desktop.page.waitForFunction(()=>CotizadorAccount.pending===0);
    assert.equal(await desktop.page.evaluate(()=>JSON.parse(localStorage.getItem('quiron-cotizador-3d-cuenta-shared-user')).orders.find(x=>x.id==='order-0').notes),'Más reciente en la cuenta');
    assert.equal((await read(desktop.page)).orders.length,10);
    await loginDevice(mobile.page);await readyOrders(mobile.page,10);
    await newAccountOrder(desktop.page,'Nuevo desde PC');await readyOrders(mobile.page,11);
    await newAccountOrder(mobile.page,'Nuevo desde celular');await readyOrders(desktop.page,12);
    await desktop.page.evaluate(()=>{window.testCloudOffline=true;});await newAccountOrder(desktop.page,'Sin conexión');
    await desktop.page.waitForFunction(()=>CotizadorAccount.pending>0);assert.equal(await mobile.page.evaluate(()=>JSON.parse(localStorage.getItem('quiron-cotizador-3d-cuenta-shared-user')).orders.length),12);
    await desktop.page.evaluate(()=>{window.testCloudOffline=false;window.dispatchEvent(new Event('online'));});await readyOrders(mobile.page,13);
    await mobile.page.reload();await readyOrders(mobile.page,13);
    assert.deepEqual(desktop.errors,[]);assert.deepEqual(mobile.errors,[]);
  }finally{await desktop.context.close();await mobile.context.close();}
});

test('an already signed-in account can recover current script orders and explicitly replace a different version',async()=>{
  const remote=withOrders(6),previous=withOrders(10);previous.orders[0].notes='Cambio anterior que quiero recuperar';
  const cloud={records:await accountRecords(remote)},desktop=await accountDevice(cloud,emptyDevice(),undefined,true);
  let loads=0;
  try{
    await desktop.context.addInitScript(data=>{localStorage.setItem('quiron-cotizador-3d-nube',JSON.stringify({url:'https://script.google.com/macros/s/previous/exec',key:'test'}));localStorage.setItem('quiron-cotizador-3d-cache',JSON.stringify(data));},remote);
    await desktop.page.route('https://script.google.com/**',route=>{const req=JSON.parse(route.request().postData());if(req.action==='thumbs')return route.fulfill({json:{ok:true,thumbs:{}}});if(req.action!=='load')return route.fulfill({json:{ok:true}});loads++;return route.fulfill({json:{ok:true,config:{settings:previous.t,materials:previous.mats,printers:previous.printers},quotes:previous.list,orders:previous.orders,clients:previous.clients,expenses:[]}});});
    await desktop.page.reload();await readyOrders(desktop.page,6);await desktop.page.locator('#openAccount').click();await desktop.page.locator('#accountImport').click();
    await desktop.page.locator('#genDlg').waitFor({state:'visible'});
    cloud.records['orders:cloud-only']={group:'orders',id:'cloud-only',value:{id:'cloud-only',client:'Creado mientras elijo',status:'Presupuesto',items:[],payments:[]}};await readyOrders(desktop.page,7);
    await desktop.page.locator('#genBody input[type=checkbox]').check();await desktop.page.locator('#genOk').click();
    await readyOrders(desktop.page,11);await desktop.page.waitForFunction(()=>CotizadorAccount.pending===0);
    assert.equal(loads,2);assert.equal(await desktop.page.evaluate(()=>JSON.parse(localStorage.getItem('quiron-cotizador-3d-cuenta-shared-user')).orders.find(x=>x.id==='order-0').notes),'Cambio anterior que quiero recuperar');
    assert.equal(Object.values(cloud.records).filter(x=>x.group==='orders'&&!x.deleted).length,11);assert.ok(cloud.records['orders:cloud-only']);
    assert.equal(await desktop.page.evaluate(()=>JSON.parse(localStorage.getItem('quiron-cotizador-3d-cache')).orders.length),6);
    assert.deepEqual(desktop.errors,[]);
  }finally{await desktop.context.close();}
});

test('a new empty account shares its first order with a separate mobile browser',async()=>{
  const cloud={records:{}},desktop=await accountDevice(cloud,emptyDevice()),mobile=await accountDevice(cloud,emptyDevice(),{width:390,height:844});
  try{
    await loginDevice(desktop.page);await readyOrders(desktop.page,0);assert.equal(await desktop.page.locator('#genDlg').isVisible(),false);
    await add(desktop.page,'Primera pieza');await newAccountOrder(desktop.page,'Primer pedido');await loginDevice(mobile.page);await readyOrders(mobile.page,1);
    assert.equal(await mobile.page.evaluate(()=>JSON.parse(localStorage.getItem('quiron-cotizador-3d-cuenta-shared-user')).orders[0].client),'Primer pedido');
    assert.deepEqual(desktop.errors,[]);assert.deepEqual(mobile.errors,[]);
  }finally{await desktop.context.close();await mobile.context.close();}
});

test('a server snapshot arriving after the offline timeout still offers the previous orders',async()=>{
  const cloud={records:await accountRecords(withOrders(6))},desktop=await accountDevice(cloud,withOrders(10));
  try{
    await desktop.context.addInitScript(()=>{window.testCloudOffline=true;});await desktop.page.clock.install();
    await desktop.page.reload();await desktop.page.locator('#openAccount').click();await desktop.page.locator('#accountSignIn').click({noWaitAfter:true});
    await desktop.page.clock.runFor(10500);await desktop.page.waitForFunction(()=>!!CotizadorAccount.user&&!document.querySelector('.wrap').inert);
    await desktop.page.evaluate(()=>{window.testCloudOffline=false;});await desktop.page.clock.runFor(200);
    await desktop.page.locator('#genDlg').waitFor({state:'visible'});await desktop.page.locator('#genOk').click();await desktop.page.clock.runFor(300);await readyOrders(desktop.page,10);
    assert.deepEqual(desktop.errors,[]);
  }finally{await desktop.context.close();}
});

const recoveryPixel='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a5xkAAAAASUVORK5CYII=';
test('image recovery reads separate script thumbnails, falls back to cached images and syncs without changing orders',async()=>{
  const remote=withOrders(1);remote.list=[quote,{...quote,id:'q2',name:'Segunda'},{...quote,id:'q3',name:'Con imagen actual',thumb:recoveryPixel+'#current'}];
  remote.orders[0]={...remote.orders[0],notes:'Notas actuales',payments:[{id:'paid',amount:500,date:today}],items:[{quoteId:'q1',name:'Primera',material:'PLA',qty:2,priceUnit:900,thumb:recoveryPixel+'#current-item'},{quoteId:'q2',name:'Personalizada',material:'PETG',qty:3,priceUnit:1500}]};
  const previous=JSON.parse(JSON.stringify(remote));previous.list.forEach(q=>delete q.thumb);previous.orders[0].notes='Notas anteriores';previous.orders[0].payments=[];previous.orders[0].items.reverse();previous.orders[0].items.forEach(i=>delete i.thumb);
  const cached=JSON.parse(JSON.stringify(previous));cached.orders[0].items[0].name='Nombre antiguo de la pieza';cached.orders[0].items[0].thumb=recoveryPixel+'#custom';cached.orders[0].items[1].thumb=recoveryPixel+'#old-item';
  const cloud={records:await accountRecords(remote)},desktop=await accountDevice(cloud,emptyDevice(),undefined,true),mobile=await accountDevice(cloud,emptyDevice(),{width:390,height:844});let failThumbs=true;const requests=[];
  try{
    await desktop.page.reload();await readyOrders(desktop.page,1);await loginDevice(mobile.page);await readyOrders(mobile.page,1);
    await desktop.page.evaluate(({cached,image})=>{localStorage.setItem('quiron-cotizador-3d-nube',JSON.stringify({url:'https://script.google.com/macros/s/images/exec',key:'test'}));localStorage.setItem('quiron-cotizador-3d-cache',JSON.stringify(cached));localStorage.setItem('quiron-cotizador-3d-cache-img',JSON.stringify({q2:image}));},{cached,image:recoveryPixel+'#cached'});
    await desktop.page.route('https://script.google.com/**',route=>{const req=JSON.parse(route.request().postData());requests.push(req.action);if(req.action==='thumbs')return failThumbs?route.abort('failed'):route.fulfill({json:{ok:true,thumbs:{q1:recoveryPixel+'#server',q3:recoveryPixel+'#old-server'}}});return route.fulfill({json:{ok:true,quotes:previous.list,orders:previous.orders,clients:[],expenses:[],config:{}}});});
    await desktop.page.locator('#openAccount').click();await desktop.page.locator('#accountRecoverImages').click();
    await desktop.page.waitForFunction(()=>document.getElementById('toast').textContent.includes('No se pudieron consultar todas las imágenes'));
    await desktop.page.waitForFunction(()=>CotizadorAccount.pending===0);assert.equal(cloud.records['list:q2'].value.thumb,recoveryPixel+'#cached');assert.equal(cloud.records['list:q1'].value.thumb,undefined);
    failThumbs=false;await desktop.page.locator('#accountRecoverImages').click();await desktop.page.waitForFunction(()=>document.getElementById('toast').textContent.includes('Se recuperó 1 imagen'));
    await desktop.page.waitForFunction(()=>CotizadorAccount.pending===0);
    await mobile.page.waitForFunction(()=>JSON.parse(localStorage.getItem('quiron-cotizador-3d-cuenta-shared-user')).list.find(q=>q.id==='q1').thumb?.endsWith('#server'));
    assert.deepEqual(requests.sort(),['load','load','thumbs','thumbs']);
    assert.equal(cloud.records['list:q3'].value.thumb,recoveryPixel+'#current');
    const order=cloud.records['orders:order-0'].value;assert.equal(order.notes,'Notas actuales');assert.deepEqual(order.payments,remote.orders[0].payments);assert.equal(order.items[0].thumb,recoveryPixel+'#current-item');assert.equal(order.items[1].thumb,recoveryPixel+'#custom');assert.equal(order.items[1].qty,3);assert.equal(order.items[1].priceUnit,1500);
    await desktop.page.locator('#accountDlg [data-close]').click();await desktop.page.locator('#nav-prices').click();
    await desktop.page.waitForFunction(()=>{const imgs=[...document.querySelectorAll('#tbody img')];return imgs.length===3&&imgs.every(i=>i.complete&&i.naturalWidth>0);});
    assert.deepEqual(desktop.errors,[]);assert.deepEqual(mobile.errors,[]);
  }finally{await desktop.context.close();await mobile.context.close();}
});

test('image recovery uses a full older IndexedDB copy without restoring older local business values',async()=>{
  const remote=withOrders(1),cloud={records:await accountRecords(remote)},desktop=await accountDevice(cloud,emptyDevice(),undefined,true);
  try{
    await desktop.page.reload();await readyOrders(desktop.page,1);
    await desktop.page.evaluate(async({data,image})=>{const complete=JSON.parse(JSON.stringify(data));complete.at=Date.now();complete.list[0].thumb=image;complete.orders[0].notes='Versión vieja';const compact=JSON.parse(JSON.stringify(data));compact.at=Date.now()+1000;localStorage.setItem('quiron-cotizador-3d-v3',JSON.stringify(compact));await new Promise((resolve,reject)=>{const req=indexedDB.open('quiron-cotizador-3d',1);req.onerror=()=>reject(req.error);req.onsuccess=()=>{const tx=req.result.transaction('kv','readwrite');tx.objectStore('kv').put(JSON.stringify(complete),'local');tx.oncomplete=()=>{req.result.close();resolve();};};});},{data:remote,image:recoveryPixel+'#idb'});
    await desktop.page.locator('#openAccount').click();await desktop.page.locator('#accountRecoverImages').click();await desktop.page.waitForFunction(()=>document.getElementById('toast').textContent.includes('Se recuperó 1 imagen'));await desktop.page.waitForFunction(()=>CotizadorAccount.pending===0);
    assert.equal(cloud.records['list:q1'].value.thumb,recoveryPixel+'#idb');assert.equal(cloud.records['orders:order-0'].value.notes,'Original');assert.deepEqual(desktop.errors,[]);
  }finally{await desktop.context.close();}
});

test('import fills missing images in existing records and never erases current images when older data replaces values',async()=>{
  const sandbox={window:{addEventListener(){}}};vm.runInNewContext(await fs.readFile(path.join(root,'js/account.js'),'utf8'),sandbox);const api=sandbox.window.CotizadorAccount;
  const remote=withOrders(1),source=JSON.parse(JSON.stringify(remote));source.list[0].thumb=recoveryPixel;
  let plan=api.planImport(remote,source,false);assert.equal(plan.images,1);assert.equal(plan.added,0);assert.equal(plan.different,0);assert.equal(plan.data.list[0].thumb,recoveryPixel);
  remote.list[0].thumb=recoveryPixel+'#keep';remote.orders[0].items[0].thumb=recoveryPixel+'#item';delete source.list[0].thumb;source.list[0].name='Nombre anterior';source.orders[0].notes='Notas anteriores';
  plan=api.planImport(remote,source,true);assert.equal(plan.data.list[0].name,'Nombre anterior');assert.equal(plan.data.list[0].thumb,recoveryPixel+'#keep');assert.equal(plan.data.orders[0].items[0].thumb,recoveryPixel+'#item');
});

test('security: public tracking never authorizes deleted, unassigned or same-name customer orders',async()=>{
  const context=vm.createContext({console});vm.runInContext(await fs.readFile(path.join(root,'Codigo.gs'),'utf8'),context);
  context.clientRows=[['new-client',JSON.stringify({name:'Ana',token:'BBBBBBBBBBBBBBBBBBBBBBBBBBBB'})],['same-name',JSON.stringify({name:'Ana',token:'CCCCCCCCCCCCCCCCCCCCCCCCCCCC'})]];
  context.orderRows=[['deleted',JSON.stringify({clientId:'deleted-client',client:'Ana',status:'Confirmado',items:[],payments:[]})],['unassigned',JSON.stringify({client:'Ana',status:'Confirmado',items:[],payments:[]})],['own',JSON.stringify({clientId:'new-client',client:'Ana',status:'Confirmado',items:[],payments:[]})],['other',JSON.stringify({clientId:'same-name',client:'Ana',status:'Confirmado',items:[],payments:[]})]];
  vm.runInContext("filas=name=>name==='Clientes'?clientRows:name==='Pedidos'?orderRows:[]",context);
  assert.deepEqual(Array.from(vm.runInContext("seguimiento('BBBBBBBBBBBBBBBBBBBBBBBBBBBB',true)",context).orders,o=>o.id),['own']);
  assert.deepEqual(Array.from(vm.runInContext("seguimiento('CCCCCCCCCCCCCCCCCCCCCCCCCCCC',true)",context).orders,o=>o.id),['other']);
});

test('security: uncertain individual payments survive reload and retries preserve legitimate equal payments',async()=>{
  const data=withOrders(1);data.orders[0].updatedAt='2026-12-01T00:00:00.000Z';
  const {context,page,errors}=await setup(data);let stored=JSON.parse(JSON.stringify(data.orders[0])),lose=true,saves=0;
  try{
    await context.addInitScript(()=>localStorage.setItem('quiron-cotizador-3d-nube',JSON.stringify({url:'https://script.google.com/macros/s/payment-audit/exec',key:'test'})));
    await page.route('https://script.google.com/**',async route=>{const req=JSON.parse(route.request().postData());if(req.action==='saveOrder'){if(req.base&&req.base!==stored.updatedAt)return route.fulfill({json:{ok:true,conflict:1,current:stored}});stored={...req.data,id:req.id};saves++;if(lose){lose=false;return route.abort('failed');}}return route.fulfill({json:req.action==='load'?{ok:true,version:4,config:{settings:{profileReady:true}},quotes:data.list,orders:[stored],clients:[],expenses:[]}:{ok:true,thumbs:{}}});});
    await page.reload();await page.waitForFunction(()=>document.getElementById('cloudLbl').textContent==='Planilla conectada');await page.locator('#nav-orders').click();
    async function pay(){await page.getByRole('button',{name:'Pago',exact:true}).click();await page.locator('#pd-a').fill('100');await page.locator('#genOk').click();}
    await pay();await page.waitForFunction(()=>document.getElementById('toast').textContent.includes('El pago quedó pendiente de confirmar'));assert.equal(stored.payments.length,1);assert.ok(stored.payments[0].id);
    await page.reload();await page.waitForFunction(()=>!document.querySelector('.wrap').inert&&document.getElementById('cloudLbl').textContent==='Planilla conectada'&&document.getElementById('paymentNotice').hidden&&!Object.keys(localStorage).some(k=>k.startsWith('quiron-cotizador-3d-pago-pendiente:')));assert.equal(stored.payments.length,1);assert.equal(saves,1);
    await page.locator('#nav-orders').click();await pay();await page.waitForFunction(()=>document.getElementById('toast').textContent.includes('registrado'));assert.equal(stored.payments.length,2);assert.equal(stored.payments.reduce((n,p)=>n+p.amount,0),200);assert.notEqual(stored.payments[0].id,stored.payments[1].id);assert.equal(saves,2);assert.deepEqual(errors,[]);
  }finally{await context.close();}
});

test('security: cold offline account boot reconnects and uploads automatically when the network returns',async()=>{
  const cloud={records:await accountRecords(fixture())},desktop=await accountDevice(cloud,emptyDevice(),undefined,true),pattern='https://www.gstatic.com/firebasejs/10.14.1/*',blocked=route=>route.abort('failed');
  try{
    await desktop.context.addInitScript(data=>localStorage.setItem('quiron-cotizador-3d-cuenta-shared-user',JSON.stringify(data)),fixture());await desktop.page.route(pattern,blocked);await desktop.page.reload();await readyOrders(desktop.page,0);await add(desktop.page,'Arranque sin red');await desktop.page.waitForFunction(()=>CotizadorAccount.pending>0);
    await desktop.page.unroute(pattern,blocked);await desktop.page.evaluate(()=>window.dispatchEvent(new Event('online')));
    await desktop.page.waitForFunction(async()=>Object.values(await window.testCloudRead()).some(x=>x.group==='list'&&x.value.name==='Arranque sin red'));await desktop.page.waitForFunction(()=>CotizadorAccount.pending===0);assert.deepEqual(desktop.errors,[]);
  }finally{await desktop.context.close();}
});

test('security: invalid backup text fields are rejected before confirmation and leave stored records unchanged',async()=>{
  const {context,page,errors}=await setup();try{
    const before=await read(page);
    for(const client of [{not:'text'},42,['Ana']]){const order=withOrders(1).orders[0];order.client=client;
      await page.locator('#bkIn').setInputFiles({name:'invalid.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({app:'quiron-cotizador-3d',version:4,exportedAt:new Date().toISOString(),orders:[order]}))});
      await page.waitForFunction(()=>document.getElementById('toast').textContent.includes('pedido con un formato inválido'));assert.equal(await page.locator('#genDlg').isVisible(),false);assert.deepEqual(await read(page),before);
    }
    await page.reload();await page.waitForFunction(()=>!document.getElementById('storagePick').disabled);assert.deepEqual(errors,[]);
  }finally{await context.close();}
});

test('security: atomic account failure preserves the journal across reload and recovery uploads the intended quote',async()=>{
  const cloud={records:await accountRecords(fixture())},desktop=await accountDevice(cloud,emptyDevice(),undefined,true);
  try{
    await desktop.context.addInitScript(()=>{const put=IDBObjectStore.prototype.put;IDBObjectStore.prototype.put=function(value,key){if(window.failAccountQueue&&String(key).startsWith('account-queue:')){window.failAccountQueue=false;throw new DOMException('Simulated quota failure','QuotaExceededError');}return put.apply(this,arguments);};});
    await desktop.page.reload();await readyOrders(desktop.page,0);await desktop.page.evaluate(()=>{window.failAccountQueue=true;});await desktop.page.locator('#q-name').fill('Guardado recuperable');await desktop.page.locator('#q-grams').fill('100');await desktop.page.locator('#q-hours').fill('1');await desktop.page.locator('#addBtn').click();await desktop.page.locator('#localNotice').waitFor({state:'visible'});
    assert.equal(await desktop.page.evaluate(()=>JSON.parse(localStorage.getItem('quiron-cotizador-3d-cuenta-shared-user')).list.some(q=>q.name==='Guardado recuperable')),false);
    await desktop.page.reload();await readyOrders(desktop.page,0);await desktop.page.locator('#nav-prices').click();await desktop.page.getByText('Guardado recuperable',{exact:true}).waitFor();await desktop.page.locator('#reviewLocal').click();await desktop.page.locator('#genOk').click();
    await desktop.page.locator('#localNotice').waitFor({state:'hidden'});await desktop.page.waitForFunction(async()=>Object.values(await window.testCloudRead()).some(x=>x.group==='list'&&x.value.name==='Guardado recuperable'));await desktop.page.waitForFunction(()=>CotizadorAccount.pending===0);assert.deepEqual(desktop.errors,[]);
  }finally{await desktop.context.close();}
});

test('security: acknowledging an older upload preserves newer edits and another writer pending records',async()=>{
  const {context,page}=await setup();try{
    const result=await page.evaluate(async()=>{
      const base={t:{},list:[{id:'a',name:'A'}]},first={t:{},list:[{id:'a',name:'A1'}]},second={t:{},list:[{id:'a',name:'A2'},{id:'b',name:'B'}]},key='queue-test';
      await CotizadorStore.writeAccount(base,first,key,'queue-test');const sent={'list:a':{group:'list',id:'a',before:{id:'a',name:'A'},after:{id:'a',name:'A1'}}};await CotizadorStore.writeAccount(first,second,key,'queue-test');return CotizadorStore.ackQueue('queue-test',sent);
    });assert.equal(result['list:a'].before.name,'A1');assert.equal(result['list:a'].after.name,'A2');assert.equal(result['list:b'].after.name,'B');
  }finally{await context.close();}
});

test('security: a valid backup can restore incomplete quote and order drafts',async()=>{
  const {context,page,errors}=await setup();try{
    const backup={app:'quiron-cotizador-3d',version:4,exportedAt:new Date().toISOString(),draft:{quote:{name:'',grams:'12',hours:'',materialId:'pla',printerId:'p1'},order:{client:'',items:[],payments:[],status:'Presupuesto'}}};
    await page.locator('#bkIn').setInputFiles({name:'drafts.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(backup))});await page.locator('#genDlg').waitFor({state:'visible'});await page.locator('#genOk').click();await page.locator('#oform').waitFor({state:'visible'});assert.equal(await page.locator('#o-client').inputValue(),'');assert.equal(await page.locator('#q-grams').inputValue(),'12');assert.deepEqual(errors,[]);
  }finally{await context.close();}
});

test('security: saving an open stale order requires an explicit choice after another device changes it',async()=>{
  const data=withOrders(1);data.orders[0].updatedAt='2026-12-01T00:00:00.000Z';const cloud={records:await accountRecords(data)},desktop=await accountDevice(cloud,emptyDevice(),undefined,true),mobile=await accountDevice(cloud,emptyDevice(),{width:390,height:844});
  try{
    await desktop.page.reload();await readyOrders(desktop.page,1);await loginDevice(mobile.page);await readyOrders(mobile.page,1);
    for(const page of [desktop.page,mobile.page]){await page.locator('#nav-orders').click();await page.getByRole('button',{name:'Editar pedido de Cliente 0',exact:true}).click();}
    await desktop.page.locator('#o-notes').fill('Cambio PC');await mobile.page.locator('#o-notes').fill('Cambio celular');await mobile.page.locator('#oSave').click();await mobile.page.waitForFunction(()=>document.getElementById('oform').hidden);
    await desktop.page.waitForFunction(()=>JSON.parse(localStorage.getItem('quiron-cotizador-3d-cuenta-shared-user')).orders[0].notes==='Cambio celular');
    await desktop.page.locator('#oSave').click();await desktop.page.locator('#o-err').waitFor({state:'visible'});assert.match(await desktop.page.locator('#o-err').textContent(),/cambió en otro dispositivo/);assert.equal(cloud.records['orders:order-0'].value.notes,'Cambio celular');assert.deepEqual(desktop.errors,[]);assert.deepEqual(mobile.errors,[]);
  }finally{await desktop.context.close();await mobile.context.close();}
});

test('legacy orders are linked to their single matching client from the clients view',async()=>{const data=fixture();data.clients.push({id:'c1',name:'Caro'},{id:'c2',name:'caro'});data.orders=[{id:'l1',client:'Ana',due:today,status:'Entregado',items:[],payments:[]},{id:'l2',client:'ana',due:today,status:'Confirmado',items:[],payments:[]},{id:'l3',client:'Caro',due:today,status:'Confirmado',items:[],payments:[]},{id:'l4',client:'Bruno',clientId:'b',due:today,status:'Confirmado',items:[],payments:[]}];const{context,page,errors}=await setup(data);try{await page.locator('#nav-clients').click();await page.locator('#cLink').waitFor({state:'visible'});assert.match(await page.locator('#cLinkTxt').innerText(),/^2 pedidos antiguos/);await page.locator('#cLinkBtn').click();assert.match(await page.locator('#genBody').innerText(),/Ana: 2 pedidos/);await page.locator('#genOk').click();await page.locator('#cLink').waitFor({state:'hidden'});const orders=(await read(page)).orders;const by=Object.fromEntries(orders.map(o=>[o.id,o.clientId||null]));assert.equal(by.l1,'a');assert.equal(by.l2,'a');assert.equal(by.l3,null);assert.equal(by.l4,'b');assert.deepEqual(errors,[]);}finally{await context.close();}});

test('with the account open, the connected sheet keeps the client tracking link and payment notices up to date',async()=>{
  const remote=withOrders(2);remote.t=Object.assign({},remote.t,{calOn:'1'});remote.orders[1].status='Entregado';remote.clients=[{id:'cli-0',name:'Cliente 0',token:'abcdefghijklmnopqrstuvwxyz12'}];remote.orders[0].clientId='cli-0';
  const cloud={records:await accountRecords(remote)},desktop=await accountDevice(cloud,emptyDevice(),undefined,true);
  const sheet={orders:{},clients:{},config:{},deleted:[]};
  try{
    await desktop.context.addInitScript(()=>{localStorage.setItem('quiron-cotizador-3d-nube',JSON.stringify({url:'https://script.google.com/macros/s/sheet/exec',key:'test'}));});
    await desktop.page.route('https://script.google.com/**',route=>{
      if(route.request().method()==='GET')return route.fulfill({json:{ok:true,seguimiento:1,avisos:1,version:4}});
      const req=JSON.parse(route.request().postData());
      if(req.action==='load')return route.fulfill({json:{ok:true,quotes:[],orders:[],clients:[],expenses:[],config:{},notices:[{id:'av1',clientId:'cli-0',client:'Cliente 0',amount:1000,date:'2026-12-08',status:'pendiente',at:'2026-12-08T10:00:00Z'}],version:4}});
      if(req.action==='saveOrder'){sheet.orders[req.id]=req.data;sheet.cal=sheet.cal||{};sheet.cal[req.id]=!!req.calOn;if(req.calOn)return route.fulfill({json:{ok:true,calEventId:'ev-'+req.id,calendarWarning:''}});}
      if(req.action==='upload'){sheet.uploads=(sheet.uploads||0)+1;return route.fulfill({json:{ok:true,id:'f1',url:'https://drive.google.com/file/d/f1'}});}else if(req.action==='saveClient')sheet.clients[req.id]=req.data;else if(req.action==='saveConfig')sheet.config[req.name]=req.value;else if(/^delete/.test(req.action))sheet.deleted.push(req.id);
      return route.fulfill({json:{ok:true}});
    });
    await desktop.page.reload();await readyOrders(desktop.page,2);
    await desktop.page.waitForFunction(()=>!document.getElementById('notices').hidden);
    assert.match(await desktop.page.locator('#notices').textContent(),/Cliente 0 avisó un pago/);
    await expectEventually(()=>Object.keys(sheet.orders).length===2&&!!sheet.clients['cli-0']&&!!sheet.config.settings);
    assert.equal(sheet.cal['order-0'],true);assert.equal(sheet.cal['order-1'],false);
    await expectEventually(()=>cloud.records['orders:order-0'].value.calEventId==='ev-order-0');
    await desktop.page.waitForFunction(()=>CotizadorAccount.pending===0&&JSON.parse(localStorage.getItem('quiron-cotizador-3d-cuenta-shared-user')).orders.find(x=>x.id==='order-0').calEventId==='ev-order-0');await desktop.page.waitForTimeout(300);
    assert.equal(await desktop.page.evaluate(()=>!document.getElementById('filesHint').textContent.includes('Conectá')),true);
    const o0=cloud.records['orders:order-0'];cloud.records['orders:order-0']=Object.assign({},o0,{value:Object.assign({},o0.value,{payments:[{date:'2026-12-08',amount:500,note:'Seña'}]})});
    await expectEventually(()=>(sheet.orders['order-0'].payments||[]).length===1);
    cloud.records['orders:order-1']=Object.assign({},cloud.records['orders:order-1'],{value:null,deleted:true});
    await expectEventually(()=>sheet.deleted.includes('order-1'));
    await desktop.page.locator('#nav-clients').click();
    await desktop.page.getByRole('button',{name:'Link',exact:true}).first().click();
    await desktop.page.locator('#lk-u').waitFor({state:'visible'});
    assert.equal(await desktop.page.locator('#lk-u').inputValue(),'https://cotizador.quiron3d.com/pedido#c=abcdefghijklmnopqrstuvwxyz12');
    assert.equal(await desktop.page.getByRole('link',{name:'Mandar por WhatsApp'}).count(),1);
    assert.deepEqual(desktop.errors,[]);
  }finally{await desktop.context.close();}
});
async function expectEventually(fn,ms=10000){const end=Date.now()+ms;while(Date.now()<end){if(fn())return;await new Promise(r=>setTimeout(r,100));}assert.fail('timed out');}

test('with the account open, the sheet can be connected without signing out and the client link appears',async()=>{
  const remote=withOrders(1);remote.clients=[{id:'cli-0',name:'Cliente 0',token:'abcdefghijklmnopqrstuvwxyz12'}];remote.orders[0].clientId='cli-0';
  const cloud={records:await accountRecords(remote)},desktop=await accountDevice(cloud,emptyDevice(),undefined,true);
  const saved=[];
  try{
    await desktop.page.route('https://script.google.com/**',route=>{
      if(route.request().method()==='GET')return route.fulfill({json:{ok:true,seguimiento:1,avisos:1,version:4}});
      const req=JSON.parse(route.request().postData());if(req.key!=='clave-buena')return route.fulfill({json:{ok:false,error:'clave'}});
      if(req.action==='load')return route.fulfill({json:{ok:true,quotes:[],orders:[],clients:[],expenses:[],config:{},notices:[],version:4}});
      saved.push(req.action);return route.fulfill({json:{ok:true}});
    });
    await desktop.page.reload();await readyOrders(desktop.page,1);
    await desktop.page.locator('#nav-clients').click();
    await desktop.page.locator('#openAccount').click();await desktop.page.locator('#accountSheetBtn').click();
    await desktop.page.locator('#c-url').fill('https://script.google.com/macros/s/sheet/exec');await desktop.page.locator('#c-key').fill('mala');await desktop.page.locator('#c-on').click();
    await desktop.page.getByText('La clave no coincide con la del script.').waitFor();
    await desktop.page.locator('#c-key').fill('clave-buena');await desktop.page.locator('#c-on').click();
    await desktop.page.locator('#cloudDlg').waitFor({state:'hidden'});
    await expectEventually(()=>saved.includes('saveOrder')&&saved.includes('saveClient'));
    await desktop.page.getByRole('button',{name:'Link',exact:true}).first().click();
    await desktop.page.locator('#lk-u').waitFor({state:'visible'});
    assert.equal(await desktop.page.locator('#lk-u').inputValue(),'https://cotizador.quiron3d.com/pedido#c=abcdefghijklmnopqrstuvwxyz12');
    assert.deepEqual(desktop.errors,[]);
  }finally{await desktop.context.close();}
});

test('with only the Google account, the client link is published in the account and the client page reads it',async()=>{
  const remote=withOrders(2);remote.t=Object.assign({},remote.t,{bizName:'Taller Prueba'});
  remote.clients=[{id:'cli-0',name:'Cliente 0',token:'abcdefghijklmnopqrstuvwxyz12'},{id:'cli-1',name:'Cliente 1'}];remote.orders[0].clientId='cli-0';remote.orders[0].payments=[{date:today,amount:1000,note:'Seña'}];remote.orders[0].notes='Nota privada';
  const cloud={records:await accountRecords(remote)},desktop=await accountDevice(cloud,emptyDevice(),undefined,true);
  const doc='tracking/abcdefghijklmnopqrstuvwxyz12';
  try{
    await desktop.page.reload();await readyOrders(desktop.page,2);
    await expectEventually(()=>!!cloud.tracking[doc]);
    const page=JSON.parse(cloud.tracking[doc].data);
    assert.equal(cloud.tracking[doc].uid,'shared-user');assert.equal(page.client,'Cliente 0');assert.equal(page.biz,'Taller Prueba');assert.equal(page.orders.length,1);assert.equal(page.orders[0].payments[0].amount,1000);
    assert.ok(!cloud.tracking[doc].data.includes('Nota privada'));assert.ok(!cloud.tracking[doc].data.includes('costUnit'));
    assert.equal(Object.keys(cloud.tracking).filter(k=>!k.includes('/notices/')).length,1);
    // un pago registrado se refleja en la página del cliente
    const o0=cloud.records['orders:order-0'];cloud.records['orders:order-0']=Object.assign({},o0,{value:Object.assign({},o0.value,{status:'Listo',payments:o0.value.payments.concat([{date:today,amount:2000,note:'Saldo'}])})});
    await expectEventually(()=>{const p=JSON.parse(cloud.tracking[doc].data);return p.orders[0].status==='Listo'&&p.orders[0].payments.length===2;});
    // el link sale sin planilla
    await desktop.page.locator('#nav-clients').click();
    await desktop.page.getByRole('button',{name:'Link',exact:true}).first().click();
    await desktop.page.locator('#lk-u').waitFor({state:'visible'});
    assert.equal(await desktop.page.locator('#lk-u').inputValue(),'https://cotizador.quiron3d.com/pedido#c=abcdefghijklmnopqrstuvwxyz12');
    assert.equal(await desktop.page.getByRole('link',{name:'Mandar por WhatsApp'}).count(),1);
    await desktop.page.locator('#genOk').click();
    // la página del cliente lee de la cuenta y avisa un pago
    const client=await desktop.context.newPage();const posted=[];
    await client.route('https://firestore.googleapis.com/**',route=>{const u=new URL(route.request().url());
      if(route.request().method()==='POST'){posted.push(JSON.parse(route.request().postData()));cloud.tracking[doc+'/notices/n1']={amount:Number(posted[0].fields.amount.integerValue),note:posted[0].fields.note.stringValue,date:posted[0].fields.date.stringValue,at:posted[0].fields.at.stringValue,status:'pendiente',mime:posted[0].fields.mime.stringValue,receipt:posted[0].fields.receipt.stringValue};return route.fulfill({json:{name:'x'}});}
      const d=cloud.tracking[decodeURIComponent(u.pathname.split('/documents/')[1])];return d?route.fulfill({json:{fields:{data:{stringValue:d.data}}}}):route.fulfill({status:404,json:{error:{code:404}}});});
    await client.goto(base+'/pedido.html#c=abcdefghijklmnopqrstuvwxyz12');
    await client.getByText('Soporte').first().waitFor();assert.match(await client.locator('body').innerText(),/Listo/);
    await client.locator('#tell').click();await client.locator('#pa').fill('1500');
    await client.locator('#pf').setInputFiles({name:'comprobante.png',mimeType:'image/png',buffer:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=','base64')});
    await client.locator('#ps').click();await client.getByText('¡Listo, gracias!').waitFor();
    assert.equal(posted[0].fields.amount.integerValue,'1500');assert.match(posted[0].fields.receipt.stringValue,/^data:image\/(png|jpeg);base64,/);
    // el aviso aparece en el cotizador y se acepta
    await desktop.page.evaluate(()=>window.dispatchEvent(new Event('focus')));
    await desktop.page.evaluate(()=>trackNotices(true)).catch(()=>{});
    await desktop.page.waitForFunction(()=>!document.getElementById('notices').hidden,null,{timeout:15000}).catch(async e=>{await desktop.page.reload();await readyOrders(desktop.page,2);await desktop.page.waitForFunction(()=>!document.getElementById('notices').hidden,null,{timeout:15000});});
    assert.match(await desktop.page.locator('#notices').textContent(),/Cliente 0 avisó un pago/);
    await desktop.page.locator('#notices').getByRole('button',{name:'Revisar'}).click();
    await desktop.page.locator('#genOk').click();
    await expectEventually(()=>cloud.tracking[doc+'/notices/n1'].status==='aceptado');
    await expectEventually(()=>JSON.parse(cloud.tracking[doc].data).orders[0].payments.length===3);
    assert.deepEqual(desktop.errors,[]);
  }finally{await desktop.context.close();}
});

test('with the account, Drive and Calendar work directly with Google permissions and say what is missing',async()=>{
  const remote=withOrders(2);remote.orders[1].status='Entregado';remote.clients=[{id:'cli-0',name:'Cliente 0'}];remote.orders[0].clientId='cli-0';
  const cloud={records:await accountRecords(remote)},desktop=await accountDevice(cloud,emptyDevice(),undefined,true);
  const g={events:{},uploads:[],folders:0,calendars:[],grant:'https://www.googleapis.com/auth/drive.file'};
  try{
    await desktop.context.addInitScript(()=>{window.COTIZADOR_GOOGLE_CLIENT_ID='test-client.apps.googleusercontent.com';});
    await desktop.context.exposeFunction('testGrant',()=>g.grant);
    await desktop.page.route('https://accounts.google.com/gsi/client',route=>route.fulfill({contentType:'text/javascript',body:`window.google={accounts:{oauth2:{initTokenClient(o){return {requestAccessToken(){window.testGrant().then(scope=>setTimeout(()=>o.callback({access_token:'tok-'+Date.now(),expires_in:3600,scope}),10));}};}}}};`}));
    await desktop.page.route('https://www.googleapis.com/**',async route=>{const r=route.request(),u=new URL(r.url());
      if(u.pathname==='/calendar/v3/calendars'&&r.method()==='POST'){const c=JSON.parse(r.postData());g.calendars.push(c);return route.fulfill({json:{id:'cal'+g.calendars.length+'@group.calendar.google.com',summary:c.summary}});}
      if(/^\/calendar\/v3\/calendars\/[^/]+$/.test(u.pathname)&&r.method()==='GET'){const id=decodeURIComponent(u.pathname.split('/').pop());return g.calendars.some((c,i)=>'cal'+(i+1)+'@group.calendar.google.com'===id)?route.fulfill({json:{id}}):route.fulfill({status:404,json:{}});}
      if(u.pathname.startsWith('/calendar/v3/calendars/primary/'))return route.fulfill({status:403,json:{}});
      if(/^\/calendar\/v3\/calendars\/[^/]+\/events/.test(u.pathname)){const id=u.pathname.split('/events/')[1];
        if(r.method()==='POST'){const ev=JSON.parse(r.postData()),nid='ev'+Object.keys(g.events).length;g.events[nid]=ev;return route.fulfill({json:{id:nid}});}
        if(r.method()==='PATCH'){g.events[id]=JSON.parse(r.postData());return route.fulfill({json:{id}});}
        if(r.method()==='DELETE'){delete g.events[id];return route.fulfill({status:204,body:''});}}
      if(u.pathname==='/drive/v3/files'&&r.method()==='GET')return route.fulfill({json:{files:[]}});
      if(u.pathname==='/drive/v3/files'&&r.method()==='POST'){g.folders++;return route.fulfill({json:{id:'folder1'}});}
      if(u.pathname==='/upload/drive/v3/files'){g.uploads.push(r.postDataBuffer().toString('latin1'));return route.fulfill({json:{id:'file1',webViewLink:'https://drive.google.com/file/d/file1/view'}});}
      return route.fulfill({status:404,json:{}});});
    await desktop.page.reload();await readyOrders(desktop.page,2);
    // sin permisos: avisa qué no funciona
    await desktop.page.locator('#gNotice').waitFor({state:'visible'});
    assert.match(await desktop.page.locator('#gNoticeText').textContent(),/Drive.*Calendar/);
    // da solo Drive: sigue avisando que falta Calendar
    await desktop.page.locator('#gNoticeBtn').click();
    await desktop.page.waitForFunction(()=>/Calendar/.test(document.getElementById('gNoticeText').textContent)&&!/Drive/.test(document.getElementById('gNoticeText').textContent));
    assert.equal(Object.keys(g.events).length,0);
    // comprobante a Drive
    await desktop.page.locator('#nav-orders').click();await desktop.page.locator('#oq').fill('Cliente 0');
    await desktop.page.locator('#cfPay').click();await desktop.page.locator('#cp-a').fill('1000');
    await desktop.page.locator('#cp-f').setInputFiles({name:'comprobante.pdf',mimeType:'application/pdf',buffer:Buffer.from('%PDF-1.4 prueba')});
    await desktop.page.locator('#genOk').click();
    await expectEventually(()=>g.uploads.length===1);assert.equal(g.folders,1);assert.match(g.uploads[0],/Comprobante Cliente 0/);
    await expectEventually(()=>JSON.stringify(cloud.records['orders:order-0'].value.payments).includes('drive.google.com/file/d/file1'));
    // da también Calendar: agenda solo el pedido activo y guarda el id del evento
    g.grant='https://www.googleapis.com/auth/drive.file https://www.googleapis.com/auth/calendar.app.created';
    await desktop.page.locator('#gNoticeBtn').click();
    await desktop.page.locator('#gNotice').waitFor({state:'hidden'});
    await expectEventually(()=>Object.keys(g.events).length===1);
    const ev=Object.values(g.events)[0];assert.equal(ev.start.date,today);assert.match(ev.summary,/Cliente 0/);
    assert.equal(g.calendars.length,1);assert.equal(g.calendars[0].summary,'Cotizador 3D');
    await expectEventually(()=>Object.values(cloud.records).some(r=>r&&r.value&&r.value.gcalCal==='cal1@group.calendar.google.com')||JSON.stringify(cloud.records).includes('cal1@group.calendar.google.com'));
    await expectEventually(()=>cloud.records['orders:order-0'].value.calEventId==='ev0');
    // al borrar el pedido se borra el evento
    await desktop.page.waitForFunction(()=>CotizadorAccount.pending===0);await desktop.page.waitForTimeout(300);
    cloud.records['orders:order-0']=Object.assign({},cloud.records['orders:order-0'],{value:null,deleted:true});
    await expectEventually(()=>Object.keys(g.events).length===0);
    assert.deepEqual(desktop.errors,[]);
  }finally{await desktop.context.close();}
});

test('Granja is optional, imports two plates and assigns only compatible machines on mobile',async()=>{
 const {context,page,errors}=await setup(fixture(),{width:390,height:844});
 page.setDefaultTimeout(6000);
 try{
  await page.locator('#openTaller').click();await page.locator('#farmSettings').click();
  assert.equal(await page.locator('#farmContent').isVisible(),false);
  await page.locator('#farmEnabled').check();
  const machine=async(name,model,nozzle)=>{
   await page.locator('#farmName').fill(name);await page.locator('#farmModel').fill(model);await page.locator('#farmNozzle').fill(nozzle);
   await page.getByRole('button',{name:'Agregar máquina'}).click();
  };
  await machine('Bambu 01','P1S','0.4');await machine('Bambu 02','P1S','0.6');await machine('Otra 01','Ender 3','0.4');
  await page.locator('#farmTabPlates').click();
  const Zip=require('../js/lib/jszip-3.10.1.min.js'),zip=new Zip();
  zip.file('Metadata/project_settings.config',JSON.stringify({printer_model:'Bambu Lab P1S',nozzle_diameter:['0.4'],layer_height:0.2,filament_type:['PLA'],print_settings_id:'0.20 Standard'}));
  zip.file('Metadata/slice_info.config','<config><plate><metadata key="prediction" value="3600"/><metadata key="weight" value="70"/></plate><plate><metadata key="prediction" value="7200"/><metadata key="weight" value="130"/></plate></config>');
  await page.locator('#farmFile').setInputFiles({name:'Soportes.3mf',mimeType:'application/zip',buffer:await zip.generateAsync({type:'nodebuffer'})});
  await page.locator('#farmPlateWrap').waitFor();assert.equal(await page.locator('#farmGrams').inputValue(),'70');
  await page.getByRole('button',{name:'Guardar en cola'}).click();
  await page.locator('#farmTabQueue').click();
  const a=page.getByRole('combobox',{name:'Máquina para Soportes · Placa 1',exact:true});
  assert.deepEqual(await a.locator('option').allTextContents(),['Sin asignar','Bambu 01 · Sugerida']);
  await a.selectOption({label:'Bambu 01 · Sugerida'});
  await page.getByRole('combobox',{name:'Estado de Soportes · Placa 1',exact:true}).selectOption('Imprimiendo');
  await page.locator('#farmTabPlates').click();await page.locator('#farmPlate').selectOption('1');assert.equal(await page.locator('#farmGrams').inputValue(),'130');
  await page.getByRole('button',{name:'Guardar en cola'}).click();
  await page.locator('#farmTabQueue').click();
  await page.getByRole('combobox',{name:'Máquina para Soportes · Placa 2',exact:true}).selectOption({label:'Bambu 01 · Sugerida'});
  const b=page.getByRole('combobox',{name:'Estado de Soportes · Placa 2',exact:true});
  await b.selectOption('Imprimiendo');assert.equal(await b.inputValue(),'En cola');
  assert.match(await page.locator('#farmStatus').textContent(),/ya tiene un trabajo/);
  await page.getByRole('combobox',{name:'Estado de Soportes · Placa 1',exact:true}).selectOption('Terminada');
  await b.selectOption('Imprimiendo');assert.equal(await b.inputValue(),'Imprimiendo');
  assert.equal(await page.locator('#farmDlg').evaluate(el=>el.scrollWidth<=el.clientWidth+1),true);
  await page.locator('#farmEnabled').uncheck();await page.keyboard.press('Escape');await page.reload();
  assert.equal(await page.locator('#openFarm').isVisible(),false);
  await page.locator('#openTaller').click();await page.locator('#farmSettings').click();await page.locator('#farmEnabled').check();
  assert.equal(await page.locator('#farmMachineCount').textContent(),'3');
  assert.equal(await page.locator('#farmJobs li').count(),2);
  assert.deepEqual(errors,[]);
 }finally{await context.close();}
});

test('adding a piece after production consumption offers only the difference and does not repeat it',async()=>{
 const data=fixture();data.inventory=[{id:'initial',materialId:'pla',materialName:'PLA',delta:1000,at:new Date().toISOString()}];data.orders=[{id:'o1',client:'Ana',due:today,status:'Confirmado',items:[{quoteId:'q1',name:'Soporte',material:'PLA',gramsUnit:100,qty:1,priceUnit:6400,costUnit:3100}],payments:[]}];
 const {context,page,errors}=await setup(data);page.setDefaultTimeout(5000);
 try{
 await page.locator('#nav-orders').click();await page.getByRole('combobox',{name:'Estado del pedido de Ana'}).selectOption('En producción');await page.locator('#genOk').click();
 await page.waitForFunction(()=>JSON.parse(localStorage.getItem('quiron-cotizador-3d-v3')).inventory.length===2);
 await page.locator('#nav-prices').click();await page.getByRole('button',{name:'Agregar Soporte a un pedido'}).click();
 await page.locator('#toOrderList').getByRole('button',{name:/Ana/}).click();await page.waitForFunction(()=>JSON.parse(localStorage.getItem('quiron-cotizador-3d-v3')).orders[0]?.items.length===2);
 const amount=page.getByRole('spinbutton',{name:'Consumo de PLA en gramos'});
 assert.equal(await amount.inputValue(),'110');await page.locator('#genOk').click();
 await page.waitForFunction(()=>JSON.parse(localStorage.getItem('quiron-cotizador-3d-v3')).inventory.length===3);
 assert.equal((await read(page)).inventory.reduce((a,x)=>a+x.delta,0),780);
 await page.reload();await page.locator('#nav-orders').click();await page.getByRole('article',{name:'Pedido de Ana'}).getByRole('button',{name:'Filamento',exact:true}).click();
 assert.equal(await page.locator('#genDlg').isVisible(),false);
 assert.equal((await read(page)).inventory.length,3);assert.deepEqual(errors,[]);
 }finally{await context.close();}
});


test('Granja fills the viewport, separates workflows and returns to the calculator',async()=>{
 for(const viewport of [{width:1440,height:900},{width:320,height:690}]){
  const {context,page,errors}=await setup(fixture(),viewport);
  try{
   await page.locator('#openTaller').click();await page.locator('#farmSettings').click();
   const box=await page.locator('#farmDlg').boundingBox();
   assert.deepEqual(box,{x:0,y:0,width:viewport.width,height:viewport.height});
   await page.locator('#farmEnabled').check();
   assert.equal(await page.locator('#farmMachineForm').isVisible(),true);
   assert.equal(await page.locator('#farmJobForm').isVisible(),false);
   await page.locator('#farmTabMachines').focus();await page.keyboard.press('ArrowRight');
   assert.equal(await page.locator('#farmJobForm').isVisible(),true);
   assert.equal(await page.locator('#farmMachineForm').isVisible(),false);
   assert.equal(await page.locator('#farmScroll').evaluate(el=>el.scrollWidth<=el.clientWidth+1),true);
   await page.locator('#farmJobName').fill('Conservo el borrador');
   await page.getByRole('button',{name:'Ver cola',exact:true}).click();
   assert.equal(await page.locator('#farmJobs').isVisible(),true);
   await page.getByRole('button',{name:'Preparar una ficha',exact:true}).click();
   assert.equal(await page.locator('#farmJobName').inputValue(),'Conservo el borrador');
   await page.getByRole('button',{name:'Volver al Cotizador',exact:true}).click();
   assert.equal(await page.locator('#farmDlg').isVisible(),false);
   assert.equal(await page.locator('#openFarm').isVisible(),true);
   assert.deepEqual(errors,[]);
  }finally{await context.close();}
 }
});

test('Granja duplicates four machines independently, with editable parameters and no inherited state',async()=>{
 const {context,page,errors}=await setup(fixture(),{width:390,height:844});
 page.setDefaultTimeout(6000);
 try{
   await page.locator('#openTaller').click();await page.locator('#farmSettings').click();await page.locator('#farmEnabled').check();
   await page.locator('#farmName').fill('Bambu 01');await page.locator('#farmModel').fill('P1S');
   await page.getByRole('button',{name:'Agregar máquina',exact:true}).click();
   await page.getByRole('button',{name:'Poner en mantenimiento',exact:true}).click();
   const duplicate=page.getByRole('button',{name:'Duplicar Bambu 01',exact:true});
   for(let n=2;n<=4;n++){
      await duplicate.click();
      assert.equal(await page.locator('#farmName').inputValue(),'Bambu 0'+n);
      assert.equal(await page.locator('#farmModel').inputValue(),'P1S');
      assert.equal(Number(await page.locator('#farmNozzle').inputValue()),.4);
      assert.equal(await page.locator('#farmMachineCount').textContent(),String(n-1));
      if(n===4)await page.locator('#farmNozzle').fill('0.6');
      await page.getByRole('button',{name:'Guardar copia',exact:true}).click();
   }
   await duplicate.click();await page.getByRole('button',{name:'Cancelar copia',exact:true}).click();
   assert.equal(await page.locator('#farmMachineCount').textContent(),'4');
   await page.getByRole('button',{name:'Volver al Cotizador'}).click();await page.reload();await page.locator('#openFarm').click();
   assert.match(await page.locator('#farmMachines li').nth(0).innerText(),/Bambu 01.*En mantenimiento/s);
   assert.match(await page.locator('#farmMachines li').nth(3).innerText(),/Bambu 04.*Habilitada.*0,6 mm/s);
   assert.equal(new Set(await page.evaluate(()=>JSON.parse(localStorage.getItem('quiron-cotizador-granja-v1:local')).machines.map(m=>m.id))).size,4);
   assert.deepEqual(errors,[]);
 }finally{await context.close();}
});

test('Granja keeps the company logo after reload, rejects unsupported files and restores the default',async()=>{
 const {context,page,errors}=await setup(fixture(),{width:320,height:690});
 page.setDefaultTimeout(5000);
 try{
   await page.locator('#openTaller').click();await page.locator('#farmSettings').click();await page.locator('#farmEnabled').check();
   const base64=await page.evaluate(()=>{const c=document.createElement('canvas');c.width=600;c.height=130;const x=c.getContext('2d');x.fillStyle='#ab6efa';x.fillRect(0,0,598,129);return c.toDataURL().split(',')[1];});
   const upload=page.locator('#farmLogoFile');
   await upload.setInputFiles({name:'marca.png',mimeType:'image/png',buffer:Buffer.from(base64,'base64')});
   const logo=page.getByRole('img',{name:'Logo de la empresa',exact:true});
   await logo.waitFor({state:'visible'});
   assert.equal(await page.locator('#farmDefaultBrand').isVisible(),false);
   await page.waitForFunction(()=>document.querySelector('#farmCompanyLogo').naturalWidth===420);
   const saved=await logo.getAttribute('src');
   await upload.setInputFiles({name:'no-es-una-imagen.png',mimeType:'image/png',buffer:Buffer.from('imagen inválida')});
   await page.getByText('No se pudo abrir la imagen. El logo anterior no cambió.').waitFor();
   assert.equal(await logo.getAttribute('src'),saved);
   await upload.setInputFiles({name:'no-admitido.svg',mimeType:'image/svg+xml',buffer:Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>')});
   await page.getByText('Elegí una imagen PNG, JPG o WebP de hasta 4 MB.').waitFor();
   assert.equal(await logo.getAttribute('src'),saved);
   await page.getByRole('button',{name:'Volver al Cotizador'}).click();
   assert.equal(await logo.isVisible(),false);
   await page.reload();await page.locator('#openFarm').click();
   assert.equal(await logo.getAttribute('src'),saved);
   assert.equal(await page.locator('#farmScroll').evaluate(el=>el.scrollWidth<=el.clientWidth+1),true);
   await page.getByRole('button',{name:'Volver al logo de Quirón',exact:true}).click();
   assert.equal(await page.locator('#farmDefaultBrand').isVisible(),true);
   assert.equal(await logo.isVisible(),false);
   assert.equal(await logo.count(),0);
   assert.deepEqual(errors,[]);
 }finally{await context.close();}
});

async function openFarm(page) {
  if(await page.locator('#openFarm').isVisible())return page.locator('#openFarm').click();
  await page.locator('#openTaller').click();await page.locator('#farmSettings').click();await page.locator('#farmEnabled').check();
}
const farmSnapshot=page=>page.evaluate(()=>JSON.parse(localStorage.getItem('quiron-cotizador-granja-v1:local')));
async function farmSetup(page,name='P1S 01') {
  await openFarm(page);
  await page.locator('#farmName').fill(name);await page.locator('#farmModel').fill('P1S');
  await page.getByRole('button',{name:'Agregar máquina',exact:true}).click();
  await page.locator('#farmTabPlates').click();
  await page.locator('#farmFile').setInputFiles({name:'Sujecion.gcode',mimeType:'text/plain',buffer:Buffer.from('; printer_model = P1S\n; nozzle_diameter = 0.4\n; filament_type = PLA\n; estimated printing time (normal mode) = 2h\n; filament used [g] = 103\n')});
  await page.waitForFunction(()=>document.getElementById('farmJobName').value.includes('Sujecion'));
}

test('Granja rejects a canceled order, lets you relink a queued ficha, and warns without changing running jobs',async()=>{
  const data=withOrders(2),{context,page,errors}=await setup(data);
  try{
    await farmSetup(page);await page.locator('#farmOrder').selectOption('order-0');
    await page.locator('#farmJobSave').click();
    await page.locator('#farmTabQueue').click();await page.getByRole('combobox',{name:/Máquina para/}).selectOption({label:'P1S 01 · Sugerida'});
    await page.keyboard.press('Escape');await page.locator('#nav-orders').click();
    await page.getByRole('combobox',{name:'Estado del pedido de Cliente 0'}).selectOption('Cancelado');
    await page.waitForFunction(()=>JSON.parse(localStorage.getItem('quiron-cotizador-3d-v3')).orders.find(o=>o.id==='order-0').status==='Cancelado');
    await openFarm(page);
    assert.match(await page.locator('.farm-warning').textContent(),/fue cancelado/);
    const status=page.getByRole('combobox',{name:/Estado de Sujecion/});
    await status.selectOption('Imprimiendo');assert.equal(await status.inputValue(),'En cola');
    await page.getByRole('button',{name:'Editar ficha'}).click();
    await page.locator('#farmOrder').selectOption('order-1');await page.locator('#farmNotes').fill('Entregar en una caja');await page.locator('#farmJobSave').click();
    await status.selectOption('Imprimiendo');
    await page.keyboard.press('Escape');await page.getByRole('combobox',{name:'Estado del pedido de Cliente 1'}).selectOption('Cancelado');
    await page.waitForFunction(()=>JSON.parse(localStorage.getItem('quiron-cotizador-3d-v3')).orders.find(o=>o.id==='order-1').status==='Cancelado');
    await openFarm(page);
    assert.match(await page.locator('.farm-warning').textContent(),/no detiene la impresión/);
    assert.equal((await farmSnapshot(page)).jobs[0].status,'Imprimiendo');
    await page.getByRole('button',{name:'Cancelar trabajo'}).click();
    assert.match(await page.locator('#farmJobs').textContent(),/Cancelá primero en la máquina/);
    await page.getByRole('button',{name:'Confirmar cancelación'}).click();
    const [job]=(await farmSnapshot(page)).jobs;assert.equal(job.status,'Cancelada');assert.equal(job.notes,'Entregar en una caja');
    assert.deepEqual(errors,[]);
  }finally{await context.close();}
});

test('Granja prevents duplicate submissions, reconciles assignment on edit and keeps history for a deliberate reprint',async()=>{
  const {context,page,errors}=await setup(fixture(),{width:360,height:780});
  try{
    await farmSetup(page);await page.locator('#farmJobSave').click();await page.locator('#farmJobSave').click();
    assert.match(await page.locator('#farmStatus').textContent(),/ya está activa/);
    assert.equal((await farmSnapshot(page)).jobs.length,1);
    await page.locator('#farmTabQueue').click();await page.getByRole('combobox',{name:/Máquina para/}).selectOption({label:'P1S 01 · Sugerida'});
    await page.getByRole('button',{name:'Editar ficha'}).click();
    await page.locator('#farmJobNozzle').fill('0.6');await page.locator('#farmJobSave').click();
    assert.equal((await farmSnapshot(page)).jobs[0].machine,'');
    assert.match(await page.locator('#farmJobs').textContent(),/0,6 mm/);
    await page.getByRole('button',{name:'Cancelar trabajo'}).click();await page.getByRole('button',{name:'Conservar trabajo'}).click();
    assert.equal((await farmSnapshot(page)).jobs[0].status,'En cola');
    await page.getByRole('button',{name:'Cancelar trabajo'}).click();await page.getByRole('button',{name:'Confirmar cancelación'}).click();
    await page.getByRole('button',{name:'Reimprimir'}).click();
    await page.getByRole('button',{name:'Reimprimir'}).click();
    assert.match(await page.locator('#farmStatus').textContent(),/Ya hay una reimpresión activa/);
    const {jobs}=await farmSnapshot(page);assert.equal(jobs.length,2);assert.equal(jobs[0].status,'Cancelada');
    assert.equal(jobs[1].status,'En cola');assert.equal(jobs[1].repeatOf,jobs[0].id);assert.equal(jobs[1].machine,'');
    assert.ok(await page.locator('#farmScroll').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
    await page.reload();await openFarm(page);
    assert.deepEqual((await farmSnapshot(page)).jobs,jobs);assert.deepEqual(errors,[]);
  }finally{await context.close();}
});

test('Granja can back up and restore without replacing the calculator, and rejects an invalid copy',async()=>{
  const {context,page,errors}=await setup(withOrders(1));
  try{
    const baseData=await read(page);
    await farmSetup(page);await page.locator('#farmOrder').selectOption('order-0');await page.locator('#farmJobSave').click();
    await page.locator('#farmBackup summary').click();
    const saved=page.waitForEvent('download');await page.locator('#farmExport').click();const download=await saved;
    const raw=await fs.readFile(await download.path(),'utf8'),original=JSON.parse(raw);
    assert.equal(original.data.jobs.length,1);assert.equal(original.data.machines[0].name,'P1S 01');
    const altered=JSON.parse(raw);altered.data.machines[0].name='Restaurada';altered.data.jobs[0].order='no-existe';
    const load=async content=>page.locator('#farmBackupFile').setInputFiles({name:'granja.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(content))});
    await load(altered);await page.locator('#farmRestore').waitFor();
    assert.match(await page.locator('#farmRestoreSummary').textContent(),/pedidos que no están/);
    assert.equal((await farmSnapshot(page)).machines[0].name,'P1S 01');
    await page.locator('#farmRestoreCancel').click();
    await load(altered);await page.locator('#farmRestore').click();
    assert.equal((await farmSnapshot(page)).machines[0].name,'Restaurada');
    altered.data.jobs[0].machine='inexistente';await load(altered);
    await page.waitForFunction(()=>document.getElementById('farmStatus').textContent.includes('no es válida'));
    assert.equal(await page.locator('#farmRestore').isVisible(),false);
    assert.equal((await farmSnapshot(page)).jobs[0].machine,'');
    await load(original);await page.locator('#farmRestore').click();
    assert.deepEqual(await farmSnapshot(page),original.data);assert.deepEqual(await read(page),baseData);
    assert.deepEqual(errors,[]);
  }finally{await context.close();}
});
