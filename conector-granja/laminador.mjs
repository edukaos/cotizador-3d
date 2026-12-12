// Adaptador interno para un proceso aislado con archivos de confianza.
// El programa y los tres perfiles los elige el administrador en la PC del taller.
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {openAsBlob} from 'node:fs';
import {mkdtemp,copyFile,rm,stat} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,isAbsolute,extname} from 'node:path';
import indice3mf from '../granja/modulos/archivo3mf.js';

export async function laminar({motor,programa,archivo,perfiles},ejecutar=promisify(execFile)){
  if(!['Bambu Studio','OrcaSlicer'].includes(motor)||!isAbsolute(programa))throw Error('Motor sin configurar');
  const ext=extname(archivo).toLowerCase();
  if(!isAbsolute(archivo)||!['.stl','.3mf'].includes(ext))throw Error('Modelo no admitido');
  const names=['impresora','proceso','material'];
  if(!names.every(k=>perfiles?.[k]&&isAbsolute(perfiles[k])&&extname(perfiles[k])==='.json'))throw Error('Faltan perfiles locales');
  const source=await stat(archivo);
  if(!source.isFile()||!source.size||source.size>104857600)throw Error('Tamaño de archivo inválido');
  if(ext==='.3mf'){
    const info=await indice3mf(await openAsBlob(archivo));
    if(!info.models||info.plates)throw Error('Revisar el proyecto 3MF en modo experto');
  }
  const cwd=await mkdtemp(join(tmpdir(),'quiron-'));
  const limpiar=()=>rm(cwd,{recursive:true,force:true});
  try{
    await copyFile(archivo,join(cwd,'pieza'+ext));
    for(const k of names)await copyFile(perfiles[k],join(cwd,k+'.json'));
    const args=[...(ext==='.stl'?['--orient','--arrange','1']:[]),
      '--load-settings','impresora.json;proceso.json','--load-filaments','material.json',
      '--slice','0','--export-3mf','placa.3mf','pieza'+ext];
    await ejecutar(programa,args,{cwd,shell:false,windowsHide:true,timeout:300000,maxBuffer:4194304});
    const salida=join(cwd,'placa.3mf');
    const {plates}=await indice3mf(await openAsBlob(salida));
    if(plates!==1)throw Error('Se requiere una única placa con G-code');
    return {motor,salida,limpiar,estado:'requiere_revision'};
  }catch(err){await limpiar();throw err;}
}
