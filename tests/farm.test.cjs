const {test}=require('node:test');
const assert=require('node:assert/strict');
const {compatible,candidates,fromGcode,from3mf}=require('../js/farm.js');
test('Granja filters exact model and nozzle and excludes maintenance; prioritizes less assigned load',()=>{
 const job={model:'Bambu Lab P1S',nozzle:.4};
 const machines=[
  {id:'1',name:'A',model:'P1S',nozzle:0.4},
  {id:'2',name:'B',model:'Bambu P1S',nozzle:0.4},
  {id:'3',name:'C',model:'P1S',nozzle:0.6},
  {id:'4',name:'D',model:'P1P',nozzle:0.4},
  {id:'5',name:'E',model:'P1S',nozzle:0.4,maintenance:true}
 ];
 assert.deepEqual(candidates(job,{machines,jobs:[{machine:'1',hours:2,status:'En cola'},{machine:'2',hours:99,status:'Terminada'}]}).map(m=>m.id),['2','1']);
 assert.equal(compatible({model:'P1S',nozzle:''},machines[0]),false);
});
test('Granja does not guess fields missing from a file',()=>{
 assert.deepEqual(fromGcode('; printer_model = P1S\n; nozzle_diameter = 0.4',()=>({sec:3600})),{
   label:'Placa 1',model:'P1S',nozzle:.4,profile:'',layer:null,material:'',hours:1,grams:null,source:'G-code'
 });
 const [plate]=from3mf({},'',()=>{throw Error('No XML present');});
 assert.equal(plate.nozzle,null);assert.equal(plate.grams,null);assert.equal(plate.hours,null);
});
