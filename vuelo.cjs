const fs=require('fs'),assert=require('node:assert/strict'),sim=require('./motor.js'),grid=require('./grilla.js').regionalSurface
const load=n=>new Uint16Array(fs.readFileSync(n+'.bin').buffer)
for(let month=0;month<=6;month++){
 const g=grid(load('regional'),load('etapas'),month)
 assert.equal(g.z.filter(Number.isFinite).length,185702)
 assert.equal(g.pit.includes(1),month!==0)
 console.log(month,g.z.filter(x=>x===206).length/185702)
}
const g=grid(load('regional'),load('etapas'),6)
for(const dt of [2,1]){
 console.time('prueba')
 sim({...g,minutes:60,shape:'tri',soil:6,rock:1,n:.045,dt,mm:50.6},f=>{
  assert.ok(f.h.every(x=>Number.isFinite(x)&&x>=0)&&Math.abs(f.error)<1e-4)
  if(f.t===60||f.t===90){
   assert.ok(Math.abs(f.rain-1671318*.0506)<.0001)
   assert.ok(f.vectors.some(x=>x!==0))
   console.log('dt,min,pit,total,h,area',dt,f.t,f.inside,f.stored,f.deep,f.wet)
  }
 })
 console.timeEnd('prueba')
}