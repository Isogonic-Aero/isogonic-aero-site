(() => {
  const journey = document.querySelector('.flightdeck-journey');
  const stage = journey?.querySelector('.flightdeck-stage');
  const cue = journey?.querySelector('.flightdeck-cue');
  if (!journey || !stage || matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const label = cue?.querySelector('a'); if(label) label.lastChild.textContent='Explore'; return;
  }
  journey.classList.add('is-scrubbing');
  const label=cue?.querySelector('a'); if(label) label.lastChild.textContent='Scroll to enter';
  const clamp = (v) => Math.min(1, Math.max(0, v));
  const smooth = (a,b,p) => { const t=clamp((p-a)/(b-a)); return t*t*(3-2*t); };
  let current=0, target=0, frame=0;
  const update = () => {
    frame=0;
    const distance=journey.offsetHeight-stage.offsetHeight;
    target=clamp(-journey.getBoundingClientRect().top/Math.max(1,distance));
    current += (target-current)*.19;
    if(Math.abs(target-current)<.001) current=target;
    const p=current, travel=smooth(.075,.91,p);
    const mobile=matchMedia('(max-width:680px)').matches;
    stage.style.setProperty('--camera',(1+travel*(mobile?.28:.60)).toFixed(4));
    stage.style.setProperty('--camera-pan',(-travel*(mobile?0:10)).toFixed(3)+'%');
    stage.style.setProperty('--arrival-opacity',smooth(.54,.76,p).toFixed(3));
    stage.style.setProperty('--arrival-scale',(1+.07*smooth(.60,1,p)).toFixed(4));
    stage.style.setProperty('--shade',((mobile?.92:.78)*(1-smooth(.10,.64,p)*.68)).toFixed(3));
    stage.style.setProperty('--copy-opacity',(1-smooth(.07,.40,p)).toFixed(3));
    stage.style.setProperty('--copy-y',(-32*smooth(.07,.45,p)).toFixed(2)+'px');
    stage.style.setProperty('--cue',(1-smooth(.08,.26,p)).toFixed(3));
    stage.style.setProperty('--handoff',(.40*smooth(.83,1,p)).toFixed(3));
    if(cue){cue.style.pointerEvents=p>.25?'none':''; if(label)label.tabIndex=p>.25?-1:0;}
    if(current!==target) frame=requestAnimationFrame(update);
  };
  const schedule=()=>{if(!frame)frame=requestAnimationFrame(update)};
  addEventListener('scroll',schedule,{passive:true});
  addEventListener('resize',schedule,{passive:true});
  addEventListener('pageshow',schedule);
  update();
})();
