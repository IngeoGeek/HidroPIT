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