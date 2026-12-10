const printers = [
  {id:'a1', name:'Bambu Lab A1', area:'Banco 01', job:'Soporte de pared', match:'Ficha DEMO-01'},
  {id:'p1s', name:'Bambu Lab P1S', area:'Banco 02', job:'Prototipo de carcasa', match:null},
  {id:'x1c', name:'Bambu Lab X1 Carbon', area:'Banco 03', job:'', match:null}
];
const states = ['idle','printing','paused','finished','error'];
export function initial(){
  return Object.fromEntries(printers.map(p=>[p.id,{...p,seq:0,seen:0,state:'idle',percent:0,minutes:null,alert:null,disconnected:false}]));
}
export function receive(snapshot,event){
  const p=Object.hasOwn(snapshot,event?.id)?snapshot[event.id]:null;
  if(!p || !Number.isSafeInteger(event.seq) || event.seq<=p.seq || !Number.isFinite(event.at) || event.at<p.seen) return snapshot;
  if(event.type==='disconnect') return {...snapshot,[p.id]:{...p,seq:event.seq,disconnected:true}};
  if(event.type!=='report' || !states.includes(event.state) || !Number.isFinite(event.percent) || event.percent<0 || event.percent>100 || (event.minutes!=null && (!Number.isFinite(event.minutes)||event.minutes<0))) return snapshot;
  return {...snapshot,[p.id]:{...p,seq:event.seq,seen:event.at,state:event.state,percent:event.percent,minutes:event.minutes??null,alert:event.state==='error'&&typeof event.alert==='string'?event.alert.slice(0,120):null,disconnected:false}};
}
export function connection(p,now){return p.disconnected?'offline':!p.seen?'waiting':now-p.seen>=12000?'stale':'online';}
export function scenario(kind,step,t){
  const rep=(id,state,percent,minutes,alert)=>({id,type:'report',at:t,state,percent,minutes,alert});
  const a=[rep('a1',step>=5?'finished':'printing',Math.min(100,step*20),Math.max(0,20-step*4))];
  if(kind==='normal'){
    a.push(rep('p1s',step>=4?'finished':'printing',Math.min(100,step*25),Math.max(0,16-step*4)));
  }else if(kind==='alert'){
    a.push(step<3?rep('p1s','printing',step*15,25-step*4):rep('p1s','error',45,null,'Filamento agotado'));
  }else if(step<2||step>=5){
    a.push(rep('p1s','printing',Math.min(85,step*13),32-step*4));
  }else if(step===4){
    a.push({id:'p1s',type:'disconnect',at:t});
  }
  a.push(rep('x1c','idle',0,null));
  return a.map(e=>({...e,seq:step+1}));
}
