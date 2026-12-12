(() => {
  const {produccion:p,session,add,on,btn,title,modal,esc,toast,draw,close,go,$,icon}=Taller;
  if(!p||typeof Inventario==='undefined')return;
  const manager=!session||session.manage,admin=Taller.demoAdmin;
  const storage='quiron.filamentos.2.'+(admin?'admin':'demo');
  let localError=false;
  if(session)p.catalog=session.factory.catalog;
  else{
    let saved;
    try{saved=JSON.parse(localStorage.getItem(storage));}catch{localError=true;}
    if(saved?.catalog?.variants&&Array.isArray(saved.spools)&&Array.isArray(saved.movements)){
      p.catalog=saved.catalog;p.spools.splice(0,p.spools.length,...saved.spools);
      p.movements.push(...saved.movements);
    }else Inventario.seed(p,admin);
    p.persist=()=>{
      try{
        const spools=p.spools.map(({reserved,...s})=>s);
        localStorage.setItem(storage,JSON.stringify({catalog:p.catalog,spools,movements:p.movements}));
        localError=false;
      }catch{localError=true;}
    };
    if(saved)for(const s of p.spools){
      const m=p.machine(s.machine);if(m&&m.state!=='ready'&&s.g){m.material=s.material;m.color=s.color;}
    }
    if(!saved)p.persist();
  }
  p.options=()=>p.catalog.variants.map(v=>esc(v.material));
  const logos=typeof MarcasFilamento==='undefined'?{logo:()=>'',names:[]}:MarcasFilamento;
  const {logo}=logos;
  const brands=()=>[...new Set([...logos.names,...p.catalog.products.map(x=>x.brand),...p.spools.map(s=>s.brand)].filter(Boolean))];
  const kg=g=>(g/1000).toLocaleString('es-AR',{maximumFractionDigits:3})+' kg';
  const dot=h=>'<i class="fil-dot" style="background:'+(/^#[a-f0-9]{6}$/i.test(h)?h:'#888888')+'"></i>';
  const field=(l,s)=>'<label class="field">'+l+s+'</label>';
  const input=(id,l,v='',more='')=>field(l,`<input id="${id}" value="${esc(v)}" maxlength="48" ${more}>`);
  const options=(arr,sel)=>arr.map(y=>{const [v,l]=Array.isArray(y)?y:[y,y];return `<option value="${esc(v)}" ${v===sel?'selected':''}>${esc(l)}</option>`;}).join('');
  const select=(id,l,arr,sel)=>field(l,`<select id="${id}">${options(arr,sel)}</select>`);
  const value=id=>String($('#'+id).value).trim();
  const error='<p class="form-error" id="filError" role="alert"></p>';
  function fail(e){const el=$('#filError');if(el){el.textContent=e.message;el.scrollIntoView?.({block:'nearest'});}else toast(e.message);}
  async function save(a,msg,after){
    try{
      if(session){if(!await session.command({type:'inventory',...a}))return;}
      else{Inventario.add(p,a,admin);p.persist();close();}
      after?.();draw();toast(localError?'No se pudo guardar en este navegador.':msg);
    }catch(e){fail(e);}
  }
  const loc=s=>s.machine?(p.machine(s.machine)?.name||'Equipo retirado')+' · AMS '+s.slot:s.place||'Depósito';
  const rows=(headers,items)=>items.length?'<div class="fil-table"><table><thead><tr>'+headers.map(k=>'<th>'+k+'</th>').join('')+'</tr></thead><tbody>'+items.map(r=>'<tr>'+r.map(v=>'<td>'+v+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>':'<p class="fil-empty">Sin resultados. Probá con otro filtro o registrá un ingreso.</p>';
  const sum=(list,f)=>list.reduce((v,x)=>v+f(x),0);
  const active=s=>s.g>0;
  let tab='Resumen',family='',shade='',query='',place='',days=7,limit=25;
  function reset(){family=shade=query=place='';limit=25;}
  function snapshot(){
    const since=new Date();since.setHours(0,0,0,0);since.setDate(since.getDate()+1-days);
    const groups=p.catalog.variants.map((v,i)=>({...v,i,spools:[],received:0,used:0,waste:0,adjust:0,g:0,reserved:0,free:0})).filter(x=>(!family||family===x.family)&&(!shade||shade===x.shade));
    const map=new Map(groups.map(x=>[x.material,x])),byId=new Map(),spools=[],moves=[];
    for(const s of p.spools){
      const r=map.get(s.material);
      if(!r||place==='loaded'&&!s.machine||place==='store'&&(s.machine||!s.g)||place==='empty'&&s.g||place==='reserved'&&!s.reserved)continue;
      if(query&&![s.material,s.lot,s.id,s.brand,s.barcode,loc(s)].join(' ').toLowerCase().includes(query.toLowerCase()))continue;
      byId.set(s.id,r);spools.push(s);r.spools.push(s);r.g+=s.g;r.free+=p.available(s);r.reserved+=s.reserved||0;
    }
    for(const m of p.movements){
      const r=byId.get(m.id);
      if(!r||days&&(!m.at||m.at<since))continue;
      moves.push(m);
      if(m.kind==='adjust')r.adjust+=m.delta;
      else if(m.delta>0)r.received+=m.delta;
      else{r.used-=m.delta;if(m.kind==='waste')r.waste-=m.delta;}
    }
    for(const r of groups){
      r.demand=sum(p.jobs.filter(q=>p.waiting(q)&&q.material===r.material),p.grams);
      r.need=Math.max(0,r.min+r.demand-r.free);
      r.color=p.catalog.colors.find(x=>x.name===r.shade).hex;
    }
    const list=groups.filter(x=>x.spools.length||!place&&!query&&(x.min||x.demand));
    return {list,spools,moves,total:k=>sum(list,r=>r[k])};
  }
  const tabs=['Resumen','Bobinas','Movimientos','Reposición'];
  function panel(){
    const {list,spools,moves,total}=snapshot();
    const coverage=p.catalog.daily?Math.round(sum(p.spools,p.available)*10/p.catalog.daily)/10+' días':'Sin definir';
    const ordered=spools.filter(s=>place==='empty'||active(s)||query).sort((a,b)=>(b.received||0)-(a.received||0)||b.id.localeCompare(a.id));
    const needs=list.filter(x=>x.need>0);
    const metric=(name,val,sub,tone)=>`<div class="panel fil-metric"><span>${name}</span><b style="color:var(--${tone})">${val}</b><small>${sub}</small></div>`;
    const section=tab==='Bobinas'?ordered:tab==='Movimientos'?moves:tab==='Reposición'?needs:list;
    const line=x=>dot(x.color)+esc(x.material);
    const head=`<div class="fil-metrics">
      ${metric('Stock físico',kg(total('g')),spools.filter(active).length+' bobinas con saldo','ink')}
      ${metric('Disponible',kg(total('free')),kg(total('reserved'))+' reservados','mint')}
      ${metric('Ingresos',kg(total('received')),'Ajustes · '+kg(total('adjust')),'blue')}
      ${metric('Consumo total',kg(total('used')),'Incluye '+kg(total('waste'))+' de merma','warn')}
      ${metric('Cobertura global',coverage,(manager?btn(kg(p.catalog.daily)+'/día','dailyRate','fil-link','edit'):kg(p.catalog.daily)+'/día')+' estimados','accent')}
    </div><div class="fil-tabs">${tabs.map((t,i)=>btn(t+(i===3&&needs.length?' · '+needs.length:''),'filTab:'+i,tab===t?'sel':'')).join('')}</div>`;
    const part=section.slice(0,limit);
    const table=tab==='Bobinas'?rows(['Bobina','Material','Marca y lote','Ubicación','Neto inicial','Disponible','Reservado',''],part.map(s=>[
      btn(s.id,'spool:'+s.id,'fil-link'),line(s),logo(s.brand)+esc([s.brand,s.lot].filter(Boolean).join(' · ')),esc(loc(s)),kg(s.capacity||s.g),kg(p.available(s)),kg(s.reserved||0),btn('Movimiento','lot:'+s.id)])):
      tab==='Movimientos'?rows(['Fecha','Bobina','Material','Movimiento','Cantidad','Saldo'],part.map(m=>[m.at?new Date(m.at).toLocaleString('es-AR'):'Anterior',btn(m.id,'spool:'+m.id,'fil-link'),line(p.spool(m.id)),esc(m.desc),(m.delta>0?'+':'')+kg(m.delta),kg(m.balance)])):
      tab==='Reposición'?rows(['Material','Disponible','En cola','Mínimo','A reponer',''],part.map(x=>[line(x),kg(x.free),kg(x.demand),kg(x.min),kg(x.need),btn('Ingresar','addFil:'+x.i)])):
      rows(['Material y color','Bobinas','Disponible','Reserva','Ingresos','Consumo','Mínimo','Estado',''],part.map(x=>[
        line(x),x.spools.filter(active).length,'<b>'+kg(x.free)+'</b><div class="fil-bar"><i style="width:'+Math.min(100,100*x.free/Math.max(1,x.min*2,x.g))+'%"></i></div>',kg(x.reserved),kg(x.received),kg(x.used),manager?btn(kg(x.min),'minimum:'+x.i,'fil-link','edit'):kg(x.min),x.need?'<span style="color:var(--warn)">Reponer</span>':'<span style="color:var(--mint)">En nivel</span>',btn('Ver bobinas','detailFil:'+x.i,'fil-link')
      ]));
    return head+table+(section.length>limit?btn('Ver más · '+(section.length-limit),'moreFil'):'');
  }
  const codes=()=>Taller.routes.has('codigos');
  add('stock','Filamento','roll','Operación',()=>title('Filamento',session?'Stock compartido de la granja':'Inventario simulado · Cambios guardados en este navegador',
    '<div class="job-actions">'+(codes()?btn('Códigos y etiquetas','go:codigos','secondary','qr')+btn('Escanear','scanStock','secondary','qr'):'')+btn('Registrar movimiento','addFil','primary','plus')+'</div>')+
    `<div class="fil-stock">${localError?'<p>No se pudo guardar el inventario local.</p>':''}
    <div class="fil-tabs fil-family">${['',...p.catalog.families].map((f,i)=>btn(esc(f||'Todos'),'familyFil:'+i,f===family?'sel':'')).join('')}</div>
    <div class="fil-filters">${input('filSearch','Buscar',query,'placeholder="Bobina, lote, marca o máquina"')}
    ${select('filShade','Color',[['','Todos'],...p.catalog.colors.map(x=>x.name)],shade)}
    ${select('filPlace','Ubicación o estado',[['','Todos'],['store','Depósito'],['loaded','En máquina'],['reserved','Con reserva'],['empty','Agotadas']],place)}
    ${select('filDays','Movimientos',[['1','Hoy'],['7','Últimos 7 días'],['30','Últimos 30 días'],['0','Desde el inicio']],String(days))}
    ${btn('Limpiar','resetFil','fil-link')}</div>
    <div id="filResults">${panel()}</div>
    <div class="job-links">${btn('Asignar bobinas','go:ams','secondary','roll')+btn('Ver cola','go:cola')+btn('Exportar CSV','filCSV')}</div></div>`,
    'Ingresos, consumo y reposición por material, color, lote y bobina.');
  on('filTab',i=>{tab=tabs[i];limit=25;draw();});
  on('moreFil',()=>{limit+=50;draw();});
  on('familyFil',i=>{family=['',...p.catalog.families][i];limit=25;draw();});
  on('resetFil',()=>{reset();days=7;draw();});
  on('detailFil',i=>{const x=p.catalog.variants[i];family=x.family;shade=x.shade;tab='Bobinas';limit=25;draw();});
  document.addEventListener('input',e=>{if(e.target.id==='filSearch'){query=e.target.value.trim();limit=25;$('#filResults').innerHTML=panel();}});
  document.addEventListener('change',e=>{
    const {id,value:v}=e.target;
    if(id==='filShade')shade=v;else if(id==='filPlace')place=v;else if(id==='filDays')days=Number(v);else return;
    limit=25;draw();
  });
  function target(i){
    const v=p.catalog.variants[i];
    modal(v?'Stock mínimo · '+esc(v.material):'Consumo diario de referencia',input('targetKg',v?'Reserva mínima en kg':'Kg por día para estimar la cobertura',(v?v.min:p.catalog.daily)/1000,'inputmode="decimal"')+error+btn('Guardar','targetFil:'+(i??'all'),'primary'));
  }
  on('dailyRate',()=>target());on('minimum',target);
  on('targetFil',i=>{try{save({kind:i==='all'?'daily':'minimum',material:p.catalog.variants[i]?.material,g:Inventario.grams(value('targetKg'))},'Referencia actualizada');}catch(e){fail(e);}});
  on('filCSV',()=>{
    const {spools,moves}=snapshot();
    const cells=tab==='Movimientos'?[['Fecha','Bobina','Movimiento','Gramos','Saldo g'],...moves.map(m=>[m.at?new Date(m.at).toISOString():'',m.id,m.desc,m.delta,m.balance])]:
      [['Bobina','Material','Marca','Lote','Código','Ubicación','Saldo g','Reservado g','Disponible g'],...spools.map(s=>[s.id,s.material,s.brand,s.lot,s.barcode,loc(s),s.g,s.reserved||0,p.available(s)])];
    const csv=cells.map(row=>row.map(x=>'"'+String(x??'').replaceAll('"','""').replace(/^[=+@]/,"'$&")+'"').join(';')).join('\r\n');
    const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\ufeff',csv],{type:'text/csv;charset=utf-8'}));a.download='Filamento.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
  });
  const kinds=[['in','Ingreso de compra'],['use','Consumo'],['waste','Merma o descarte'],['adjust','Ajuste por pesaje']];
  const units=()=>select('inUnit','Unidad',['kg','g'],'kg');
  function receipt(i,barcode='',only=false,count,lot='',place=''){
    const v=p.catalog.variants[i],f=v?.family||family||'PLA',s=v?.shade||shade||'Negro';
    modal(only?'Nueva ficha de producto':'Registrar movimiento',`<div class="fil-form">
      ${only?'<p>Guardá la ficha sin sumar existencias. Podés usar el código de fábrica o generar un QR propio.</p>':select('inKind','Tipo de movimiento',kinds,'in')}
      <div class="fil-read">${input('inBarcode','Código de barras o QR',barcode,'autocomplete="off" placeholder="Escaneá o escribí el código"')}${codes()?(only?btn('Generar','makeCode','secondary','qr'):btn('Escanear','scanStock','secondary','qr')):''}</div>
      <div id="codeState" role="status"></div>
      <div class="prod-grid">
      ${input('inBrand','Marca','','list="filBrands" placeholder="Elegí o escribí una marca"')}
      ${select('inDiameter','Diámetro (mm)',[['1.75','1,75'],['2.85','2,85'],['3','3']],'1.75')}
      ${select('inFamily','Material',[...p.catalog.families,['+','＋ Crear material…']],f)}
      ${select('inShade','Color',[...p.catalog.colors.map(x=>x.name),['+','＋ Crear color…']],s)}
      <div hidden id="newFamily">${input('customType','Nuevo material')}</div>
      <div hidden id="newShade">${input('customColor','Nuevo color')}<input type="color" id="shadeHex" aria-label="Tono" value="#5588ef"></div>
      </div><datalist id="filBrands">${options(brands())}</datalist>
      <div class="fil-palette">${p.catalog.colors.map((x,i)=>`<button aria-label="${esc(x.name)}" title="${esc(x.name)}" data-action="chooseShade:${i}">${dot(x.hex)}</button>`).join('')}</div>
      <div class="fil-weights">
      ${input('inWeight','Peso neto por bobina',v?1:5,'inputmode="decimal"')}${units()}
      ${input('inPack','Bobinas por código',1,'type="number" min="1" max="500"')}
      </div>
      <div class="fil-tabs">${[0.75,1,2,3,5,10].map(n=>btn(kg(n*1000),'preset:'+n,'secondary')).join('')}</div>
      <div class="prod-grid" ${only?'hidden':''}>
      ${input('inCount','Cantidad de bobinas',1,'type="number" min="1" max="500"')}
      ${input('inLot','Lote',lot,'placeholder="Ej. L-2640"')}
      ${input('inPlace','Ubicación en depósito',place,'placeholder="Ej. Rack B"')}
      </div>
      ${admin?input('inCost','Costo por kg ($)',0,'type="number" min="0" step="0.01"'):''}
      <div id="inTotal" class="fil-total" role="status"></div>${error}
      ${btn(only?'Guardar ficha':'Confirmar ingreso',only?'saveReceipt:product':'saveReceipt','primary','check')}</div>`);
    const ctrl=$('#inBarcode');ctrl.maxLength=128;ctrl.value=barcode;
    if(!only)$('#inKind').onchange=()=>{if(value('inKind')!=='in')movement(null,value('inKind'));};
    ctrl.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();ctrl.onchange();}};
    ctrl.onchange=()=>{
      try{
        const x=value('inBarcode')&&Inventario.product(p.catalog,value('inBarcode'));
        $('#filError').textContent='';
        $('#codeState').textContent=x?(only?'Ya existe esta ficha · ':'Ficha encontrada · ')+x.brand+' · '+x.family+' '+x.shade+(x.detail?' · '+x.detail:''):value('inBarcode')?'Código nuevo. Completá los datos.':'';
        if(!x)return;
        $('#inFamily').value=x.family;$('#inShade').value=x.shade;$('#inBrand').value=x.brand;
        $('#inCount').value=x.pack;$('#inPack').value=x.pack;$('#inWeight').value=x.weight/1000;$('#inUnit').value='kg';$('#inDiameter').value=x.diameter;
        if(admin)$('#inCost').value=x.cost||0;
        preview();
      }catch(e){fail(e);}
    };
    for(const k of ['inFamily','inShade','inWeight','inCount','inPack','inBrand'])$('#'+k).oninput=preview;
    $('#inUnit').onchange=()=>{
      const kgNow=value('inUnit')==='kg',w=value('inWeight').replace(',','.');
      if(w&&Number.isFinite(+w))$('#inWeight').value=Number((+w*(kgNow?0.001:1000)).toFixed(6));
      preview();
    };
    if(barcode)ctrl.onchange();
    if(count)$('#inCount').value=count;
    preview();if(!barcode)ctrl.focus();
  }
  function preview(){
    $('#newFamily').hidden=value('inFamily')!=='+';
    $('#newShade').hidden=value('inShade')!=='+';
    [...document.querySelectorAll('.fil-palette button')].forEach((b,i)=>b.setAttribute('aria-pressed',String(p.catalog.colors[i].name===value('inShade'))));
    try{
      const only=!$('#inKind'),n=Number(value(only?'inPack':'inCount')),g=Inventario.grams(value('inWeight'),value('inUnit'));
      if(!Number.isInteger(n)||n<1||n>500||!g||g>100000)throw Error();
      $('#inTotal').innerHTML=logo(value('inBrand'))+n+' × '+kg(g)+' · '+(only?'Por código ':'Ingresan ')+kg(n*g);
    }catch{$('#inTotal').textContent='Revisá la cantidad y el peso neto.';}
  }
  on('chooseShade',i=>{$('#inShade').value=p.catalog.colors[i].name;preview();});
  on('preset',v=>{$('#inWeight').value=value('inUnit')==='kg'?v:+v*1000;preview();});
  on('addFil',receipt);on('newRoll',()=>receipt());
  on('saveReceipt',mode=>{
    try{
      const newFamily=value('inFamily')==='+',newShade=value('inShade')==='+';
      const a={kind:mode==='product'?'product':'receipt',family:value(newFamily?'customType':'inFamily'),shade:value(newShade?'customColor':'inShade'),newFamily,newShade,hex:value('shadeHex'),
        barcode:value('inBarcode'),pack:+value('inPack'),count:+value('inCount'),weight:Inventario.grams(value('inWeight'),value('inUnit')),brand:value('inBrand'),diameter:value('inDiameter'),lot:value('inLot'),place:value('inPlace')};
      if(admin)a.cost=+value('inCost');
      if(mode==='product')return save(a,'Ficha guardada · Ya podés escanear el producto',()=>go('codigos'));
      save(a,'Ingreso registrado · '+kg(a.count*a.weight),()=>{reset();tab='Bobinas';go('stock');});
    }catch(e){fail(e);}
  });
  function spool(id){
    const s=p.spool(id);if(!s)return;
    modal(s.id+' · '+esc(s.material),'<h3>'+logo(s.brand)+esc(s.brand||'Sin marca')+'</h3><p>'+esc([s.barcode,s.lot,loc(s)].filter(Boolean).join(' · '))+'</p><p>'+kg(s.g)+' en stock · '+kg(p.available(s))+' disponibles</p>'+
      '<div class="job-actions">'+btn('Movimiento','lot:'+id)+(codes()?btn('Ver QR','spoolQr:'+id,'secondary','qr'):'')+btn('Asignar en AMS','go:ams')+'</div>'+
      p.movements.filter(m=>m.id===id).slice(0,15).map(m=>'<p>'+esc(m.desc)+' · '+kg(m.delta)+'</p>').join(''));
  }
  on('spool',spool);
  function movement(id,kind='use'){
    const s=p.spool(id);
    modal('Registrar movimiento','<div class="fil-form">'+select('outKind','Tipo de movimiento',kinds,kind)+select('outMat','Material y color',p.catalog.variants.map(x=>x.material),s?.material)+select('outRoll','Bobina · marca · lote · ubicación',[])+
      '<p id="outInfo"></p><div class="prod-grid">'+input('outWeight',kind==='adjust'?'Peso neto medido':'Cantidad','','inputmode="decimal"')+units()+'</div>'+input('outNote','Referencia o motivo')+error+btn('Guardar movimiento','applyLot','primary')+'</div>');
    const refresh=()=>{const x=p.spool(value('outRoll'));$('#outInfo').textContent=x?kg(x.g)+' en stock · '+kg(p.available(x))+' disponibles':'No hay bobinas para este material.';};
    const populate=()=>{$('#outRoll').innerHTML=options(p.spools.filter(x=>x.material===value('outMat')&&(x.g||kind==='adjust')).map(x=>[x.id,[x.id,x.brand,x.lot,loc(x),kg(x.g)].filter(Boolean).join(' · ')]),id);refresh();};
    $('#outMat').onchange=populate;$('#outRoll').onchange=refresh;populate();
    $('#outKind').onchange=()=>value('outKind')==='in'?receipt():movement(value('outRoll'),value('outKind'));
  }
  on('lot',id=>movement(id));
  on('applyLot',()=>{try{save({kind:'movement',id:value('outRoll'),reason:value('outKind'),g:Inventario.grams(value('outWeight'),value('inUnit')),note:value('outNote')},'Saldo actualizado');}catch(e){fail(e);}});
  Taller.filamento={logo,brands,receipt,save,input,kg,spool,dot,afterScan(){reset();tab='Bobinas';go('stock');}};
})();
