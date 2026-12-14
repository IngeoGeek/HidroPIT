function surface(values,month){
 const nx=190,ny=220,N=nx*ny,z=new Float64Array(N),pit=new Uint8Array(N)
 let k=0
 for(let i=0;i<N;i++){
  const x=(i%nx)*2+1,y=Math.floor(i/nx)*2+1
  let v=values[i]
  if(x>=100&&x<=280&&y>=189&&y<=369){
   v=values[N+8190*month+k]
   pit[i]=values[N+k]-v>40?1:0
   k++
  }
  z[i]=v===65535?NaN:150+v/400
 }
 if(k!==8190||values.length!==N+k*7)throw Error('Malla no válida')
 return {nx,ny,z,pit}
}
if(typeof module!=='undefined')module.exports=surface
function regionalSurface(raw,etapas,month){
 const nx=558,ny=529,z=new Float64Array(nx*ny),pit=new Uint8Array(z.length)
 let k=0
 for(let i=0;i<z.length;i++){
  const x=(i%nx)*3-610,y=Math.floor(i/nx)*3-1140
  let v=raw[i]
  if(x>=0&&x<=180&&y>=0&&y<=180){
   v=etapas[month*3660+k]
   pit[i]=etapas[k]-v>40?1:0;k++
  }
  z[i]=v===65535?NaN:150+v/400
 }
 if(k!==3660||etapas.length!==7*k||raw.length!==z.length)throw Error('Malla de vuelo incorrecta')
 return {nx,ny,z,pit,dx:3,open:true}
}
if(typeof module!=='undefined')module.exports.regionalSurface=regionalSurface