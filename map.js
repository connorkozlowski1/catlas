// Map drawing: a flat regional map made of raised tiles, and a small globe.
const TILE = [['#93d067','#63a03c'],['#ffbd3f','#cf8a12'],['#f27aa6','#c04475'],['#f7914a','#c4611d'],['#b795ea','#8460bd']];
const LAND = ['#fff6e4','#d8c19c'], DIM = ['#efe7dc','#cdbda6'], SEA = '#9fbdf2', SEA2 = '#8badea', INK = '#3f2d28';
const REG = {
  world:   {n:'World'},
  europe:  {n:'Europe',       rot:[-14,-53], box:[[-11,36],[-9,52],[-22,65],[12,71],[40,66],[42,47],[27,35],[10,36]]},
  asia:    {n:'Asia',         rot:[-88,-28], box:[[30,38],[45,12],[78,6],[110,-8],[138,-5],[146,44],[110,53],[60,53]]},
  africa:  {n:'Africa',       rot:[-18,-2],  box:[[-18,15],[-8,36],[12,38],[34,32],[52,12],[51,-20],[20,-35]]},
  namerica:{n:'North America',rot:[92,-38],  box:[[-128,50],[-118,30],[-100,14],[-78,7],[-62,18],[-55,50],[-95,62]]},
  samerica:{n:'South America',rot:[60,20],   box:[[-82,-4],[-72,13],[-50,6],[-34,-8],[-55,-36],[-68,-56],[-76,-48]]},
  oceania: {n:'Oceania',      rot:[-146,24], box:[[112,-22],[130,-3],[155,-2],[181,-15],[180,-38],[168,-49],[115,-36]]},
};
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const ease = t => t < .5 ? 4*t*t*t : 1 - (-2*t+2)**3/2;
function tween(ms, f, done) {
  if (still) { f(1); done && done(); return () => {}; }
  let t0 = performance.now(), on = true;
  const step = t => { if (!on) return; const p = Math.min(1, Math.max(0, (t-t0)/ms)); f(ease(p)); p < 1 ? requestAnimationFrame(step) : done && done(); };
  requestAnimationFrame(step);
  return () => { on = false; };
}
let GEO, SHAPES, GLOBE; // GEO: facts per country id, SHAPES: detailed outlines, GLOBE: light outlines
function setMapData(geo, map, globe) {
  setTimeout(warm, 900);
  GEO = geo;
  SHAPES = topojson.feature(map, map.objects.countries).features;
  GLOBE = topojson.feature(globe, globe.objects.countries).features;
  const spare = {Kosovo:'xk', Somaliland:'706+', 'N. Cyprus':'196+'}; for (const f of SHAPES) f.id ??= spare[f.properties?.name]; // a + marks land that answers to another country's name
  // give neighbours different colours
  const ids = Object.keys(GEO).sort((a,b) => GEO[b].nb.length - GEO[a].nb.length);
  ids.forEach((id, i) => {
    const used = new Set(GEO[id].nb.map(q => GEO[q].t)), free = [0,1,2,3,4].filter(t => !used.has(t));
    GEO[id].t = free.length ? free[(i*7) % free.length] : i % 5;
  });
}
const miles = (a, b) => Math.round(d3.geoDistance(GEO[a].c, GEO[b].c) * 3959);
const layers = {}, making = {};
function layer(r) { // a finished layer, finishing it now if need be
  if (layers[r]) return layers[r]; const m = making[r] ||= build(r); while (!m.next().done); return layers[r];
}
function warm() { // prepare every layer in small slices while nothing else is going on, so moving the map never stalls
  const todo = [...AREAS, 'world'].filter(r => !layers[r]); if (!todo.length) return;
  const m = making[todo[0]] ||= build(todo[0]), t = performance.now(); while (performance.now()-t < 5) if (m.next().done) break; setTimeout(warm, 24);
}
const lighter = tol => ({ // a drawing surface that leaves out steps too small to see
  moveTo(x, y) { this.x = x; this.y = y; this.on = false; },
  lineTo(x, y) { if (Math.abs(x-this.x) + Math.abs(y-this.y) < tol) return; if (!this.on) { this.p.moveTo(this.x, this.y); this.on = true; } this.p.lineTo(x, y); this.x = x; this.y = y; },
  closePath() { if (this.on) this.p.closePath(); }, arc() {}, beginPath() {}
});
function* build(r) {
  let pr;
  if (r === 'world') pr = d3.geoNaturalEarth1().rotate([-11,0]).fitSize([1000,520], {type:'Sphere'});
  else pr = d3.geoAzimuthalEqualArea().rotate(REG[r].rot).clipAngle(105).fitSize([1000,1000], {type:'MultiPoint', coordinates:REG[r].box});
  const gp = d3.geoPath(pr);
  const items = [], slim = [[.6],[2]].map(([tol]) => { const c = lighter(tol), path = d3.geoPath(pr, c); return f => { c.p = new Path2D(); path(f); return c.p; }; }); // q: outlines without sub-pixel detail, for while the map is moving
  for (const f of SHAPES) {
    const t = gp(f); if (t) { const [[x0,y0],[x1,y1]] = gp.bounds(f); items.push({id:f.id, p:new Path2D(t), q:slim.map(h => h(f)), b:[x0,y0,x1,y1]}); } yield;
  }
  const grat = new Path2D(gp(d3.geoGraticule().step(r === 'world' ? [30,30] : [10,10])()) || '');
  const pts = {};
  for (const id in GEO) {
    const q = GEO[id].b.map(pr).filter(Boolean), xs = q.map(p => p[0]), ys = q.map(p => p[1]);
    pts[id] = {c: pr(GEO[id].c), b: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]};
  }
  for (const f of SHAPES) if (f.id && !GEO[f.id] && !pts[f.id]) { const i = items.find(q => q.id === f.id); if (i) pts[f.id] = {c:pr(middle(f)), b:i.b}; }
  layers[r] = {pr, items, grat, pts, sphere: r === 'world' ? new Path2D(gp({type:'Sphere'})) : null};
}
// Explore colors every place, tiny ones included
const main = id => id?.replace('+', ''), tone = id => { id = main(id); return GEO[id] ? TILE[GEO[id].t] : PLACES[id] ? TILE[[...id].reduce((s,c) => s + c.charCodeAt(0), 0) % 5] : null; };
function middle(f) { // the middle of the biggest piece of land
  if (f.mid) return f.mid; let g = f.geometry; if (g.type === 'MultiPolygon') g = {type:'Polygon', coordinates:g.coordinates.reduce((a,b) => d3.geoArea({type:'Polygon', coordinates:b}) > d3.geoArea({type:'Polygon', coordinates:a}) ? b : a)};
  return f.mid = d3.geoCentroid(g);
}
const IMG = {};
function img(src) { if (!IMG[src]) { IMG[src] = new Image(); IMG[src].src = src; } return IMG[src]; }

