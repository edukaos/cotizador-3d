// Reproduce la biblioteca vendida; no forma parte del arranque ni del despliegue.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const modules=process.argv[2];
if(!modules)throw new Error('Uso: node scripts/vendor-xmldom.cjs /ruta/a/node_modules');
const dependencyRoot=path.resolve(modules),xmlRoot=path.join(dependencyRoot,'@xmldom/xmldom'),esbuild=require(path.join(dependencyRoot,'esbuild'));
assert.equal(JSON.parse(fs.readFileSync(path.join(xmlRoot,'package.json'),'utf8')).version,'0.9.12');
assert.equal(esbuild.version,'0.25.12');
const target=path.resolve(__dirname,'../js/lib');
esbuild.buildSync({entryPoints:[path.join(xmlRoot,'lib/index.js')],outfile:path.join(target,'xmldom-0.9.12.min.js'),bundle:true,minify:true,format:'iife',globalName:'QuironXML',platform:'browser',target:'es2020',legalComments:'none',banner:{js:'/*! @xmldom/xmldom 0.9.12 · MIT · https://github.com/xmldom/xmldom · LICENSE-xmldom.txt */'}});
fs.copyFileSync(path.join(xmlRoot,'LICENSE'),path.join(target,'LICENSE-xmldom.txt'));
