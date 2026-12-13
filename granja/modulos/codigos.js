(() => {
  const {filamento:fil,produccion:p,add,on,btn,title,esc,toast,modal,$}=Taller;
  if(!fil)return;
  const {kg,receipt,save,input,dot,logo}=fil;
  const products=()=>p.catalog.products;
  const name=x=>x.brand+' · '+x.family+' '+x.shade;
  const desc=x=>x.pack+' × '+kg(x.weight)+' · '+x.diameter.replace('.',',')+' mm';
  const basket=new Map();
  let unknown='',lot='',place='',query='';
  const total=()=>[...basket].reduce((r,[code,n])=>{
    const x=Inventario.product(p.catalog,code);r.count+=n*x.pack;r.g+=n*x.weight*x.pack;return r;
  },{count:0,g:0});
  function listing(){
    return products().map((x,i)=>{
      if(![name(x),x.code,x.detail,...x.aliases||[]].join(' ').toLowerCase().includes(query.toLowerCase()))return '';
      return `<div class="listrow"><div class="identity">${logo(x.brand)}<div><b>${esc(name(x))}</b>
      <p>${dot(p.catalog.colors.find(c=>c.name===x.shade)?.hex)}${esc(desc(x))} · <code>${esc(x.code)}</code></p>
      ${x.detail?'<small>'+esc(x.detail)+'</small>':''}
      ${x.aliases?.length?'<details><summary>Otros códigos · '+x.aliases.length+'</summary><code>'+esc(x.aliases.join(' · '))+'</code></details>':''}
      </div></div><div class="job-actions">${btn('Asociar código','aliasCode:'+i)+btn('Ver QR','labelQr:'+i,'secondary','qr')+btn('Ingresar','useCode:'+i,'secondary','plus')}</div></div>`;
    }).join('')||'<p>Sin fichas para esta búsqueda. Registrá un código del envase o generá uno propio.</p>';
  }
  function chooser(){
    return '<details class="fil-brands"><summary>Marcas · '+fil.brands().length+'</summary><div>'+fil.brands().map((b,i)=>btn(logo(b)+esc(b),'findBrand:'+i,'secondary')).join('')+'</div></details>';
  }
  on('findBrand',i=>{
    const b=fil.brands()[i];
    if(!products().some(x=>x.brand===b)){
      query='';receipt(undefined,'',true);$('#inBrand').value=b;$('#inBrand').oninput();return;
    }
    query=b;$('#findCode').value=b;$('#productList').innerHTML=listing();
  });
  add('codigos','Códigos y etiquetas','qr','',()=>title('Códigos y etiquetas','Una ficha por marca, material, color y presentación.',
    '<div class="job-actions">'+btn('Filamento','go:stock','secondary','roll')+btn('Escanear'+(basket.size?' · '+total().count:''),'scanStock','secondary','qr')+btn('Nueva ficha','newCode','primary','plus')+'</div>')+
    '<div class="panel fil-codes"><div class="between"><h2>Productos · '+products().length+'</h2>'+input('findCode','Buscar producto',query,'placeholder="Código, material o marca"')+'</div>'+chooser()+'<div id="productList">'+listing()+'</div></div>'+
    '<p class="work-note">El QR de producto sirve para repetir ingresos. El QR de bobina abre una unidad específica. Las fotos se procesan en este navegador.</p>');
  document.addEventListener('input',e=>{
    if(e.target.id==='findCode'){query=e.target.value;$('#productList').innerHTML=listing();}
    if(e.target.id==='scanLot')lot=e.target.value;
    if(e.target.id==='scanPlace')place=e.target.value;
  });
  on('newCode',()=>{query='';receipt(undefined,'',true);});
  on('makeCode',()=>{
    if($('#inBarcode').value&&!confirm('¿Reemplazar el código escrito por uno nuevo?'))return;
    $('#inBarcode').value='QF-'+crypto.randomUUID().replaceAll('-','').toUpperCase().slice(0,16);
    $('#inBarcode').onchange();
  });
  function alias(i,code=''){
    modal('Asociar a una ficha existente','<p>Usá esta opción si el mismo producto trae otro código. El stock se mantiene sin cambios.</p>'+
      '<label class="field">Producto<select id="aliasProduct">'+products().map((x,j)=>'<option value="'+j+'" '+(j===Number(i)?'selected':'')+'>'+esc(name(x)+' · '+desc(x)+' · '+x.code)+'</option>').join('')+'</select></label>'+
      input('aliasValue','Código adicional',code,'autocomplete="off"')+'<p class="form-error" role="alert" id="filError"></p>'+btn('Guardar código','saveAlias','primary','check'));
    $('#aliasValue').maxLength=128;$('#aliasValue').focus();
  }
  on('aliasCode',alias);
  on('linkExisting',()=>alias(0,unknown));
  on('saveAlias',()=>{query='';save({kind:'alias',target:products()[$('#aliasProduct').value].code,barcode:$('#aliasValue').value},'Código asociado sin modificar stock',()=>Taller.go('codigos'));});
  on('useCode',i=>receipt(undefined,products()[i].code));
  function label(code,heading,detail,brand){
    if(typeof qrcode==='undefined')return toast('El generador QR no está disponible.');
    const qr=qrcode(0,'M');qr.addData(code,'Byte');qr.make();
    const count=qr.getModuleCount(),canvas=document.createElement('canvas');
    const scale=Math.max(6,Math.floor(800/(count+8)));
    canvas.width=canvas.height=(count+8)*scale;
    const ctx=canvas.getContext('2d');
    ctx.fillStyle='white';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.fillStyle='black';
    for(let r=0;r<count;r++)for(let c=0;c<count;c++)if(qr.isDark(r,c))ctx.fillRect((c+4)*scale,(r+4)*scale,scale,scale);
    modal('Etiqueta QR',`<div class="fil-print"><img src="${canvas.toDataURL()}" alt="QR de la etiqueta"><h3>${logo(brand)}${esc(heading)}</h3>
      <p>${esc(detail)}</p><code>${esc(code)}</code></div><div class="job-actions">${btn('Descargar QR','downloadCode','secondary','qr')+btn('Imprimir etiqueta','printCode','primary')}</div>`);
  }
  on('labelQr',i=>{const x=products()[i];label(x.code,name(x),desc(x)+' · Producto',x.brand);});
  on('spoolQr',id=>{const s=p.spool(id);label('Q3D-BOBINA-'+s.id,s.id+' · '+s.material,[s.brand,s.lot,kg(s.capacity||s.g)].filter(Boolean).join(' · '),s.brand);});
  on('downloadCode',()=>{const a=document.createElement('a');a.href=$('.fil-print img').src;a.download='QR-filamento.png';a.click();});
  on('printCode',()=>window.print());
  function render(){
    const t=total();
    $('#scanSummary').innerHTML=[...basket].map(([code,n])=>{
      const x=Inventario.product(p.catalog,code),i=products().indexOf(x);
      return '<div class="listrow"><div>'+logo(x.brand)+'<b>'+esc(name(x))+'</b><p>'+n+' × '+esc(desc(x))+'</p></div><div class="job-actions">'+btn('−','undoScan:'+i)+(basket.size===1?btn('Pasar al formulario','transfer:'+i):'')+'</div></div>';
    }).join('')+(t.count?'<div class="fil-total">'+t.count+(t.count===1?' bobina':' bobinas')+' · '+kg(t.g)+' por ingresar</div>':'');
    $('#scanSubmit').hidden=!t.count;$('#scanReset').hidden=!t.count;
  }
  on('transfer',i=>{
    const x=products()[i],count=basket.get(x.code)*x.pack;
    if(!count)return;
    basket.clear();receipt(undefined,x.code,false,count,lot,place);lot='';place='';
  });
  function scanInput(raw){
    Taller.lector?.stop();
    const info=$('#scanHint');
    info.textContent='';unknown='';$('#unregistered').hidden=true;
    const code=Inventario.code(raw);
    if(code.startsWith('Q3D-BOBINA-')){
      const id=code.slice('Q3D-BOBINA-'.length);
      if(!p.spool(id))throw Error('No existe esta bobina en el inventario.');
      fil.spool(id);return;
    }
    const x=Inventario.product(p.catalog,code);
    if(!x){
      unknown=code;$('#unregistered').hidden=false;
      info.textContent='Sin ficha para '+code+'. Identificá el producto antes de ingresarlo.';return;
    }
    if(total().count+x.pack>500)throw Error('Confirmá el lote antes de superar 500 bobinas.');
    basket.set(x.code,(basket.get(x.code)||0)+1);
    info.textContent='Agregado · '+name(x)+' · '+desc(x);render();
  }
  function reader(){
    modal('Escanear filamento',`<div class="fil-reader">
      <p>Escaneá una vez por envase con cámara o pistola, o escribí el código. Revisá la cantidad antes de confirmar.</p>
      ${Taller.lector?.html()||''}
      <div class="fil-read">${input('readCode','Código de barras o QR','','autocomplete="off" placeholder="Esperando lectura…"')}${btn('Leer','readNow','secondary','qr')}</div>
      <input id="scanFile" type="file" accept="image/png,image/jpeg,image/webp" hidden>
      <div class="job-actions">${btn('Leer foto de QR','photoCode')+(!Taller.session?btn('Probar PrintaLot Tan','tryTan')+btn('Probar 5 kg','tryCode'):'')}</div>
      <p role="status" id="scanHint"></p>
      <div id="unregistered" hidden>${btn('Crear ficha','linkCode','secondary','plus')+btn('Asociar a ficha existente','linkExisting')}</div>
      <div id="scanSummary"></div>
      <div class="prod-grid">${input('scanLot','Lote común',lot,'placeholder="Opcional"')}${input('scanPlace','Ubicación en depósito',place,'placeholder="Opcional"')}</div>
      <p class="form-error" id="filError" role="alert"></p>
      <div class="job-actions"><span id="scanReset" hidden>${btn('Vaciar lecturas','clearScan')}</span><span id="scanSubmit" hidden>${btn('Confirmar ingreso','acceptScan','primary','check')}</span></div></div>`);
    const control=$('#readCode'),file=$('#scanFile');
    control.maxLength=128;control.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();if(!e.repeat)readNow();}};
    file.onchange=async()=>{
      const f=file.files[0];if(!f)return;file.value='';
      try{
        if(f.size>12582912||!['image/png','image/jpeg','image/webp'].includes(f.type))throw Error('Elegí una foto de hasta 12 MB.');
        const bitmap=await createImageBitmap(f),canvas=document.createElement('canvas'),scale=Math.min(1,2100/Math.max(bitmap.width,bitmap.height));
        canvas.width=Math.round(bitmap.width*scale);canvas.height=Math.round(bitmap.height*scale);
        const ctx=canvas.getContext('2d');ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);bitmap.close();
        const result=jsQR(ctx.getImageData(0,0,canvas.width,canvas.height).data,canvas.width,canvas.height);
        if(!result)throw Error('No se encontró un QR. Para barras elegí Usar cámara o escribí el número.');
        if(file.isConnected&&$('#sheet').open)scanInput(result.data);
      }catch(e){if(file.isConnected)$('#scanHint').textContent=e.message;}
      if(control.isConnected)control.focus();
    };
    Taller.lector?.attach(scanInput,raw=>Inventario.product(p.catalog,raw));
    render();if(!window.matchMedia?.('(pointer: coarse)').matches)control.focus();
  }
  function readNow(){
    const control=$('#readCode');
    try{scanInput(control.value);}catch(e){$('#scanHint').textContent=e.message;}
    control.value='';if(control.isConnected)control.focus();
  }
  on('scanStock',reader);on('readNow',readNow);
  on('tryCode',()=>scanInput('DEMO5000'));on('tryTan',()=>scanInput('0736684240417'));
  on('photoCode',()=>$('#scanFile').click());
  on('linkCode',()=>{query='';receipt(undefined,unknown,true);});
  on('clearScan',()=>{basket.clear();render();$('#scanHint').textContent='Lecturas eliminadas.';$('#readCode').focus();});
  on('undoScan',i=>{
    const key=products()[i].code,n=basket.get(key);
    if(n>1)basket.set(key,n-1);else basket.delete(key);
    render();$('#scanHint').textContent='Se quitó una lectura.';$('#readCode').focus();
  });
  on('acceptScan',()=>{
    if(!basket.size)return;
    const items=[...basket].map(([code,units])=>({code,units}));
    save({kind:'scan',items,lot,place},'Recepción de '+kg(total().g)+' registrada',()=>{
      basket.clear();lot='';place='';fil.afterScan();
    });
  });
})();
