const fs=require('fs'),assert=require('node:assert/strict'),run=require('./motor.js'),grid=require('./grilla.js'),{flowConsensus,spaceArrows}=require('./flujo.js')
const data=file=>new Uint16Array(fs.readFileSync(file+'.bin').buffer)
const active=(v,i)=>Math.abs(v[i+1])+Math.abs(v[i+2])>=.001
const g={nx:6,pit:new Uint8Array(36)}
const v=Float32Array.from(Array.from({length:9},(_,i)=>[i*2,1,0]).flat())
assert.equal(flowConsensus(v,g)[4],9)
v[13]=-1;assert.equal(flowConsensus(v,g)[4],1)
v[13]=1;v[14]=.05;v[1]=1;v[2]=-.05;assert.equal(flowConsensus(v,g)[4],9)
assert.equal(spaceArrows([{x:0,y:0,power:1},{x:3,y:2,power:5}],20)[0].power,5)
const cfg={minutes:60,shape:'tri',soil:6,rock:1,n:.045,mm:50.6}
for(const slope of [-1,1]){
 const nx=31,ny=31,z=Float64Array.from({length:nx*ny},(_,i)=>200+slope*(i%nx)),pit=new Uint8Array(nx*ny)
 run({...cfg,nx,ny,z,pit,minutes:2,tail:0,shape:'uniform',mm:10},f=>{
  if(f.t===1){
   const i=3*(7+7*16)
   assert.ok(f.vectors[i+1]*slope<0&&Math.abs(f.vectors[i+2])<Math.abs(f.vectors[i+1]))
  }
 })
}
for(const [name,geom] of [['detalle',grid(data('alturas'),6)],['vuelo',grid.regionalSurface(data('regional'),data('etapas'),6)]]){
 const frames={}
 for(const dt of [2,1])run({...geom,...cfg,dt},f=>{
  if(![30,60,90].includes(f.t))return
  const v=f.vectors,cons=flowConsensus(v,geom)
  if(dt===2){frames[f.t]={v,cons,vol:f.inside};return}
  const {v:w,cons:c,vol}=frames[f.t]
  console.log(name,'min',f.t,'m3',vol.toFixed(0),f.inside.toFixed(0))
  for(const filtered of [false,true]){
   let both=0,aligned=0,all=0,stable=0,original=0
   for(let i=0;i<v.length;i+=3){
    const a=active(v,i)&&(!filtered||cons[i/3]>=5),b=active(w,i)&&(!filtered||c[i/3]>=5)
    if(b)original++
    if(a||b)all++
    if(!(a&&b))continue
    both++
    const dot=v[i+1]*w[i+1]+v[i+2]*w[i+2]
    if(dot>0&&2*dot*dot>=(v[i+1]**2+v[i+2]**2)*(w[i+1]**2+w[i+2]**2)){
     aligned++
     if(v[i]===w[i])stable++
    }
   }
   console.log(filtered?'mayoria':'total',{original,both,aligned,all,stable})
  }
 })
}