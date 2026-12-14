'use strict'
const $=s=>document.getElementById(s),fmt=(x,n=0)=>x.toLocaleString('es-CO',{minimumFractionDigits:n,maximumFractionDigits:n}),vol=x=>fmt(x)+' m³',dep=x=>fmt(100*x,1)+' cm'
let W=190,H=220,N=W*H,dx=2,bx=1031740,by=1207441,X=380,Y=440,wide=false,fit=true,flows=true,waterOn=true,marks=[],paths=[],rainPts=[],pending=null,clock=0,anim=0,lastTick=0,domainFiles={}
const cv=$('view'),map=$('map')
const XY=i=>[(i%W+.5)*dx,(Math.floor(i/W)+.5)*dx]
const C=document.createElement('canvas'),color=C.getContext('2d');C.width=W;C.height=H
let vals,img,worker,g,opt,F=[],frame=0,playing=false,dirty=false,site=-1,view3,gl,flat,base=true,photo=true,az=.30,tilt=.86,span=248,cx=190,cy=274,focus=186
let nextDraw=0,running=false
const ramp=[[140,234,232],[40,198,238],[7,142,234],[18,87,197],[23,45,142]]
function paint(){
 const pic=color.createImageData(W,H),a=pic.data,d=F[frame]?.h
 for(let i=0;i<N;i++){
  const v=d?.[i]||0,k=i*4
  if(!waterOn||v<.01)continue
  const s=v<.05?(v-.01)/.04:v<.2?1+(v-.05)/.15:v<.5?2+(v-.2)/.3:Math.min(3.999,3+(v-.5)/.5),j=Math.floor(s)
  for(let t=0;t<3;t++)a[k+t]=ramp[j][t]+(ramp[j+1][t]-ramp[j][t])*(s-j)
  a[k+3]=Math.min(244,145+v*1200)
 }
 color.putImageData(pic,0,0)
}
function canvas2(){
 const bg=document.createElement('canvas');bg.width=W;bg.height=H
 const b=bg.getContext('2d')
 function rebuild(){
  bg.width=W;bg.height=H;b.drawImage(img,0,0,W,H)
  const buf=b.getImageData(0,0,W,H),a=buf.data
  for(let i=0;i<N;i++){
   const k=((H-1-Math.floor(i/W))*W+i%W)*4
   if(!isFinite(g.z[i])){a[k+3]=0;continue}
   let diff=(g.z[i+1]-g.z[i-1]+g.z[i-W]-g.z[i+W])||0
   let shade=1+Math.min(.32,Math.max(-.48,diff*.09))
   for(let t=0;t<3;t++)a[k+t]=(g.pit[i]?[168,149,122][t]:photo?a[k+t]:[167,181,165][t])*shade
  }
  for(let i=0;i<N;i++)if(!isFinite(g.z[i]))a[((H-1-Math.floor(i/W))*W+i%W)*4+3]=0
  b.putImageData(buf,0,0)
 }
 let c=cv.getContext('2d')
 const pp=i=>{const [x,y]=XY(i);return [cv.clientWidth/2+(x-cx)*cv.clientHeight/span,cv.clientHeight*(.5-(y-cy)/span)]}
 function render(){
  const s=cv.height/span
  c.clearRect(0,0,cv.width,cv.height);c.save();c.translate(cv.width/2-cx*s,cv.height/2+cy*s)
  c.drawImage(bg,0,-Y*s,X*s,Y*s);c.scale(1,-1);c.imageSmoothingEnabled=false;c.drawImage(C,0,0,X*s,Y*s);c.restore()
 }
 return {render,rebuild,pp,hit:(x,y)=>pixel(cx+(x-cv.clientWidth/2)*span/cv.clientHeight,cy-(y-cv.clientHeight/2)*span/cv.clientHeight)}
}
function pixel(x,y){return x<0||x>=X||y<0||y>=Y?-1:Math.floor(x/dx)+W*Math.floor(y/dx)}
function three(T){
 const r=new T.WebGLRenderer({canvas:cv,alpha:true,antialias:true}),s=new T.Scene(),cam=new T.OrthographicCamera(-1,1,1,-1,.1,8000)
 let geo=new T.BufferGeometry(),xyz=new Float32Array(3*N),uv=new Float32Array(N*2),idx=[],cut=new Float32Array(N),height=new Float32Array(N)
 const tex=new T.Texture(img),water=new T.CanvasTexture(C)
 tex.needsUpdate=true;water.flipY=false;water.magFilter=water.minFilter=T.NearestFilter;water.generateMipmaps=false
 const attr=(name,a,k)=>geo.setAttribute(name,new T.BufferAttribute(a,k))
 attr('position',xyz,3);attr('uv',uv,2);attr('cut',cut,1);attr('depthM',height,1)
 const uniforms={uvInfo:{value:new T.Vector4()},pic:{value:tex},wet:{value:water},photo:{value:1}}
 const mat=new T.ShaderMaterial({side:T.DoubleSide,uniforms,vertexShader:`
 attribute float cut,depthM;varying vec2 st;varying vec3 nor;varying float pit,z;
 void main(){
 st=uv;nor=normal;pit=cut;z=position.y;
 gl_Position=projectionMatrix*modelViewMatrix*vec4(position+vec3(0.,depthM,0.),1.);
 }`,fragmentShader:`
 uniform vec4 uvInfo;uniform sampler2D pic,wet;uniform float photo;varying vec2 st;varying vec3 nor;varying float pit,z;
 void main(){
 vec3 n=normalize(nor);
 vec3 ortho=texture2D(pic,st*uvInfo.xy+uvInfo.zw).rgb;
 ortho=mix(ortho,vec3(dot(ortho,vec3(.30,.59,.11))),.14);vec3 land=mix(vec3(.63,.69,.63)+.003*(z-190.),ortho,photo);
 float lit=dot(n,normalize(vec3(-.53,.8,-.32)));
 float band=fract(z*.2);
 vec3 rock=mix(vec3(.48,.405,.345),vec3(.77,.71,.61),smoothstep(.58,1.,n.y));
 rock*=.96+.04*sin(z*2.)-.12*(1.-smoothstep(.0,.065,band));
 vec3 col=mix(land*(.78+.28*lit),rock*(.52+.55*lit),smoothstep(.1,.8,pit));
 if(photo<.5)col*=1.-.23*(1.-smoothstep(0.,.05,band));
 vec4 w=texture2D(wet,st);gl_FragColor=vec4(mix(col,w.rgb,w.a),1.);
 }`})
 const mesh=new T.Mesh(geo,mat);s.add(mesh)
 function rebuild(){
  geo.dispose();geo=new T.BufferGeometry();mesh.geometry=geo
  xyz=new Float32Array(3*N);uv=new Float32Array(2*N);cut=new Float32Array(N);height=new Float32Array(N)
  attr('position',xyz,3);attr('uv',uv,2);attr('cut',cut,1);attr('depthM',height,1)
  if(wide)uniforms.uvInfo.value.set(W/(W-1),H/(H-1),-.5/(W-1),-.5/(H-1))
  else uniforms.uvInfo.value.set(X/381,Y/441,0,0)
  tex.image=img;tex.needsUpdate=true;water.dispose();water.needsUpdate=true
  idx=[]
  for(let i=0;i<N;i++){
   const [x,y]=XY(i)
   xyz.set([x,isFinite(g.z[i])?g.z[i]:190,-y],i*3);uv.set([x/X,y/Y],i*2)
   cut[i]=g.pit[i]
   if(i%W<W-1&&i<N-W&&isFinite(g.z[i]+g.z[i+1]+g.z[i+W]+g.z[i+W+1]))idx.push(i,i+1,i+W,i+1,i+W+1,i+W)
  }
  for(const v of Object.values(geo.attributes))v.needsUpdate=true
  geo.setIndex(idx);geo.computeVertexNormals();geo.computeBoundingSphere()
 }
 const ray=new T.Raycaster()
 function render(){
  const w=cv.clientWidth,h=cv.clientHeight
  const a=span*w/h/2
  Object.assign(cam,{left:-a,right:a,top:span/2,bottom:-span/2})
  cam.position.set(cx+3300*Math.sin(az)*Math.cos(tilt),focus+3300*Math.sin(tilt),-cy+3300*Math.cos(az)*Math.cos(tilt))
  cam.lookAt(cx,focus,-cy);cam.updateProjectionMatrix();cam.updateMatrixWorld()
  uniforms.photo.value=photo?1:0;r.render(s,cam)
 }
 return {render,rebuild,resize:()=>r.setSize(cv.width,cv.height,false),update:()=>{
  if(F[frame])height.set(waterOn?F[frame].h:new Float32Array(N));else height.fill(0)
  geo.attributes.depthM.needsUpdate=true;water.needsUpdate=true
 },pp:i=>{
  const [x,y]=XY(i),p=new T.Vector3(x,g.z[i]+height[i],-y).project(cam)
  return [(p.x+1)*cv.clientWidth/2,(1-p.y)*cv.clientHeight/2]
 },hit:(x,y)=>{
  ray.setFromCamera(new T.Vector2(x/cv.clientWidth*2-1,1-y/cv.clientHeight*2),cam)
  const v=ray.intersectObject(mesh)[0]?.point
  return v?pixel(v.x,-v.z):-1
 }}
}
function render(){
 if(!gl||!g)return
 gl.render();overlay();$('arrow').style.transform='rotate('+Math.atan2(Math.sin(az),Math.cos(az)*Math.sin(tilt))+'rad)'
 const valid=site>=0&&Number.isFinite(g.z[site])
 let x,y
 if(valid)[x,y]=gl.pp(site)
 const off=!valid||x<0||x>cv.clientWidth||y<0||y>cv.clientHeight
 $('point').hidden=$('tip').hidden=off
 if(off)return
 const [e,n]=XY(site),d=F[frame]?.h[site]||0
 Object.assign($('point').style,{left:x+'px',top:y+'px'})
 Object.assign($('tip').style,{left:Math.min(cv.clientWidth-183,Math.max(5,x-88))+'px',top:(y>135?y-125:y+14)+'px'})
 $('tip').innerHTML='<b>'+dep(d)+' de agua</b><br>Cota '+fmt(g.z[site],2)+' m · '+fmt(d*dx*dx,2)+' m³<br>E '+(bx+e)+'<br>N '+(by+n)+'<br><small>Celda de '+dx*dx+' m² · EPSG:3116</small>'
}
function resize(){
 for(const c of [cv,$('rain'),$('chart')]){
  const scale=Math.min(devicePixelRatio,2);c.width=Math.round(c.clientWidth*scale);c.height=Math.round(c.clientHeight*scale)
 }
 gl?.resize?.();if(fit&&g)fitArea();render();plot()
}
function fitArea(){
 const r=cv.clientWidth/cv.clientHeight
 const w=X*Math.abs(Math.cos(az))+Y*Math.abs(Math.sin(az)), h=(Y*Math.abs(Math.cos(az))+X*Math.abs(Math.sin(az)))*Math.sin(tilt)+(wide?112:48)*Math.cos(tilt)
 span=Math.max(h*1.09,w*1.075/r)
 cx=X/2;cy=Y/2;focus=wide?226:194
}
let transition=0,guided=false,chapter=-1
function travel(x,y,z,range,angle,pitch,whole,spot=-1){
 const id=++transition,t0=performance.now(),from=[cx,cy,focus,Math.log(span),az,tilt]
 const end=[x,y,z,Math.log(range),az+Math.atan2(Math.sin(angle-az),Math.cos(angle-az)),pitch]
 site=-1;fit=false
 function move(now){
  if(id!==transition)return
  const r=reduced?1:Math.min(1,(now-t0)/(guided?3100:1450)),v=r*r*(3-2*r),p=from.map((q,j)=>q+(end[j]-q)*v)
  ;[cx,cy,focus,,az,tilt]=p;span=Math.exp(p[3])
  if(r===1){fit=whole;site=spot;if(fit)fitArea()}else requestAnimationFrame(move)
  render()
 }
 requestAnimationFrame(move)
}
function navigate(full){
 if(!g)return
 let pitch=view3?(full?.84:.91):Math.PI/2-.00001
 const ratio=cv.clientHeight/cv.clientWidth
 const size=full?Math.max((Y*Math.sin(pitch)+(wide?112:48)*Math.cos(pitch))*1.09,X*1.075*ratio):Math.max(246,240*ratio)
 travel(full?X/2:1031927-bx,full?Y/2:1207713-by,full?(wide?226:194):187,size,0,pitch,full)
}
function home(full=true){
 transition++
 fit=full;site=-1;az=0;tilt=view3?(full?.84:.91):Math.PI/2-.00001
 if(full)fitArea()
 else {cx=1031927-bx;cy=1207713-by;span=Math.max(246,240*cv.clientHeight/cv.clientWidth);focus=187}
 render()
}
function mode(on){
 transition++;if(flat&&on)return
 view3=on;$('orbit').classList.toggle('sel',on);$('plan').classList.toggle('sel',!on)
 tilt=on?.84:Math.PI/2-.00001;az=0;if(fit)fitArea();render()
}
function zoom(k){if(guided)setTour(false);transition++;fit=false;span=Math.max(36,Math.min(wide?4900:1500,span*k));render()}
$('home').onclick=$('pitmark').onclick=()=>navigate(false);$('full').onclick=()=>navigate(true)
$('plan').onclick=()=>mode(false);$('orbit').onclick=()=>mode(true)
$('plus').onclick=()=>zoom(.75);$('minus').onclick=()=>zoom(1.33)
for(const id of ['base','drops','arrows','ponds'])$(id).onclick=()=>{
 const b=$(id),on=b.getAttribute('aria-pressed')!=='true';b.setAttribute('aria-pressed',on)
 if(id==='base'){photo=on;if(flat)gl.rebuild()}
 if(id==='drops')base=on
 if(id==='arrows'){flows=on;$('density').disabled=!on}
 if(id==='ponds'){waterOn=on;document.querySelector('.key').hidden=!on;paint();gl.update?.()}
 render()
}
$('density').onchange=()=>{$('flowHint').textContent=$('density').value==='detail'?'Sin filtro de mayoría. Se mantiene el muestreo por pantalla.':'Se ocultan direcciones aisladas. El volumen de agua se conserva.';render()}
document.addEventListener('pointerdown',e=>{if(!e.target.closest('#layers'))$('layers').open=false})
let drag=null
cv.oncontextmenu=e=>e.preventDefault()
cv.onpointerdown=e=>{transition++;drag={x:e.clientX,y:e.clientY,cx,cy,az,tilt,pan:e.shiftKey||e.button===2||!view3};cv.setPointerCapture(e.pointerId)}
cv.onpointermove=e=>{
 if(!drag)return
 const dx=e.clientX-drag.x,dy=e.clientY-drag.y
 if(Math.hypot(dx,dy)>4)fit=false
 if(drag.pan){
  let k=span/cv.clientHeight
  cx=Math.min(X,Math.max(0,drag.cx-k*(dx*Math.cos(az)-dy*Math.sin(az)/Math.sin(tilt))))
  cy=Math.min(Y,Math.max(0,drag.cy+k*(dy*Math.cos(az)/Math.sin(tilt)+dx*Math.sin(az))))
 }else{az=drag.az-dx*.007;tilt=Math.min(1.56,Math.max(.32,drag.tilt+dy*.006))}
 render()
}
cv.onpointercancel=()=>drag=null
cv.onpointerup=e=>{
 if(drag&&gl&&g&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<5){
  const hit=gl.hit(e.offsetX,e.offsetY);site=site===hit?-1:hit;render()
 }
 drag=null
}
cv.onwheel=e=>{e.preventDefault();zoom(Math.exp(e.deltaY*.001))}
function groups(d){
 const seen=new Uint8Array(N),out=[]
 for(let i=0;i<N;i++){
  if(seen[i]||d[i]<.05)continue
  let stack=[i],k=0,v=0,peak=i;seen[i]=1
  while(stack.length){
   const a=stack.pop();k++;v+=dx*dx*d[a]
   if(d[a]>d[peak])peak=a
   for(const j of [a-1,a+1,a-W,a+W]){
    if(j<0||j>=N||seen[j]||d[j]<.05||Math.abs(j%W-a%W)>1)continue
    seen[j]=1;stack.push(j)
   }
  }
  out.push({peak,v,k})
 }
 return out.sort((a,b)=>b.v-a.v).slice(0,4)
}
function locate(i){
 if(guided)setTour(false)
 if(innerWidth<=950)document.querySelector('.middle').scrollIntoView({block:'start'})
 if(i==null)return
 pause();pending=null;const [x,y]=XY(i);travel(x,y,g.z[i],wide?225:115,az,tilt,false,i)
}
function rate(t){
 if(!opt||t>=opt.minutes)return 0
 return opt.mm*60/opt.minutes*(opt.shape==='uniform'?1:4*Math.min(t/opt.minutes,1-t/opt.minutes))
}
function plot(){
 const c=$('chart'),p=c.getContext('2d'),w=c.width,h=c.height-8
 p.clearRect(0,0,w,c.height)
 if(!F.length)return
 const len=opt.minutes+30,peak=Math.max(1,...F.map(x=>x.inside)),x=t=>t/len*w
 for(let j=0;j<60;j++){
  const t=opt.minutes*(j+.5)/60
  p.fillStyle='#b4d9f5';p.fillRect(x(t-opt.minutes/120),0,Math.max(1,x(opt.minutes/60)-2),h*.65*rate(t)/Math.max(1,rate(opt.minutes/2)))
 }
 p.beginPath();p.moveTo(0,h)
 for(const f of F)p.lineTo(x(f.t),h-(h-6)*f.inside/peak)
 p.strokeStyle='#047c73';p.lineWidth=3;p.stroke()
 p.lineTo(x(F[F.length-1].t),h);p.closePath();p.fillStyle='#19a89924';p.fill()
 p.fillStyle='#0b3441';p.fillRect(x(F[frame]?.t||0),0,2,h)
}

