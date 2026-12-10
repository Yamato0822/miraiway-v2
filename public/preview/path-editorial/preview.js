(() => {
'use strict';
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const controller = new AbortController(), opts = {signal:controller.signal};
let office = 'lk';
let mountRevision=0;
function selectOffice(value) {
  office = value;
  $('#city').textContent = value === 'lk' ? 'COLOMBO → TOKYO' : 'TOKYO → COLOMBO';
  $('.direction').textContent=value==='lk'?'コロンボから、東京へ。':'東京から、コロンボへ。';
  $('#coordinates').textContent=value==='lk'?'6.93°N 79.86°E':'35.68°N 139.69°E';
  $('#home').dataset.office=value;
  const line=$('.hero-line');line.classList.remove('pulse');void line.offsetWidth;line.classList.add('pulse');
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
// The rest of the site remains usable when a scene or WebGL is unavailable.
const home=$('#home');
function staticLanding(){
 home.classList.add('landed');home.style.setProperty('--lock','1');
 home.style.setProperty('--globe','0');home.style.setProperty('--line','1');
 $('#altitude').textContent='DISTANCE 6,860 KM — CONNECTED';
 selectOffice('lk');
}
window.MiraiWay={
 async mountMeridian(loadScene){
   const revision=++mountRevision;
   const previous=this.bridge;
   if(previous)previous.dispose();
   const {createBridge}=await import('./meridianBridge.js');
   if(revision!==mountRevision)return;
   this.bridge=createBridge({home,selectOffice,initialOffice:office==='jp'?'japan':'lanka',onComplete:destination=>{
     home.classList.add('landed');
     $('#coordinates').textContent=destination==='lanka'?'6.93°N 79.86°E':'35.68°N 139.69°E';
     if(destination!==(office==='jp'?'japan':'lanka'))selectOffice(destination==='japan'?'jp':'lk');
   }});
   await this.bridge.mount(loadScene);
 }
};
window.MiraiWay.mountMeridian(()=>import('./particleScene.js')).catch(staticLanding);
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