// layer units per degree around a place, so one layer can take over from another at the same scale
function unit(r, c) {
  const pr = layer(r).pr, y = Math.max(-80, Math.min(80, c[1])), p = pr([c[0],y]), d = q => Math.hypot(q[0]-p[0], q[1]-p[1]);
  return Math.sqrt(d(pr([c[0],y+1])) * Math.min(d(pr([c[0]+1,y])), d(pr([c[0]-1,y]))) / Math.cos(y*Math.PI/180));
}
const MID = r => [-REG[r].rot[0], -REG[r].rot[1]], AREAS = Object.keys(REG).filter(r => r !== 'world'), MAXZ = 170; // closest zoom, in pixels per degree

// Drag and pinch on a canvas. f: {start, pan(dx,dy), zoom(factor,x,y), end(vx,vy)}
function gestures(cv, f) {
  const on = new Map(); let drag = false, from = null, v = [0,0], last = 0, ate = false;
  const at = e => { const b = cv.getBoundingClientRect(); return [(e.clientX-b.left)*cv.offsetWidth/b.width, (e.clientY-b.top)*cv.offsetHeight/b.height]; };
  const sum = () => { const p = [...on.values()], n = p.length, x = p.reduce((a,q) => a+q[0], 0)/n, y = p.reduce((a,q) => a+q[1], 0)/n; return {x, y, d: n > 1 ? Math.hypot(p[0][0]-p[1][0], p[0][1]-p[1][1]) : 0}; };
  cv.addEventListener('pointerdown', e => {
    if (e.button > 0 || on.size > 1) return; if (!on.size) { drag = ate = false; from = at(e); v = [0,0]; }
    on.set(e.pointerId, at(e)); try { cv.setPointerCapture(e.pointerId); } catch (_) {}
    if (on.size === 2 && !drag) { drag = ate = true; f.start && f.start(); }
  });
  cv.addEventListener('pointermove', e => {
    if (!on.has(e.pointerId)) return; const p = at(e);
    if (!drag) { if (Math.hypot(p[0]-from[0], p[1]-from[1]) < (e.pointerType === 'mouse' ? 4 : 9)) return; drag = ate = true; on.set(e.pointerId, p); last = e.timeStamp; f.start && f.start(); return; }
    const a = sum(); on.set(e.pointerId, p); const b = sum(), dt = Math.max(1, e.timeStamp-last); last = e.timeStamp;
    v = v.map((q,i) => q*.6 + .4*(i ? b.y-a.y : b.x-a.x)/dt*(on.size > 1 ? 0 : 1));
    f.pan(b.x-a.x, b.y-a.y, b.x, b.y); if (a.d > 8 && b.d > 8 && f.zoom) f.zoom(b.d/a.d, b.x, b.y);
  });
  const up = e => { if (!on.delete(e.pointerId) || on.size || !drag) return; drag = false; const go = e.type === 'pointerup' && e.timeStamp-last < 60 && Math.hypot(...v) > .25; f.end && f.end(...(go ? v : [0,0])); };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  if (f.zoom) { cv.addEventListener('wheel', e => { e.preventDefault(); const [x,y] = at(e); f.start && f.start(); f.zoom(Math.exp(-Math.max(-60, Math.min(60, e.deltaY))*(e.ctrlKey ? .012 : .0045)), x, y); clearTimeout(f.w); f.w = setTimeout(() => f.end && f.end(0,0), 160); }, {passive:false});
    for (const t of ['gesturestart','gesturechange']) cv.addEventListener(t, e => e.preventDefault()); } // Safari's own page zoom
  return {tapped: () => !ate}; // false when the finger was moving the map
}