function overlay(){
 const w=cv.clientWidth,h=cv.clientHeight,k=h/span,scale=10**Math.floor(Math.log10(82/k)),m=[5,2,1].find(x=>scale*x*k<=100)*scale
 $('scale').style.width=(m*k)+'px';$('scale').textContent=m+' m'
 const pt=gl.pp(pixel(1031927-bx,1207713-by))
 const inside=([x,y],b)=>x>b&&x<w-b&&y>b&&y<h-b
 $('pitmark').hidden=!wide||!inside(pt,55)||span<570||site>=0
 Object.assign($('pitmark').style,{left:pt[0]+'px',top:pt[1]+'px'})
 $('full').classList.toggle('sel',fit);$('home').classList.toggle('sel',!fit&&Math.abs(cx+bx-1031927)<8&&span<500)
 const used=[]
 if(!$('pitmark').hidden)used.push(pt)
 for(const [i,node] of [...$('numbered').children].entries()){
  const xy=gl.pp(marks[i].peak)
  node.hidden=site>=0||!inside(xy,18)||used.some(v=>Math.hypot(v[0]-xy[0],v[1]-xy[1])<26)
  if(!node.hidden){used.push(xy);Object.assign(node.style,{left:xy[0]+'px',top:xy[1]+'px'})}
 }
 const v=F[frame]?.vectors,tiles=new Map(),density=$('density').value,filtered=density!=='detail'
 if(flows&&v){
  const consensus=filtered?(F[frame].support??=flowConsensus(v,g)):null
  for(let j=0;j<v.length;j+=3){
   const vx=v[j+1],vy=v[j+2],power=Math.abs(vx)+Math.abs(vy)
   if(power<.001||(filtered&&consensus[j/3]<5))continue
   const xy=gl.pp(v[j])
   if(!inside(xy,12)||used.some(u=>Math.hypot(u[0]-xy[0],u[1]-xy[1])<25))continue
   const tag=Math.floor(xy[0]/64)+200*Math.floor(xy[1]/54)
   if(tiles.has(tag)&&tiles.get(tag).power>=power)continue
   const ax=vx*Math.cos(az)+vy*Math.sin(az), ay=(vx*Math.sin(az)-vy*Math.cos(az))*Math.sin(tilt)
   tiles.set(tag,{x:xy[0],y:xy[1],angle:Math.atan2(ay,ax),power})
  }
 }
 const candidates=[...tiles.values()]
 paths=filtered?spaceArrows(candidates,density==='main'?(w<500?69:95):(w<500?39:56)):candidates
 $('countFlow').textContent=flows?paths.length+' flechas visibles':'Flechas ocultas'
 rainPts=[]
 for(let l=0;l<3100&&rainPts.length<490;l++){
  const x=((.5+l*.754877666)%1)*w,y=((.5+l*.56984029)%1)*h
  const rx=(x-w/2)/k,ry=(y-h/2)/k/Math.sin(tilt)
  const i=pixel(cx+rx*Math.cos(az)-ry*Math.sin(az),cy-ry*Math.cos(az)-rx*Math.sin(az))
  if(i>=0&&isFinite(g.z[i]))rainPts.push(gl.pp(i))
 }
 drawSky()
}
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
function drawSky(){
 const c=$('rain'),p=c.getContext('2d'),dpr=c.width/c.clientWidth
 p.setTransform(dpr,0,0,dpr,0,0);p.clearRect(0,0,c.clientWidth,c.clientHeight)
 const u=F[frame]?.t||0,rateNow=rate(u===0&&playing?.25:u)
 if(base&&rateNow>0){
  const n=Math.min(rainPts.length,Math.floor((48+Math.sqrt(rateNow)*18)*Math.min(1,cv.clientWidth/600)))
  for(let j=0;j<n;j++){
   const [x,y]=rainPts[j],s=(anim*(.0011+.000025*(j%11))+j*.618)%1
   if(s<.87){
    const off=1-s/.87,py=y-130*off,px=x+19*off
    p.beginPath();p.moveTo(px,py);p.lineTo(px+2.4,py-15-(j%5))
    p.strokeStyle='rgba(20,84,128,.32)';p.lineWidth=2.1;p.stroke()
    p.strokeStyle='rgba(221,249,255,.88)';p.lineWidth=1.1;p.stroke()
   }else{
    p.beginPath();p.ellipse(x,y,1+32*(s-.87),1+15*(s-.87),0,0,Math.PI*2)
    p.strokeStyle='rgba(210,250,255,.75)';p.lineWidth=1;p.stroke()
   }
  }
 }
 p.lineCap='round';p.lineJoin='round'
 for(const {x,y,angle} of paths){
  const offset=(((anim*.00052+x*.013+y*.006)%1)-.5)*14
  p.save();p.translate(x,y);p.rotate(angle);p.translate(offset,0)
  p.beginPath();p.moveTo(-7,0);p.lineTo(7,0);p.moveTo(2,-3.8);p.lineTo(7,0);p.lineTo(2,3.8)
  p.strokeStyle='rgba(2,38,74,.8)';p.lineWidth=3.4;p.stroke()
  p.strokeStyle='#a6fbff';p.lineWidth=1.65;p.stroke();p.restore()
 }
}
function setTour(on){
 guided=on;chapter=-1;$('tour').setAttribute('aria-pressed',String(on))
 $('tour').textContent=on?'Salir del recorrido':'Recorrido guiado'
}
$('tour').onclick=()=>{
 if(guided){setTour(false);transition++;showStep(F[frame].t);return}
 pause();pending=null;setTour(true);display(0);play()
}
for(const id of ['view','plus','minus','full','home','pitmark','plan','orbit','peak','numbered','zones']){
 $(id).addEventListener('pointerdown',()=>{if(guided)setTour(false)})
}
function showStep(t){
 const m=opt.minutes
 $('phase').textContent=t<m?(opt.mm?'Lluvia · '+fmt(rate(t),1)+' mm/h':'Sin lluvia'):t===m?'Fin de la lluvia':'Drenaje · +'+(t-m)+' min'
 $('guide').textContent=!opt.mm?'Sin precipitación. Prueba otro escenario para observar la escorrentía.':t===0?'La simulación comienza con el terreno seco.':t<m/2?'Las gotas muestran la lluvia. Las flechas indican hacia dónde fluye el agua.':t<m?'El azul más oscuro indica mayor profundidad. Pulsa el mapa para consultar una celda.':t<m+30?'Ya no llueve. Observa qué zonas siguen recibiendo agua.':'Fin del recorrido. Selecciona una acumulación para verla de cerca.'
 if(guided){
  const part=t<m*.32?0:t<m*.6?1:t<m+15?2:3
  if(part!==chapter){
   chapter=part
   if((part===0&&!fit)||part===3)navigate(true)
   if(part===1)travel(1031927-bx,1207713-by,195,wide?Math.max(620,530*cv.clientHeight/cv.clientWidth):350,-.18,view3?1.1:tilt,false)
   if(part===2)navigate(false)
  }
  if(opt.mm)$('guide').textContent=[
   '1 / 4  ·  Lluvia sobre el terreno. Observa cómo aparecen las primeras acumulaciones.',
   '2 / 4  ·  Las flechas siguen el flujo del agua cerca del área de excavación.',
   opt.month?'3 / 4  ·  Observa el fondo del pit y sigue el volumen almacenado en verde.':'3 / 4  ·  Terreno original. Aún no hay excavación.',
   '4 / 4  ·  Después de la lluvia, los números señalan dónde sigue acumulada el agua.'
  ][part]
 }
 for(const b of document.querySelectorAll('[data-stop]'))b.classList.toggle('active',Math.abs(t-[0,m/2,m,m+30][+b.dataset.stop])<.75)
}

