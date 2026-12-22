/* Scroll-controlled move from the flight-deck door to the instrument panel.
   Two stills are kept registered on one landmark (the center display) so they
   read as a single forward move. Without this script, or with reduced motion,
   the hero is a static image with the headline. */
(() => {
  const journey = document.querySelector('.flightdeck-journey');
  const stage = journey?.querySelector('.flightdeck-stage');
  const entry = journey?.querySelector('.flightdeck-camera');
  const arrival = journey?.querySelector('.flightdeck-arrival');
  const cue = journey?.querySelector('.flightdeck-cue');
  const cueLink = cue?.querySelector('a');
  if (!journey || !stage || !entry || !arrival) return;

  // The same point (center of the middle display) in each 1672 x 941 still,
  // and how much larger the panel is drawn in the second still.
  const IMAGE = { w: 1672, h: 941 };
  const ENTRY_MARK = { x: 991, y: 490 };
  const ARRIVAL_MARK = { x: 843, y: 518 };
  const RATIO = 1.56;        // entry zoom at which the two stills match
  const PUSH = 1.16;         // further move after the second still takes over
  const FADE = 0.075;        // share of extra zoom over which the stills cross
  const SETTLE_MS = 110;     // easing time constant; the camera stops soon after the scroll does

  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
  const smooth = (a, b, p) => { const t = clamp((p - a) / (b - a)); return t * t * (3 - 2 * t); };
  const logTotal = Math.log(RATIO * PUSH);

  let W = 0, H = 0, start = 0, distance = 1, markE, markA;
  let current = 0, target = 0, frame = 0, last = 0, running = false;

  const markOnStage = (img, mark) => {
    const k = Math.max(W / IMAGE.w, H / IMAGE.h);
    const [px, py] = getComputedStyle(img).objectPosition.split(' ').map((v) => parseFloat(v) / 100);
    return { x: (W - IMAGE.w * k) * (isNaN(px) ? .5 : px) + mark.x * k, y: (H - IMAGE.h * k) * (isNaN(py) ? .5 : py) + mark.y * k };
  };

  const measure = () => {
    W = stage.clientWidth; H = stage.clientHeight;
    start = journey.getBoundingClientRect().top + scrollY;
    distance = Math.max(1, journey.offsetHeight - H);
    markE = markOnStage(entry, ENTRY_MARK);
    markA = markOnStage(arrival, ARRIVAL_MARK);
  };

  // Scale a layer by z so that the point `mark` lands on `at`, never exposing an edge.
  const place = (img, z, mark, at) => {
    const x = clamp(at.x - z * mark.x, W - z * W, 0);
    const y = clamp(at.y - z * mark.y, H - z * H, 0);
    img.style.transform = `translate3d(${x.toFixed(2)}px,${y.toFixed(2)}px,0) scale(${z.toFixed(4)})`;
  };

  const render = (p) => {
    const z = Math.exp(logTotal * smooth(.09, .82, p));          // constant-feeling forward speed
    const u = clamp((z - 1) / (RATIO - 1));
    const at = { x: markE.x + (markA.x - markE.x) * u, y: markE.y + (markA.y - markE.y) * u };
    const a = Math.max(1, z / RATIO);
    const ready = arrival.complete && arrival.naturalWidth > 0;
    const cross = ready ? smooth(1, 1 + FADE, z / RATIO) : 0;
    place(entry, z, markE, at);
    place(arrival, a, markA, markA);
    entry.style.visibility = cross === 1 ? 'hidden' : '';
    arrival.style.opacity = cross.toFixed(3);
    const set = (name, value) => stage.style.setProperty(name, value);
    // A brief dip in exposure as the camera passes the door frame.
    set('--dip', (ready ? .34 * Math.sin(Math.PI * smooth(.86, 1.14, z / RATIO)) : 0).toFixed(3));
    set('--shade', (1 - .72 * smooth(.10, .52, p)).toFixed(3));
    set('--copy-opacity', (1 - smooth(.11, .30, p)).toFixed(3));
    set('--copy-y', (-30 * smooth(.11, .34, p)).toFixed(2) + 'px');
    set('--cue', (1 - smooth(.03, .14, p)).toFixed(3));
    // Closing line over the panel, once the second still has settled.
    set('--arrival-copy', smooth(.74, .87, p).toFixed(3));
    set('--arrival-copy-y', (16 * (1 - smooth(.74, .90, p))).toFixed(2) + 'px');
    set('--handoff', (.45 * smooth(.90, 1, p)).toFixed(3));
    if (cue) cue.style.pointerEvents = p > .12 ? 'none' : '';
  };

  const tick = (now) => {
    frame = 0;
    if (!running) return;
    target = clamp((scrollY - start) / distance);
    const dt = Math.min(64, now - (last || now)); last = now;
    current += (target - current) * (1 - Math.exp(-dt / SETTLE_MS));
    if (Math.abs(target - current) < .0006) current = target;
    render(current);
    if (current !== target) frame = requestAnimationFrame(tick); else last = 0;
  };
  const schedule = () => { if (running && !frame) frame = requestAnimationFrame(tick); };
  const remeasure = () => { if (!running) return; measure(); schedule(); };

  const enable = () => {
    running = true;
    journey.classList.add('is-scrubbing');
    if (cueLink) cueLink.lastChild.textContent = 'Scroll to enter';
    measure();
    current = target = clamp((scrollY - start) / distance);   // no catch-up animation on load or reload
    render(current);
  };
  const disable = () => {
    running = false;
    journey.classList.remove('is-scrubbing');
    if (cueLink) cueLink.lastChild.textContent = 'Explore';
    for (const img of [entry, arrival]) img.removeAttribute('style');
    stage.removeAttribute('style');
    if (cue) cue.style.pointerEvents = '';
  };

  addEventListener('scroll', schedule, { passive: true });
  addEventListener('resize', remeasure, { passive: true });
  addEventListener('orientationchange', remeasure, { passive: true });
  addEventListener('pageshow', remeasure);
  addEventListener('load', remeasure);
  arrival.addEventListener('load', schedule);
  if ('ResizeObserver' in window) new ResizeObserver(remeasure).observe(stage);
  reduced.addEventListener?.('change', () => (reduced.matches ? disable() : enable()));
  if (!reduced.matches) enable();
})();
