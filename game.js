// Game rules: trips, questions, the cat hunt puzzle, saving and the standings.
const TRIPS = {
  europe: [['Poland and next door',['616','276','203','804']],['The famous west',['250','724','380','826']],['Small but mighty',['756','528','372','620']],['Cold north, warm south',['578','752','246','300']],['Out east',['440','112','642','643']],['South of Poland',['703','348','191','688']],['More of Europe',['040','056','208','352']]],
  asia: [['The far east',['392','410','156','496']],['India and around',['356','586','050','524']],['Southeast Asia',['764','704','360','608']],['The Middle East',['792','682','784','364']],['More of Asia',['158','408','458','702']],['The Middle East in the news',['376','760','368','004']]],
  africa: [['The north',['818','504','012','788']],['The west coast',['566','288','686','384']],['The east',['404','231','834','646']],['The south',['710','072','180','450']]],
  namerica: [['The big neighbors',['124','840','484','192']],['Central America and Jamaica',['320','188','591','388']],['Closer to home',['630','214','332','862']]],
  samerica: [['The big ones',['076','032','152','604']],['The north and middle',['170','218','068','858']]],
  oceania: [['Down under',['036','554','598','242']]],
};
const ORDER = ['europe','asia','africa','namerica','samerica','oceania'];
const ALL = ORDER.flatMap(r => TRIPS[r].flatMap(t => t[1]));
// The order used inside backup codes and saved links. Never reorder it: new places only ever go at the end. Codes of kind 1 know the first 72, codes of kind 2 all 92.
const CODED = '616 276 203 804 250 724 380 826 756 528 372 620 578 752 246 300 440 112 642 643 392 410 156 496 356 586 050 524 764 704 360 608 792 682 784 364 818 504 012 788 566 288 686 384 404 231 834 646 710 072 180 450 124 840 484 192 320 188 591 388 076 032 152 604 170 218 068 858 036 554 598 242 703 348 191 688 040 056 208 352 158 408 458 702 376 760 368 004 630 214 332 862'.split(' ');
const pool = r => r === 'world' ? ALL : TRIPS[r].flatMap(t => t[1]);
let C = {}; // written content per country id
let PLACES = {}; // for Explore: a name, capital and line for everywhere without written content
const called = id => GEO[id] ? nm(id) : PLACES[id]?.[0];
const nm = id => C[id]?.name || GEO[id].n;
const THE = new Set(['784','826','840','528','608','140','214','178','090']);
const the = id => (THE.has(id) ? 'the ' : '') + nm(id), The = id => (THE.has(id) ? 'The ' : '') + nm(id);

// ---------- saving ----------
const KEY = 'catlas-1';
const fresh = () => ({pts:0, met:{}, rec:{}, cup:0, my:0, riv:null, won:[], games:0, sound:true, run:null});
let S = fresh(), kept = false; // kept: this device already has saved progress
try { const had = localStorage.getItem(KEY); kept = !!had; S = {...S, ...JSON.parse(had || '{}')}; } catch (e) {}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} };
const metIn = r => pool(r).filter(id => S.met[id]).length;
function note(id, ok) { const r = S.rec[id] ||= {ok:0, miss:0, due:0}; if (ok) { r.ok++; r.due = 0; } else { r.miss++; r.due = 1; } save(); }

// ---------- rivals ----------
const RIVALS = [['r1','Paprika'],['r2','Earl Grey'],['r3','Feta'],['r4','Paella'],['r5','Satay'],['r6','Espresso'],['r7','Licorice']];
const CUPS = ['Warsaw','Lisbon','Nairobi','Kyoto','Rio','Istanbul','Wellington','Mumbai','Oslo','Buenos Aires','Accra','Hanoi'];
const cupName = i => CUPS[i % CUPS.length] + ' Cup' + (i >= CUPS.length ? ' ' + (Math.floor(i/CUPS.length)+1) : '');
function newCup() {
  const base = [2300,1950,1600,1250,900,550,250], k = 1 + Math.min(S.cup,8)*.12, who = RIVALS.map((_,i) => i).sort(() => Math.random()-.5);
  S.riv = who.map((w,i) => ({w, p: Math.round(base[i]*k/10)*10 + 5*Math.floor(Math.random()*3)})); S.my = 0;
}
if (!S.riv) newCup();

