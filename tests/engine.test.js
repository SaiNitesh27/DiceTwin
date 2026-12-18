const L=require('../src/engine');
const test=require('node:test');
const assert=require('node:assert/strict');
const settings={side:16,diameter:80,face:3};
test('all six starting faces remain up at rest',()=>{
 for(let f=1;f<=6;f++){
  assert.equal(L.top(L.initial(f,1.61)).face,f);
  assert.equal(L.simulate([{t:0,x:0,y:0},{t:1,x:0,y:0}],{...settings,face:f},77).face,f);
 }
});
test('moving cup generates deterministic contacts and finite rotations',()=>{
 const path=Array.from({length:91},(_,i)=>({t:i/30,x:.049*Math.sin(i*.73),y:.025*Math.sin(i*.52)}));
 const run=L.simulate(path,settings,427,true);
 assert.deepEqual(run,L.simulate(path,settings,427,true));
 assert.ok(run.contacts.length>2);
 for(const s of run.history){
  assert.ok(Math.abs(Math.hypot(...s.q)-1)<1e-8);
  assert.ok(Math.hypot(s.x-s.cx,s.y-s.cy)<.045);
  assert.ok(s.z>0&&s.z<.085);
 }
});
test('detects two isolated transients and ignores silence',()=>{
 const a=new Float32Array(24000);
 assert.equal(L.sound(a,24000,0,1).hits.length,0);
 a[4096]=1;a[17120]=-.6;
 assert.equal(L.sound(a,24000,0,1).hits.length,2);
});
test('one fixed template follows a translated textured patch',()=>{
 const patch=(x,y)=>{
  const a=new Uint8Array(120*90);
  for(let j=0;j<30;j++)for(let i=0;i<40;i++)a[(j+y)*120+i+x]=80+Math.floor(i*3+j*1.4);
  return a;
 };
 const match=L.tracker(patch(10,20),120,90,{x:10,y:20,w:40,h:30});
 const out=match(patch(18,26));assert.equal(out.x,38);assert.equal(out.y,41);
});
test('counts pip components and excludes edge clutter',()=>{
 for(let n=1;n<=6;n++){
  const data=new Uint8Array(100*100*4).fill(246);
  for(let k=0;k<n;k++)for(let j=0;j<12;j++)for(let i=0;i<11;i++){
   const id=((18+Math.floor(k/3)*40+j)*100+15+(k%3)*30+i)*4;
   data.fill(20,id,id+3);
  }
  data.fill(0,0,100*4*3);
  assert.equal(L.pips({data,width:100,height:100}).length,n);
 }
});
