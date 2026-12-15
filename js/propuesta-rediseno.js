/* PROPUESTA DE REDISEÑO (solo vista previa). Solo actúa si <html data-estilo> está puesto
   (lo pone el script del <head> con ?estilo=grafito|pizarra|cuaderno). No toca datos. */
(function(){
  var root=document.documentElement;if(!root.hasAttribute('data-estilo'))return;
  var mq=window.matchMedia('(prefers-color-scheme: dark)');
  function modo(){var t=root.getAttribute('data-theme');root.setAttribute('data-modo',t==='dark'||t==='dim'||(!t&&mq.matches)?'oscuro':'claro');}
  modo();new MutationObserver(modo).observe(root,{attributes:true,attributeFilter:['data-theme']});
  if(mq.addEventListener)mq.addEventListener('change',modo);

  function ini(name){var p=String(name||'').trim().split(/\s+/).filter(Boolean);return ((p[0]||'?')[0]+(p.length>1?p[p.length-1][0]:'')).toUpperCase();}
  function colorOf(node){var m=/client-color-\d/.exec(node.className||'');return m?m[0]:'';}
  function decorate(){
    document.querySelectorAll('.ocard .cl.client-identity').forEach(function(b){
      if(b.previousElementSibling&&b.previousElementSibling.classList.contains('p-av'))return;
      var a=document.createElement('span');a.className='p-av '+colorOf(b);a.setAttribute('aria-hidden','true');a.textContent=ini(b.textContent);b.parentNode.insertBefore(a,b);
    });
    document.querySelectorAll('#cList .crow .cn.client-identity').forEach(function(n){
      if(n.parentNode.classList.contains('p-head'))return;
      var h=document.createElement('div');h.className='p-head';var a=document.createElement('span');a.className='p-av '+colorOf(n);a.setAttribute('aria-hidden','true');a.textContent=ini(n.textContent);
      n.parentNode.insertBefore(h,n);h.appendChild(a);h.appendChild(n);
    });
  }
  function start(){
    decorate();new MutationObserver(decorate).observe(document.body,{childList:true,subtree:true});
    var box=document.createElement('div');box.className='p-pick';
    var s=document.createElement('select');s.setAttribute('aria-label','Propuesta de estilo');
    [['grafito','Grafito'],['pizarra','Pizarra'],['cuaderno','Cuaderno'],['actual','Estilo actual']].forEach(function(o){var op=document.createElement('option');op.value=o[0];op.textContent=o[1];s.appendChild(op);});
    s.value=root.getAttribute('data-estilo');
    s.onchange=function(){var u=new URL(location.href);u.searchParams.set('estilo',s.value);location.href=u.toString();};
    box.appendChild(document.createTextNode('Propuesta:'));box.appendChild(s);document.body.appendChild(box);
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
})();