class MapView {
  constructor(canvas) {
    this.cv = canvas; this.g = canvas.getContext('2d'); this.s = {r:'world', fit:null, paint:{}, labels:[], marks:{}, rings:[]}; this.cam = null;
    this.r = 'world';   // the layer on screen; s.r is the one the question lives on
    this.free = false;  // true once she has moved the map herself
    this.ro = new ResizeObserver(() => {
      const w = this.w, h = this.h; this.size();
      if (this.free && this.cam) { this.cam.x += (this.w-w)/2; if (!this.s.atlas) this.cam.y += (this.h-h)/2; this.keep(); } else { this.cam = this.target(); this.r = this.s.r; } this.draw();
    }); this.ro.observe(canvas);
    const go = () => { this.halt(); this.free = true; this.busy = true; this.ui(); };
    const hand = gestures(canvas, {start:go, pan:(x,y,fx,fy) => this.pan(x,y), zoom:(f,x,y) => this.zoom(f,x,y), end:(vx,vy) => this.fling(vx,vy)});
    canvas.addEventListener('click', e => {
      if (!hand.tapped()) return; const b = canvas.getBoundingClientRect(), x = e.clientX-b.left, y = e.clientY-b.top;
      const t = e.timeStamp, l = this.lastTap, twice = l && t-l.t < 350 && Math.hypot(x-l.x, y-l.y) < 30;
      if (!(twice && this.s.atlas) && this.tap(x, y) && !this.s.atlas) return; this.lastTap = {t,x,y};
      if (twice) { this.lastTap = null; this.step(2.2, x, y); } // double tap on open map zooms in
    });
    this.ctl = document.createElement('div'); this.ctl.className = 'mapctl';
    this.ctl.innerHTML = '<button class="goback" hidden><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.5 11.5 12 4l8.5 7.5M6 10v9.5h12V10"/></svg><span></span></button><div class="zoom"><button aria-label="Zoom in"><i></i></button><button aria-label="Zoom out"><i></i></button></div>';
    canvas.after(this.ctl); const [back, zin, zout] = this.ctl.querySelectorAll('button');
    back.addEventListener('click', () => this.home()); zin.addEventListener('click', () => this.step(1.9)); zout.addEventListener('click', () => this.step(1/1.9));
    this.back = back; this.zin = zin; this.zout = zout; this.size();
  }
  size() { const b = this.cv.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2); this.w = b.width || 300; this.h = b.height || 300; this.d = d; this.cv.width = Math.round(this.w*d); this.cv.height = Math.round(this.h*d); }
  ui() { this.back.hidden = !this.free; this.back.lastChild.textContent = this.s.back || 'Back to question'; const z = this.cam ? this.z() : 1; this.zin.disabled = z > MAXZ*.98; this.zout.disabled = this.r === 'world' && this.cam && this.cam.k < this.least()*1.02; }
  halt() { this.stop && this.stop(); this.stop = null; this.due = 1; }
  mid(cam = this.cam, r = this.r) { const c = layer(r).pr.invert([(this.w/2-cam.x)/cam.k, ((58+this.h-26)/2-cam.y)/cam.k]); return c && isFinite(c[0]) && isFinite(c[1]) ? [c[0], Math.max(-85, Math.min(85, c[1]))] : MID('europe'); }
  z() { return this.cam.k * unit(this.r, this.mid()); } // how close we are, in pixels per degree
  least() { return this.target({r:'world'}).k; }
  keep() { // stay on the map
    const c = this.cam; if (this.r !== 'world') return; const W = 1000*c.k, H = 520*c.k, f = (v,a,b) => Math.min(Math.max(v, Math.min(a,b)), Math.max(a,b));
    c.x = f(c.x, 0, this.w-W); c.y = f(c.y, 58, this.h-26-H);
  }
  stray() { const c = this.mid(), over = Math.max(0, c[1]-78, -56-c[1]); return this.r === 'world' ? 0 : over; }
  pan(dx, dy) {
    const s0 = this.stray(); this.cam.x += dx; this.cam.y += dy;
    if (this.stray() > s0) { this.cam.y -= dy; if (this.stray() > s0) this.cam.x -= dx; } // do not drift over the poles
    this.keep(); this.pick(); this.tick();
  }
  zoom(f, x = this.w/2, y = (58+this.h-26)/2) {
    const c = this.cam, z = this.z(); f = Math.min(f, Math.max(1, MAXZ/z)); if (this.r === 'world') f = Math.max(f, Math.min(1, this.least()/c.k));
    c.k *= f; c.x = x-(x-c.x)*f; c.y = y-(y-c.y)*f; this.keep(); this.pick(x, y); this.tick();
  }
  step(f, x, y) { // the + and - buttons
    const due = this.due || 1; this.halt(); f *= due; this.due = f; this.free = this.busy = true; let was = 0; const rest = () => { this.due = 1; this.busy = false; this.stop = null; this.ui(); this.tick(); };
    this.stop = tween(320, t => { this.zoom(f**(t-was), x, y); was = t; this.due = f**(1-t); }, rest); this.ui();
  }
  fling(vx, vy) {
    const rest = () => { this.busy = false; this.stop = null; this.ui(); this.tick(); }; if (still || !(vx || vy)) return rest();
    let on = true, t0 = performance.now(); this.stop = () => { on = false; };
    const f = t => { if (!on) return; const dt = Math.min(40, Math.max(0, t-t0)); t0 = t; const q = Math.exp(-dt/230); vx *= q; vy *= q; this.pan(vx*dt, vy*dt); Math.hypot(vx,vy) > .03 ? requestAnimationFrame(f) : rest(); };
    requestAnimationFrame(f);
  }
  // As she travels, the best-shaped layer takes over: the whole world far out, the nearest region close in.
  pick(x, y) {
    const c = this.mid(), z = this.z(), hz = this.homeZ, close = r => this.target({r}).k * unit(r, MID(r)), d = r => d3.geoDistance(c, MID(r)), near = AREAS.reduce((a,b) => d(b) < d(a) ? b : a);
    if (this.r === 'world') { const r = this.s.r !== 'world' && d(this.s.r) < Math.max(.7, d(near)*1.25) ? this.s.r : near; if (z > 1.3*Math.max(close(r), this.s.r === 'world' ? hz : 0)) this.swap(r, x, y); }
    else if (z < .72*Math.min(close(this.r), this.s.r === this.r ? hz : 1e9)) this.swap('world', x, y);
    else if (near !== this.r && d(this.r) > .6 && d(this.r) > 1.35*d(near)) this.swap(near, x, y);
  }
  swap(r, x = this.w/2, y = (58+this.h-26)/2) {
    const c = layer(this.r).pr.invert([(x-this.cam.x)/this.cam.k, (y-this.cam.y)/this.cam.k]); if (!c || !isFinite(c[0]) || !isFinite(c[1]) || Math.abs(c[1]) > 85) { if (x === this.w/2) return; return this.swap(r); }
    this.shot(); const k = this.cam.k * unit(this.r, c) / unit(r, c), p = layer(r).pr(c); this.cam = {k, x:x-p[0]*k, y:y-p[1]*k}; this.r = r; this.keep(); if (this.snap) this.snap.cam = {...this.cam};
  }
  shot() { // keep the old picture for a moment so the change melts in
    if (still) return; const o = this.snap?.cv || document.createElement('canvas'); o.width = this.cv.width; o.height = this.cv.height; o.getContext('2d').drawImage(this.cv, 0, 0); this.snap = {cv:o, t:performance.now(), cam:null};
  }
  look(c, z) { // jump to a place, at so many pixels per degree
    const r = AREAS.reduce((a,b) => d3.geoDistance(c, MID(b)) < d3.geoDistance(c, MID(a)) ? b : a), k = z/unit(r, c), p = layer(r).pr(c);
    this.halt(); this.free = true; this.r = r; this.cam = {k, x:this.w/2-p[0]*k, y:(58+this.h-26)/2-p[1]*k}; this.ui(); this.draw();
  }
  nudge(dy) { let was = 0; this.halt(); this.free = true; this.stop = tween(280, t => { this.pan(0, dy*(t-was)); was = t; }, () => { this.stop = null; }); }
  home(ms = 650) { this.free = false; this.glide(ms); this.ui(); }
  glide(ms) { // move to where the question is
    this.halt(); this.busy = false; const b = this.target(), r = this.s.r;
    if (this.r !== r) {
      const far = d3.geoDistance(this.mid(), this.mid(b, r)) > .9;
      if (far && r !== 'world') { this.shot(); this.r = r; this.cam = b; if (this.snap) this.snap.cam = {...b}; return this.draw(); }
      this.swap(r); this.r = r;
    }
    this.fly(b, ms);
  }
  tick() { if (!this.raf) this.raf = requestAnimationFrame(() => { this.raf = 0; this.draw(); }); }
  // which part of the map to show: {fit:[ids]} or the whole region
  target(o = this.s, left = 0) {
    const L = layer(o.r); let b, pad = o.pad ?? 34;
    if (o.fit && o.fit.length) {
      b = [1e9,1e9,-1e9,-1e9];
      for (const id of o.fit) { const q = L.pts[id].b; b = [Math.min(b[0],q[0]), Math.min(b[1],q[1]), Math.max(b[2],q[2]), Math.max(b[3],q[3])]; }
      const min = o.min ?? (o.r === 'world' ? 260 : 230), cx = (b[0]+b[2])/2, cy = (b[1]+b[3])/2, w = Math.max(b[2]-b[0], min), h = Math.max(b[3]-b[1], min);
      b = [cx-w/2, cy-h/2, cx+w/2, cy+h/2];
    } else { b = o.r === 'world' ? [0,20,1000,470] : [0,0,1000,1000]; pad = o.r === 'world' ? 6 : 14; }
    const top = 58, bot = 26, side = this.h > innerHeight*.9 ? 26 : 0; // room for the bar above and the sheet's rounded edge
    const k = Math.min((this.w-side-left-2*pad)/(b[2]-b[0]), (this.h-top-bot-2*Math.min(pad,24))/(b[3]-b[1]));
    const cam = {k, x: (this.w-side+left)/2 - k*(b[0]+b[2])/2, y: top+(this.h-top-bot)/2 - k*(b[1]+b[3])/2};
    if (!left && o.fit && o.fit.some(id => { const p = L.pts[id].c; return p[0]*k+cam.x < 86 && p[1]*k+cam.y > this.h-164; })) return this.target(o, 58); // nothing in play hides under the zoom buttons
    return cam;
  }
  set(s, ms = 900) {
    const jump = s.r && s.r !== this.s.r, move = jump || s.go || 'fit' in s && String(s.fit) !== String(this.s.fit); delete this.s.go; Object.assign(this.s, s);
    if (jump || !this.cam) { this.r = this.s.r; this.cam = this.target(); if (this.s.from) { const f = this.s.fit; this.s.fit = null; this.cam = this.target(); this.s.fit = f; } }
    const t = this.target(); this.homeZ = t.k * unit(this.s.r, this.mid(t, this.s.r));
    if (this.free && !move) { this.ui(); return this.draw(); } // she is looking around, so leave the view alone
    this.free = false; this.glide(ms); this.ui();
  }
  fly(b, ms) {
    const a = {...this.cam}; this.lift = 0;
    if (Math.abs(a.k-b.k) + Math.abs(a.x-b.x) + Math.abs(a.y-b.y) < .5) { this.cam = b; return this.draw(); }
    this.stop = tween(ms, t => {
      const k = a.k * (b.k/a.k)**t, u = Math.abs(b.k-a.k) < 1e-6 ? t : (1/k - 1/a.k) / (1/b.k - 1/a.k);
      // keep the point under the centre moving smoothly while zooming
      const ax = (this.w/2-a.x)/a.k, ay = (this.h/2-a.y)/a.k, bx = (this.w/2-b.x)/b.k, by = (this.h/2-b.y)/b.k;
      this.cam = {k, x: this.w/2 - k*(ax+(bx-ax)*u), y: this.h/2 - k*(ay+(by-ay)*u)}; this.draw(t < 1);
    });
  }
  at(id) { const p = layer(this.r).pts[id].c; return [p[0]*this.cam.k+this.cam.x, p[1]*this.cam.k+this.cam.y]; }
  draw(moving) {
    const {g, d, s, cam} = this, L = layer(this.r); if (!cam) return; const busy = moving || this.busy, lv = !busy || cam.k > 1.9 ? -1 : cam.k > .62 ? 0 : 1, sh = i => lv < 0 ? i.p : i.q[lv];
    const T = (dy = 0) => g.setTransform(cam.k*d, 0, 0, cam.k*d, cam.x*d, (cam.y+dy)*d), P = () => g.setTransform(d,0,0,d,0,0);
    P(); g.fillStyle = SEA; g.fillRect(0,0,this.w,this.h);
    if (L.sphere && !s.flat) { T(); g.fillStyle = SEA; g.fill(L.sphere); }
    T(); g.strokeStyle = SEA2; g.lineWidth = 1/cam.k; g.stroke(L.grat);
    const vis = L.items.filter(i => i.b[0]*cam.k+cam.x < this.w+20 && i.b[2]*cam.k+cam.x > -20 && i.b[1]*cam.k+cam.y < this.h+20 && i.b[3]*cam.k+cam.y > -20);
    const up = vis.filter(i => s.paint[i.id]), low = vis.filter(i => !s.paint[i.id]);
    g.lineJoin = busy ? 'bevel' : 'round';
    const hue = s.atlas ? i => tone(i.id) || LAND : () => LAND;
    T(4); for (const i of low) { g.fillStyle = hue(i)[1]; g.fill(sh(i)); }
    T(); for (const i of low) { g.fillStyle = hue(i)[0]; g.fill(sh(i)); }
    g.strokeStyle = s.atlas ? '#fffdf8' : LAND[1]; g.lineWidth = 1/cam.k; for (const i of low) g.stroke(sh(i));
    for (const i of up) { const c = s.paint[i.id]; g.fillStyle = g.strokeStyle = c[1]; g.lineWidth = 1.8/cam.k; for (let z = 4; z > -3; z -= busy ? 3 : 1) { T(z); g.fill(sh(i)); if (!busy && (z === 4 || z < 0)) g.stroke(sh(i)); } }
    for (const i of up) { const c = s.paint[i.id]; T(-3); g.fillStyle = c[0]; g.fill(sh(i)); g.strokeStyle = '#fffdf8'; g.lineWidth = 1.8/cam.k; g.stroke(sh(i)); }
    P();
    if (s.arc) { const [a,b] = s.arc.map(id => this.at(id)), mx = (a[0]+b[0])/2, my = Math.min(a[1],b[1]) - Math.hypot(a[0]-b[0],a[1]-b[1])*.22; g.beginPath(); g.moveTo(...a); g.quadraticCurveTo(mx,my,...b); g.setLineDash([2,9]); g.lineCap = 'round'; g.lineWidth = 4; g.strokeStyle = INK; g.stroke(); g.setLineDash([]); }
    // rings keep tiny countries findable
    this.hit = [];
    for (const id in s.paint) if (L.pts[id]) { const q = L.pts[id].b, w = Math.max(q[2]-q[0], q[3]-q[1])*cam.k; if (w < 46 && !s.noRing) { const [x,y] = this.at(id); g.beginPath(); g.arc(x,y,24,0,7); g.lineWidth = 4; g.strokeStyle = '#fffdf8'; g.stroke(); g.lineWidth = 2.5; g.strokeStyle = s.paint[id][1]; g.stroke(); } }
    if (moving) return this.melt();
    this.labels(g, s);
    for (const id in s.marks) {
      const [x,y] = this.at(id), m = s.marks[id], oy = s.labels.some(l => l.id === id && l.pill) ? -27 : 0;
      if (m === 'x') { g.lineCap = 'round'; for (const [w,c] of [[9,'rgba(63,45,40,.35)'],[5.5,'#fff']]) { g.lineWidth = w; g.strokeStyle = c; g.beginPath(); g.moveTo(x-10,y-10+oy); g.lineTo(x+10,y+10+oy); g.moveTo(x+10,y-10+oy); g.lineTo(x-10,y+10+oy); g.stroke(); } }
      else { const im = img(m), z = 58, dr = () => { const r = im.naturalWidth/im.naturalHeight || 1; g.drawImage(im, x-z*r/2, y-z*.62+oy, z*r, z); }; im.complete && im.naturalWidth ? dr() : im.onload = () => this.draw(); }
    }
    this.melt();
  }
  melt() {
    const n = this.snap; if (!n || !n.cam) return; const a = 1-(performance.now()-n.t)/260; if (a <= 0) { this.snap = null; return; }
    const q = this.cam.k/n.cam.k, {g,d} = this; g.setTransform(q, 0, 0, q, (this.cam.x-n.cam.x*q)*d, (this.cam.y-n.cam.y*q)*d); g.globalAlpha = a; g.drawImage(n.cv, 0, 0); g.globalAlpha = 1; g.setTransform(d,0,0,d,0,0); this.tick();
  }
  // once she is exploring, name whatever is big enough to read, but never a country still being asked about
  names() {
    const all = this.s.atlas, near = all && this.z() > 34; if (!this.free && !all) return []; const L = layer(this.r), have = new Set([...Object.keys(this.s.paint), ...this.s.labels.map(l => l.id)]), out = [], k = this.cam.k;
    for (const id in all ? L.pts : GEO) { if (have.has(id) || all && !near && !GEO[id] && id !== '304') continue; const b = L.pts[id].b, w = (b[2]-b[0])*k, h = (b[3]-b[1])*k; if (!near && (w < (all ? 26 : 34) || h < (all ? 12 : 16))) continue; const text = called(id); if (text && (near || w > text.length*(all ? 4.4 : 5.6))) out.push({id, text, a:w*h*(all && id === '616' ? 9 : 1)}); } // the homeland always gets its name
    out.sort((a,b) => b.a-a.a);
    // so close that the name sits off screen: name the country under the middle of the view instead
    const X = this.w/2, Y = (58+this.h-26)/2; this.g.setTransform(1,0,0,1,0,0); const i = L.items.find(q => (all ? called(q.id) : GEO[q.id]) && this.g.isPointInPath(q.p, (X-this.cam.x)/k, (Y-this.cam.y)/k)); this.g.setTransform(this.d,0,0,this.d,0,0);
    if (i && (!this.s.paint[i.id] || this.s.labels.some(l => l.id === i.id))) { const [x,y] = this.at(i.id); if (x < 30 || x > this.w-30 || y < 110 || y > this.h-40) { const n = out.findIndex(o => o.id === i.id); if (n >= 0) out.splice(n, 1); out.unshift({id:i.id, text:called(i.id), at:[X,Y]}); } }
    return out;
  }
  labels(g, s) {
    const boxes = [{x:37, y:this.h-87, w:58, h:112}]; if (this.free) boxes.push({x:this.w/2, y:84, w:210, h:48}); // the buttons
    // plain text names give context, pills belong to the countries in play
    const ls = [...s.labels, ...this.names()].sort((a,b) => !!b.pill - !!a.pill);
    for (const l of ls) {
      const L = layer(this.r); if (!L.pts[l.id] || !L.pts[l.id].c) continue;
      let [x,y] = l.at || this.at(l.id); const tiny = l.pill && !s.noRing && (q => Math.max(q[2]-q[0], q[3]-q[1])*this.cam.k < 46)(L.pts[l.id].b); if (tiny) y -= 38;
      const fs = (l.big ? 19 : l.pill ? 15 : 14) + (this.w > 600 ? 3 : 0); g.font = `${l.pill ? 700 : 600} ${fs}px Figtree, system-ui, sans-serif`;
      const w = g.measureText(l.text).width + (l.pill ? 16 : 4), h = l.pill ? fs+11 : s.atlas ? fs+1 : fs+4;
      const inView = x > 0 && x < this.w && y > 0 && y < this.h; if (!inView && (!l.pill || this.free)) continue;
      x = Math.min(Math.max(x, w/2+6), this.w-w/2-6); y = Math.min(Math.max(y, h/2+(l.pill ? 60 : 6)), this.h-h/2-28);
      const clash = (X,Y) => boxes.some(b => Math.abs(b.x-X) < (b.w+w)/2+3 && Math.abs(b.y-Y) < (b.h+h)/2+2);
      if (clash(x,y)) {
        if (!l.pill) continue;
        let best = null;
        for (let r = 8; r < 130 && !best; r += 8) for (let a = 0; a < 16; a++) { const X = x+r*1.3*Math.cos(a*Math.PI/8), Y = y+r*Math.sin(a*Math.PI/8); if (X-w/2 > 4 && X+w/2 < this.w-4 && Y-h/2 > 58 && Y+h/2 < this.h-26 && !clash(X,Y)) { best = [X,Y]; break; } }
        if (best) [x,y] = best;
      }
      if (l.pill) { const [ax,ay] = this.at(l.id); if (Math.hypot(ax-x, (ay-y)*1.6) > 34) { g.beginPath(); g.moveTo(ax,ay); g.lineTo(x,y); g.lineWidth = 2; g.strokeStyle = INK; g.stroke(); }
      }
      boxes.push({x,y,w,h});
      if (l.pill) { const off = s.marks[l.id] === 'x'; g.globalAlpha = off ? .6 : 1; g.fillStyle = l.dark ? INK : '#fffdf8'; g.beginPath(); g.roundRect(x-w/2,y-h/2,w,h,h/2); g.fill(); g.fillStyle = l.dark ? '#fffdf8' : INK; this.hit.push({id:l.id,x,y,w:w+10,h:h+12}); }
      else { g.lineWidth = s.atlas ? 4 : 3.5; g.strokeStyle = LAND[0]; g.strokeText(l.text, x-w/2+2, y+fs*.35); g.fillStyle = s.atlas ? INK : '#7d675b'; if (s.atlas) this.hit.push({id:l.id,x,y,w:w+6,h:h+6}); }
      g.fillText(l.text, l.pill ? x-w/2+8 : x-w/2+2, y+fs*.35); g.globalAlpha = 1;
    }
  }
  tap(x, y) { // true when the tap landed on a country in play
    if (this.s.atlas && this.cam) return this.touch(x, y);
    if (!this.s.tap || !this.cam) return false; const L = layer(this.r), {k} = this.cam, ok = Object.keys(this.s.paint).filter(id => !this.s.only || this.s.only.includes(id)), hit = id => { this.s.tap(id); return true; };
    const h = this.hit && this.hit.find(b => ok.includes(b.id) && Math.abs(b.x-x) < b.w/2 && Math.abs(b.y-y) < b.h/2); if (h) return hit(h.id);
    this.g.setTransform(1,0,0,1,0,0); const X = (x-this.cam.x)/k, Y = (y-this.cam.y)/k;
    const span = id => { const b = L.pts[id].b; return Math.max(b[2]-b[0], b[3]-b[1])*k; }, in_ = ok.find(id => { const i = L.items.find(q => q.id === id); return i && this.g.isPointInPath(i.p, X, Y); });
    // inside the ring of a speck like Singapore the speck wins over the big neighbour around it
    if ((!in_ || span(in_) >= 46) && !this.s.noRing) { const d = id => { const [a,b] = this.at(id); return Math.hypot(a-x, b-y); }, speck = ok.filter(id => span(id) < (in_ ? 12 : 46) && d(id) < 26).sort((a,b) => d(a)-d(b))[0]; if (speck) return hit(speck); }
    if (in_) return hit(in_);
    // forgiving: a near miss counts for the closest country in play, with more room around tiny ones
    let best = null, bd = 34; for (const id of ok) { const b = L.pts[id].b, room = Math.max(b[2]-b[0], b[3]-b[1])*k < 60 ? 34 : 16; for (const p of GEO[id].b) { const q = L.pr(p); if (!q) continue; const r = Math.hypot(q[0]*k+this.cam.x-x, q[1]*k+this.cam.y-y); if (r < bd && r < room) { bd = r; best = id; } } }
    return best ? hit(best) : false;
  }
  touch(x, y) { // Explore: whatever is under the finger, or the nearest little island
    const L = layer(this.r), {k} = this.cam, go = id => { this.s.tap(main(id), x, y); return true; }, size = b => (b[2]-b[0])*(b[3]-b[1]);
    this.g.setTransform(1,0,0,1,0,0); const X = (x-this.cam.x)/k, Y = (y-this.cam.y)/k, under = L.items.filter(i => i.id && called(main(i.id)) && X > i.b[0]-1 && X < i.b[2]+1 && Y > i.b[1]-1 && Y < i.b[3]+1 && this.g.isPointInPath(i.p, X, Y)).sort((a,b) => size(a.b)-size(b.b))[0];
    const h = (this.hit || []).find(b => Math.abs(b.x-x) < b.w/2 && Math.abs(b.y-y) < b.h/2); const tiny = b => size(b)*k*k < 3600; if (h && (!under || tiny(L.pts[h.id].b) && !tiny(under.b))) return go(h.id); if (under) return go(under.id);
    let best = null, bd = 26; for (const id in L.pts) { const q = L.pts[id]; if (!called(main(id)) || !q.c) continue; const r = Math.hypot(Math.max(q.b[0]*k+this.cam.x-x, 0, x-q.b[2]*k-this.cam.x), Math.max(q.b[1]*k+this.cam.y-y, 0, y-q.b[3]*k-this.cam.y)); if (r < bd && Math.max(q.b[2]-q.b[0], q.b[3]-q.b[1])*k < 60) { bd = r; best = id; } }
    return best ? go(best) : false;
  }
  off() { this.halt(); cancelAnimationFrame(this.raf); this.raf = 1; this.ro.disconnect(); }
}

