(() => {
'use strict';
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const controller = new AbortController(), opts = {signal:controller.signal};
let office = 'lk';
function selectOffice(value) {
  office = value;
  $('#city').textContent = value === 'lk' ? 'COLOMBO' : 'TOKYO';
  $$('[data-office]').forEach(b => b.setAttribute('aria-pressed', b.dataset.office === value));
  $('#inquiry select').value=value;
  document.querySelectorAll('#scene .citypin').forEach((g,i)=>g.style.opacity=(i===0)===(value==='lk')?'1':'.68');
  document.dispatchEvent(new CustomEvent('miraiway:office',{detail:{office:value}}));
}
$$('[data-office]').forEach(b => b.onclick=()=>selectOffice(b.dataset.office));
$('[data-picker]').onclick=()=>$('#picker').showModal();
$$('[data-pick]').forEach(b=>b.onclick=()=>{selectOffice(b.dataset.pick);$('#picker').close()});
$$('.close').forEach(b=>b.onclick=()=>b.closest('dialog').close());
$$('dialog').forEach(d=>d.onclick=e=>{if(e.target===d){const r=d.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)d.close()}});
$('#inquire').onclick=()=>$('#inquiry').showModal();
$$('[data-inquiry]').forEach(b=>b.onclick=()=>{selectOffice(b.dataset.inquiry);$('#inquiry').showModal()});
$('form').onsubmit=e=>{
  e.preventDefault(); const data=new FormData(e.target);
  const draft=['MiraiWay お問い合わせ',e.target.office.selectedOptions[0].textContent,data.get('name'),data.get('email'),'',data.get('message')].join('\n');
  const url=URL.createObjectURL(new Blob([draft],{type:'text/plain;charset=utf-8'})),a=document.createElement('a');
  a.href=url;a.download='MiraiWay-inquiry.txt';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  $('form output').textContent='下書きのダウンロードを開始しました。';
};
$('#share').onclick=async()=>{try{if(navigator.share && /^https?:$/.test(location.protocol)){await navigator.share({title:document.title,url:location.href});return}}catch(e){if(e.name==='AbortError')return}
$('#shareurl').value=location.href;$('#copied').textContent='';$('#sharing').showModal()};
$('#copy').onclick=async()=>{try{await navigator.clipboard.writeText($('#shareurl').value);$('#copied').textContent='コピーしました。'}catch{$('#shareurl').select();$('#copied').textContent='選択したURLをコピーしてください。'}};
const menu=$('.mobileMenu');
function toggleMenu(open){$('header').classList.toggle('open',open);menu.setAttribute('aria-expanded',open)}
menu.onclick=()=>toggleMenu(menu.getAttribute('aria-expanded')==='false');
$$('nav a').forEach(a=>a.onclick=()=>toggleMenu(false));
document.addEventListener('keydown',e=>{if(e.key==='Escape')toggleMenu(false)},opts);
if(!motion.matches){
 const lock=$('#lock'), logo=lock.querySelector('img');
 lock.classList.add('active');
 // Sample the unmodified mark and draw only the approaching particles.
 logo.decode().then(()=>{
  if(!lock.classList.contains('active'))return;
  const mask=document.createElement('canvas');mask.width=mask.height=80;
  const sample=mask.getContext('2d');sample.drawImage(logo,0,0,80,80);
  const pixels=sample.getImageData(0,0,80,80).data, points=[];
  for(let y=0;y<80;y+=2)for(let x=0;x<80;x+=2){
   const i=(y*80+x)*4;if(pixels[i+3]>150)points.push([x-40,y-40,pixels[i+2]>pixels[i]?'#7296c5':'#e0a33a'])}
  const layer=document.createElement('canvas');layer.width=320;layer.height=200;layer.style.position='absolute';lock.append(layer);
  const ctx=layer.getContext('2d'),start=performance.now();
  function converge(now){const f=Math.max(0,1-(now-start)/550);ctx.clearRect(0,0,320,200);
   points.forEach(([x,y,c],i)=>{ctx.fillStyle=c;ctx.fillRect(160+x+Math.cos(i*.4+f)*100*f,100+y+Math.sin(i*.4+f)*64*f,1.4,1.4)});
   if(f>0&&!document.hidden&&!motion.matches)requestAnimationFrame(converge);else layer.remove()}
  requestAnimationFrame(converge)
 }).catch(()=>{});
 lock.addEventListener('animationend',e=>{if(e.target===lock)lock.classList.remove('active')},{once:false});
}
new IntersectionObserver(([e],o)=>{if(e.isIntersecting){e.target.classList.add('in');o.disconnect()}}).observe($('.flaps'));

// Shared scene lifecycle. A renderer receives local elapsed time and a repaint callback.
function schedule(node,draw){
  let frame=0, visible=false, elapsed=0,prev=0, enabled=true;
  function tick(now){frame=0;elapsed+=prev?Math.min(now-prev,40):0;prev=now;
    draw(motion.matches?0:elapsed/1000);if(!motion.matches)frame=requestAnimationFrame(tick)}
  function refresh(){cancelAnimationFrame(frame);frame=0;prev=0;if(enabled&&visible&&!document.hidden)frame=requestAnimationFrame(tick)}
  const io=new IntersectionObserver(([e])=>{visible=e.isIntersecting;refresh()});io.observe(node);
  const ro=new ResizeObserver(refresh);ro.observe(node);
  document.addEventListener('visibilitychange',refresh,opts);motion.addEventListener('change',refresh,opts);
  return {refresh,pause(){enabled=false;refresh()},resume(){enabled=true;refresh()},dispose(){enabled=false;refresh();io.disconnect();ro.disconnect();document.removeEventListener('visibilitychange',refresh);motion.removeEventListener('change',refresh)}};
}
function size(canvas){const d=Math.min(devicePixelRatio||1,1.75),w=Math.max(1,Math.round(canvas.clientWidth*d)),h=Math.max(1,Math.round(canvas.clientHeight*d));if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}return [w,h,d]}
// One playhead drives the Meridian layer, the particle projection and the final seam.
const home = $('#home'), stage = $('.stage'), space = $('.space');
home.classList.add('enhanced');
let progress = 0;
function ramp(start,end,value) {
  const u=Math.max(0,Math.min(1,(value-start)/(end-start)));
  return u*u*(3-2*u);
}
function updateJourney() {
  const top=parseFloat(getComputedStyle(home).getPropertyValue('--camera-top'));
  const distance=home.offsetHeight-stage.offsetHeight;
  progress=motion.matches||distance<=0?0:Math.max(0,Math.min(1,(top-home.getBoundingClientRect().top)/distance));
  home.style.setProperty('--earth',1-ramp(.09,.42,progress));
  home.style.setProperty('--copy',1-ramp(.06,.29,progress));
  home.style.setProperty('--particles',ramp(.03,.23,progress));
  home.style.setProperty('--seam',ramp(.93,1,progress));
  const hide=progress>.30;
  for(const node of [$('.intro'),$('.bar')])node.inert=hide;
  document.dispatchEvent(new CustomEvent('miraiway:journey',{detail:{progress}}));
}
let pending=false;
function requestJourney(){if(!pending){pending=true;requestAnimationFrame(()=>{pending=false;updateJourney()})}}
addEventListener('scroll',requestJourney,{passive:true});
new ResizeObserver(requestJourney).observe(stage);
motion.addEventListener('change',requestJourney);
updateJourney();
const pathVertex=`
attribute float a;uniform float t,ending,flatten,side,arrival;uniform vec2 screen,pointer,origin;uniform float radius,descent;
varying vec3 tint;
void main(){
 float k=floor(a/480.0), u=fract(a/480.0);
 float angle=u*14.0-t*.6+k*2.0944;
 float wave=sin(3.14159*u)*(1.0-smoothstep(.25,.92,u))*(1.0-flatten);
 vec2 p;
 if(ending>.5){
   float z=cos(angle)*wave;
   p=vec2(u*2.-1.,sin(angle)*wave*.74/(1.-z*.15));
   // The incoming particles retain their spherical coordinates as the camera opens onto the road.
   float lat=asin(2.*u-1.),lon=a*2.39996;
   vec3 earth=vec3(cos(lat)*sin(lon),sin(lat),cos(lat)*cos(lon));
   vec2 globe=origin+earth.xy*vec2(2.*radius/screen.x,2.*radius/screen.y);
   p=mix(globe,p,arrival); p.y-=descent*(1.-2./screen.y);
   tint=mix(k<.5?vec3(.045,.18,.435):(k<1.5?vec3(.13,.39,.72):vec3(.88,.64,.23)),vec3(.88,.64,.23),max(flatten,smoothstep(.55,.88,u)));
   gl_PointSize=1.8+z*.75;
 }else{
   float v=fract(u*.08+t*.095+side*.5); if(side>.5)v=1.-v;
   vec2 A=vec2(282.18,323.5),B=vec2(301.18,102.),C=vec2(480.99,202.);
   vec2 q=(1.-v)*(1.-v)*A+2.*(1.-v)*v*B+v*v*C;
   float swirl=sin(a*3.1+t)*(.3+4.*exp(-.01*distance(q,pointer)));
   q+=vec2(sin(a*3.),cos(a*4.))*swirl;float scale=min(screen.x/750.,screen.y/580.);
   p=(q-vec2(375.,290.))*scale/screen*vec2(2.,-2.);
   tint=vec3(1.,.79,.47); gl_PointSize=1.3;
 }
 gl_Position=vec4(p,0.,1.);
}`;
// SVG keeps the three strands legible through context loss or GPU denial.
function installRibbonFallback(){
 const ns='http://www.w3.org/2000/svg';
 const svg=document.createElementNS(ns,'svg');
 svg.setAttribute('aria-hidden','true');
 svg.setAttribute('viewBox','0 0 1000 400');
 svg.setAttribute('preserveAspectRatio','none');
 svg.classList.add('ribbon-fallback');
 $('#ribbon').after(svg);
 const strands=['#3165a4','#72a5d9','#e0a33a'].map(color=>{
   const line=document.createElementNS(ns,'polyline');
   line.setAttribute('stroke',color);line.setAttribute('fill','none');
   line.setAttribute('vector-effect','non-scaling-stroke');
   svg.append(line);return line;
 });
 function draw(){
   if(!$('#ribbon').classList.contains('flat'))return;
   const unfold=ramp(.10,.53,progress),flat=ramp(.55,.83,progress);
   const center=200+198*ramp(.78,.97,progress);
   strands.forEach((line,k)=>{
     const points=[];
     for(let i=0;i<=120;i++){
       const u=i/120;
       const height=105*Math.sin(Math.PI*u)*(1-flat);
       const y=center+height*Math.sin(14*u+k*2*Math.PI/3);
       points.push((500+(u-.5)*1000*unfold).toFixed(1)+','+y.toFixed(1));
     }
     line.setAttribute('points',points.join(' '));
   });
 }
 document.addEventListener('miraiway:journey',draw);
 new MutationObserver(draw).observe($('#ribbon'),{attributes:true,attributeFilter:['class']});
 draw();
}
installRibbonFallback();
function mountPath(canvas,ending=false){
 const gl=canvas.getContext('webgl',{alpha:true,antialias:false,premultipliedAlpha:false});
 if(!gl){canvas.classList.add('flat');return ()=>{}}
 let program,buffer,loc,mouse=[-500,-500];
 function init(){
  program=gl.createProgram();
  for(const [kind,src] of [[gl.VERTEX_SHADER,pathVertex],[gl.FRAGMENT_SHADER,'precision mediump float; varying vec3 tint; void main(){gl_FragColor=vec4(tint,.88);}']]){
   const shader=gl.createShader(kind);gl.shaderSource(shader,src);gl.compileShader(shader);gl.attachShader(program,shader);gl.deleteShader(shader)}
  gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))return false;
  gl.useProgram(program);buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
  gl.bufferData(gl.ARRAY_BUFFER,Float32Array.from({length:1440},(_,i)=>i),gl.STATIC_DRAW);
  const pos=gl.getAttribLocation(program,'a');gl.enableVertexAttribArray(pos);gl.vertexAttribPointer(pos,1,gl.FLOAT,false,0,0);
  loc=Object.fromEntries(['t','ending','flatten','side','arrival','screen','pointer','origin','radius','descent'].map(k=>[k,gl.getUniformLocation(program,k)]));return true
 }
 if(!init()){canvas.classList.add('flat');return ()=>{}}
 const view=schedule(canvas,time=>{const [w,h]=size(canvas);gl.viewport(0,0,w,h);gl.clear(gl.COLOR_BUFFER_BIT);
  const flat=ramp(.55,.83,progress);
  if(ending){
    const box=canvas.getBoundingClientRect(),earth=$('#scene').getBoundingClientRect();
    const scale=Math.min(earth.width/750,earth.height/580);
    const cx=earth.left-box.left+earth.width/2+2*scale,cy=earth.top-box.top+earth.height/2-8*scale;
    gl.uniform2f(loc.origin,2*cx/box.width-1,1-2*cy/box.height);
    gl.uniform1f(loc.radius,225*scale*w/box.width);
    gl.uniform1f(loc.descent,ramp(.78,.97,progress));
  }
  gl.uniform1f(loc.arrival,ramp(.18,.54,progress));gl.uniform1f(loc.t,time);gl.uniform1f(loc.side,office==='jp'?1:0);gl.uniform1f(loc.ending,+ending);gl.uniform1f(loc.flatten,flat);
  gl.uniform2f(loc.screen,w,h);gl.uniform2fv(loc.pointer,mouse);gl.drawArrays(gl.POINTS,0,ending?1440:100)});
 const controls=new AbortController();const on={signal:controls.signal};
 canvas.addEventListener('pointermove',e=>{const r=canvas.getBoundingClientRect(),s=Math.min(r.width/750,r.height/580);mouse=[375+(e.clientX-r.left-r.width/2)/s,290+(e.clientY-r.top-r.height/2)/s]},on);
 canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();view.pause();canvas.classList.add('flat')},on);
 canvas.addEventListener('webglcontextrestored',()=>{if(init()){canvas.classList.remove('flat');view.resume()}},on);
 document.addEventListener('miraiway:office',view.refresh,on);
 return ()=>{controls.abort();view.dispose();gl.deleteBuffer(buffer);gl.deleteProgram(program)}
}
// Replacement adapter receives the scene container and office state.
let heroVisible=true;
function orbitVisibility(){document.body.classList.toggle('inactive',!heroVisible||document.hidden)}
new IntersectionObserver(([e])=>{heroVisible=e.isIntersecting;orbitVisibility()}).observe($('#home'));
document.addEventListener('visibilitychange',orbitVisibility,opts);
let unmount=mountPath($('.routefx'));
window.MiraiWay={mountMeridian(adapter){unmount();const host=$('#scene');host.replaceChildren();unmount=adapter(host,{office,progress,journeyEvent:'miraiway:journey',event:'miraiway:office'})||(()=>{})}};
mountPath($('#ribbon'),true);
function mountMatrix(canvas){
 const ctx=canvas.getContext('2d');if(!ctx)return;
 const tmp=document.createElement('canvas');tmp.width=185;tmp.height=27;
 const pen=tmp.getContext('2d',{willReadFrequently:true});
 const glyphs=['MIRAIWAY','JAPAN','SRI LANKA','ONE PATH'].map(word=>{
  pen.clearRect(0,0,185,27);pen.font='bold 25px monospace';pen.fillText(word,1,22);
  const data=pen.getImageData(0,0,185,27).data,points=[];
  for(let x=0;x<185;x+=2)for(let y=0;y<27;y+=2)if(data[(y*185+x)*4+3]>90)points.push([x,y]);return points});
 schedule(canvas,t=>{let [w,h,d]=size(canvas);ctx.clearRect(0,0,w,h);const step=Math.floor(t/3)%4,ac=glyphs[step],bc=glyphs[(step+1)%4];
  let f=Math.max(0,(t%3-2)/1);f=f*f*(3-2*f);const scale=Math.min(w/150,h/28);ctx.fillStyle='#d6b67b';
  const count=Math.max(ac.length,bc.length);for(let i=0;i<count;i++){const a=ac[Math.floor(i*ac.length/count)],b=bc[Math.floor(i*bc.length/count)];
   ctx.fillRect((a[0]+(b[0]-a[0])*f)*scale,(a[1]+(b[1]-a[1])*f)*scale,Math.max(d,scale*.85),Math.max(d,scale*.85))}})
}
mountMatrix($('#matrix'));
})();
