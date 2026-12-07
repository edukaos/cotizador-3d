/* PROPUESTA (no aprobada): ?estilo=niebla|taller|aurora activa un estilo y muestra un selector para comparar.
   ?estilo=actual lo quita. Sin parámetro ni elección guardada no hace nada. */
(function(){
  var KEY='quiron-cotizador-3d-estilo',OPTS=['actual','niebla','taller','aurora'],NAMES={actual:'Actual',niebla:'Niebla',taller:'Taller',aurora:'Aurora'};
  var el=document.documentElement,q=null,saved=null;
  try{q=new URLSearchParams(location.search).get('estilo');saved=localStorage.getItem(KEY);}catch(e){}
  if(q&&OPTS.indexOf(q)<0)q=null;
  if(!q&&!saved)return;
  function apply(v){if(v&&v!=='actual')el.setAttribute('data-estilo',v);else el.removeAttribute('data-estilo');try{localStorage.setItem(KEY,v);}catch(e){}}
  apply(q||saved);
  document.addEventListener('DOMContentLoaded',function(){
    var bar=document.createElement('div');bar.className='estilo-picker';bar.setAttribute('role','group');bar.setAttribute('aria-label','Probar estilo');
    bar.innerHTML='<span>Estilo:</span>';
    OPTS.forEach(function(v){var b=document.createElement('button');b.type='button';b.textContent=NAMES[v];b.dataset.v=v;bar.appendChild(b);
      b.onclick=function(){apply(v);sync();};});
    function sync(){var cur=el.getAttribute('data-estilo')||'actual';bar.querySelectorAll('button').forEach(function(b){b.setAttribute('aria-pressed',String(b.dataset.v===cur));});}
    sync();document.body.appendChild(bar);el.classList.add('con-selector-estilo');
  });
})();