class Globe {
  constructor(canvas, opt = {}) { this.cv = canvas; this.g = canvas.getContext('2d'); this.o = {paint:{}, pad:8, ...opt}; this.rot = opt.rot || [95,-30]; this.pr = d3.geoOrthographic().clipAngle(90).precision(.6); this.ro = new ResizeObserver(() => { this.size(); this.draw(); }); this.ro.observe(canvas); this.size(); this.draw(); }
  size() { const b = this.cv.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2); this.w = b.width || 200; this.h = b.height || 200; this.d = d; this.cv.width = Math.round(this.w*d); this.cv.height = Math.round(this.h*d); }
  draw() {
    const {g, w, h, d, o} = this, R = Math.max(10, Math.min(w,h)/2 - o.pad), cx = w/2, cy = h/2;
    g.setTransform(d,0,0,d,0,0); g.clearRect(0,0,w,h);
    g.beginPath(); g.arc(cx,cy+R*.025,R*1.012,0,7); g.fillStyle = '#5f82c9'; g.fill();
    const sea = g.createRadialGradient(cx-R*.35,cy-R*.4,R*.1,cx,cy,R); sea.addColorStop(0,'#b9d0fa'); sea.addColorStop(.65,'#94b5f0'); sea.addColorStop(1,'#7298e0');
    g.beginPath(); g.arc(cx,cy,R,0,7); g.fillStyle = sea; g.fill(); g.save(); g.clip();
    const path = d3.geoPath(this.pr.rotate(this.rot).scale(R), g), t = Math.max(1.5, R*.012);
    const all = () => { for (const f of GLOBE) path(f); };
    this.pr.translate([cx,cy+t]); g.beginPath(); all(); g.fillStyle = LAND[1]; g.fill();
    this.pr.translate([cx,cy]); g.beginPath(); all(); g.fillStyle = LAND[0]; g.fill(); g.lineWidth = .7; g.strokeStyle = '#dcc7a5'; g.stroke();
    for (const f of GLOBE) { const c = o.paint[f.id]; if (!c) continue; g.beginPath(); path(f); g.fillStyle = c[0]; g.fill(); g.lineWidth = 1.2; g.strokeStyle = o.hot ? c[1] : '#fffaf0'; g.stroke(); }
    const sh = g.createRadialGradient(cx-R*.35,cy-R*.4,R*.5,cx-R*.1,cy-R*.1,R*1.15); sh.addColorStop(0,'rgba(40,40,110,0)'); sh.addColorStop(1,'rgba(40,40,110,.34)'); g.fillStyle = sh; g.fillRect(0,0,w,h); g.restore();
    if (o.pin && GEO[o.pin]) { const c = GEO[o.pin].c; if (d3.geoDistance(c, [-this.rot[0], -this.rot[1]]) < 1.4) { const [x,y] = this.pr(c), z = Math.max(9, R*.1); g.beginPath(); g.arc(x,y,z,0,7); g.lineWidth = 5; g.strokeStyle = '#fffdf8'; g.stroke(); g.lineWidth = 2.5; g.strokeStyle = '#b92459'; g.stroke(); } }
  }
  to(id, ms = 1700, done) {
    const a = this.rot.slice(), c = GEO[id].c, i = d3.geoInterpolate([-a[0],-a[1]], [c[0], c[1]*.8]); this.halt();
    this.stop = tween(ms, t => { const p = i(t); this.rot = [-p[0],-p[1]]; this.draw(); }, done);
  }
  spin() { if (still) return; let last = 0; const f = t => { if (!this.on) return; if (t-last > 40) { this.rot = [this.rot[0] + Math.min(80,t-last)*.005, this.rot[1]]; last = t; this.draw(); } requestAnimationFrame(f); }; this.on = true; requestAnimationFrame(t => { last = t; f(t); }); }
  turnable() { gestures(this.cv, {start:() => this.halt(), pan:(x,y) => { const q = 57/(Math.min(this.w,this.h)/2); this.rot = [this.rot[0]+x*q, Math.max(-60, Math.min(60, this.rot[1]-y*q))]; this.draw(); }}); return this; }
  halt() { this.on = false; this.stop && this.stop(); }
  off() { this.halt(); this.ro.disconnect(); }
}
