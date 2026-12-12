(() => {
  const {add,on,btn,title,row,field,modal,$,cash}=Taller;
  const group='Estudio de laminado';
  const profile=()=>field('Impresora',['P1S · 0,4 mm','A1 · 0,4 mm','X1 Carbon · 0,6 mm'],'printer')+field('Altura de capa',['0,20 mm','0,16 mm','0,28 mm'],'layer');
  const sample=()=>'<div class="panel"><p>Vista de pieza · Soporte angular</p><div class="bed"><div class="object"></div></div><label class="field">Capa <output id="layerNo">75 de 120</output><input aria-label="Capa" type="range" id="slider" value="75" min="1" max="120"></label></div>';
  document.addEventListener('input',e=>{if(e.target.id==='slider'){
    $('#layerNo').textContent=e.target.value+' de 120';$('.object').style.setProperty('--height',(e.target.value/120*100)+'%');
  }});
  add('estudio','Estudio 3D','stack',group,()=>title('Estudio 3D','Previsualización esquemática · 120 capas',btn('Preparar mi pieza','go:biblioteca','primary','box'))+
    '<div class="columns">'+sample()+'<div class="panel"><h2>Preparación</h2>'+field('Motor',['Bambu Studio','OrcaSlicer'],'engine')+profile()+btn('Ver estimación de ejemplo','slice','primary')+'</div></div>','Explorá las capas y el perfil de una pieza de ejemplo.');
  add('nube','Laminado en servidor','sync',group,()=>title('Laminado en servidor','Cola de procesamiento de ejemplo')+'<div class="panel">'+row('check','Soporte angular','Preparado · 24 g · 58 min',btn('Ver pieza','go:estudio'),'mint')+row('stack','Carcasa de sensor','Pendiente de elegir perfil',btn('Configurar','go:bambu'))+'</div>','Seguí la preparación previa a la impresión.');
  for(const [id,name] of [['orca','OrcaSlicer'],['bambu','Bambu Studio']]){
    add(id,name,'gear',group,()=>title(name,'Selección de perfil en la demo')+'<div class="panel">'+profile()+field('Proceso',['Estándar','Alta calidad','Borrador'])+btn('Revisar perfil','slice:'+id,'primary')+'</div>','Revisá la combinación de máquina y altura de capa.');
  }
  on('slice',id=>{
    const name=id==='bambu'?'Bambu Studio':id==='orca'?'OrcaSlicer':$('#engine').value;
    modal(name,row('printer',$('#printer').value,'Capa de '+$('#layer').value)+row('stack','Ejemplo de resultado',name==='OrcaSlicer'?'58 min · 24 g':'62 min · 22 g')+'<p>Los valores ilustran el flujo. Falta ejecutar el motor de laminado real.</p>'+btn('Comparar','go:comparar','primary'));
  });
  if(!Taller.demoAdmin)add('comparar','Comparar motores','report',group,()=>title('Comparar motores','Ejemplo de tiempo y material')+'<div class="panel">'+row('stack','OrcaSlicer','58 min · 24 g')+row('stack','Bambu Studio','62 min · 22 g')+'</div>','Compará minutos y gramos.');
  else add('comparar','Comparar motores','report',group,()=>title('Comparar motores','Soporte angular · Resultados ilustrativos')+'<div class="panel"><label class="field">Precio por kilo ($)<input id="price" type="number" min="1" value="18900" required></label><div id="prices">'+prices(18900)+'</div>'+btn('Actualizar comparación','price','primary')+'</div>','Compará minutos, gramos y costo de material.');
  function prices(n){return row('stack','OrcaSlicer','58 min · 24 g',cash(n*.024),'blue')+row('stack','Bambu Studio','62 min · 22 g',cash(n*.022),'mint');}
  if(Taller.demoAdmin)on('price',()=>{if($('#price').reportValidity())$('#prices').innerHTML=prices(Number($('#price').value));});
  add('asistente','Asistente de laminado','spark',group,()=>title('Asistente de laminado','Consultas de ejemplo')+'<div class="panel">'+field('Objetivo',['Acortar la impresión','Mejorar el acabado','Reducir el material'])+btn('Ver sugerencia','suggest','primary')+'</div>','Explorá opciones de ajuste según el objetivo.');
  on('suggest',()=>modal('Sugerencia de ejemplo',row('spark',$('#choice').value,['Compará un perfil de 0,28 mm con el actual.','Probá una altura de capa menor en las zonas curvas.','Revisá los soportes y el relleno necesarios.'][$('#choice').selectedIndex])+btn('Abrir estudio','go:estudio','primary')));
})();