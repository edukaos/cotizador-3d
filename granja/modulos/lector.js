// Cada apertura acepta una sola lectura. Procesamiento en el dispositivo.
(() => {
  const {on,$,btn}=Taller;
  let stop=()=>{};
  function choose(results,lookup){
    const all=new Map();
    for(const result of results){
      const value=result.rawValue?.trim();
      if(!value||/^https?:\/\//i.test(value))continue;
      try{
        const product=lookup(value);
        all.set(product?.code||value,{value,known:!!product});
      }catch{}
    }
    const values=[...all.values()],known=values.filter(x=>x.known);
    if(known.length===1)return known[0].value;
    if(values.length===1)return values[0].value;
    return values.length?null:'';
  }
  async function detector(){
    if(!window.BarcodeDetector)return null;
    const formats=(await window.BarcodeDetector.getSupportedFormats()).filter(f=>
      ['ean_13','ean_8','upc_a','upc_e','code_128','code_39','code_93','itf','qr_code'].includes(f));
    return formats.some(f=>f==='ean_13')?new window.BarcodeDetector({formats}):null;
  }
  function attach(scan,lookup){
    const video=$('#scanVideo'),panel=$('#scanPreview'),status=$('#scanHint'),sheet=$('#sheet');
    const start=$('#scanStart');
    const unused='Este navegador no admite lectura de barras con cámara. Probá Chrome en Android o ingresá el número.';
    on('stopScan',()=>stop());
    on('openScan',async()=>{
      stop();
      if(!video.isConnected||!sheet.open)return;
      let stream,timer,timeout,closed=false,observer;
      const interrupt=e=>{if(e.target.closest('[data-action]')&&e.target.closest('[data-action]').dataset.action!=='openScan')finish();};
      const finish=stop=()=>{
        stream?.getTracks().forEach(track=>track.stop());
        stream=null;
        if(closed)return;
        closed=true;
        clearTimeout(timer);clearTimeout(timeout);
        video.srcObject=null;panel.hidden=true;start.hidden=false;
        observer?.disconnect();
        sheet.removeEventListener('click',interrupt,true);
        document.removeEventListener('visibilitychange',visibility);
        window.removeEventListener('pagehide',finish);
        sheet.removeEventListener('close',finish);
      };
      const visibility=()=>{if(document.hidden)finish();};
      const current=()=>!closed&&video.isConnected&&sheet.open&&!document.hidden;
      sheet.addEventListener('click',interrupt,true);
      sheet.addEventListener('close',finish);
      document.addEventListener('visibilitychange',visibility);
      window.addEventListener('pagehide',finish);
      observer=new MutationObserver(()=>{if(!current())finish();});
      observer.observe(sheet,{childList:true});
      start.hidden=true;panel.hidden=false;status.textContent='Preparando cámara…';
      try{
        if(!window.isSecureContext||!navigator.mediaDevices?.getUserMedia){
          finish();status.textContent='Abrí el panel por HTTPS en un navegador con acceso a la cámara.';return;
        }
        const reader=await detector();
        if(!current())return finish();
        if(!reader){finish();status.textContent=unused;return;}
        stream=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:'environment'},width:{ideal:1280},height:{ideal:720}}});
        if(!current())return finish();
        video.srcObject=stream;await video.play();
        if(!current())return finish();
        status.textContent='Enfocá las barras de una sola caja.';
        timeout=setTimeout(()=>{finish();status.textContent='Cámara detenida. Probá con más luz o ingresá el número.';},45000);
        async function frame(){
          if(!current())return finish();
          try{
            const results=await reader.detect(video);
            if(!current())return finish();
            const raw=choose(results,lookup);
            if(raw){
              finish();start.textContent='Escanear otra caja';
              try{scan(raw);}catch(e){status.textContent=e.message;}
              return;
            }
            if(results.length)status.textContent=raw===null?'Hay varios productos. Enfocá un solo código.':'Buscá las barras del producto junto al número.';
            timer=setTimeout(frame,180);
          }catch{if(current())status.textContent='No se pudo leer la imagen. Probá de nuevo.';finish();}
        }
        timer=setTimeout(frame,100);
      }catch(e){
        if(current())status.textContent=e.name==='NotAllowedError'?'Permití la cámara en el navegador y volvé a intentar.':'No se pudo iniciar la cámara. Revisá si está en uso.';
        finish();
      }
    });
  }
  Taller.lector={
    choose,attach,stop:()=>stop(),
    html:()=>'<div class="fil-mobile"><button class="primary" id="scanStart" data-action="openScan">'+Taller.icon('camera')+' Usar cámara</button>'+
      '<div id="scanPreview" hidden><video id="scanVideo" muted playsinline></video>'+btn('Detener cámara','stopScan','secondary','close')+'</div></div>'
  };
})();