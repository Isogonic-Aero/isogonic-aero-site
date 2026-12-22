// Original, procedural contour art. These lines represent no measured magnetic field.
(() => {
  const canvas=document.getElementById('orbit-globe'); if(!canvas)return;
  const ctx=canvas.getContext('2d'); if(!ctx)return;
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  const TAU=Math.PI*2; let size=1,dpr=1,phase=.5,frame=0,visible=true,prev=0,px=0,py=0,tx=0,ty=0;
  const lines=[];
  for(let j=-12;j<=12;j++){let ring=[];let lat=j*Math.PI/28;for(let i=0;i<=240;i++){let lon=i/240*TAU;let k=Math.cos(lat);let a=lat+k*(.24*Math.sin(lon*2+lat*1.7)+.12*Math.sin(lon*3-lat*2)+.12*Math.cos(lon+lat));ring.push([Math.cos(a)*Math.cos(lon),Math.sin(a),Math.cos(a)*Math.sin(lon)])}lines.push(ring)}
  function draw(){const W=size,R=W*.397,cx=W*.5,cy=W*.49;ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,W,W);
    const halo=ctx.createRadialGradient(cx,cy,R*.55,cx,cy,R*1.22);halo.addColorStop(0,'#647eaa17');halo.addColorStop(.72,'#ff6ba80a');halo.addColorStop(1,'#101e3600');ctx.fillStyle=halo;ctx.fillRect(0,0,W,W);
    ctx.beginPath();ctx.arc(cx,cy,R,0,TAU);let shade=ctx.createRadialGradient(cx-R*.3,cy-R*.45,R*.06,cx,cy,R*1.1);shade.addColorStop(0,'#263f5b');shade.addColorStop(1,'#102039');ctx.fillStyle=shade;ctx.fill();ctx.strokeStyle='#9bb8d249';ctx.lineWidth=1;ctx.stroke();
    const yaw=phase+px*.26,pitch=.25+py*.15,tilt=-.35;
    const yS=Math.sin(yaw),yC=Math.cos(yaw),pS=Math.sin(pitch),pC=Math.cos(pitch),tS=Math.sin(tilt),tC=Math.cos(tilt);
    function project(v){let [x,y,z]=v;let a=x*yC+z*yS,b=z*yC-x*yS;let c=y*pC-b*pS,d=y*pS+b*pC;return [cx+R*(a*tC-c*tS),cy-R*(a*tS+c*tC),d]}
    ctx.save();ctx.beginPath();ctx.arc(cx,cy,R,0,TAU);ctx.clip();
    lines.forEach((ring,j)=>{let highlight=j===12||j===6||j===18;ctx.strokeStyle=highlight?(j===12?'#ff78ad':'#e08bad90'):'#c0d6df84';ctx.lineWidth=highlight?(j===12?1.9:1.05):.85;ctx.beginPath();let pen=false;for(const v of ring){let [x,y,z]=project(v);if(z<0){pen=false;continue}if(pen)ctx.lineTo(x,y);else ctx.moveTo(x,y);pen=true}ctx.stroke()});
    ctx.restore();ctx.strokeStyle='#dbe8f42d';ctx.lineWidth=.8;ctx.beginPath();ctx.ellipse(cx,cy,R*1.17,R*.68,-.52,0,TAU);ctx.stroke();
  }
  function resize(){size=canvas.getBoundingClientRect().width||1;dpr=Math.min(devicePixelRatio||1,2);canvas.width=Math.round(size*dpr);canvas.height=Math.round(size*dpr);draw()}
  function loop(t){frame=0;if(reduce.matches||!visible||document.hidden)return;if(prev)phase+=Math.min((t-prev)/1000,.04)*.095;prev=t;px+=(tx-px)*.055;py+=(ty-py)*.055;draw();frame=requestAnimationFrame(loop)}
  function schedule(){if(frame)cancelAnimationFrame(frame);frame=0;prev=0;draw();if(!reduce.matches&&visible&&!document.hidden)frame=requestAnimationFrame(loop)}
  canvas.addEventListener('pointermove',e=>{const r=canvas.getBoundingClientRect();tx=(e.clientX-r.left-r.width/2)/r.width;ty=(e.clientY-r.top-r.height/2)/r.height});canvas.addEventListener('pointerleave',()=>{tx=ty=0});
  new ResizeObserver(resize).observe(canvas);if('IntersectionObserver'in window)new IntersectionObserver(e=>{visible=e[0].isIntersecting;schedule()}).observe(canvas);reduce.addEventListener('change',schedule);document.addEventListener('visibilitychange',schedule);resize();schedule();
})();
