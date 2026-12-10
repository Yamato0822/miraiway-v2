// Meridian and the FV share progress and destination, but own separate rendering layers.
export function createBridge({home, selectOffice, initialOffice, onComplete}) {
  const controller = new AbortController();
  const {signal} = controller;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let destination = initialOffice, scene, timeout, completed=false, fallback=false;
  function progress(value) {
    if (signal.aborted || !Number.isFinite(value)) return;
    const p=Math.max(0,Math.min(1,value));
    const ease=(a,b)=>{const t=Math.max(0,Math.min(1,(p-a)/(b-a)));return t*t*(3-2*t)};
    const set=(name,n)=>home.style.setProperty(name,String(n));
    home.dataset.progress=p.toFixed(3);
    set('--globe',1-ease(0,.18));
    set('--line',ease(.75,.82));
    set('--lock',ease(.75,1)**3);
    set('--flash',Math.sin(Math.PI*ease(.94,1)));
    set('--type',ease(.76,.99));
    set('--tracking',(-.077+.035*ease(.56,.94))+'em');
    set('--echo',1-ease(.97,1)*.88);
    home.querySelector('#altitude').textContent=p>=.75?'DISTANCE 6,860 KM — CONNECTED':
      'ALT '+Math.round(35786*(1-ease(0,.75))).toLocaleString('en-US')+' KM';
  }
  function complete(office) {
    if(signal.aborted || completed)return;
    completed=true;destination=office;progress(1);onComplete(office);
  }
  function landStatic() {
    if(signal.aborted)return;
    fallback=true;clearTimeout(timeout);scene?.dispose();scene=null;
    home.querySelector('#flight').style.visibility='hidden';
    completed=false;complete('lanka');
  }
  document.addEventListener('miraiway:office',({detail})=>{
    const next=detail.office==='jp'?'japan':'lanka';
    if(next===destination)return;
    destination=next;
    if(!fallback && scene){
      completed=false;home.classList.remove('landed');
      scene.setDestination(destination);
    }
  },{signal});
  motion.addEventListener('change',()=>{if(motion.matches)landStatic()},{signal});
  return {
    async mount(loadScene) {
      home.classList.remove('landed');
      home.querySelector('#flight').style.visibility='';
      if(motion.matches){landStatic();return}
      timeout=setTimeout(landStatic,5000);
      try {
        const module=await loadScene();
        if(signal.aborted||fallback)return;
        const next=await module.mount({
          container:home.querySelector('#scene'), destination,signal,
          onTransitionProgress:progress,onComplete:complete,onUnavailable:landStatic,
          onDestinationChange:office=>selectOffice(office==='japan'?'jp':'lk')
        });
        if(signal.aborted||fallback){next?.dispose();return}
        clearTimeout(timeout);scene=next;scene.setDestination(destination);
      }catch{landStatic()}
    },
    dispose(){clearTimeout(timeout);controller.abort();scene?.dispose()}
  };
}
