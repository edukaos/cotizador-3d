'use strict';
window.CamaraGranja = (() => {
  let current = null;

  function stop() {
    if (!current) return;
    current.abort();
    current = null;
  }

  async function stream(canvas, id, signal, connected) {
    const response = await fetch('/api/camara/'+encodeURIComponent(id), {
      headers:{'X-Quiron-Camera':'view'},signal,cache:'no-store'
    });
    if (response.status===409) throw Error('Ya hay otra cámara abierta.');
    if (!response.ok) throw Error('Cámara sin señal.');
    const context=canvas.getContext('2d');
    const reader=response.body.getReader();
    let chunk=new Uint8Array(0);
    async function read(length){
      const result=new Uint8Array(length);
      let offset=0;
      while(offset<length){
        if(!chunk.length){
          const {done,value}=await reader.read();
          if(done)throw Error('Se cortó la señal.');
          chunk=value;
        }
        const size=Math.min(length-offset,chunk.length);
        result.set(chunk.subarray(0,size),offset);
        offset+=size;
        chunk=chunk.subarray(size);
      }
      return result;
    }
    while(!signal.aborted){
      const length=new DataView((await read(4)).buffer).getUint32(0);
      if(!length||length>4194304)throw Error('Imagen inválida.');
      const bytes=await read(length);
      const frame=await createImageBitmap(new Blob([bytes],{type:'image/jpeg'}));
      try{
        if(signal.aborted)return;
        if(canvas.width!==frame.width||canvas.height!==frame.height){
          canvas.width=frame.width;canvas.height=frame.height;
        }
        context.drawImage(frame,0,0);
        connected();
      }finally{frame.close();}
    }
  }

  function simulation(canvas,m,signal){
    const ctx=canvas.getContext('2d');
    const moving=m.state==='run'||m.state==='Imprimiendo';
    const empty=m.state==='ready'||m.state==='Libre';
    const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
    canvas.width=800;canvas.height=450;
    function rect(x,y,w,h,color,r=0){
      ctx.fillStyle=color;ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fill();
    }
    function line(x,y,a,b,color,width=1){
      ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(a,b);ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();
    }
    function frame(){
      const t=moving&&!reduced?performance.now()/830:0;
      const bg=ctx.createLinearGradient(0,0,0,450);
      bg.addColorStop(0,'#11151d');bg.addColorStop(1,'#3a4049');rect(0,0,800,450,bg);
      for(const x of [62,708]){
        rect(x,0,30,405,'#090e15');rect(x+5,0,6,405,'#69717a');rect(x+14,0,6,405,'#2a323d');
      }
      rect(105,35,590,220,'#171c25',16);
      for(let x=0;x<13;x++)line(162+x*40,261,-56+x*76,455,'#535963',1.4);
      for(let y=0;y<9;y++)line(0,261+y*16+y*y,800,261+y*16+y*y,'#535963',1.4);
      ctx.fillStyle='#0e101766';ctx.beginPath();ctx.ellipse(410,339,180,30,0,0,Math.PI*2);ctx.fill();
      const shade=ctx.createLinearGradient(266,0,533,0);
      shade.addColorStop(0,'#242034');shade.addColorStop(.18,m.color||'#ab91ff');shade.addColorStop(.75,m.color||'#ab91ff');shade.addColorStop(1,'#2c2730');
      const h=Math.round(40+(m.progress||40)*.92);
      if(!empty){
        for(let i=0;i<h;i+=2){
          const w=115+8*Math.sin(i*.075);
          ctx.beginPath();ctx.ellipse(400,327-i,w,25,0,0,Math.PI*2);ctx.fillStyle=shade;ctx.fill();ctx.strokeStyle='#050c1726';ctx.stroke();
        }
        ctx.fillStyle='#151920';ctx.beginPath();ctx.ellipse(400,327-h,94,17,0,0,Math.PI*2);ctx.fill();
      }
      const x=empty?620:400+103*Math.sin(t*1.6),y=empty?135:327-h+20*Math.cos(t*1.6);
      rect(0,y-124,800,28,'#10141b');rect(0,y-121,800,5,'#76808d');
      rect(x-6,y-20,12,20,'#e0ad68');rect(x-25,y-40,50,30,'#464750',5);
      rect(x-65,y-160,130,136,'#b3b9c3',12);rect(x-58,y-154,116,122,'#262c35',9);
      for(let j=0;j<8;j++)rect(x-41,y-125+j*9,82,4,'#0c1015',2);
      rect(x-10,y-46,20,4,'#81edbe',2);
    }
    frame();
    if(moving&&!reduced){
      const timer=setInterval(frame,60);
      signal.addEventListener('abort',()=>clearInterval(timer),{once:true});
    }
  }

  function mount(host,m,demo){
    stop();
    const box=document.createElement('section');
    box.className='camera-box';
    box.innerHTML=`
      <div class="camera-head"><strong>Cámara</strong><span role="status"></span><button type="button"></button></div>
      <div class="camera-frame">
        <canvas aria-label="Imagen de la impresora"></canvas>
        <div class="camera-off" role="status" hidden>
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round">
            <path d="M3 3l18 18M9 5h5a2 2 0 0 1 2 2v3l6-3v10l-4-2M15 19H4a2 2 0 0 1-2-2V7a2 2 0 0 1 1-1.7"/>
          </svg>
          <strong></strong>
        </div>
      </div>`;
    host.append(box);
    const canvas=box.querySelector('canvas'),status=box.querySelector('span'),button=box.querySelector('button');
    const placeholder=box.querySelector('.camera-off');
    function showPlaceholder(message){
      canvas.hidden=true;
      canvas.width=1;
      status.textContent='';
      placeholder.querySelector('strong').textContent=message;
      placeholder.hidden=false;
    }
    const unavailable=m.online===false||m.state==='off'||(!demo&&!m.camera);
    if(unavailable){
      button.hidden=true;
      showPlaceholder(m.online===false||m.state==='off'?'Máquina sin conexión':m.remote?'Cámara disponible solo en el servidor':'Sin cámara configurada');
      return;
    }
    function start(){
      stop();
      const controller=new AbortController();
      current=controller;
      const signal=controller.signal;
      const dialog=host.closest('dialog');
      const end=()=>{if(current===controller)stop();};
      const observer=new MutationObserver(()=>{if(!box.isConnected)end();});
      observer.observe(document.body,{childList:true,subtree:true});
      if(dialog)dialog.addEventListener('close',end,{signal});
      window.addEventListener('pagehide',end,{signal});
      document.addEventListener('visibilitychange',()=>{if(document.hidden)end();},{signal});
      button.textContent='Cerrar cámara';
      button.onclick=end;
      placeholder.hidden=true;
      canvas.hidden=false;
      status.textContent=demo?'Simulación':'Conectando…';
      signal.addEventListener('abort',()=>{
        observer.disconnect();
        showPlaceholder('Cámara apagada');
        button.textContent='Abrir cámara';
        button.onclick=start;
      },{once:true});
      if(demo){simulation(canvas,m,signal);return;}
      stream(canvas,m.id,signal,()=>{
        if(status.textContent!=='En vivo')status.textContent='En vivo';
      }).catch(error=>{
        if(signal.aborted)return;
        end();
        showPlaceholder(error.message==='Ya hay otra cámara abierta.'?error.message:'Sin señal');
        button.textContent='Reintentar';
      });
    }
    start();
  }
  return {mount,stop};
})();
