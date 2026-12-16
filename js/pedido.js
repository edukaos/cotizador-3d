/* Página de seguimiento para el cliente (pedido.html). Va en un archivo aparte para que la regla de seguridad (CSP) no permita código suelto en la página. */
(function(){
'use strict';
var STEPS=['Confirmado','En producción','Listo','Entregado'],SC=['#E5484D','#F28C28','#F5C451','#30A46C'];
var app=document.getElementById('app'),data=null,timer=null,busy=false;
function q(){var h=location.hash.replace(/^#/,''),o={};h.split('&').forEach(function(kv){var i=kv.indexOf('=');if(i>0)o[kv.slice(0,i)]=decodeURIComponent(kv.slice(i+1));});return o;}
var P=q();
// Solo se acepta un script de Google (el id o la URL /exec). Cualquier otro servidor se ignora.
var GAS_RE=/^https:\/\/script\.google\.com\/(?:a\/macros\/[A-Za-z0-9.-]+|macros)\/s\/[A-Za-z0-9_-]+\/exec$/;
var URLS=!P.s?'':/^[A-Za-z0-9_-]{20,120}$/.test(P.s)?'https://script.google.com/macros/s/'+P.s+'/exec':GAS_RE.test(P.s)?P.s:'';
var TOKEN_OK=/^[A-Za-z0-9_-]{20,64}$/.test(P.c||'');
// Página guardada en la cuenta de Google del taller (Firebase). Si no está, se usa el script de Google del link.
var FB=window.COTIZADOR_FIREBASE_CONFIG||{},FS=FB.projectId&&FB.apiKey&&/^[a-z0-9-]+$/.test(FB.projectId)?'https://firestore.googleapis.com/v1/projects/'+FB.projectId+'/databases/(default)/documents/tracking/'+encodeURIComponent(P.c||''):'';
var mode='';   // 'cuenta' o 'script', según de dónde se cargó
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function money(n){return '$ '+Math.round(Number(n)||0).toLocaleString('es-AR');}
function pd(s){var m=/^(\d{4})-(\d{2})-(\d{2})/.exec(s||'');return m?new Date(+m[1],+m[2]-1,+m[3]):null;}
function fdate(s,long){var d=pd(s);if(!d)return '';return d.toLocaleDateString('es-AR',long?{weekday:'long',day:'numeric',month:'long'}:{weekday:'short',day:'numeric',month:'short'}).replace(/\./g,'');}
function tot(o){var it=Math.round(o.items.reduce(function(a,i){return a+i.line;},0)),paid=o.payments.reduce(function(a,p){return a+p.amount;},0),t=it+o.shipping;return {total:t,paid:paid,saldo:Math.max(0,t-paid),rounding:it-o.items.reduce(function(n,i){return n+Math.round(i.line);},0)};}
/* Todo lo que llega del servidor se pasa a números o textos antes de mostrarlo. */
function N(v){var n=Number(v);return isFinite(n)?n:0;}
function S(v){return v==null?'':String(v);}
function clean(r){
  var th={};if(r.thumbs&&typeof r.thumbs==='object')Object.keys(r.thumbs).forEach(function(k){var v=safeImg(S(r.thumbs[k]));if(v)th[k]=v;});
  return {client:S(r.client),biz:S(r.biz),logo:safeImg(S(r.logo)),contact:S(r.contact),payInfo:S(r.payInfo),notify:!!r.notify,at:S(r.at),thumbs:th,
    notices:(Array.isArray(r.notices)?r.notices:[]).map(function(n){return {amount:N(n.amount),date:S(n.date),note:S(n.note),status:n.status==='pendiente'?'pendiente':'rechazado'};}),
    orders:r.orders.map(function(o){return {id:S(o.id),status:S(o.status)||'Presupuesto',due:S(o.due),created:S(o.created),delivered:S(o.delivered),shipping:N(o.shipping),
      items:(Array.isArray(o.items)?o.items:[]).map(function(i){return {name:S(i.name),qty:Math.max(1,Math.round(N(i.qty))),unit:N(i.unit),disc:N(i.disc),line:N(i.line),img:S(i.img)};}),
      payments:(Array.isArray(o.payments)?o.payments:[]).map(function(p){return {date:S(p.date),amount:N(p.amount),note:S(p.note),group:S(p.group)};})};})};
}
function msg(t,s){app.innerHTML='<div class="msg"><b>'+esc(t)+'</b><span class="mut">'+esc(s)+'</span></div>';}
function safeImg(s){return /^data:image\/(png|jpe?g|webp|gif);base64,[A-Za-z0-9+\/=]+$/.test(s)?s:'';}
function card(o){
  var t=tot(o),k=STEPS.indexOf(o.status),pres=o.status==='Presupuesto';
  var head='<div class="oh"><b>'+esc(pres?'Presupuesto':o.status)+(pres?'<span class="tag">Falta confirmar</span>':'')+'</b><span>'+
    (o.status==='Entregado'?(o.delivered||o.due?'Entregado '+esc(fdate(o.delivered||o.due)):''):(o.due?'Entrega '+esc(fdate(o.due)):''))+'</span></div>';
  var items=o.items.map(function(i){var src=i.img&&data.thumbs?safeImg(data.thumbs[i.img]||''):'';
    return '<div class="it">'+(src?'<img class="th" alt="" src="'+src+'">':'<span class="th" aria-hidden="true"></span>')+
      '<span>'+esc(i.qty)+'× '+esc(i.name)+'<small>'+money(i.unit)+' c/u'+(i.disc?' · −'+esc(i.disc)+'%':'')+'</small></span><span class="m">'+money(i.line)+'</span></div>';}).join('');
  var trk=pres?'':'<div class="trk" aria-label="Etapa: '+esc(o.status)+'">'+STEPS.map(function(s,j){return '<div style="--c:'+SC[j]+'" class="'+(j<k?'on':j===k?(j===1?'on now':'on'):'')+'">'+s+'</div>';}).join('')+'</div>';
  var foot='<div class="ot"><span class="mut">'+(t.rounding?'Redondeo '+money(t.rounding)+' · ':'')+(o.shipping?'Envío '+money(o.shipping)+' · ':'')+(t.saldo?(t.paid?'Pagaste '+money(t.paid):'Sin pagos todavía'):'<span class="paid">Pagado</span>')+'</span><span>Total <b>'+money(t.total)+'</b></span></div>';
  return '<div class="ord">'+head+items+trk+foot+'</div>';
}
function render(){
  var d=data,os=d.orders.slice();
  document.getElementById('biz').textContent=d.biz||'Tus pedidos';
  var bi=document.querySelector('.brand i');if(bi&&d.logo){var li=document.createElement('img');li.className='blogo';li.alt='';li.src=d.logo;bi.replaceWith(li);}
  var fn=String(d.client||'').trim().split(/\s+/)[0]||'';document.getElementById('hi').textContent=fn?'Hola, '+fn:'Hola';
  document.getElementById('sub').textContent='Tus pedidos de impresión 3D';
  document.title='Tus pedidos'+(d.biz?' · '+d.biz:'');
  if(!os.length){msg('Todavía no hay pedidos','Cuando '+(d.biz||'el taller')+' cargue tu pedido, lo vas a ver acá.');return;}
  var conf=os.filter(function(o){return o.status!=='Presupuesto';});
  var total=0,paid=0;conf.forEach(function(o){var t=tot(o);total+=t.total;paid+=t.paid;});
  var left=Math.max(0,total-paid),pct=total?Math.min(100,Math.round(paid/total*100)):0;
  var act=os.filter(function(o){return o.status!=='Entregado';}).sort(function(a,b){return (a.due||'9999').localeCompare(b.due||'9999');});
  var done=os.filter(function(o){return o.status==='Entregado';}).sort(function(a,b){return (b.delivered||b.due||'').localeCompare(a.delivered||a.due||'');});
  var h='';
  if(total)h+='<div class="due">'+(left?'<div class="row"><small>Te falta pagar</small><small>de '+money(total)+'</small></div><div class="big">'+money(left)+'</div>':
    '<div class="row"><small>Está todo pagado</small><small>'+money(total)+'</small></div><div class="big paid">¡Gracias!</div>')+
    '<div class="bar"><b style="width:'+pct+'%"></b></div><small>Pagaste '+money(paid)+' · '+pct+'%</small>'+
    (left&&d.notify?'<button type="button" class="btnp" id="tell">Avisar un pago</button>':'')+'</div>';
  var pres=os.filter(function(o){return o.status==='Presupuesto';});
  if(pres.length)h+='<div class="due"><small>'+(pres.length===1?'Presupuesto para confirmar':pres.length+' presupuestos para confirmar')+'</small><div class="big">'+money(pres.reduce(function(a,o){return a+tot(o).total;},0))+'</div></div>';
  var nts=(d.notices||[]);
  if(nts.length)h+='<h2>Pagos que avisaste</h2><div class="pays">'+nts.map(function(n){return '<div class="pay"><span>'+esc(fdate(n.date,true)||'Pago')+(n.note?'<small class="mut">'+esc(n.note)+'</small>':'')+
    '<br><span class="chip '+(n.status==='pendiente'?'wait">Esperando confirmación':'no">No se pudo confirmar. Escribinos.')+'</span></span><b>'+money(n.amount)+'</b></div>';}).join('')+'</div>';
  if(act.length)h+='<h2>'+(done.length?'En curso':'Tus pedidos')+'</h2>'+act.map(card).join('');
  if(done.length){var dh=done.map(card).join('');h+=act.length?'<details class="old"><summary>Entregados ('+done.length+')</summary>'+dh+'</details>':'<h2>Entregados</h2>'+dh;}
  var pays={},list=[];
  os.forEach(function(o){o.payments.forEach(function(p,i){var key=p.group||(o.id+':'+i),e=pays[key];if(!e){e=pays[key]={date:p.date,note:p.note,amount:0};list.push(e);}e.amount+=p.amount;});});
  list.sort(function(a,b){return (b.date||'').localeCompare(a.date||'');});
  if(list.length)h+='<h2>Tus pagos</h2><div class="pays">'+list.map(function(p){return '<div class="pay"><span>'+esc(fdate(p.date,true)||'Pago')+(p.note?'<small class="mut">'+esc(p.note)+'</small>':'')+'</span><b>'+money(p.amount)+'</b></div>';}).join('')+'</div>';
  if(left&&d.payInfo)h+='<div class="how">Para pagar<b id="pi">'+esc(d.payInfo)+'</b><button type="button" id="cp">Copiar</button></div>';
  var at=new Date(d.at||Date.now());
  h+='<p class="foot">Actualizado a las '+at.toLocaleTimeString('es-AR',{hour:'2-digit',minute:'2-digit'})+(d.contact?'<br>Consultas: '+esc(d.contact):'')+'</p>';
  var open=app.querySelector('details.old');open=open&&open.open;
  app.innerHTML=h;
  if(open){var dd=app.querySelector('details.old');if(dd)dd.open=true;}
  var tb=document.getElementById('tell');if(tb)tb.onclick=function(){openTell(left);};
  var cp=document.getElementById('cp');
  if(cp)cp.onclick=function(){var s=d.payInfo;var ok=function(){cp.textContent='Copiado';setTimeout(function(){cp.textContent='Copiar';},1800);};
    var sel=function(){var r=document.createRange();r.selectNodeContents(document.getElementById('pi'));var w=getSelection();w.removeAllRanges();w.addRange(r);cp.textContent='Copialo a mano';setTimeout(function(){cp.textContent='Copiar';},2500);};
    if(navigator.clipboard)navigator.clipboard.writeText(s).then(ok,sel);else sel();};
}
// --- avisar un pago ---
var dlg=document.getElementById('pd');
function openTell(left){
  var b=dlg.querySelector('.dl');
  b.innerHTML='<h3>Avisar un pago</h3><small>La fecha de hoy se carga sola. '+esc(data.biz||'El taller')+' lo revisa y, cuando lo confirma, se descuenta de tu saldo.</small>'+
    '<label for="pa">¿Cuánto pagaste?</label><input id="pa" type="number" inputmode="decimal" min="1" step="any" placeholder="'+Math.round(left)+'">'+
    '<label for="pf">Comprobante (foto o PDF)</label><input id="pf" type="file" accept="image/*,application/pdf">'+
    '<label for="pn">Nota (opcional)</label><input id="pn" type="text" maxlength="200" placeholder="N.º de operación, medio de pago…">'+
    '<p class="err" id="pe" hidden></p><div class="acts"><button type="button" class="btn2" id="px">Cancelar</button><button type="button" class="btnp" id="ps">Enviar aviso</button></div>';
  document.getElementById('px').onclick=function(){dlg.close();};
  document.getElementById('ps').onclick=send;
  dlg.showModal();
}
function err(t){var e=document.getElementById('pe');e.textContent=t;e.hidden=false;}
function shrink(file,max,quality){
  max=max||1800;quality=quality||0.85;
  return new Promise(function(res){
    if(!/^image\/(jpeg|png|webp)$/.test(file.type)){res(file);return;}
    var u=URL.createObjectURL(file),im=new Image();
    im.onload=function(){var k=Math.min(1,max/Math.max(im.width,im.height)),c=document.createElement('canvas');c.width=Math.round(im.width*k);c.height=Math.round(im.height*k);
      c.getContext('2d').drawImage(im,0,0,c.width,c.height);URL.revokeObjectURL(u);
      c.toBlob(function(b){res(b&&b.size<file.size?new File([b],'comprobante.jpg',{type:'image/jpeg'}):file);},'image/jpeg',quality);};
    im.onerror=function(){URL.revokeObjectURL(u);res(file);};im.src=u;});
}
function b64(blob){return new Promise(function(res,rej){var r=new FileReader();r.onload=function(){res(String(r.result).split(',')[1]||'');};r.onerror=rej;r.readAsDataURL(blob);});}
async function send(){
  var a=Math.round(Number(document.getElementById('pa').value)||0),f=document.getElementById('pf').files[0],n=document.getElementById('pn').value.trim(),bt=document.getElementById('ps');
  if(a<=0){err('Poné el monto que pagaste.');return;}
  if(!f){err('Adjuntá el comprobante.');return;}
  if(!/^image\/|^application\/pdf$/.test(f.type)){err('El comprobante tiene que ser una foto o un PDF.');return;}
  bt.disabled=true;bt.textContent='Enviando…';
  try{
    var g=await shrink(f);
    if(mode==='cuenta'){
      if(/^image\//.test(g.type)&&g.size>520000)g=await shrink(f,1300,0.7);
      if(g.size>520000){err(/pdf/.test(g.type)?'El PDF es muy pesado. Mandá una captura de pantalla del comprobante.':'La foto es muy pesada. Probá con una captura de pantalla.');bt.disabled=false;bt.textContent='Enviar aviso';return;}
      var now=new Date(),day=now.getFullYear()+'-'+String(now.getMonth()+1).padStart(2,'0')+'-'+String(now.getDate()).padStart(2,'0');
      var resp=await fetch(FS+'/notices?key='+encodeURIComponent(FB.apiKey),{method:'POST',credentials:'omit',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({fields:{amount:{integerValue:String(a)},note:{stringValue:n.slice(0,200)},date:{stringValue:day},at:{stringValue:now.toISOString()},status:{stringValue:'pendiente'},mime:{stringValue:g.type},receipt:{stringValue:'data:'+g.type+';base64,'+await b64(g)}}})});
      var rr=resp.ok?{ok:true}:{ok:false,error:resp.status===403||resp.status===404?'link':''};return sent(rr);
    }
    if(g.size>5*1024*1024){err('El comprobante pesa más de 5 MB. Probá con una captura de pantalla.');bt.disabled=false;bt.textContent='Enviar aviso';return;}
    var r=await fetch(URLS,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},credentials:'omit',
      body:JSON.stringify({action:'informPayment',t:P.c,amount:a,note:n,mime:g.type,b64:await b64(g)})}).then(function(x){return x.json();});
    return sent(r);
  }catch(e){err('No se pudo enviar. Revisá tu conexión.');bt.disabled=false;bt.textContent='Enviar aviso';}
}
function sent(r){
  var bt=document.getElementById('ps');
  {
    if(!r||!r.ok){var m={muchos:'Ya tenés 3 avisos esperando confirmación. Esperá a que los revisen.',grande:'El comprobante es muy pesado.',archivo:'El comprobante tiene que ser una foto o un PDF.',link:'Este link ya no funciona.',monto:'Revisá el monto.'};
      err(m[r&&r.error]||'No se pudo enviar. Probá de nuevo en un rato.');bt.disabled=false;bt.textContent='Enviar aviso';return;}
    dlg.querySelector('.dl').innerHTML='<div class="okk"><b>¡Listo, gracias!</b><span class="mut">Le avisamos a '+esc(data.biz||'el taller')+'. Vas a ver el pago en tu saldo cuando lo confirme.</span></div><div class="acts"><button type="button" class="btnp" id="pk">Cerrar</button></div>';
    document.getElementById('pk').onclick=function(){dlg.close();};
    load();
  }
}
function show(r,light){
  var old=data&&data.thumbs;data=clean(r);
  if(light&&old)Object.keys(old).forEach(function(k){if(!data.thumbs[k])data.thumbs[k]=old[k];});
  data.needImgs=data.orders.some(function(o){return o.items.some(function(i){return i.img&&!data.thumbs[i.img];});});
  render();
}
function load(){
  if(busy||!TOKEN_OK)return;
  if(mode!=='script'&&FS){busy=true;
    fetch(FS+'?key='+encodeURIComponent(FB.apiKey),{cache:'no-store',credentials:'omit'}).then(function(r){return r.status===200?r.json():{missing:r.status};}).then(function(doc){
      busy=false;var r=null;try{r=doc&&doc.fields&&doc.fields.data?JSON.parse(doc.fields.data.stringValue):null;}catch(e){}
      if(r&&r.ok&&Array.isArray(r.orders)){mode='cuenta';show(r,false);return;}
      if(mode==='cuenta'&&doc&&doc.missing===404){data=null;msg('Este link ya no funciona','Pedile a quien te lo mandó un link nuevo.');return;}
      if(!mode&&URLS){mode='script';load();return;}
      if(!data)msg(doc&&doc.missing===404||doc&&doc.missing===403?'Este link ya no funciona':'No pudimos cargar tus pedidos',doc&&(doc.missing===404||doc.missing===403)?'Pedile a quien te lo mandó un link nuevo.':'Probá de nuevo en un rato.');
    }).catch(function(){busy=false;if(!mode&&URLS){mode='script';load();return;}if(!data)msg('No pudimos cargar tus pedidos','Revisá tu conexión y volvé a abrir el link.');});
    return;}
  if(!URLS)return;busy=true;
  var light=!!(data&&!data.needImgs);   // las imágenes se piden la primera vez (o cuando aparece una nueva)
  fetch(URLS+'?t='+encodeURIComponent(P.c)+(light?'&ni=1':''),{cache:'no-store',credentials:'omit'}).then(function(r){return r.json();}).then(function(r){
    busy=false;
    if(r&&r.ok&&Array.isArray(r.orders)){show(r,light);return;}
    if(r&&r.error==='link'){data=null;msg('Este link ya no funciona','Pedile a quien te lo mandó un link nuevo.');return;}
    if(!data)msg('No pudimos cargar tus pedidos','Probá de nuevo en un rato.');
  }).catch(function(){busy=false;if(!data)msg('No pudimos cargar tus pedidos','Revisá tu conexión y volvé a abrir el link.');});
}
if((!URLS&&!FS)||!TOKEN_OK)msg('Link incompleto','Abrí el link completo que te mandaron.');
else{load();timer=setInterval(function(){if(!document.hidden)load();},180000);
  document.addEventListener('visibilitychange',function(){if(!document.hidden)load();});}
})();
