// Balance por volúmenes finitos simplificado. Unidades SI. Sin calibración.
function simulate({z,pit,nx,ny,minutes,mm,shape,soil,rock,n,tail=30,dt=5},send){
 const count=z.length,h=new Float64Array(count),f=new Float64Array(count)
 const L=[],edges=[[],[],[],[]],out=[],area=4
 for(let i=0;i<count;i++){
  if(!Number.isFinite(z[i]))continue
  L.push(i)
  f[i]=(pit[i]?rock:soil)/3600000
  const x=i%nx,y=(i/nx)|0
  if(x+1<nx&&Number.isFinite(z[i+1]))edges[x%2].push(i)
  if(y+1<ny&&Number.isFinite(z[i+nx]))edges[2+y%2].push(i)
  if(!x||x===nx-1||!y||y===ny-1)out.push(i)
 }
 const cells=Int32Array.from(L),pairs=edges.map(a=>Int32Array.from(a))
 const vel=Float64Array.from({length:20001},(_,k)=>Math.pow(k/100000,2/3)/n)
 const duration=minutes*60,total=duration+tail*60
 let rain=0,loss=0,exit=0,step=0,t=0
 function cumulative(s){
  const u=Math.min(1,s/duration)
  return mm/1000*(shape==='uniform'?u:u<.5?2*u*u:1-2*(1-u)**2)
 }
 function frame(){
  let all=0,inside=0,deep=0,wet=0,peak=0
  for(let k=0;k<cells.length;k++){
   const i=cells[k],d=h[i]
   all+=d
   if(pit[i])inside+=d
   if(d>=.05)wet+=area
   if(d>deep){deep=d;peak=i}
  }
  send({t:t/60,rain:rain*area,loss:loss*area,exit:exit*area,stored:all*area,inside:inside*area,deep,wet,peak,error:(rain-loss-exit-all)*area,h:Float32Array.from(h)})
 }
 frame()
 const interval=Math.max(60,Math.ceil(total/60/90)*60)
 let next=Math.min(interval,duration)
 while(t<total){
  const sec=Math.min(dt,next-t),add=cumulative(t+sec)-cumulative(t)
  rain+=add*cells.length
  let fl=0
  for(let j=0;j<cells.length;j++){
   const i=cells[j],v=h[i]+add,q=Math.min(v,f[i]*sec)
   fl+=q; h[i]=v-q
  }
  loss+=fl
  // Caras disjuntas, orden alterno. Flujo limitado por el volumen disponible y la igualación de nivel.
  for(let pass=0;pass<4;pass++){
   const group=((step%2?3-pass:pass)+(step%4>=2?2:0))%4, arr=pairs[group],stride=group<2?1:nx
   for(let j=0;j<arr.length;j++){
    const a=arr[j],b=a+stride,D=z[a]+h[a]-z[b]-h[b]
    const from=D>0?a:b,to=D>0?b:a,water=h[from]
    if(water<=0)continue
    const dh=Math.abs(D),speed=water>=.2?Math.pow(water,2/3)/n:vel[Math.max(1,(water*1e5+.5)|0)]
    const q=Math.min(water,dh*.5,water*speed*Math.sqrt(.5*dh)*sec*.5)
    h[from]-=q;h[to]+=q
   }
  }
  for(const i of out){exit+=h[i];h[i]=0}
  t+=sec;step++
  if(t===next){
   frame()
   next=Math.min(t+interval,t<duration?duration:total)
  }
 }
}
if(typeof module!=='undefined')module.exports=simulate
else self.onmessage=e=>{simulate(e.data,x=>self.postMessage(x,[x.h.buffer]));self.postMessage(null)}
