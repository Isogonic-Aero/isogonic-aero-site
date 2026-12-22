// Adaptation of the user-supplied OrbitHero canvas rendering algorithm.
// No API or simulated metrics are presented as operational data.
(() => {
const canvas = document.getElementById('orbit-globe')                            ;
if (!canvas) return;
const ctx = canvas.getContext('2d');
if (!ctx) return;
const wrap = canvas.parentElement ;
const host = document.querySelector('.motion-hero') ;
                                                                                   
                                   
                                             

const TAU = Math.PI * 2;
const D2R = Math.PI / 180;
const R2D = 180 / Math.PI;

const BASE_PITCH = 0.3; // look at the globe slightly from above
const AXIAL_TILT = -0.41; // ~23.4°
const MAX_YAW = 0.5;
const MAX_PITCH = 0.32;
const EQUATOR_INDEX = 2;

const rotX = (a        )     => {
  const c = Math.cos(a), s = Math.sin(a);
  return [1, 0, 0, 0, c, -s, 0, s, c];
};
const rotY = (a        )     => {
  const c = Math.cos(a), s = Math.sin(a);
  return [c, 0, s, 0, 1, 0, -s, 0, c];
};
const rotZ = (a        )     => {
  const c = Math.cos(a), s = Math.sin(a);
  return [c, -s, 0, s, c, 0, 0, 0, 1];
};
const mul = (a    , b    )     => [
  a[0] * b[0] + a[1] * b[3] + a[2] * b[6],
  a[0] * b[1] + a[1] * b[4] + a[2] * b[7],
  a[0] * b[2] + a[1] * b[5] + a[2] * b[8],
  a[3] * b[0] + a[4] * b[3] + a[5] * b[6],
  a[3] * b[1] + a[4] * b[4] + a[5] * b[7],
  a[3] * b[2] + a[4] * b[5] + a[5] * b[8],
  a[6] * b[0] + a[7] * b[3] + a[8] * b[6],
  a[6] * b[1] + a[7] * b[4] + a[8] * b[7],
  a[6] * b[2] + a[7] * b[5] + a[8] * b[8],
];
const clamp = (v        , lo        , hi        ) => Math.min(hi, Math.max(lo, v));
const rgba = (c      , a        ) =>
  `rgba(${c[0]},${c[1]},${c[2]},${clamp(a * c[3], 0, 1).toFixed(3)})`;
const sph = (lat        , lon        )     => [
  Math.cos(lat) * Math.sin(lon),
  Math.sin(lat),
  Math.cos(lat) * Math.cos(lon),
];
const fmtCoord = (v        , pos        , neg        , width        ) =>
  `${Math.abs(v).toFixed(2).padStart(width, "0")}° ${v < 0 ? neg : pos}`;

/** Dot-matrix surface: latitude rings with interleaved offsets. */
function buildDots()               {
  const out           = [];
  const step = 5;
  let ring = 0;
  for (let lat = -85; lat <= 85; lat += step, ring++) {
    const phi = lat * D2R;
    const n = Math.max(8, Math.round(72 * Math.cos(phi)));
    const offset = (ring % 2) * (Math.PI / n);
    for (let i = 0; i < n; i++) {
      const [x, y, z] = sph(phi, offset + (i / n) * TAU);
      out.push(x, y, z);
    }
  }
  out.push(0, 1, 0, 0, -1, 0);
  return new Float32Array(out);
}

/** Parallels (-60…60) followed by 12 meridians. */
function buildGraticule()                 {
  const lines                 = [];
  for (const lat of [-60, -30, 0, 30, 60]) {
    const arr           = [];
    for (let i = 0; i <= 120; i++) arr.push(...sph(lat * D2R, (i / 120) * TAU));
    lines.push(new Float32Array(arr));
  }
  for (let lon = 0; lon < 360; lon += 30) {
    const arr           = [];
    for (let i = 0; i <= 60; i++) arr.push(...sph(-Math.PI / 2 + (i / 60) * Math.PI, lon * D2R));
    lines.push(new Float32Array(arr));
  }
  return lines;
}

/** Resolves any CSS color string (incl. oklch) to RGBA via a 1×1 canvas. */
function makeProbe() {
  const c = document.createElement("canvas");
  c.width = 1;
  c.height = 1;
  const x = c.getContext("2d", { willReadFrequently: true });
  const cache = new Map              ();
  return (css        )       => {
    const hit = cache.get(css);
    if (hit) return hit;
    let out       = [128, 128, 128, 1];
    if (x) {
      try {
        x.clearRect(0, 0, 1, 1);
        x.fillStyle = "#808080";
        x.fillStyle = css;
        x.fillRect(0, 0, 1, 1);
        const d = x.getImageData(0, 0, 1, 1).data;
        out = [d[0], d[1], d[2], d[3] / 255];
      } catch {
        /* keep fallback */
      }
    }
    cache.set(css, out);
    return out;
  };
}

const CITIES                     = [
  [35.68, 139.69], // Tokyo
  [51.51, -0.13], // London
  [-1.29, 36.82], // Nairobi
  [-23.55, -46.63], // São Paulo
  [-33.87, 151.21], // Sydney
  [40.71, -74.01], // New York
  [37.77, -122.42], // San Francisco
  [19.08, 72.88], // Mumbai
  [64.15, -21.94], // Reykjavík
  [-33.93, 18.42], // Cape Town
];

const ORBITS = [
  { rad: 1.3, inc: 0.52, node: -0.62, speed: 0.26, phase: 0.9, label: "ORB-1" },
  { rad: 1.17, inc: 0.36, node: 1.1, speed: -0.19, phase: 2.6, label: "ORB-2" },
]         ;


const dots=buildDots(), grat=buildGraticule(), cities=CITIES.map(([la,lo])=>sph(la*D2R,lo*D2R));
const fg     =[218,231,249,1],accent     =[255,107,168,1];
const media=matchMedia('(prefers-reduced-motion: reduce)');
let size=0,dpr=1,spin=-0.8,tiltX=0,tiltY=0,targetX=0,targetY=0,reduced=media.matches;
let raf=0,running=false,visible=true,last=0,time=0;
function resize(){size=Math.max(2,Math.floor(canvas.getBoundingClientRect().width));dpr=Math.min(devicePixelRatio||1,2);canvas.width=Math.round(size*dpr);canvas.height=Math.round(size*dpr);draw(time);}
    const isHidden = (X        , Y        , Z        ) => Z < 0 && X * X + Y * Y < 1;

    const draw = (t        ) => {
      const W = size;
      if (W < 2) return;
      const cx = W / 2;
      const cy = W / 2;
      const R = W * 0.365;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, W);
      ctx.lineCap = "round";
      ctx.lineJoin = "round";

      const Mg = mul(mul(mul(rotX(BASE_PITCH + tiltX), rotY(tiltY)), rotZ(AXIAL_TILT)), rotY(spin));
      const Mc = mul(rotX(tiltX * 0.55), rotY(tiltY * 0.55));

      /* atmosphere halo */
      const halo = ctx.createRadialGradient(cx, cy, R * 0.9, cx, cy, R * 1.26);
      halo.addColorStop(0, rgba(accent, 0.16));
      halo.addColorStop(0.4, rgba(accent, 0.05));
      halo.addColorStop(1, rgba(accent, 0));
      ctx.fillStyle = halo;
      ctx.fillRect(0, 0, W, W);

      /* orbit geometry (split into behind / in-front paths) */
      const orbits = ORBITS.map((o) => {
        const Mo = mul(mul(Mc, rotZ(o.node)), rotX(o.inc));
        const back = new Path2D();
        const front = new Path2D();
        let pb = false;
        let pf = false;
        const N = 180;
        for (let i = 0; i <= N; i++) {
          const a = (i / N) * TAU;
          const lx = Math.cos(a) * o.rad;
          const lz = Math.sin(a) * o.rad;
          const X = Mo[0] * lx + Mo[2] * lz;
          const Y = Mo[3] * lx + Mo[5] * lz;
          const Z = Mo[6] * lx + Mo[8] * lz;
          if (isHidden(X, Y, Z)) {
            pb = false;
            pf = false;
            continue;
          }
          const sx = cx + X * R;
          const sy = cy - Y * R;
          if (Z >= 0) {
            if (pf) front.lineTo(sx, sy);
            else front.moveTo(sx, sy);
            pf = true;
            pb = false;
          } else {
            if (pb) back.lineTo(sx, sy);
            else back.moveTo(sx, sy);
            pb = true;
            pf = false;
          }
        }
        return { o, Mo, back, front };
      });

      ctx.lineWidth = 1;
      ctx.setLineDash([2, 4]);
      ctx.strokeStyle = rgba(fg, 0.22);
      for (const { back } of orbits) ctx.stroke(back);
      ctx.setLineDash([]);

      /* disc + lighting (white highlight / black shade work in both themes) */
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, TAU);
      ctx.fillStyle = rgba(fg, 0.04);
      ctx.fill();
      const shade = ctx.createRadialGradient(cx - R * 0.45, cy - R * 0.45, 0, cx - R * 0.45, cy - R * 0.45, R * 1.9);
      shade.addColorStop(0, "rgba(255,255,255,0.10)");
      shade.addColorStop(0.4, "rgba(255,255,255,0)");
      shade.addColorStop(0.6, "rgba(0,0,0,0)");
      shade.addColorStop(1, "rgba(0,0,0,0.2)");
      ctx.fillStyle = shade;
      ctx.fill();

      /* graticule */
      const trace = (line              ) => {
        let pen = false;
        for (let i = 0; i < line.length; i += 3) {
          const x = line[i];
          const y = line[i + 1];
          const z = line[i + 2];
          const Z = Mg[6] * x + Mg[7] * y + Mg[8] * z;
          if (Z <= 0.005) {
            pen = false;
            continue;
          }
          const X = Mg[0] * x + Mg[1] * y + Mg[2] * z;
          const Y = Mg[3] * x + Mg[4] * y + Mg[5] * z;
          const sx = cx + X * R;
          const sy = cy - Y * R;
          if (pen) ctx.lineTo(sx, sy);
          else ctx.moveTo(sx, sy);
          pen = true;
        }
      };
      ctx.strokeStyle = rgba(fg, 0.17);
      ctx.beginPath();
      grat.forEach((line, i) => {
        if (i !== EQUATOR_INDEX) trace(line);
      });
      ctx.stroke();
      const equator = grat[EQUATOR_INDEX];
      if (equator) {
        ctx.strokeStyle = rgba(fg, 0.28);
        ctx.beginPath();
        trace(equator);
        ctx.stroke();
      }

      /* surface dots, bucketed by depth */
      const B = 6;
      const buckets           = [];
      for (let b = 0; b < B; b++) buckets.push(new Path2D());
      const baseR = R * 0.009;
      for (let i = 0; i < dots.length; i += 3) {
        const x = dots[i];
        const y = dots[i + 1];
        const z = dots[i + 2];
        const Z = Mg[6] * x + Mg[7] * y + Mg[8] * z;
        if (Z <= 0.02) continue;
        const X = Mg[0] * x + Mg[1] * y + Mg[2] * z;
        const Y = Mg[3] * x + Mg[4] * y + Mg[5] * z;
        const b = Math.min(B - 1, (Z * B) | 0);
        const r = baseR * (0.5 + 0.5 * ((b + 0.5) / B));
        const sx = cx + X * R;
        const sy = cy - Y * R;
        buckets[b].moveTo(sx + r, sy);
        buckets[b].arc(sx, sy, r, 0, TAU);
      }
      for (let b = 0; b < B; b++) {
        ctx.fillStyle = rgba(fg, 0.20 + 0.70 * ((b + 0.5) / B));
        ctx.fill(buckets[b]);
      }

      /* ground stations */
      ctx.lineWidth = 1;
      for (let i = 0; i < cities.length; i++) {
        const [x, y, z] = cities[i];
        const Z = Mg[6] * x + Mg[7] * y + Mg[8] * z;
        if (Z <= 0.03) continue;
        const X = Mg[0] * x + Mg[1] * y + Mg[2] * z;
        const Y = Mg[3] * x + Mg[4] * y + Mg[5] * z;
        const sx = cx + X * R;
        const sy = cy - Y * R;
        const vis = clamp(0.3 + Z, 0, 1);
        const ph = reduced ? 0.4 : (t * 0.5 + i * 0.137) % 1;
        ctx.beginPath();
        ctx.arc(sx, sy, R * (0.014 + 0.075 * ph), 0, TAU);
        ctx.strokeStyle = rgba(accent, (1 - ph) * 0.6 * vis);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(sx, sy, R * 0.012, 0, TAU);
        ctx.fillStyle = rgba(accent, vis);
        ctx.fill();
      }

      /* orbits in front + satellites */
      ctx.setLineDash([2, 4]);
      ctx.strokeStyle = rgba(fg, 0.4);
      for (const { front } of orbits) ctx.stroke(front);
      ctx.setLineDash([]);

      for (const { o, Mo } of orbits) {
        const dir = o.speed < 0 ? -1 : 1;
        const a0 = o.phase + (reduced ? 0 : t * o.speed);
        const at = (a        )     => {
          const lx = Math.cos(a) * o.rad;
          const lz = Math.sin(a) * o.rad;
          return [Mo[0] * lx + Mo[2] * lz, Mo[3] * lx + Mo[5] * lz, Mo[6] * lx + Mo[8] * lz];
        };
        const TRAIL = 16;
        const STEP = 0.03;
        ctx.lineWidth = 1.5;
        let [px, py, pz] = at(a0 - TRAIL * STEP * dir);
        for (let k = TRAIL - 1; k >= 0; k--) {
          const [X, Y, Z] = at(a0 - k * STEP * dir);
          if (!isHidden(px, py, pz) && !isHidden(X, Y, Z)) {
            ctx.beginPath();
            ctx.moveTo(cx + px * R, cy - py * R);
            ctx.lineTo(cx + X * R, cy - Y * R);
            ctx.strokeStyle = rgba(accent, (1 - k / TRAIL) * (Z < 0 ? 0.4 : 0.85));
            ctx.stroke();
          }
          px = X;
          py = Y;
          pz = Z;
        }
        const [X, Y, Z] = at(a0);
        if (isHidden(X, Y, Z)) continue;
        const sx = cx + X * R;
        const sy = cy - Y * R;
        const behind = Z < 0;
        ctx.beginPath();
        ctx.arc(sx, sy, R * 0.032, 0, TAU);
        ctx.fillStyle = rgba(accent, behind ? 0.1 : 0.22);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(sx, sy, R * 0.012, 0, TAU);
        ctx.fillStyle = rgba(accent, behind ? 0.55 : 1);
        ctx.fill();

      }

      /* limb */
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, TAU);
      ctx.lineWidth = 1;
      ctx.strokeStyle = rgba(fg, 0.3);
      ctx.stroke();

    };

