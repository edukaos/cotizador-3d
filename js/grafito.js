/* Estilo Grafito: marca claro/oscuro en <html data-modo>, agrega íconos y avatares
   a solapas, títulos, indicadores, pedidos y clientes. Solo presentación: no toca datos ni acciones. */
(function(){
  var root=document.documentElement;if(!root.hasAttribute('data-estilo'))return;
  var mq=window.matchMedia('(prefers-color-scheme: dark)');
  function modo(){var t=root.getAttribute('data-theme');root.setAttribute('data-modo',t==='dark'||t==='dim'||(!t&&mq.matches)?'oscuro':'claro');}
  modo();new MutationObserver(modo).observe(root,{attributes:true,attributeFilter:['data-theme']});
  if(mq.addEventListener)mq.addEventListener('change',modo);

  /* Íconos de trazo (estilo Lucide, licencia ISC) */
  var P={
    calc:'<rect x="4" y="2" width="16" height="20" rx="2"/><path d="M8 6h8M8 11h.01M12 11h.01M16 11h.01M8 15h.01M12 15h.01M16 15h.01M8 19h.01M12 19h.01M16 19h.01"/>',
    tag:'<path d="M12.6 2.6A2 2 0 0 0 11.2 2H4a2 2 0 0 0-2 2v7.2a2 2 0 0 0 .6 1.4l8.7 8.7a2.4 2.4 0 0 0 3.4 0l6.6-6.6a2.4 2.4 0 0 0 0-3.4z"/><circle cx="7.5" cy="7.5" r="1.5"/>',
    pkg:'<path d="M21 16V8a2 2 0 0 0-1-1.7l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.7l7 4a2 2 0 0 0 2 0l7-4a2 2 0 0 0 1-1.7z"/><path d="M3.3 7 12 12l8.7-5M12 22V12M7.5 4.2l9 5.2"/>',
    users:'<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8"/>',
    chart:'<path d="M3 3v18h18"/><path d="M7 16v-4M12 16V8M17 16v-7"/>',
    upload:'<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12"/>',
    cube:'<path d="M21 8 12 3 3 8v8l9 5 9-5z"/><path d="m3 8 9 5 9-5M12 13v8"/>',
    layers:'<path d="m12 2 10 5-10 5L2 7z"/><path d="m2 17 10 5 10-5M2 12l10 5 10-5"/>',
    cal:'<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
    wallet:'<path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1"/><path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"/>',
    clock:'<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
    alert:'<path d="m21.7 18-8-14a2 2 0 0 0-3.5 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.7-3"/><path d="M12 9v4M12 17h.01"/>',
    doc:'<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M16 13H8M16 17H8M10 9H8"/>',
    check:'<circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/>',
    truck:'<path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2M15 18H9M19 18h2a1 1 0 0 0 1-1v-3.7a1 1 0 0 0-.2-.6l-3.5-4.3a1 1 0 0 0-.8-.4H14"/><circle cx="17" cy="18" r="2"/><circle cx="7" cy="18" r="2"/>',
    xc:'<circle cx="12" cy="12" r="10"/><path d="m15 9-6 6M9 9l6 6"/>',
    flame:'<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.4-.5-2-1-3-1.1-2.1-.2-4 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.2.4-2.3 1-3.4.4 1.2 1.4 2.4 2.5 2.4"/>',
    phone:'<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z"/>',
    at:'<circle cx="12" cy="12" r="4"/><path d="M16 8v5a3 3 0 0 0 6 0v-1a10 10 0 1 0-4 8"/>',
    mail:'<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-10 6L2 7"/>',
    pin:'<path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 0 1 16 0"/><circle cx="12" cy="10" r="3"/>',
    note:'<path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
    trend:'<path d="m22 7-8.5 8.5-5-5L2 17"/><path d="M16 7h6v6"/>',
    coins:'<circle cx="12" cy="12" r="10"/><path d="M16 8h-6a2 2 0 1 0 0 4h4a2 2 0 1 1 0 4H8M12 18V6"/>',
    pct:'<path d="M19 5 5 19"/><circle cx="6.5" cy="6.5" r="2.5"/><circle cx="17.5" cy="17.5" r="2.5"/>',
    receipt:'<path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1z"/><path d="M16 8h-6a2 2 0 1 0 0 4h4a2 2 0 1 1 0 4H8"/>',
    plus:'<path d="M12 5v14M5 12h14"/>',
    eye:'<path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7S2 12 2 12"/><circle cx="12" cy="12" r="3"/>',
    chat:'<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22z"/>',
    link:'<path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/>',
    book:'<path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2zM22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>',
    refresh:'<path d="M3 12a9 9 0 0 1 15-6.7L21 8M21 3v5h-5M21 12a9 9 0 0 1-15 6.7L3 16M8 16H3v5"/>',
    back:'<path d="m15 18-6-6 6-6"/>',
    dl:'<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/>'
  };
  function ic(n,cls){var s=document.createElementNS('http://www.w3.org/2000/svg','svg');s.setAttribute('viewBox','0 0 24 24');s.setAttribute('aria-hidden','true');s.setAttribute('class','p-i'+(cls?' '+cls:''));
    s.setAttribute('fill','none');s.setAttribute('stroke','currentColor');s.setAttribute('stroke-width','2');s.setAttribute('stroke-linecap','round');s.setAttribute('stroke-linejoin','round');s.innerHTML=P[n];return s;}
  function tile(n,cls){var t=document.createElement('span');t.className='p-tile'+(cls?' '+cls:'');t.appendChild(ic(n));return t;}
  function once(node,key){if(!node||node.dataset['p'+key])return false;node.dataset['p'+key]='1';return true;}
  function lead(btn,n){if(!btn||btn.querySelector(':scope>.p-i'))return;if(btn.firstChild&&btn.firstChild.nodeType===3)btn.firstChild.nodeValue=btn.firstChild.nodeValue.replace(/^\s*\+\s*/,'');btn.insertBefore(ic(n),btn.firstChild);}
  function ini(name){var p=String(name||'').trim().split(/\s+/).filter(Boolean);return ((p[0]||'?')[0]+(p.length>1?p[p.length-1][0]:'')).toUpperCase();}
  function colorOf(node){var m=/client-color-\d/.exec(node.className||'');return m?m[0]:'';}
  function $(id){return document.getElementById(id);}

  var NAV={'nav-quote':'calc','nav-prices':'tag','nav-orders':'pkg','nav-clients':'users','nav-summary':'chart'};
  var TITLES={'files-title':'upload','piece-title':'cube','list-title':'tag','orders-title':'pkg','sum-title':'chart','clients-title':'users'};
  var STAT=[[/por cobrar/i,'wallet'],[/próximos/i,'cal'],[/atrasad/i,'alert'],[/cola/i,'clock'],[/presupuesto/i,'doc'],[/^ventas/i,'trend'],[/^ganancia por hora/i,'clock'],[/^ganancia/i,'coins'],
    [/costo/i,'layers'],[/comisi/i,'pct'],[/gastos/i,'receipt'],[/cobrado/i,'check'],[/pedidos/i,'pkg'],[/filamento/i,'cube']];
  var ST={'Presupuesto':'doc','Confirmado':'check','En producción':'flame','Listo':'pkg','Entregado':'truck','Cancelado':'xc'};

  /* Ventanas grandes (dialog.page) se ven como página entera: botón «Volver» arriba a la izquierda. */
  function pages(){
    document.querySelectorAll('dialog.page').forEach(function(d){
      var hd=d.querySelector('.dhd');if(!hd||hd.querySelector('.p-back'))return;
      var b=hd.querySelector('[data-close]');if(!b)return;
      b.className='btn p-back';b.textContent='';b.removeAttribute('aria-label');b.appendChild(ic('back'));b.appendChild(document.createTextNode('Volver'));
      hd.insertBefore(b,hd.firstChild);
    });
  }
  function decorate(){
    pages();
    Object.keys(NAV).forEach(function(id){var b=$(id);if(b&&!b.querySelector('.p-navi')){var w=document.createElement('span');w.className='p-navi';w.appendChild(ic(NAV[id]));b.insertBefore(w,b.firstChild);}});
    Object.keys(TITLES).forEach(function(id){var h=$(id);if(h&&!h.querySelector('.p-tile')){h.classList.add('p-title');h.insertBefore(tile(TITLES[id]),h.firstChild);}});
    lead($('newOrder'),'plus');lead($('newClient'),'plus');lead($('mkOrder'),'pkg');lead($('catBtn'),'book');lead($('repriceBtn'),'refresh');lead($('mCsv'),'dl');
    var drop=$('drop');if(drop&&once(drop,'ic')){var old=drop.querySelector('svg');if(old)old.style.display='none';drop.insertBefore(tile('upload','p-tile-lg'),drop.firstChild);}

    document.querySelectorAll('.stat').forEach(function(s){if(!once(s,'ic'))return;var l=s.querySelector('.hint');if(!l)return;var t=l.textContent.trim();
      for(var i=0;i<STAT.length;i++)if(STAT[i][0].test(t)){var x=tile(STAT[i][1],'p-stat-ic');s.insertBefore(x,s.firstChild);s.classList.add('p-has-ic');break;}});

    document.querySelectorAll('.ocard').forEach(function(card){
      if(!once(card,'deco'))return;
      var b=card.querySelector('.cl.client-identity');
      if(b){var a=document.createElement('span');a.className='p-av '+colorOf(b);a.setAttribute('aria-hidden','true');a.textContent=ini(b.textContent);b.parentNode.insertBefore(a,b);}
      var sel=card.querySelector('.top>.sel');
      if(sel){var w=document.createElement('span');w.className='p-st';sel.parentNode.insertBefore(w,sel);w.appendChild(ic(ST[card.dataset.status]||'doc'));w.appendChild(sel);}
      var due=card.querySelector('.due');if(due)due.insertBefore(ic(due.classList.contains('late')?'alert':'cal'),due.firstChild);
      card.querySelectorAll('ul>li>.pn').forEach(function(pn){if(!pn.querySelector('img')){var t=document.createElement('span');t.className='p-thumb';t.appendChild(ic('cube'));pn.insertBefore(t,pn.firstChild);}});
      var money=card.querySelector('.money');if(money){var pct=parseInt(getComputedStyle(card).getPropertyValue('--pago'))||0;var cap=document.createElement('div');cap.className='p-paid';
        cap.textContent=pct>=100?'Pagado completo':pct>0?'Cobrado el '+pct+' %':'Sin pagos todavía';if(pct>=100)cap.classList.add('ok');money.parentNode.insertBefore(cap,money);}
      card.querySelectorAll('.acts .l .btn').forEach(function(x){if(/Mensaje/.test(x.textContent)){var o=x.querySelector('svg');if(o){o.replaceWith(ic('chat'));}}});
    });

    document.querySelectorAll('#cList .crow').forEach(function(row){
      if(!once(row,'deco'))return;
      var n=row.querySelector('.cn.client-identity');
      if(n){var h=document.createElement('div');h.className='p-head';var a=document.createElement('span');a.className='p-av '+colorOf(n);a.setAttribute('aria-hidden','true');a.textContent=ini(n.textContent);n.parentNode.insertBefore(h,n);h.appendChild(a);h.appendChild(n);}
      var cms=row.querySelectorAll('.cm');
      if(cms[0]){var raw=cms[0].textContent.split('\n'),parts=raw[0]==='Sin datos de contacto'?[]:raw[0].split(' · '),box=document.createElement('div');box.className='p-contact';
        parts.forEach(function(p){var k=/^WhatsApp /.test(p)?'phone':/@.+\./.test(p)?'mail':/^@/.test(p)?'at':'pin';var r=document.createElement('div');r.appendChild(ic(k));r.appendChild(document.createTextNode(p.replace(/^WhatsApp /,'')));box.appendChild(r);});
        if(raw[1]){var r2=document.createElement('div');r2.appendChild(ic('note'));r2.appendChild(document.createTextNode(raw.slice(1).join(' ')));box.appendChild(r2);}
        if(!parts.length&&!raw[1]){var r3=document.createElement('div');r3.className='p-none';r3.textContent='Sin datos de contacto';box.appendChild(r3);}
        cms[0].replaceWith(box);}
      if(cms[1]){cms[1].classList.add('p-orders');cms[1].insertBefore(ic('pkg'),cms[1].firstChild);}
      var bal=row.querySelector('.client-balance');if(bal)bal.insertBefore(ic(bal.classList.contains('has-balance')?'wallet':'check'),bal.firstChild);
      row.querySelectorAll('.ca .btn').forEach(function(x){if(/Ver pedidos/.test(x.textContent))lead(x,'eye');else if(/WhatsApp/.test(x.textContent))lead(x,'chat');else if(/^Link/.test(x.textContent))lead(x,'link');});
    });
  }
  var queued=false;function soon(){if(queued)return;queued=true;requestAnimationFrame(function(){queued=false;decorate();});}
  function start(){decorate();new MutationObserver(soon).observe(document.body,{childList:true,subtree:true});}
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
})();