function display(j){
 frame=Math.min(j,F.length-1)
 const f=F[frame];if(!f)return
 $('scrub').value=f.t;$('time').textContent=f.t+' min';showStep(f.t)
 let deepest=0
 for(let i=0;i<N;i++)if(g.pit[i])deepest=Math.max(deepest,f.h[i])
 for(let [k,v] of Object.entries({total:f.rain,inside:f.inside,stored:f.stored,exit:f.exit,loss:f.loss}))$(k).textContent=vol(v)
 $('maxin').textContent=opt.month?dep(deepest):'Sin corte';$('maxall').textContent=dep(f.deep);$('area').textContent=fmt(f.wet)+' m²'
 const a=100*f.stored/f.rain,b=100*(f.stored+f.loss)/f.rain
 $('bar').style.background=f.rain?'linear-gradient(90deg,#1685d3 '+a+'%,#20ab98 '+a+'% '+b+'%,#d3a054 '+b+'%)':'#dae4e8'
 $('zones').innerHTML='';$('peak').disabled=!f.deep
 marks=groups(f.h);$('numbered').replaceChildren()
 for(let [i,{peak,k,v}] of marks.entries()){
  const pin=document.createElement('button');pin.textContent=i+1;pin.title='Acumulación '+(i+1);pin.onclick=()=>locate(peak);$('numbered').append(pin)
  const bt=document.createElement('button')
  bt.innerHTML='<em>'+(i+1)+'</em><span>'+(g.pit[peak]?'Pit':'Exterior')+' · '+fmt(k*dx*dx)+' m²<small>Máx. '+dep(f.h[peak])+'</small></span><b>'+vol(v)+' ↗</b>'
  bt.onclick=()=>locate(peak);$('zones').appendChild(bt)
 }
 if(!$('zones').children.length)$('zones').textContent='Sin zonas sobre el umbral.'
 paint();gl.update?.();render();plot()
}