// ---------- backup code ----------
// Everything worth keeping, packed into 86 letters. It relies on the order of CODED.
function toCode() {
  const b = [2], put = (v, n) => { while (n--) b.push(Math.floor(v / 256**n) % 256); };
  const bits = f => { for (let i = 0; i < CODED.length; i += 8) b.push(CODED.slice(i, i+8).reduce((s,id,k) => s + (f(id) ? 1 << k : 0), 0)); };
  bits(id => S.met[id]); bits(id => S.rec[id]?.due); put(S.pts,4); put(S.my,3); put(S.cup,1); put(S.games,2); S.riv.forEach(r => { put(r.w,1); put(r.p,3); });
  b.push(b.reduce((s,v) => (s*31 + v) % 251, 7));
  return btoa(String.fromCharCode(...b)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=/g,'');
}
function fromCode(text) { // takes a bare code or a whole link ending in one; false if it isn't ours
  try {
    const raw = atob(text.trim().replace(/\s/g,'').replace(/^.*#/,'').replace(/-/g,'+').replace(/_/g,'/')), b = [...raw].map(c => c.charCodeAt(0)), sum = b.pop();
    const wide = {1:9, 2:12}[b[0]], known = CODED.slice(0, b[0] === 1 ? 72 : 92);
    if (!wide || b.length !== 39 + 2*wide || sum !== b.reduce((s,v) => (s*31 + v) % 251, 7)) return false;
    let at = 1; const get = n => { let v = 0; while (n--) v = v*256 + b[at++]; return v; }, bits = () => { const o = known.filter((id,i) => b[at + (i >> 3)] >> (i % 8) & 1); at += wide; return o; };
    const n = {...fresh(), sound:S.sound}; bits().forEach(id => n.met[id] = 1); bits().forEach(id => n.rec[id] = {ok:0, miss:1, due:1});
    n.pts = get(4); n.my = get(3); n.cup = get(1); n.games = get(2); n.won = Array.from({length:n.cup}, (_,i) => i); n.riv = RIVALS.map(() => ({w:get(1), p:get(3)}));
    if (new Set(n.riv.map(r => r.w)).size !== 7 || n.riv.some(r => r.w > 6)) return false;
    S = n; save(); return true;
  } catch (e) { return false; }
}
// On its own web address the link itself carries the progress, so "Add to Home Screen" takes it along. What the device has saved always wins.
const OWN = window.top === window, ICON = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
if (OWN && !kept && location.hash.length > 60) fromCode(location.hash);
const stamp = () => { if (OWN) try { history.replaceState(null, '', S.games || Object.keys(S.met).length ? '#' + toCode() : location.pathname + location.search); } catch (e) {} };
try { navigator.storage?.persist?.().catch(() => {}); } catch (e) {}
const table = () => [...S.riv.map(r => ({id:RIVALS[r.w][0], n:RIVALS[r.w][1], p:r.p})), {id:'me', n:'Nefka', p:S.my}].sort((a,b) => b.p-a.p || (a.id === 'me' ? -1 : 1));
const myRank = () => table().findIndex(r => r.id === 'me') + 1;
// after each game every rival also earns a little, the leaders a little more
function award(p) {
  const before = table(); S.pts += p; S.my += p; S.games++;
  if (p > 0) for (const r of S.riv) { const f = r.p > S.my - p ? .1 + Math.random()*.16 : Math.random()*.3; r.p += Math.round(p*f/5)*5; }
  const after = table(), won = after[0].id === 'me'; save();
  return {before, after, won, cup:S.cup, p};
}
function nextCup() { S.won.push(S.cup); S.cup++; newCup(); save(); }

// ---------- helpers ----------
const rnd = n => Math.floor(Math.random()*n), any = a => a[rnd(a.length)];
const mix = a => { a = [...a]; for (let i = a.length-1; i > 0; i--) { const j = rnd(i+1); [a[i],a[j]] = [a[j],a[i]]; } return a; };
const cap = s => s[0].toUpperCase() + s.slice(1);
const num = n => n.toLocaleString('en-US');
const people = m => m >= 1000 ? (m/1000).toFixed(2).replace(/0$/,'') + ' billion' : m >= 10 ? Math.round(m) + ' million' : m >= 1 ? m.toFixed(1).replace('.0','') + ' million' : num(Math.round(m*1000)*1000);
const weight = id => (S.rec[id]?.due ? 5 : S.met[id] ? 3 : 1);
function pick(ids, n, skip = new Set()) {
  const out = [], left = ids.filter(i => C[i] && !skip.has(i));
  while (out.length < n && left.length) { let t = Math.random()*left.reduce((s,i) => s+weight(i), 0), k = 0; while ((t -= weight(left[k])) > 0 && k < left.length-1) k++; out.push(left.splice(k,1)[0]); }
  return out;
}
// ---------- questions (plain data, so a half-finished challenge can be saved) ----------
const AFAR = ['250','528','826','702','630']; // colored specks overseas, or specks altogether, would confuse the world map
function qMap(id, world) {
  if (AFAR.includes(id)) world = false;
  const near = pool('world').filter(q => q !== id && (world ? GEO[q].r !== GEO[id].r : GEO[q].r === GEO[id].r)).sort((a,b) => miles(id,a)-miles(id,b));
  let o = mix(near.slice(0, world ? 40 : 7)).slice(0,2);
  if (world) { o = []; for (const q of mix(near)) if (!o.some(x => GEO[x].r === GEO[q].r) && GEO[q].a > 30000 && !AFAR.includes(q)) { o.push(q); if (o.length === 2) break; } }
  return {k:'map', id, r: world ? 'world' : GEO[id].r, o: mix([id, ...o])};
}
// neighbours whose photos could honestly be either one (shared mountains, lakes, street styles) are never offered as wrong answers
const ALIKE = [['112','643','804'],['372','826'],['756','380','040'],['524','156'],['068','604'],['704','608','360'],['404','834','072'],['752','578','246','208','352'],['703','616'],['703','040'],['348','203','040'],['056','528','250'],['208','528'],['191','380','300'],['688','642','191','112'],['158','392','156'],['702','458'],['702','784'],['376','400','818'],['760','368','400'],['004','586'],['004','364'],['214','192','630','388'],['332','388'],['862','170'],['408','410']];
const alike = (a, b) => ALIKE.some(g => g.includes(a) && g.includes(b));
function others(id, n) { const ok = q => q !== id && C[q] && !alike(q, id), same = mix(ALL.filter(q => ok(q) && GEO[q].r === GEO[id].r)), far = mix(ALL.filter(q => ok(q) && GEO[q].r !== GEO[id].r)); return mix([id, ...same.slice(0,n-1), ...far].slice(0,n+1)); }
function qPhoto(id) { const ps = C[id].photos.map((p,i) => p.quiz ? i : -1).filter(i => i >= 0); return {k:'photo', id, p:any(ps), o:others(id,2)}; }
const qNee = id => C[id].landmark?.tf && Math.random() < .4 ? {k:'nee', id, t:'L'} : {k:'nee', id, t:rnd(C[id].tf.length)}; // t 'L' is the landmark's statement
// landmarks: name the country from the picture, or pick the right picture by name
const sights = ids => ids.filter(i => C[i]?.landmark);
const qMark = id => C[id].landmark ? {k:'mark', id, o:others(id,2)} : qPhoto(id);
function qPics(id) {
  if (!C[id].landmark) return qPhoto(id);
  const a = mix(sights(ALL).filter(x => x !== id)), near = a.find(x => GEO[x].r === GEO[id].r);
  return {k:'pics', id, o:mix([...new Set([id, near, ...a.filter(x => C[x].landmark.famous), ...a])].filter(Boolean).slice(0,4))};
}
const qClue = id => ({k:'clue', id, o:others(id,3)});
function qSize(ids) {
  for (let i = 0; i < 200; i++) {
    const a = any(ids), b = any(Math.random() < .5 ? ids : ALL); if (a === b || !C[a] || !C[b]) continue;
    const kind = Math.random() < .6 ? 'pop' : 'area', v = x => kind === 'pop' ? C[x].pop : GEO[x].a, w = x => kind === 'pop' ? GEO[x].a : C[x].pop, big = v(a) > v(b) ? a : b, sm = big === a ? b : a, q = v(big)/v(sm);
    if (q < 1.35 || q > 40 || Math.max(GEO[a].a/GEO[b].a, GEO[b].a/GEO[a].a) > 30) continue; if (i < 80 && w(big) > w(sm)) continue; // prefer surprising pairs
    return {k:'size', id:big, kind, o:mix([a,b])};
  }
}
// The cat hunt: rule out countries from clues until one is left.
function qHunt(r) {
  if (r === 'world') r = any(ORDER.slice(0,5));
  const min = {europe:4000, asia:6000, africa:9000, namerica:4000, samerica:30000, oceania:4000}[r], ids = Object.keys(GEO).filter(i => GEO[i].r === r && GEO[i].a > min && i !== '643');
  const sea = i => !['398','031','795'].includes(i), known = new Set(ALL);
  for (let tries = 0; tries < 400; tries++) {
    const seed = any(ids.filter(i => known.has(i))), near = ids.filter(i => i !== seed).sort((a,b) => miles(seed,a)-miles(seed,b)).slice(0,9), set = mix([seed, ...mix(near).slice(0,5)]);
    if (set.length < 5) continue; const T = any(set.filter(i => known.has(i))); let left = [...set]; const steps = [], used = new Set();
    while (left.length > 1 && steps.length < 5) {
      const A = GEO[T], cs = [];
      const add = (type, text, keep, why) => { if (used.has(type)) return; const out = left.filter(i => !keep(i)); if (out.length && out.length <= 3 && out.length < left.length && !out.includes(T)) cs.push({type, text, out, why}); };
      if (left.every(sea)) add('coast', A.coast ? 'I have a coast, so cross out anyone landlocked.' : 'I nee touch the sea, so cross out anyone with a coast.', i => GEO[i].coast === A.coast, A.coast ? 'sea' : 'land');
      for (const n of mix([...new Set(left.flatMap(i => GEO[i].nb))])) if (known.has(n) && !left.includes(n)) {
        if (A.nb.includes(n)) add('border', `I share a border with ${the(n)}.`, i => GEO[i].nb.includes(n), n); else add('border', `I nee share a border with ${the(n)}.`, i => !GEO[i].nb.includes(n), n);
      }
      for (const y of left) if (y !== T) for (const [ax, w1, w2] of [[1,'north','south'],[0,'east','west']]) {
        const v = i => GEO[i].c[ax], gap = ax ? 2 : 3; if (left.some(i => i !== y && Math.abs(v(i)-v(y)) < gap)) continue;
        const pos = v(T) > v(y); add('dir'+ax, `I am farther ${pos ? w1 : w2} than ${the(y)}.`, i => i !== y && (v(i) > v(y)) === pos, y);
      }
      const by = [...left].sort((a,b) => GEO[b].a-GEO[a].a);
      if (by[0] !== T && GEO[by[0]].a > 1.5*GEO[by[1]].a) add('size', 'I am nee the biggest one left.', i => i !== by[0], 'a');
      if (by.at(-1) !== T && GEO[by.at(-2)].a > 1.5*GEO[by.at(-1)].a) add('small', 'I am nee the smallest one left.', i => i !== by.at(-1), 'a');
      if (!cs.length) break;
      const want = left.length > 4 ? 2 : 1; cs.sort((a,b) => Math.abs(a.out.length-want)-Math.abs(b.out.length-want) + (Math.random()-.5)*1.5);
      const c = cs[0]; steps.push(c); used.add(c.type); left = left.filter(i => !c.out.includes(i));
    }
    if (left.length === 1 && left[0] === T && steps.length >= 3) return {k:'hunt', id:T, r, o:set, steps};
  }
  return null;
}
function whyStays(st, id) { // explains a wrong cross-out
  const n = The(id), t = st.type;
  if (t === 'coast') return `${n} ${GEO[id].coast ? 'does touch the sea' : 'has no coast'}, so it still fits.`;
  if (t === 'border') return `${n} ${GEO[id].nb.includes(st.why) ? 'does border' : 'does nee border'} ${the(st.why)}, so it still fits.`;
  return `Take another look. ${n} still fits this clue.`;
}
function makeChallenge(r) {
  const ids = pool(r), p = pick(ids, 6); while (p.length < 6) p.push(...pick(ids, 6-p.length));
  // often steer the landmark questions to the truly famous ones
  const star = skip => { const f = sights(ids).filter(i => C[i].landmark.famous && i !== skip); return f.length && Math.random() < .6 ? pick(f, 1)[0] : null; };
  const m1 = star() || p[2], m2 = star(m1) || p[4];
  const other = Math.random() < .5 ? qClue(p[5]) : qSize([...new Set([...p, ...ids])]);
  return [qPhoto(p[0]), qMap(p[1], r === 'world' && Math.random() < .5), qMark(m1), qHunt(r), qNee(p[3]), qPics(m2), other, qHunt(r)].map(q => q || qNee(any(p)));
}
// ---------- sound ----------
let AC; function snd(name) {
  if (!S.sound) return;
  try {
    AC ||= new (window.AudioContext || window.webkitAudioContext)(); if (AC.state === 'suspended') AC.resume();
    const seq = {tap:[[520,0,.05,.05]], good:[[587,0,.16,.09],[880,.1,.28,.09]], nee:[[233,0,.16,.08],[196,.12,.24,.08]], win:[[523,0,.2,.09],[659,.13,.2,.09],[784,.26,.2,.09],[1047,.4,.6,.1]]}[name];
    for (const [f,t,l,v] of seq) { const o = AC.createOscillator(), g = AC.createGain(); o.type = 'triangle'; o.frequency.value = f; const T = AC.currentTime+t; g.gain.setValueAtTime(0,T); g.gain.linearRampToValueAtTime(v,T+.012); g.gain.exponentialRampToValueAtTime(.0001,T+l); o.connect(g).connect(AC.destination); o.start(T); o.stop(T+l+.02); }
  } catch (e) {}
}
