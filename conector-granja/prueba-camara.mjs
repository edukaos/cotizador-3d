import {test} from 'node:test';
import {once} from 'node:events';
import {createServer} from 'node:http';
import {Readable} from 'node:stream';
import assert from 'node:assert/strict';
import {bambuFrames,cameraService} from './camara.mjs';

const jpeg=Buffer.from([255,216,1,2,255,217]);
test('lee cabeceras y fotogramas repartidos en varios mensajes',async()=>{
  const header=Buffer.alloc(16);
  header.writeUInt32LE(jpeg.length);
  const split=Readable.from([header.subarray(0,3),header.subarray(3),jpeg.subarray(0,3),Buffer.concat([jpeg.subarray(3),header,jpeg])]);
  assert.deepEqual(await Array.fromAsync(bambuFrames(split)),[jpeg,jpeg]);
  header.writeUInt32LE(5000000);
  await assert.rejects(Array.fromAsync(bambuFrames(Readable.from([header]))));
});

async function listen(server){
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  return 'http://127.0.0.1:'+server.address().port;
}

test('la cámara ocupa un solo canal y se libera al cerrar la ficha',{timeout:6000},async t=>{
  let connections=0;
  const upstream=createServer((req,res)=>{
    connections++;
    res.writeHead(200,{'Content-Type':'multipart/x-mixed-replace; boundary=frame'});
    res.write('--frame\r\nContent-Type: image/jpeg\r\n\r\n');
    res.write(jpeg);
    res.on('close',()=>{connections--;upstream.emit('released');});
  });
  const camera={type:'mjpeg',url:await listen(upstream)};
  const stream=cameraService([{id:'a',camera},{id:'b',camera}]);
  const server=createServer((req,res)=>stream(req,res,req.url.slice(1)));
  t.after(()=>{for(const s of [server,upstream]){s.closeAllConnections();s.close();}});
  const root=await listen(server);
  const headers={'X-Quiron-Camera':'view'};
  assert.equal((await fetch(root+'/a')).status,403);
  assert.equal((await fetch(root+'/a',{headers:{...headers,Origin:'https://example.com'}})).status,403);
  assert.equal((await fetch(root+'/unknown',{headers})).status,404);
  assert.equal(connections,0);
  for (const id of ['a','b']){
    const response=await fetch(root+'/'+id,{headers});
    assert.equal(response.status,200);
    const reader=response.body.getReader();
    const {value}=await reader.read();
    assert.equal(Buffer.from(value).readUInt32BE(),jpeg.length);
    assert.equal((await fetch(root+'/b',{headers})).status,409);
    assert.equal(connections,1);
    const closed=once(upstream,'released');
    await reader.cancel();
    await closed;
    assert.equal(connections,0);
  }
});