function pause(){playing=false;$('play').textContent='▶';$('play').setAttribute('aria-label','Reproducir')}
function play(){
 if(playing){pause();return}
 pending=null
 if(!running&&frame===F.length-1)display(0)
 playing=true;clock=0;$('play').textContent='Ⅱ';$('play').setAttribute('aria-label','Pausar')
}
function animate(now){
 const dt=Math.min(150,now-lastTick)||0;lastTick=now
 if(playing&&F.length&&!document.hidden){
  const speed=Number($('speed').value)
  clock+=dt*speed
  const f=F[frame],next=F[frame+1]
  if(next){
   const delay=90000*(next.t-f.t)/(opt.minutes+30)
   if(clock>=delay){clock=Math.min(clock-delay,70);display(frame+1)}
  }else if(!running)pause()
  else clock=0
  if(!reduced&&now>=nextDraw){anim+=Math.min(90,now-nextDraw+32)*Math.min(1.4,speed);drawSky();nextDraw=now+31}
 }
 requestAnimationFrame(animate)
}
$('peak').onclick=()=>locate(F[frame]?.peak)
$('play').onclick=play
function jump(t){
 if(guided){transition++;setTour(false)}
 pause();if(!F.length)return
 pending=F.at(-1).t<t?t:null
 if(pending==null){$('progress').textContent='';display(F.reduce((a,f,i)=>Math.abs(f.t-t)<Math.abs(F[a].t-t)?i:a,0))}
 else $('progress').textContent='Buscando min '+t+'…'
}
$('scrub').oninput=e=>jump(+e.target.value)
document.querySelectorAll('[data-stop]').forEach(b=>b.onclick=()=>{if(opt)jump([0,opt.minutes/2,opt.minutes,opt.minutes+30][+b.dataset.stop])})
function setting(){
 dirty=true;$('apply').textContent='Simular cambios';$('caption').textContent=desc()+' · Sin aplicar'
 const mm=+$('mm').value
 document.querySelectorAll('[data-mm]').forEach(b=>b.classList.toggle('sel',+b.dataset.mm===mm))
 $('ref').textContent=({10:'Mediana de los días con ≥ 1 mm.',50.6:'P95 de los días con ≥ 1 mm.',80:'P99 de los días con ≥ 1 mm.',129:'Máximo diario · 15 de mayo de 2002.'})[mm]||'Total personalizado.'
}
function desc(){return opt?(opt.month?'Mes '+opt.month:'Original')+' · '+fmt(opt.mm,1)+' mm / '+opt.minutes+' min':''}
$('form').oninput=setting
document.querySelectorAll('[data-mm]').forEach(b=>b.onclick=()=>{$('mm').value=b.dataset.mm;setting()})

