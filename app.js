'use strict'
const $=s=>document.getElementById(s),fmt=(x,n=0)=>x.toLocaleString('es-CO',{minimumFractionDigits:n,maximumFractionDigits:n}),vol=x=>fmt(x)+' m³',dep=x=>fmt(100*x,1)+' cm'
const W=190,H=220,N=W*H,cv=$('view'),map=$('map')
const XY=i=>[(i%W)*2+1,Math.floor(i/W)*2+1]
const C=document.createElement('canvas'),color=C.getContext('2d');C.width=W;C.height=H
let vals,img,workerURL,worker,g,opt,F=[],frame=0,playing=false,dirty=false,site=-1,view3,gl,flat,base=true,photo=true,az=.30,tilt=.86,span=248,cx=190,cy=274,focus=186
let firstPlay=true,nextDraw=0,start=0,running=false,cache
const ramp=[[140,234,232],[40,198,238],[7,142,234],[18,87,197],[23,45,142]]
function paint(){
 const pic=color.createImageData(W,H),a=pic.data,d=F[frame]?.h
 for(let i=0;i<N;i++){
  const v=d?.[i]||0,k=i*4
  if(v<.01)continue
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
  b.drawImage(img,0,0,W,H)
  const buf=b.getImageData(0,0,W,H),a=buf.data
  for(let i=0;i<N;i++){
   const k=((H-1-Math.floor(i/W))*W+i%W)*4
   if(!isFinite(g.z[i])){a[k+3]=0;continue}
   let diff=(g.z[i+1]-g.z[i-1]+g.z[i-W]-g.z[i+W])||0
   let shade=1+Math.min(.32,Math.max(-.48,diff*.09))
   for(let t=0;t<3;t++)a[k+t]=(g.pit[i]?[168,149,122][t]:photo?a[k+t]:[167,181,165][t])*shade
  }
  b.putImageData(buf,0,0)
 }
 let c=cv.getContext('2d')
 const pp=i=>{const [x,y]=XY(i);return [cv.clientWidth/2+(x-cx)*cv.clientHeight/span,cv.clientHeight*(.5-(y-cy)/span)]}
 function render(){
  const s=cv.height/span
  c.clearRect(0,0,cv.width,cv.height);c.save();c.translate(cv.width/2-cx*s,cv.height/2+cy*s)
  c.drawImage(bg,0,-440*s,380*s,440*s);c.scale(1,-1);c.imageSmoothingEnabled=false;c.drawImage(C,0,0,380*s,440*s);c.restore()
 }
 return {render,rebuild,pp,hit:(x,y)=>pixel(cx+(x-cv.clientWidth/2)*span/cv.clientHeight,cy-(y-cv.clientHeight/2)*span/cv.clientHeight)}
}
function pixel(x,y){return x<0||x>=380||y<0||y>=440?-1:Math.floor(x/2)+W*Math.floor(y/2)}
function three(T){
 const r=new T.WebGLRenderer({canvas:cv,alpha:true,antialias:true}),s=new T.Scene(),cam=new T.OrthographicCamera(-1,1,1,-1,.1,2000)
 let geo=new T.BufferGeometry(),xyz=new Float32Array(3*N),uv=new Float32Array(N*2),idx=[],cut=new Float32Array(N),height=new Float32Array(N)
 const tex=new T.Texture(img),water=new T.CanvasTexture(C)
 tex.needsUpdate=true;water.flipY=false;water.magFilter=water.minFilter=T.NearestFilter;water.generateMipmaps=false
 const attr=(name,a,k)=>geo.setAttribute(name,new T.BufferAttribute(a,k))
 attr('position',xyz,3);attr('uv',uv,2);attr('cut',cut,1);attr('depthM',height,1)
 const uniforms={pic:{value:tex},wet:{value:water},photo:{value:1}}
 const mat=new T.ShaderMaterial({side:T.DoubleSide,uniforms,vertexShader:`
 attribute float cut,depthM;varying vec2 st;varying vec3 nor;varying float pit,z;
 void main(){
 st=uv;nor=normal;pit=cut;z=position.y;
 gl_Position=projectionMatrix*modelViewMatrix*vec4(position+vec3(0.,depthM,0.),1.);
 }`,fragmentShader:`
 uniform sampler2D pic,wet;uniform float photo;varying vec2 st;varying vec3 nor;varying float pit,z;
 void main(){
 vec3 n=normalize(nor);
 vec3 ortho=texture2D(pic,vec2(st.x*380./381.,st.y*440./441.)).rgb;
 vec3 land=mix(vec3(.63,.69,.63)+.003*(z-190.),ortho,photo);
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
  idx=[]
  for(let i=0;i<N;i++){
   const [x,y]=XY(i)
   xyz.set([x,isFinite(g.z[i])?g.z[i]:190,-y],i*3);uv.set([x/380,y/440],i*2)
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
  cam.position.set(cx+650*Math.sin(az)*Math.cos(tilt),focus+650*Math.sin(tilt),-cy+650*Math.cos(az)*Math.cos(tilt))
  cam.lookAt(cx,focus,-cy);cam.updateProjectionMatrix();cam.updateMatrixWorld()
  uniforms.photo.value=photo?1:0;r.render(s,cam)
 }
 return {render,rebuild,resize:()=>r.setSize(cv.width,cv.height,false),update:()=>{
  if(F[frame])height.set(F[frame].h);else height.fill(0)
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
 gl.render();$('arrow').style.transform='rotate('+(-az)+'rad)'
 const valid=site>=0&&Number.isFinite(g.z[site])
 let x,y
 if(valid)[x,y]=gl.pp(site)
 const off=!valid||x<0||x>cv.clientWidth||y<0||y>cv.clientHeight
 $('point').hidden=$('tip').hidden=off
 if(off)return
 const [e,n]=XY(site),d=F[frame]?.h[site]||0
 Object.assign($('point').style,{left:x+'px',top:y+'px'})
 Object.assign($('tip').style,{left:Math.min(cv.clientWidth-183,Math.max(5,x-88))+'px',top:(y>135?y-125:y+14)+'px'})
 $('tip').innerHTML='<b>'+dep(d)+' de agua</b><br>Cota '+fmt(g.z[site],2)+' m · '+fmt(d*4,2)+' m³<br>E '+(1031740+e)+'<br>N '+(1207441+n)+'<br><small>Celda de 4 m² · EPSG:3116</small>'
}
function resize(){
 for(const c of [cv,$('rain'),$('chart')]){
  const scale=Math.min(devicePixelRatio,2);c.width=Math.round(c.clientWidth*scale);c.height=Math.round(c.clientHeight*scale)
 }
 gl?.resize?.();render();plot()
}
function home(full=false){
 span=full?Math.max(500,410*cv.clientHeight/cv.clientWidth):Math.max(216,202*cv.clientHeight/cv.clientWidth)
 cx=190;cy=full?220:274;focus=full?193:187;az=view3?.27:0;tilt=view3?.93:Math.PI/2-.00001;site=-1;render()
}
function mode(on){
 if(flat&&on)return
 view3=on;$('orbit').classList.toggle('sel',on);$('plan').classList.toggle('sel',!on)
 tilt=on?.93:Math.PI/2-.00001;az=on?.27:0;render()
}
function zoom(k){span=Math.max(36,Math.min(1020,span*k));render()}
$('home').onclick=()=>home();$('full').onclick=()=>{mode(false);home(true)}
$('plan').onclick=()=>mode(false);$('orbit').onclick=()=>mode(true)
$('plus').onclick=()=>zoom(.75);$('minus').onclick=()=>zoom(1.33)
$('base').onclick=()=>{photo=!photo;$('base').textContent=photo?'Ortofoto':'Relieve';if(flat)gl.rebuild();render()}
$('drops').onclick=()=>{base=!base;$('drops').setAttribute('aria-pressed',base)}
let drag=null
cv.oncontextmenu=e=>e.preventDefault()
cv.onpointerdown=e=>{drag={x:e.clientX,y:e.clientY,cx,cy,az,tilt,pan:e.shiftKey||e.button===2||!view3};cv.setPointerCapture(e.pointerId)}
cv.onpointermove=e=>{
 if(!drag)return
 const dx=e.clientX-drag.x,dy=e.clientY-drag.y
 if(drag.pan){
  let k=span/cv.clientHeight
  cx=Math.min(380,Math.max(0,drag.cx-k*(dx*Math.cos(az)-dy*Math.sin(az)/Math.sin(tilt))))
  cy=Math.min(440,Math.max(0,drag.cy+k*(dy*Math.cos(az)/Math.sin(tilt)+dx*Math.sin(az))))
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
   const a=stack.pop();k++;v+=4*d[a]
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
 if(innerWidth<=950)map.scrollIntoView({block:'start'})
 if(i==null||running)return
 pause();site=i;[cx,cy]=XY(i);focus=g.z[i];span=115;render()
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
function display(j){
 frame=Math.min(j,F.length-1)
 const f=F[frame];if(!f)return
 $('scrub').value=f.t;$('time').textContent=f.t+' min';$('phase').textContent=f.t<opt.minutes?'Lluvia · '+fmt(rate(f.t),1)+' mm/h':f.t===opt.minutes?'Fin de lluvia':'Después de la lluvia'
 let deepest=0
 for(let i=0;i<N;i++)if(g.pit[i])deepest=Math.max(deepest,f.h[i])
 for(let [k,v] of Object.entries({total:f.rain,inside:f.inside,stored:f.stored,exit:f.exit,loss:f.loss}))$(k).textContent=vol(v)
 $('maxin').textContent=opt.month?dep(deepest):'Sin corte';$('maxall').textContent=dep(f.deep);$('area').textContent=fmt(f.wet)+' m²'
 const a=100*f.stored/f.rain,b=100*(f.stored+f.loss)/f.rain
 $('bar').style.background=f.rain?'linear-gradient(90deg,#1685d3 '+a+'%,#20ab98 '+a+'% '+b+'%,#d3a054 '+b+'%)':'#dae4e8'
 $('zones').innerHTML='';$('peak').disabled=!f.deep
 for(let {peak,k,v} of groups(f.h)){
  const bt=document.createElement('button')
  bt.innerHTML='<span>'+(g.pit[peak]?'Pit':'Exterior')+' · '+fmt(k*4)+' m²<small>Máx. '+dep(f.h[peak])+'</small></span><b>'+vol(v)+' ↗</b>'
  bt.onclick=()=>locate(peak);$('zones').appendChild(bt)
 }
 if(!$('zones').children.length)$('zones').textContent='Sin zonas sobre el umbral.'
 paint();gl.update?.();render();plot()
}
function pause(){playing=false;$('play').textContent='▶'}
function play(){
 if(playing){pause();return}
 if(firstPlay||frame===F.length-1)display(0)
 firstPlay=false
 playing=true;nextDraw=performance.now()+170;$('play').textContent='Ⅱ'
}
function animate(now){
 if(playing&&now>=nextDraw){
  if(frame<F.length-1)display(frame+1);else pause()
  nextDraw=now+180/Number($('speed').value)
 }
 const rc=$('rain'),p=rc.getContext('2d')
 if(playing&&base&&F.length&&rate(F[frame].t)>0&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
  p.clearRect(0,0,rc.width,rc.height)
  p.beginPath()
  for(let i=0;i<Math.min(460,rate(F[frame].t)*3.4);i++){
   const y=((i*13.465+now*(.00078+(i%9)*.000025))%1)*rc.height,x=(i*203.13-y*.18+rc.width*2)%rc.width
   p.moveTo(x,y);p.lineTo(x-2,y+12)
  }
  p.strokeStyle='#d5f8ff97';p.lineWidth=1.5;p.stroke();cache=true
 }else if(cache){p.clearRect(0,0,rc.width,rc.height);cache=false}
 requestAnimationFrame(animate)
}
$('peak').onclick=()=>locate(F[frame]?.peak)
$('play').onclick=play
$('scrub').oninput=e=>{firstPlay=false;pause();const t=+e.target.value;display(F.reduce((a,f,i)=>Math.abs(f.t-t)<Math.abs(F[a].t-t)?i:a,0))}
function setting(){
 dirty=true;$('apply').textContent='Simular cambios';$('caption').textContent=desc()+' · Sin aplicar'
 const mm=+$('mm').value
 document.querySelectorAll('[data-mm]').forEach(b=>b.classList.toggle('sel',+b.dataset.mm===mm))
 $('ref').textContent=({10:'Mediana de los días con ≥ 1 mm.',50.6:'P95 de los días con ≥ 1 mm.',80:'P99 de los días con ≥ 1 mm.',129:'Máximo diario · 15 de mayo de 2002.'})[mm]||'Total personalizado.'
}
function desc(){return opt?(opt.month?'Mes '+opt.month:'Original')+' · '+fmt(opt.mm,1)+' mm / '+opt.minutes+' min':''}
$('form').oninput=setting
document.querySelectorAll('[data-mm]').forEach(b=>b.onclick=()=>{$('mm').value=b.dataset.mm;setting()})
function enable(active){
 for(let id of ['exp','scrub','play','apply'])$(id).disabled=!active
}
function run(e){
 e?.preventDefault();if(!gl)return
 worker?.terminate();pause();firstPlay=true;dirty=false;F=[];frame=0;site=-1;running=true
 opt={month:+$('month').value,minutes:+$('minutes').value,mm:+$('mm').value,shape:$('shape').value,soil:+$('soil').value,rock:+$('rock').value,n:+$('rough').value,dt:2}
 g=surface(vals,opt.month)
 enable(false);$('load').hidden=false;$('load').textContent='Calculando…';$('apply').textContent='Calculando…'
 $('caption').textContent=desc();$('last').textContent=opt.minutes+30+' min';$('tend').textContent='Lluvia (azul) · Volumen en pit (verde)'
 $('scrub').max=opt.minutes+30
 gl.rebuild();paint();gl.update?.();home()
 if(innerWidth<=950&&e)map.scrollIntoView({block:'start'})
 worker=new Worker(workerURL)
 worker.onerror=()=>{$('load').textContent='No se pudo calcular. Vuelve a simular.';$('apply').disabled=false}
 worker.onmessage=({data})=>{
  if(data){
   F.push(data)
   if(F.length===1||F.length%6===0){
    $('load').textContent='Calculando · '+Math.round(data.t/(opt.minutes+30)*100)+' %';display(F.length-1)
   }
  }else{
   running=false;enable(true);$('apply').textContent=dirty?'Simular cambios':'Simular lluvia';$('load').hidden=true
   display(F.findIndex(f=>f.t===opt.minutes))
   worker.terminate()
  }
 }
 worker.postMessage({...g,...opt})
}
$('form').onsubmit=run
$('method').onclick=()=>$('info').showModal()
$('exp').onclick=()=>{pause();$('what').textContent=desc()+' · Minuto '+F[frame].t;$('export').showModal()}
document.querySelectorAll('.close').forEach(b=>b.onclick=()=>b.parentNode.close())
function download(name,s){
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([s],{type:'text/plain;charset=utf-8'}));a.download='HidroPIT_M'+opt.month+'_'+opt.mm+'mm_'+name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
}
$('csv').onclick=()=>download('balance.csv','mes,lluvia_mm,duracion_min,patron,f_suelo_mm_h,f_pit_mm_h,n,tiempo_min,entrada_m3,infiltracion_m3,salida_m3,almacenado_m3,pit_m3,max_m,area_5cm_m2,error_m3\n'+F.map(f=>[opt.month,opt.mm,opt.minutes,opt.shape,opt.soil,opt.rock,opt.n,f.t,...[f.rain,f.loss,f.exit,f.stored,f.inside,f.deep,f.wet,f.error].map(v=>v.toFixed(6))].join(',')).join('\n'))
$('asc').onclick=()=>{
 const f=F[frame],s=['ncols 190','nrows 220','xllcorner 1031740','yllcorner 1207441','cellsize 2','NODATA_value -9999']
 for(let y=H-1;y>=0;y--)s.push(Array.from({length:W},(_,x)=>isFinite(g.z[y*W+x])?f.h[y*W+x].toFixed(5):'-9999').join(' '))
 download('min'+f.t+'.asc',s.join('\n'))
}
async function init(){
 enable(false)
 img=new Image();img.src='orto.jpg'
 const [buffer,,T]=await Promise.all([fetch('alturas.bin').then(r=>r.arrayBuffer()),img.decode(),import('./three.js').catch(()=>null)])
 vals=new Uint16Array(buffer);workerURL='motor.js'
 if(T&&cv.getContext('webgl2',{alpha:true,antialias:true})){
  gl=three(T);view3=true
 }else{flat=true;gl=canvas2();$('orbit').disabled=true;mode(false)}
 new ResizeObserver(resize).observe(map);resize();run();requestAnimationFrame(animate)
}
init().catch(e=>{$('load').textContent='No se cargó el modelo. Abre el sitio con un servidor web.';console.error(e)})