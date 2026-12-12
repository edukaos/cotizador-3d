'use strict';
const Inventario=(()=>{
  const check=(ok,msg='Revisá los datos del filamento.')=>{if(!ok)throw Object.assign(Error(msg),{status:400});};
  const key=s=>s.trim().normalize('NFC').toLowerCase();
  function clean(v,optional=false){
    const s=typeof v==='string'?v.trim().normalize('NFC').replace(/\s+/g,' '):'';
    check(optional&&!s||/^[\p{L}\p{N}][\p{L}\p{N}\p{M} ._°#()/+·-]{0,47}$/u.test(s),'Revisá los nombres. Usá hasta 48 caracteres.');
    return s;
  }
  function grams(v,u='kg'){
    const s=String(v).trim().replace(',','.');
    check((u==='kg'&&/^\d+(\.\d{1,3})?$/.test(s))||(u==='g'&&/^\d+$/.test(s)),'Ingresá kilos con hasta 3 decimales o gramos enteros.');
    const n=Math.round(Number(s)*(u==='kg'?1000:1));check(Number.isSafeInteger(n));return n;
  }
  function code(v){
    const s=typeof v==='string'?v.trim():'';
    check(!/^https?:\/\//i.test(s),'QR informativo. Escaneá el código de barras del producto.');
    check(/^[a-z0-9(][\x21-\x7e]{1,127}$/i.test(s)&&!/[<>"']/.test(s),'No se reconoció el código de producto.');
    return s;
  }
  function product(c,raw){
    const id=code(raw);
    return c.products.find(x=>x.code===id||x.aliases?.includes(id));
  }
  const label=(family,shade)=>family+' '+shade.toLowerCase();
  function variant(c,family,shade,min=0){
    const material=label(family,shade),old=c.variants.find(v=>key(v.material)===key(material));
    if(old){check(old.family===family&&old.shade===shade);return old;}
    const v={material,family,shade,min};c.variants.push(v);return v;
  }
  function prepare(d){
    if(d.catalog)return d.catalog;
    const c=d.catalog={daily:0,families:['PLA','PETG','ABS','ASA','TPU','PLA+','PA-CF'],variants:[],
      colors:Object.entries({Negro:'#252833',Blanco:'#f6f7fa',Naranja:'#ff8b3e',Menta:'#64daae',Azul:'#4687ef',Gris:'#9da8b6',Rojo:'#e55165',Amarillo:'#f6c945',Natural:'#e7dac6',Violeta:'#9774ef',Tan:'#bf926d','Rosa chicle':'#fb75af',Beige:'#dac4aa','Bordó':'#841b39'}).map(([name,hex])=>({name,hex})),
      products:[
        ['PrintaLot','PLA','Tan','0736684240417',['736684240417','736684210427','0736684210427','ZIJL61049','FPLA17510122'],'Biolímer'],
        ['PLAST.AR','PLA','Rosa chicle','0736684243425',['736684243425','OVLY14318'],'Fabricado por PrintaLot'],
        ['Grilon3','PETG','Natural','7798049653723',[],''],
        ['Grilon3','PLA','Bordó','7798049652948',[],'Pantone 201'],
        ['ELEGOO','PLA','Beige','6932704918821',['50.203.0448'],'']
      ].map(([brand,family,shade,code,aliases,detail])=>({brand,family,shade,code,aliases,detail,weight:1000,pack:1,diameter:'1.75'}))};
    for(const [f,s] of [['PLA','Negro'],['PETG','Naranja'],['PLA','Menta']])variant(c,f,s,1000);
    for(const x of c.products)variant(c,x.family,x.shade);
    for(const s of d.spools)s.capacity=Math.max(s.g,1000);
    return c;
  }
  function add(d,a,admin=false){
    const c=prepare(d);
    if(a.kind==='alias'){
      const target=product(c,a.target),id=code(a.barcode);
      check(target&&target.code===a.target,'Elegí una ficha existente.');
      check(!product(c,id)&&!id.startsWith('Q3D-BOBINA-'),'Este código ya está en uso.');
      check((target.aliases?.length||0)<60,'La ficha admite hasta 60 códigos alternativos.');
      (target.aliases??=[]).push(id);return;
    }
    if(a.kind==='scan'){
      check(Array.isArray(a.items)&&a.items.length&&a.items.length<=500);
      const tmp={catalog:c,spools:d.spools.slice(),movements:[]};
      let total=0;
      for(const item of a.items){
        const x=product(c,item.code);
        check(x&&Number.isInteger(item.units)&&item.units>0,'Código sin ficha o cantidad inválida.');
        const count=item.units*x.pack;total+=count;check(total<=500,'Máximo 500 bobinas por ingreso.');
        add(tmp,{...x,kind:'receipt',barcode:x.code,count,lot:a.lot,place:a.place,cost:x.cost??0},admin);
      }
      d.spools.push(...tmp.spools.slice(d.spools.length));d.movements.unshift(...tmp.movements);return;
    }
    if(a.kind==='movement'){
      const s=d.spools.find(s=>s.id===a.id),note=clean(a.note,true);
      check(s&&['use','waste','adjust'].includes(a.reason)&&Number.isInteger(a.g)&&a.g>=0);
      const delta=a.reason==='adjust'?a.g-s.g:-a.g;
      check(delta!==0&&s.g+delta>=Number(s.reserved||0)&&s.g+delta<=(s.capacity||100000),'Revisá el peso disponible, las reservas y la capacidad.');
      s.g+=delta;
      d.movements.unshift({id:s.id,at:Date.now(),kind:a.reason,delta,balance:s.g,desc:({use:'Consumo',waste:'Merma',adjust:'Ajuste de peso'})[a.reason]+(note?' · '+note:'')});return;
    }
    if(a.kind==='minimum'||a.kind==='daily'){
      check(Number.isInteger(a.g)&&a.g>=0&&a.g<=1e8);
      if(a.kind==='daily')c.daily=a.g;
      else{const v=c.variants.find(x=>x.material===a.material);check(v);v.min=a.g;}
      return;
    }
    check(['product','receipt'].includes(a.kind));
    const {count,weight}=a,pack=a.pack??1,family=clean(a.family),shade=clean(a.shade);
    const lot=clean(a.lot,true),brand=clean(a.brand,true),place=clean(a.place,true);
    const barcode=a.barcode?code(a.barcode):'',diameter=a.diameter||'1.75';
    check(['1.75','2.85','3'].includes(diameter));
    check(Number.isInteger(pack)&&pack>=1&&pack<=500&&Number.isInteger(count)&&count>0&&count<=500,'Usá entre 1 y 500 bobinas.');
    check(Number.isInteger(weight)&&weight>0&&weight<=100000,'El peso por bobina debe estar entre 1 g y 100 kg.');
    if(admin)check(Number.isFinite(a.cost)&&a.cost>=0&&a.cost<=1e9);
    if(a.kind==='product')check(barcode,'Ingresá un código o generá uno nuevo.');
    const x=barcode&&product(c,barcode);
    if(barcode){
      check(!barcode.startsWith('Q3D-BOBINA-')&&brand,'Ingresá la marca y un código de producto.');
      check(!x||a.kind!=='product','El código ya está asociado a un producto.');
      check(!x||x.family===family&&x.shade===shade&&x.weight===weight&&x.brand===brand&&x.pack===pack&&x.diameter===diameter,'El producto no coincide con la ficha de ese código.');
    }
    const current=c.colors.find(v=>key(v.name)===key(shade));
    check(a.newFamily?!c.families.some(v=>key(v)===key(family)):c.families.includes(family),'Revisá el material o elegí uno existente.');
    check(a.newShade?!current&&/^#[\da-f]{6}$/i.test(a.hex):current?.name===shade,'Revisá el color o elegí uno existente.');
    const v=variant(c,family,shade),color=current?.hex||a.hex;
    if(a.newShade)c.colors.push({name:shade,hex:color});
    if(a.newFamily)c.families.push(family);
    const financial=admin?{cost:a.cost}:{};
    if(barcode&&!x)c.products.push({code:barcode,brand,family,shade,diameter,pack,weight,...financial});
    if(a.kind==='product')return;
    const at=Date.now();
    let last=d.spools.reduce((n,s)=>Math.max(n,Number(s.id.slice(2))||0),0);
    for(let j=0;j<count;j++){
      const id='B-'+String(++last).padStart(2,'0');
      d.spools.push({id,material:v.material,color,brand,lot,place,diameter,barcode:x?.code||barcode,g:weight,capacity:weight,received:at,...financial});
      d.movements.unshift({id,at,kind:'in',delta:weight,balance:weight,desc:'Ingreso de compra'});
    }
  }
  function seed(d,admin){
    const c=prepare(d),now=Date.now(),day=86400000;
    c.daily=100000;
    c.products.push({code:'DEMO5000',brand:'Taller Pro',family:'PLA',shade:'Negro',weight:5000,diameter:'1.75',pack:1,...(admin?{cost:18900}:{})});
    const mix=[['PLA','Negro',35,60],['PLA','Blanco',23,60],['PLA','Menta',6,3],['PLA','Azul',8,10],['PLA','Amarillo',2,3],['PLA','Rojo',8,3],['PETG','Naranja',2,4],['PETG','Negro',22,25],['PETG','Azul',6,5],['ABS','Gris',8,5],['ASA','Blanco',5,2],['TPU','Natural',4,3],['PLA+','Violeta',6,2],['PA-CF','Negro',4,2]];
    for(const [i,[family,shade,count,min]] of mix.entries()){
      add(d,{kind:'receipt',family,shade,count,weight:min>=5?5000:1000,brand:['PrintaLot','Grilon3','Hellbot','GST3D','3N3'][i%5],lot:'L-'+(2601+i),place:'Rack '+String.fromCharCode(65+i%4),cost:18900+i*450},admin);
      variant(c,family,shade).min=min*1000;
    }
    d.movements.length=0;
    const open=d.machines.filter(m=>!d.spools.some(s=>s.machine===m.n)&&!['ready','off'].includes(m.state));
    for(const [i,s] of d.spools.entries()){
      const at=now-(2+i%25)*day;
      s.received=at;s.lot||='L-2600';s.brand||='PrintaLot';s.place||='Rack A';
      const m=i>=6&&open.shift();
      if(m){s.machine=m.n;s.slot=1;s.g=Math.max(50,s.capacity-i*347%s.capacity);m.material=s.material;m.color=s.color;if(m.state==='warn'&&m.reason==='Filamento agotado')s.g=0;}
      d.movements.push({id:s.id,at,kind:'in',delta:s.capacity,balance:s.capacity,desc:'Ingreso de compra'});
      if(s.g<s.capacity)d.movements.push({id:s.id,at:at+day,kind:i%11?'use':'waste',delta:s.g-s.capacity,balance:s.g,desc:i%11?'Consumo de prueba':'Merma de prueba'});
    }
    // Completar algunos AMS de ejemplo con existencias del depósito, sin duplicar stock.
    for(const [n,shades] of [[1,['azul','rojo','amarillo']],[3,['menta','azul']],[21,['rojo']],[41,['azul']],[61,['menta']]]){
      if(!d.machines.some(m=>m.n===n))continue;
      shades.forEach((shade,i)=>{
        const spare=d.spools.find(s=>!s.machine&&s.material.toLowerCase()==='pla '+shade&&s.g);
        if(spare){spare.machine=n;spare.slot=i+2;}
      });
    }
    for(let i=0;i<7;i++)for(const [f,shade,count] of [['PLA','Negro',7],['PLA','Blanco',5],['PETG','Negro',4],['PLA','Azul',2],['ABS','Gris',i%3+1]]){
      const at=now-i*day;
      add(d,{kind:'receipt',family:f,shade,count,weight:5000,brand:'PrintaLot',lot:'H-'+i,cost:18900},admin);
      for(const m of d.movements.slice(0,count))m.at=at-4*day;
      for(const s of d.spools.slice(-count)){
        s.g=0;s.received=at-4*day;
        d.movements.push({id:s.id,at,kind:'use',delta:-5000,balance:0,desc:'Consumo de prueba'});
      }
    }
    d.movements.sort((a,b)=>b.at-a.at);
  }
  return {prepare,code,product,grams,seed,add};
})();
if(typeof module!=='undefined')module.exports=Inventario;
