// Consenso circular sobre vectores del simulador, antes de la proyección a pantalla.
function flowConsensus(v,grid){
 const stride=grid.dx===3?3:2,cols=Math.ceil(grid.nx/stride)
 const support=new Uint8Array(v.length/3)
 for(let j=0;j<v.length;j+=3){
  const x=v[j+1],y=v[j+2],sq=x*x+y*y
  if(Math.abs(x)+Math.abs(y)<.001)continue
  const col=(j/3)%cols
  let n=0
  for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){
   if(col+b<0||col+b>=cols)continue
   const i=j+3*(a*cols+b)
   if(i<0||i>=v.length||grid.pit[v[i]]!==grid.pit[v[j]])continue
   const u=v[i+1],w=v[i+2],dot=x*u+y*w
   if(Math.abs(u)+Math.abs(w)>=.001&&dot>0&&2*dot*dot>=sq*(u*u+w*w))n++
  }
  support[j/3]=n
 }
 return support
}
function spaceArrows(arrows,radius){
 const chosen=[]
 for(const a of arrows.sort((a,b)=>b.power-a.power)){
  if(chosen.every(b=>(a.x-b.x)**2+(a.y-b.y)**2>=radius**2))chosen.push(a)
 }
 return chosen
}
if(typeof module!=='undefined')module.exports={flowConsensus,spaceArrows}