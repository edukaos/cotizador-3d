import assert from 'node:assert/strict';
import {test} from 'node:test';
import {initial,receive,connection,scenario} from '../telemetry.mjs';
function run(kind){let s=initial();return Array.from({length:6},(_,i)=>{const now=10000+6200*i;for(const e of scenario(kind,i,now))s=receive(s,e);return {s,now}})}
test('normal reaches 100 without inventing a linked job',()=>{
  const {s}=run('normal').at(-1);
  assert.equal(s.a1.state,'finished');assert.equal(s.a1.percent,100);
  assert.equal(s.p1s.match,null);assert.equal(s.x1c.state,'idle');
});
test('filament error keeps the other job running',()=>{
  const {s}=run('alert')[3];
  assert.equal(s.p1s.alert,'Filamento agotado');assert.equal(s.a1.state,'printing');assert.equal(s.p1s.minutes,null);
});
test('stale, offline and recovery are distinct from printing status',()=>{
  const r=run('offline');assert.deepEqual(r.map(({s,now})=>connection(s.p1s,now)),['online','online','online','stale','offline','online']);
  assert.equal(r[4].s.p1s.percent,r[1].s.p1s.percent);
});
test('bad, duplicate and reordered reports are ignored',()=>{
  const e=scenario('normal',1,16200)[0]; const s=receive(initial(),e);
  for(const invalid of [e,{...e,seq:1},{...e,seq:3,at:1},{...e,seq:3,id:'__proto__'},{...e,seq:3,percent:110},{...e,seq:3,minutes:-1}])assert.equal(receive(s,invalid),s);
});
test('fresh simulation has no measurements',()=>{const s=initial();assert.equal(connection(s.a1,0),'waiting');assert.equal(s.a1.minutes,null)});
