const fs=require('fs'),assert=require('node:assert/strict'),run=require('./motor.js'),grid=require('./grilla.js')
const raw=fs.readFileSync('alturas.bin'),values=new Uint16Array(raw.buffer,raw.byteOffset,raw.length/2)
const cfg={minutes:60,shape:'tri',soil:6,rock:1,n:.045,dt:2}
for(let m=0;m<=6;m++){
 const g=grid(values,m)
 assert.equal(g.z.filter(Number.isFinite).length,41446)
 assert.equal(g.pit.includes(1),m>0)
}
const g=grid(values,6)
function test(mm,dt=2,r=6){
 run({...cfg,...g,soil:r,mm,dt},({h,...f})=>{
  assert.ok(Math.abs(f.error)<1e-5&&h.every(x=>x>=0&&isFinite(x)))
  if(f.t===60||f.t===90){
   assert.ok(Math.abs(f.rain-mm*165.784)<1e-6)
   let peak=0,k=0;h.forEach((v,i)=>{if(g.pit[i]&&v>peak){peak=v;k=i}})
   console.log(mm,dt,r,f.t,...[f.stored,f.inside,peak,f.deep,f.wet,f.exit].map(x=>x.toFixed(2)),k)
   if(!mm)assert.equal(f.stored,0)
  }
 })
}
console.log('mm dt f min Vtotal Vpit hpit hmax area5cm salida pixelPit')
for(const mm of [0,10,50.6,80,129])test(mm)
test(50.6,1);test(50.6,5);test(50.6,2,12)
