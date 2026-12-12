import {readFileSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const root=fileURLToPath(new URL('./',import.meta.url));
const source=path=>readFileSync(resolve(root,path),'utf8');
const page=source('index.html')
  .replace(/<link rel="stylesheet" href="([^"]+)">/g,(_,path)=>'<style>'+source(path)+'</style>')
  .replace(/<script defer src="([^"]+)"><\/script>/g,(_,path)=>'<script>'+source(path)+'</script>')
  .replace('src="imagenes/marca.svg"','src="data:image/svg+xml;base64,'+Buffer.from(source('imagenes/marca.svg')).toString('base64')+'"');
writeFileSync(process.argv[2]||'Quiron-Granja.html',page);
