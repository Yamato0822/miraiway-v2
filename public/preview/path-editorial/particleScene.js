// Reference Meridian adapter. Land points are Natural Earth longitude/latitude in hundredths of a degree.
const vertex = `
attribute vec2 geo, mark;
attribute float seed;
uniform vec2 view, camera;
uniform float t, progress, radius, direction, badge, pixel;
varying vec4 color;
void main(){
  float u=fract(seed*.618034), k=mod(seed,3.);
  float lat=geo.y, lon=geo.x-camera.x;
  vec3 globe=vec3(cos(lat)*sin(lon),sin(lat)*cos(camera.y)-cos(lat)*cos(lon)*sin(camera.y),
                  sin(lat)*sin(camera.y)+cos(lat)*cos(lon)*cos(camera.y));
  float unfold=smoothstep(.02,.30,progress);
  float flattening=smoothstep(.30,.75,progress);
  float lock=smoothstep(.75,.97,progress);
  float echo=smoothstep(.96,1.,progress);
  float phase=u*12.+k*2.0944-direction*t*1.3;
  float band=fract(seed*.173)-.5;
  float wave=sin(3.14159*u)*(1.-flattening);
  float depth=cos(phase)*wave*.19;
  // Slightly wider FOV at the crest, then dolly back onto the plane.
  float focal=1./(1.+.09*sin(3.14159*flattening));
  vec2 road=vec2((u-.5)*view.x*.96, (sin(phase)*.81+band*.18)*wave*radius);
  road*=focal/(1.-depth);
  vec2 pos=mix(globe.xy*radius,road,unfold);
  pos=mix(pos,mark*badge,lock);
  if(progress>.97 && mod(seed,7.)<1.)pos=mix(pos,vec2((u-.5)*view.x*.96,sin(u*14.-t*direction)*2.*pixel),echo);
  pos.y+=view.y*.01;
  vec3 ink=k<.5?vec3(0.,.1098,.3216):k<1.5?vec3(.0431,.1804,.4353):vec3(.8784,.6392,.2275);
  vec3 ribbon=mix(ink,vec3(.72,.83,.94),.23+.16*cos(phase));
  vec3 c=mix(vec3(.55,.69,.81)*(.6+.4*globe.z),ribbon,unfold);
  c=mix(c,vec3(.8784,.6392,.2275),flattening);
  c=mix(c,k<1.5?vec3(.08,.28,.59):vec3(.2,.48,.82),lock);
  color=vec4(c,mix(smoothstep(-.04,.02,globe.z),1.,unfold)*(.68+.3*fract(seed*.71)));
  gl_Position=vec4(pos/view*2.,0.,1.);
  gl_PointSize=pixel*mix(1.5,2.4,unfold)*(1.-.26*flattening);
}`;
const fragment=`precision mediump float;varying vec4 color;void main(){float alpha=1.-smoothstep(.25,.5,distance(gl_PointCoord,vec2(.5)));gl_FragColor=vec4(color.rgb,color.a*alpha);}`;
const cities={lanka:[79.86,6.93],japan:[139.69,35.68]};
const radians=Math.PI/180;
async function buildVertices(container, signal){
  const response=await fetch(new URL('./land-points.bin',import.meta.url),{signal});
  if(!response.ok)throw Error('Land data unavailable');
  const land=new Int16Array(await response.arrayBuffer());
  const image=container.querySelector('.brand-lock img');await image.decode();
  const mask=document.createElement('canvas');mask.width=mask.height=160;
  const ctx=mask.getContext('2d');ctx.drawImage(image,0,0,160,160);
  const pixels=ctx.getImageData(0,0,160,160).data,targets=[];
  // Sample the original three swooshes above the wordmark. The final SVG is untouched.
  for(let y=37;y<90;y++)for(let x=35;x<126;x++){
    if(pixels[(y*160+x)*4+3]>192)targets.push([(x+.5)/160-.5,.5-(y+.5)/160]);
  }
  if(!targets.length)throw Error('Logo unavailable');
  const vertices=new Float32Array(land.length/2*5);
  for(let i=0;i<land.length/2;i++){
    const target=targets[(i*997)%targets.length];
    vertices.set([land[i*2]*radians/100,land[i*2+1]*radians/100,...target,i],i*5);
  }
  return vertices;
}
export async function mount({container,destination,signal,onTransitionProgress,onComplete,onUnavailable}){
  const canvas=container.querySelector('#flight'),gl=canvas.getContext('webgl',{alpha:true,antialias:false});
  if(!gl)throw Error('WebGL unavailable');
  const data=await buildVertices(container,signal);signal.throwIfAborted();
  const program=gl.createProgram();
  for(const [kind,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
    const shader=gl.createShader(kind);gl.shaderSource(shader,source);gl.compileShader(shader);
    gl.attachShader(program,shader);gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS)){gl.deleteProgram(program);throw Error('Scene unavailable')}
  gl.useProgram(program);
  const buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);
  for(const [name,count,offset] of [['geo',2,0],['mark',2,8],['seed',1,16]]){
    const loc=gl.getAttribLocation(program,name);gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,count,gl.FLOAT,false,20,offset);
  }
  const loc=Object.fromEntries(['view','camera','progress','radius','direction','badge','pixel','t'].map(n=>[n,gl.getUniformLocation(program,n)]));
  gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
  const events=new AbortController(),options={signal:events.signal};
  let elapsed=0,hold=2100,previous=0,frame=0,visible=false,done=false,total=0;
  let lon=105,lat=19,width=0,height=0,pixel=1,badge=0;
  const pins=[...container.querySelectorAll('.citypin')], origins=[[282.11,322.16],[481.02,206.84]];
  function measure(){
    pixel=Math.min(devicePixelRatio||1,1.6);width=canvas.clientWidth*pixel;height=canvas.clientHeight*pixel;
    canvas.width=Math.max(1,Math.round(width));canvas.height=Math.max(1,Math.round(height));
    badge=container.querySelector('.brand-lock').clientWidth*pixel;gl.viewport(0,0,canvas.width,canvas.height);
  }
  function tick(now){
    const dt=previous?(now-previous):0;previous=now;elapsed+=dt;total+=dt;
    const travel=Math.max(0,elapsed-hold);
    // 0.30 → 0.75 is the full ribbon-to-line shot, independent of frame rate.
    const p=travel<850 ? .30*travel/850 :
      travel<3350 ? .30+.45*(travel-850)/2500 :
      Math.min(1,.75+.25*(travel-3350)/720);
    const [east,north]=cities[destination],follow=1-Math.exp(-dt/130);
    lon+=(east-lon)*follow;lat+=(north-lat)*follow;
    const readout=container.closest('#home').querySelector('#coordinates');
    readout.textContent=lat.toFixed(2)+'°N '+lon.toFixed(2)+'°E';
    const radius=Math.min(width/750,height/580)*225;
    pins.forEach((pin,i)=>{
      const [x,y]=Object.values(cities)[i].map(v=>v*radians),dl=x-lon*radians;
      const dx=225*Math.cos(y)*Math.sin(dl),dy=-225*(Math.sin(y)*Math.cos(lat*radians)-Math.cos(y)*Math.cos(dl)*Math.sin(lat*radians));
      pin.setAttribute('transform','translate('+(375+dx-origins[i][0])+' '+(290+dy-origins[i][1])+')');
      pin.style.opacity=(i===(destination==='lanka'?0:1)?1:.42);
    });
    container.classList.toggle('rotating',Math.abs(lon-105)>.8);
    gl.clear(gl.COLOR_BUFFER_BIT);gl.uniform2f(loc.view,width,height);gl.uniform2f(loc.camera,lon*radians,lat*radians);
    gl.uniform1f(loc.radius,radius);gl.uniform1f(loc.badge,badge);gl.uniform1f(loc.pixel,pixel);
    gl.uniform1f(loc.t,total/1000);gl.uniform1f(loc.progress,p);gl.uniform1f(loc.direction,destination==='lanka'?1:-1);
    gl.drawArrays(gl.POINTS,0,data.length/5);
    if(!done)onTransitionProgress(p);
    if(p===1&&!done){done=true;onComplete(destination)}
    frame=0;if(!done||elapsed<hold+4970)frame=requestAnimationFrame(tick);
  }
  function refresh(){cancelAnimationFrame(frame);previous=0;if(visible&&!document.hidden)frame=requestAnimationFrame(tick)}
  const io=new IntersectionObserver(([e])=>{visible=e.isIntersecting;refresh()});io.observe(canvas);
  const ro=new ResizeObserver(()=>{measure();refresh()});ro.observe(container);measure();
  document.addEventListener('visibilitychange',refresh,options);
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();onUnavailable()},options);
  return {
    setDestination(next){if(next===destination)return;destination=next;elapsed=0;hold=620;done=false;onTransitionProgress(0);refresh()},
    dispose(){cancelAnimationFrame(frame);events.abort();ro.disconnect();io.disconnect();gl.deleteProgram(program);gl.deleteBuffer(buffer);container.classList.remove('rotating')}
  };
}