function expand(on){
 document.body.classList.toggle('wideview',on);$('expand').setAttribute('aria-pressed',on)
 $('expand').title=on?'Restaurar paneles (Esc)':'Ampliar mapa'
 $('expand').setAttribute('aria-label',$('expand').title)
 $('expand').querySelector('path').setAttribute('d',on?'M9 3v6H3M15 3v6h6M9 21v-6H3M15 21v-6h6':'M3 9V3h6M15 3h6v6M3 15v6h6M15 21h6v-6')
}
$('expand').onclick=()=>expand(!document.body.classList.contains('wideview'))
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!document.querySelector('dialog[open]'))expand(false)})
function enable(active){
 for(let id of ['scrub','play','tour'])$(id).disabled=!active
 $('exp').disabled=running||!active
}
function run(e){
 e?.preventDefault();if(!gl)return
 worker?.terminate();pause();setTour(false);dirty=false;F=[];frame=0;site=-1;running=true;pending=null;marks=[];$('numbered').replaceChildren()
 opt={month:+$('month').value,minutes:+$('minutes').value,mm:+$('mm').value,shape:$('shape').value,soil:+$('soil').value,rock:+$('rock').value,n:+$('rough').value,dt:2}
 wide=$('domain').value==='all'
 g=wide?regionalSurface(domainFiles.raw,domainFiles.stages,opt.month):surface(vals,opt.month)
 W=g.nx;H=g.ny;N=W*H;dx=g.dx||2;X=W*dx;Y=H*dx
 bx=wide?1031228.5:1031740;by=wide?1206488.5:1207441
 img=wide?domainFiles.ortho:domainFiles.pit
 C.width=W;C.height=H
 $('domainText').textContent=wide?'Vuelo · 167,13 ha · Celdas de 3 × 3 m':'Detalle · 16,58 ha · Celdas de 2 × 2 m'
 $('steps').children[1].textContent=opt.shape==='tri'&&opt.mm?'Pico de lluvia':'Mitad'
 enable(false);$('load').hidden=false;$('load').textContent='Preparando la lluvia…';$('apply').textContent='Reiniciar simulación'
 $('caption').textContent=desc();$('last').textContent=opt.minutes+30+' min';$('tend').innerHTML='<i></i>Lluvia <i></i>Agua en el pit'
 $('scrub').max=opt.minutes+30
 gl.rebuild();paint();gl.update?.();home()
 if(innerWidth<=950&&e)document.querySelector('.middle').scrollIntoView({block:'start'})
 worker=new Worker('motor.js?v=2')
 worker.onerror=()=>{$('load').hidden=false;$('load').textContent='No se pudo calcular. Vuelve a simular.';pause()}
 worker.onmessage=({data})=>{
  if(data){
   F.push(data)
   if(F.length===1){enable(true);$('load').hidden=true;display(0);if(!reduced)play()}
   if(pending!=null&&data.t>=pending)jump(pending)
   if(pending==null)$('progress').textContent='Cálculo '+Math.round(data.t/(opt.minutes+30)*100)+' %'
   if(!playing&&F.length%8===0)plot()
  }else{
   running=false;enable(true);$('apply').textContent=dirty?'Simular cambios':'Aplicar y reproducir';$('progress').textContent=''
   plot();worker.terminate()
  }
 }
 worker.postMessage({...g,...opt})
}
$('form').onsubmit=run
$('method').onclick=()=>$('info').showModal()
$('exp').onclick=()=>{pause();$('what').textContent=(wide?'Vuelo · ':'Detalle · ')+desc()+' · Minuto '+F[frame].t;$('export').showModal()}
document.querySelectorAll('.close').forEach(b=>b.onclick=()=>b.parentNode.close())
function download(name,s){
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([s],{type:'text/plain;charset=utf-8'}));a.download='HidroPIT_'+(wide?'vuelo':'detalle')+'_M'+opt.month+'_'+opt.mm+'mm_'+name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
}
$('csv').onclick=()=>download('balance.csv','dominio,celda_m,mes,lluvia_mm,duracion_min,patron,f_suelo_mm_h,f_pit_mm_h,n,tiempo_min,entrada_m3,infiltracion_m3,salida_m3,almacenado_m3,pit_m3,max_m,area_5cm_m2,error_m3\n'+F.map(f=>[wide?'vuelo':'detalle',dx,opt.month,opt.mm,opt.minutes,opt.shape,opt.soil,opt.rock,opt.n,f.t,...[f.rain,f.loss,f.exit,f.stored,f.inside,f.deep,f.wet,f.error].map(v=>v.toFixed(6))].join(',')).join('\n'))
$('asc').onclick=()=>{
 const f=F[frame],s=['ncols '+W,'nrows '+H,'xllcorner '+bx,'yllcorner '+by,'cellsize '+dx,'NODATA_value -9999']
 for(let y=H-1;y>=0;y--)s.push(Array.from({length:W},(_,x)=>isFinite(g.z[y*W+x])?f.h[y*W+x].toFixed(5):'-9999').join(' '))
 download('min'+f.t+'.asc',s.join('\n'))
}

async function init(){
 enable(false)
 const image=async file=>{const im=new Image();im.src=file;await im.decode();return im}
 const data=async file=>{const r=await fetch(file);if(!r.ok)throw Error(file);return new Uint16Array(await r.arrayBuffer())}
 const [v,raw,stages,ortho,pit,T]=await Promise.all([data('alturas.bin'),data('regional.bin'),data('etapas.bin'),image('vuelo.jpg'),image('orto.jpg'),import('./three.js').catch(()=>null)])
 vals=v;domainFiles={raw,stages,ortho,pit};img=ortho
 if(T&&cv.getContext('webgl2',{alpha:true,antialias:true})){
  gl=three(T);view3=true
 }else{flat=true;gl=canvas2();$('orbit').disabled=true;mode(false)}
 new ResizeObserver(resize).observe(map);resize();run();requestAnimationFrame(animate)
}
init().catch(e=>{$('load').textContent='No se cargó el modelo. Actualiza la página para volver a intentarlo.';console.error(e)})