function loop(now       ){if(!running)return;const dt=last?Math.min(.05,(now-last)/1000):1/60;last=now;time+=dt;spin+=dt*.09;const k=1-Math.exp(-dt*6);tiltX+=(targetX-tiltX)*k;tiltY+=(targetY-tiltY)*k;draw(time);raf=requestAnimationFrame(loop)}
function start(){if(running||reduced||!visible||document.hidden)return;running=true;last=0;raf=requestAnimationFrame(loop)}
function stop(){running=false;cancelAnimationFrame(raf)}
host.addEventListener('pointermove',(e             )=>{if(reduced)return;const r=canvas.getBoundingClientRect();targetY=clamp((e.clientX-r.left-r.width/2)/(r.width*.8),-1,1)*MAX_YAW;targetX=clamp((e.clientY-r.top-r.height/2)/(r.height*.8),-1,1)*MAX_PITCH},{passive:true});
host.addEventListener('pointerleave',()=>{targetX=targetY=0});
media.addEventListener('change',()=>{reduced=media.matches;if(reduced){stop();tiltX=tiltY=targetX=targetY=0;draw(time)}else start()});
document.addEventListener('visibilitychange',()=>document.hidden?stop():start());
new ResizeObserver(resize).observe(wrap);
if('IntersectionObserver'in window){new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;visible?start():stop()},{rootMargin:'80px'}).observe(wrap)}
resize();start();
})();
