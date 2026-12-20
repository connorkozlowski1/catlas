// Screens. Each screen function fills #app.
{
const app = document.getElementById('app'), $ = (q, e = app) => e.querySelector(q), $$ = (q, e = app) => [...e.querySelectorAll(q)];
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const art = n => `art/${n}.webp`;
let FLAGS = [], live = [], token = 0;
const flag = id => { const i = FLAGS.indexOf(id); return i < 0 ? '' : `<span class="flag" style="background-image:url(art/flags.webp?v=4);background-position:${(i%9)*12.5}% ${Math.floor(i/9)*10}%"></span>`; };
function screen(html) { live.forEach(v => v.off()); live = []; token++; app.innerHTML = html; scrollTo(0,0); return token; }
const use = v => (live.push(v), v);
const on = (sel, f, e) => $$(sel, e).forEach(b => b.addEventListener('click', ev => { snd('tap'); f(b, ev); }));
const col = id => TILE[GEO[id].t];
const YES = ['That’s it.','Exactly right.','Well spotted.','Correct.','You knew that.'];
const reveal = () => setTimeout(() => { const w = $('.words'); w && w.scrollTo({top:0, behavior: still ? 'auto' : 'smooth'}); }, 30);
const list = a => a.length < 2 ? a.join('') : a.slice(0,-1).join(', ') + ' and ' + a.at(-1);
const ord = n => n + (['th','st','nd','rd'][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10] || 'th');

const IOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);

// ---------- home ----------
function home() {
  stamp();
  const t = table(), rank = myRank(), ahead = t[rank-2], m = metIn('world');
  screen(`<div class="home"><div class="sky"><h1>Catlas</h1><p class="count">${m ? `${m} of ${ALL.length} places met` : `${ALL.length} places to meet`}</p><canvas id="earth" role="img" aria-label="Globe. Countries you have met are in color."></canvas><img class="cat" src="${art('sit')}" alt="A tuxedo cat sitting on top of the world"></div>
  <div class="dock"><div class="modes"><button class="btn green" id="learn">Learn<small>Meet new countries</small></button><button class="btn rose" id="chal">Challenge<small>${S.run ? 'Pick up where you left off' : 'Eight questions, nee clock'}</small></button><button class="btn wide" id="exp">Explore<small>Wander the map, nee questions</small></button></div>
  <button class="cup" id="cup"><img src="${art('paw')}" alt=""><span><b>${cupName(S.cup)}</b>${S.my && ahead ? `You’re ${ord(rank)}. ${num(ahead.p-S.my)} points behind ${ahead.n}.` : 'Seven cats to overtake. Play to climb.'}</span><u>See all</u></button>
  ${OWN && !ICON && IOS ? '<p class="keep"><b>Keep your progress.</b> Tap Share, then Add to Home Screen, and always play from the cat icon.</p>' : ''}<div class="foot"><button class="link" id="more">Sound and settings</button></div></div></div>`);
  const paint = {}; ALL.forEach(id => { if (S.met[id]) paint[id] = col(id); });
  use(new Globe($('#earth'), {paint, pad:4, rot:[-20,-22]})).turnable().spin();
  on('#learn', () => regions('learn')); on('#chal', () => S.run ? resume() : regions('chal')); on('#cup', standings); on('#more', more); on('#exp', explore);
}

// ---------- choosing a region ----------
const shape = {};
function regShape(r) {
  if (shape[r]) return shape[r];
  const fs = GLOBE.filter(f => r === 'world' ? f.id !== '304' : GEO[f.id]?.r === r && !(r === 'europe' && f.id === '643')), fc = {type:'FeatureCollection', features:fs};
  const W = r === 'world' ? 500 : 150, H = r === 'world' ? 120 : 80, p = r === 'world' ? d3.geoNaturalEarth1().rotate([-11,0]) : d3.geoAzimuthalEqualArea().rotate(REG[r].rot).clipAngle(60);
  if (r === 'world') p.fitSize([W,H], fc); else p.fitSize([W,H], {type:'MultiPoint', coordinates:REG[r].box});
  return shape[r] = `<svg viewBox="0 0 ${W} ${H}" aria-hidden="true"><path d="${d3.geoPath(p)(fc)}"/></svg>`;
}
function regions(mode) {
  const learn = mode === 'learn', cs = [1,0,3,2,4,1,0];
  screen(`<div class="page"><div class="top"><button class="back" id="b">Home</button></div><h2>${learn ? 'Where to?' : 'Pick your ground'}</h2><p class="lead">${learn ? 'Each trip introduces four countries and takes a few minutes.' : 'Eight questions. Take as long as you like. Two of them are cat hunts.'}</p>
  <div class="regs">${['world',...ORDER].map((r,i) => `<button class="reg ${i ? '' : 'wide'}" data-r="${r}" style="--a:${TILE[cs[i]][0]};--b:${TILE[cs[i]][1]}">${regShape(r)}<b>${i ? REG[r].n : learn ? 'Surprise me' : 'The whole world'}</b><span>${i ? `${metIn(r)} of ${pool(r).length} met` : learn ? 'The next trip, picked for you' : 'A bit of everything'}</span></button>`).join('')}</div></div>`);
  on('#b', home);
  on('.reg', b => {
    const r = b.dataset.r; if (!learn) return start(r); if (r !== 'world') return trips(r);
    const every = ORDER.flatMap(q => TRIPS[q].map((t,i) => [q,i])), open = every.filter(([q,i]) => TRIPS[q][i][1].some(id => !S.met[id]));
    trip(...(open.find(([q,i]) => q === 'europe' && i === 0) || any(open.length ? open : every))); // Poland first
  });
}
function trips(r) {
  const next = TRIPS[r].findIndex(t => t[1].some(id => !S.met[id]));
  screen(`<div class="page"><div class="top"><button class="back" id="b">Back</button></div><h2>${REG[r].n}</h2><p class="lead">Pick a trip. You can repeat any of them.</p>${TRIPS[r].map((t,i) => { const m = t[1].filter(id => S.met[id]).length, p = C[t[1][0]]?.landmark || C[t[1][0]]?.photos[2]; return `<button class="trip" data-i="${i}"><img src="photos/${p?.file}" alt="" loading="lazy"><span>${i === next ? `<span class="tag">${m ? 'Carry on here' : 'Start here'}</span>` : m === 4 ? '<span class="tag ok">All four met</span>' : ''}<h3>${t[0]}</h3><p>${t[1].map(nm).join(', ')}</p></span></button>`; }).join('')}</div>`);
  on('#b', () => regions('learn')); on('.trip', b => trip(r, +b.dataset.i));
}

// ---------- the play frame: picture on top, words and buttons below ----------
const frame = (stage, pips = '', score = '') => `<div class="play"><div class="stage">${stage}${stage.includes('class="photos"') ? FS : ''}<div class="bar"><button class="back" id="quit">Home</button>${pips}${score}</div></div><section class="sheet"><div class="words" aria-live="polite"></div><div class="acts"></div></section></div>`;
const FS = '<button class="fs" aria-label="See the whole photo"></button>';
// anything full screen: the two arrows (or Escape) bring her back to the question
function full(html, close) {
  const was = document.activeElement; app.insertAdjacentHTML('beforeend', `<div class="full" role="dialog" aria-modal="true" aria-label="Full screen">${html}<button class="fs in" aria-label="Back to the question"></button></div>`);
  const el = app.lastElementChild, shut = () => { el.remove(); removeEventListener('keydown', key); close && close(); was && was.isConnected && was.focus({preventScroll:true}); }, key = e => { if (!el.isConnected) return removeEventListener('keydown', key); if (e.key === 'Escape') shut(); };
  addEventListener('keydown', key); const b = $('.fs.in', el); b.addEventListener('click', () => { snd('tap'); shut(); }); b.focus({preventScroll:true}); return {el, shut};
}
function bigPhoto(im) { const o = full('<img alt="">'), i = $('img', o.el); i.alt = im.alt; i.src = im.src; i.addEventListener('click', o.shut); }
function bigMap(id) {
  let map; const o = full('<div class="stage"><canvas></canvas></div>', () => map.off()); map = use(new MapView($('canvas', o.el)));
  map.set({r:GEO[id].r, from:1, fit:[id], min:420, back:`Back to ${the(id)}`, paint:{[id]:col(id)}, labels:[{id, text:nm(id), pill:1, big:1, dark:1}, ...around(GEO[id].r, [id])]}, 1100);
}
// arrows in the corner of every photo, and a tap on the photo does the same
function wireFull() {
  const shown = () => { const p = $('.photos'); return p && p.children[Math.round(p.scrollLeft/p.clientWidth)]?.querySelector('img'); };
  on('.stage>.fs', () => { const i = shown(); i && bigPhoto(i); }); $$('.photos img').forEach(i => i.addEventListener('click', () => bigPhoto(i)));
}
const words = h => { $('.words').innerHTML = h; $('.words').scrollTop = 0; };
const acts = (h, two) => { const a = $('.acts'); a.innerHTML = h; a.classList.toggle('two', !!two); };
const say = (face, title, text, pts) => `<div class="say"><img src="${art(face)}" alt=""><div><h3>${title}${pts ? `<span class="plus">+${pts}</span>` : ''}</h3>${text ? `<p>${text}</p>` : ''}</div></div>`;
// plain place names of the larger countries around, for context
const around = (r, skip) => Object.keys(GEO).filter(i => (r === 'world' ? GEO[i].a > 1.2e6 : GEO[i].r === r || GEO[i].a > 9e4) && !skip.includes(i)).sort((a,b) => GEO[b].a-GEO[a].a).map(id => ({id, text:nm(id)}));
const gallery = (id, only) => `<div class="photos">${C[id].photos.map((p,i) => only === undefined || only === i ? `<figure><img src="photos/${p.file}" alt="${only === undefined ? esc(p.cap) : 'Photo to identify'}">${only === undefined ? `<figcaption>${esc(p.cap)}</figcaption>` : ''}</figure>` : '').join('')}</div>${only === undefined ? '<div class="nav"><button aria-label="Previous photo"></button><button aria-label="Next photo"></button></div>' : ''}`;
function wireGallery() {
  const p = $('.photos'), [back] = $$('.nav button');
  on('.nav button', b => { const n = p.children.length, i = Math.round(p.scrollLeft/p.clientWidth), j = (i + (b === back ? n-1 : 1)) % n; p.scrollTo({left:j*p.clientWidth, behavior: still ? 'auto' : 'smooth'}); });
}

// ---------- explore: the whole map, names and all, with nothing to answer ----------
const portrait = c => `<h2>${esc(c.name)} today</h2><p>${esc(c.today)}</p><dl>${c.facts.map(f => `<div><dt>${esc(f.t)}</dt><dd>${esc(f.x)}</dd></div>`).join('')}</dl><div class="myth"><div class="a"><b>You might think</b>${esc(c.myth.think)}</div><div class="b"><b>Actually</b>${esc(c.myth.real)}</div></div>`;
const hello = c => `<p class="sub">Hello is “${esc(c.hello.w)}”${c.hello.say && c.hello.say.toLowerCase() !== c.hello.w.toLowerCase() ? `, said ${esc(c.hello.say)}` : ''}.</p>`;
async function explore() {
  const me = screen('<div class="wander"><div class="stage"><canvas id="map"></canvas><div class="bar"><button class="back" id="b">Home</button></div></div><section class="place" aria-live="polite"><p class="sub">Tap any country to learn its name and capital. Drag or pinch to travel.</p></section></div>');
  on('#b', home); const map = use(new MapView($('#map'))), box = $('.place');
  const tap = (id, x, y) => {
    snd('tap'); const c = C[id], p = PLACES[id] || [], town = c ? c.capital : p[1], text = c ? c.where : p[2];
    map.set({paint:{[id]:tone(id)}, labels:[{id, text:called(id), pill:1, big:1, dark:1}]});
    box.innerHTML = `<div class="name">${flag(id)}<h2>${esc(called(id))}</h2></div>${town ? `<p class="town">Capital: <b>${esc(town)}</b>${c ? `<span>${people(c.pop)} people</span>` : ''}</p>` : ''}${text ? `<p>${esc(text)}</p>` : ''}${c ? '<button class="btn green" id="in">Photos and daily life</button>' : ''}`;
    box.scrollTop = 0; if (c) on('#in', () => visit(id));
    const low = y - ($('.wander .stage').clientHeight-70); if (low > 0) setTimeout(() => map.cv.isConnected && map.nudge(-low), 60); // the card must not cover what she tapped
  };
  map.set({r:'world', atlas:true, back:'Whole world', noRing:false, tap}); map.look([15,51], Math.min(16, 10*Math.sqrt(map.w/390)));
  if (!Object.keys(PLACES).length) try { const p = await fetch('data/places.json?v=4').then(r => { if (!r.ok) throw Error('places'); return r.json(); }); PLACES = p; if (token === me) map.draw(); } catch (e) { console.error(e); }
}
function visit(id) { // a country's photos and story, on top of the map so she comes back to the same spot
  const c = C[id], L = c.landmark; app.insertAdjacentHTML('beforeend', `<div class="over" role="dialog" aria-modal="true" aria-label="${esc(c.name)}">${frame(gallery(id)).replace('>Home<', '>Back to the map<')}</div>`);
  const el = app.lastElementChild; if (L) $('.photos', el).insertAdjacentHTML('beforeend', `<figure><img src="photos/${L.file}" alt="${esc(L.cap)}"><figcaption>${esc(cap(L.name))}, ${esc(L.city)}</figcaption></figure>`);
  wireGallery(); wireFull(); words(`${portrait(c)}${L ? `<div class="myth"><div class="b"><b>${esc(cap(L.name))}</b>${esc(L.what)} ${esc(L.fact)}</div></div>` : ''}${hello(c)}`);
  on('#quit', () => { el.remove(); $('#in')?.focus({preventScroll:true}); }); $('#quit').focus({preventScroll:true});
}

// ---------- learn ----------
function trip(r, ti) {
  const ids = TRIPS[r][ti][1].filter(id => C[id]); let k = Math.max(0, ids.findIndex(id => !S.met[id])), pts = 0, prev = k > 0 ? ids[k-1] : r === 'namerica' ? '076' : '840';
  const pips = n => `<div class="pips" role="img" aria-label="Step ${n+1} of ${ids.length+1}">${[...ids,0].map((_,i) => `<i class="${i < n ? 'ok' : i === n ? 'now' : ''}"></i>`).join('')}</div>`;
  const meet = () => {
    const id = ids[k], c = C[id], me = screen(frame('<canvas id="map"></canvas><canvas class="globe full" id="g"></canvas>', pips(k))); on('#quit', home);
    const gl = use(new Globe($('#g'), {paint:{[id]:col(id)}, hot:true, pad:10, rot:[-GEO[prev].c[0], -GEO[prev].c[1]*.8]})), map = use(new MapView($('#map')));
    $('#map').style.visibility = 'hidden'; $('.stage').style.background = SEA;
    words(`<div class="name">${flag(id)}<h2>${esc(c.name)}</h2></div><p>${esc(c.where)}</p><div class="nums"><div><b>${esc(c.capital)}</b><span>Capital</span></div><div><b>${people(c.pop)}</b><span>People</span></div></div><p class="sub">${esc(c.size)}.</p>`);
    acts('<button class="btn green" id="go">See what it’s like</button>'); on('#go', look);
    gl.to(id, 1900, () => setTimeout(() => {
      if (token !== me) return;
      gl.o.pin = id; $('#g').classList.remove('full'); gl.size(); gl.draw(); $('#map').style.visibility = '';
      map.set({r:GEO[id].r, from:1, back:`Back to ${the(id)}`, fit:[id], min:['asia','africa'].includes(GEO[id].r) ? 330 : 280, paint:{[id]:col(id)}, labels:[{id, text:nm(id), pill:1, big:1, dark:1}, ...around(GEO[id].r, [id])]}, 1300);
    }, still ? 0 : 450));
  };
  const look = () => {
    const id = ids[k], c = C[id]; screen(frame(gallery(id), pips(k))); wireGallery(); wireFull(); on('#quit', home);
    words(portrait(c) + hello(c));
    acts(`<button class="btn green" id="go">${c.landmark ? 'One famous sight' : 'Quick question'}</button>`); on('#go', c.landmark ? sight : check);
  };
  const sight = () => {
    const id = ids[k], L = C[id].landmark; screen(frame(`<div class="photos"><figure><img src="photos/${L.file}" alt="${esc(L.cap)}"></figure></div>`, pips(k))); wireFull(); on('#quit', home);
    words(`<p class="sub">${esc(L.city)}, ${esc(nm(id))}</p><h2>${esc(cap(L.name))}</h2><p>${esc(L.what)}</p><div class="myth"><div class="b"><b>Worth remembering</b>${esc(L.fact)}</div></div>`);
    acts('<button class="btn green" id="go">Quick question</button>'); on('#go', check);
  };
  const check = () => {
    const id = ids[k], rest = ids.filter(x => x !== id), trio = () => mix([id, ...mix(rest).sort((x,y) => alike(x,id)-alike(y,id)).slice(0,2)]), q = [qNee(id), {...qMark(id), o:trio()}, qMap(id), {...qPhoto(id), o:trio()}][(k+ti) % 4];
    ask(q, {pips:pips(k), quit:home, learn:true, next: k < ids.length-1 ? `Next: ${the(ids[k+1])}` : 'One last thing', done: got => { pts += got >= 100 ? 50 : got ? 25 : 10; S.met[id] = 1; save(); prev = id; k++; k < ids.length ? meet() : place(); }});
  };
  const place = () => { // find all four on one map
    const todo = mix(ids), done = [], paint = Object.fromEntries(ids.map(id => [id, col(id)])); let miss = 0;
    screen(frame('<canvas id="map"></canvas>', pips(ids.length))); $('.play').classList.add('big'); on('#quit', home); const map = use(new MapView($('#map')));
    const turn = (msg = '') => {
      const id = todo[0]; map.set({r, fit:ids, paint, only:todo, labels:[...done.map(d => ({id:d, text:nm(d), pill:1})), ...around(r, ids).slice(0,10)], marks:{}, tap}, 900);
      words(`${msg}<h2>${todo.length === ids.length && !miss ? 'Now put them on the map. ' : ''}Tap ${esc(the(id))}</h2>${miss ? `<p>${esc(C[id].where)}</p>` : '<p class="sub">It’s one of the colored ones.</p>'}`);
    };
    const tap = x => {
      const id = todo[0]; if (!id) return;
      if (x !== id) { snd('nee'); miss++; return turn(say('nee', `Nee, that’s ${esc(the(x))}`, '')); }
      snd('good'); if (!miss) { pts += 50; note(id, true); } else pts += 25;
      done.push(id); todo.shift(); miss = 0; todo.length ? turn(say('pleased', any(YES), '')) : fin();
    };
    const fin = () => {
      map.set({tap:null, go:1, labels:ids.map(d => ({id:d, text:nm(d), pill:1}))}); words(say('pleased', 'All four, right where they belong', 'They’re in color on your globe now.'));
      acts('<button class="btn green" id="go">See your points</button>'); on('#go', () => finish(award(pts), {title:'Trip complete', text:`${num(pts)} points. You met ${list(ids.map(the))}.`, again:() => trips(r), label:'Another trip'}));
    };
    turn();
  };
  meet();
}

// ---------- asking one question. o.done(points) ----------
function ask(q, o) {
  const id = q.id, c = C[id]; let tries = 0, over = false, hinted = false;
  const draw = (h, big) => { screen(frame(h, o.pips, o.score === undefined ? '' : `<div class="score" role="img" aria-label="${o.score} points">${num(o.score)}</div>`)); if (big) $('.play').classList.add('big'); wireFull(); on('#quit', o.quit); };
  const end = (got, title, text, extra = '') => {
    over = true; snd(got ? 'good' : 'nee'); note(id, got >= 100); if ($('.score') && got) $('.score').textContent = num(o.score + got);
    words(say(got ? 'pleased' : 'nee', title, text, o.learn ? 0 : got) + extra); acts(`<button class="btn green" id="go">${esc(o.next)}</button>`); on('#go', () => o.done(got)); reveal();
  };
  const globeIn = () => { const g = document.createElement('canvas'); g.className = 'globe'; $('.stage').append(g); g.insertAdjacentHTML('afterend', '<button class="fs onglobe" aria-label="See it on the big map"></button>'); const open = () => { snd('tap'); bigMap(id); }; g.addEventListener('click', open); $('.onglobe').addEventListener('click', open); use(new Globe(g, {paint:{[id]:col(id)}, hot:true, pin:id, rot:[95,-30], pad:6})).to(id, 1500); };
  const buttons = ids => ids.map(x => `<button class="btn plain" data-x="${x}">${esc(nm(x))}</button>`).join('');
  const cross = b => { b.disabled = true; b.classList.add('wrong'); };

  if (q.k === 'map') {
    draw('<canvas id="map"></canvas>', true); const map = use(new MapView($('#map'))), P = Object.fromEntries(q.o.map(x => [x, col(x)]));
    if (new Set(q.o.map(x => GEO[x].t)).size < q.o.length) q.o.forEach((x,i) => P[x] = TILE[i]);
    const help = !S.met[id] || S.rec[id]?.due, ctx = around(q.r, q.o), marks = {}, W = `<p>${esc(c.where)}</p>`;
    const prompt = h => words(`<h2>Which one is ${esc(the(id))}?</h2>${h ? W : ''}<p class="sub">Tap one of the three colored countries.</p>`);
    const named = () => [...q.o.map(y => ({id:y, text:nm(y), pill:1, dark:y === id})), ...ctx];
    prompt(help); if (!help) { acts('<button class="btn plain" id="h">Give me a hint</button>'); on('#h', () => { acts(''); hinted = true; prompt(true); }); }
    const tap = x => {
      if (over || marks[x]) return;
      if (x === id) { map.set({tap:null, fit:q.r === 'world' ? null : q.o, marks:{...marks, [id]:art('paw')}, labels:named()}); return end(tries ? 50 : hinted ? 80 : 100, any(YES), esc(help || hinted || tries ? c.size + '.' : c.where)); }
      tries++; marks[x] = 'x';
      if (tries === 2) { map.set({tap:null, go:1, marks:{...marks, [id]:art('paw')}, labels:named(), arc:[x,id]}); return end(0, `Nee, that’s ${esc(the(x))}`, `${esc(The(id))} is the one with the cat on it. ${esc(c.where)}`); }
      snd('nee'); map.set({marks, labels:[{id:x, text:nm(x), pill:1}, ...ctx]}); acts('');
      words(say('nee', `Nee, that’s ${esc(the(x))}`, `You’re about ${num(Math.max(50, Math.round(miles(x,id)/50)*50))} miles off. Two left, so have another go at ${esc(the(id))}.`) + W);
    };
    map.set({r:q.r, from:1, fit: q.r === 'world' ? null : q.o, paint:P, only:q.o, labels:ctx, marks:{}, tap}, 1100);
  }
  if (q.k === 'photo') {
    const p = c.photos[q.p], about = `${esc(p.cap)}. ${esc(p.tell)}`; draw(gallery(id, q.p)); words('<h2>Where was this photo taken?</h2>'); acts(buttons(q.o));
    on('.acts .btn', b => {
      if (over || b.disabled) return; const x = b.dataset.x;
      if (x === id) { globeIn(); return end(tries ? 50 : 100, `${any(YES)} ${esc(The(id))}`, about); }
      tries++; cross(b); if (tries === 2) { globeIn(); return end(0, `Nee, it’s ${esc(the(id))}`, about); }
      snd('nee'); words(say('think', `Nee from ${esc(the(x))}`, 'Look again. Two left.'));
    });
  }
  const sightImg = (x, alt) => `<figure><img src="photos/${C[x].landmark.file}" alt="${esc(alt)}"></figure>`;
  if (q.k === 'mark') {
    const L = c.landmark, about = `${esc(L.what)} ${esc(L.fact)}`; draw(`<div class="photos">${sightImg(id, L.name)}</div>`); words(`<h2>This is ${esc(L.name)}. Which ${q.o.includes('630') ? 'place' : 'country'} is it in?</h2>`); acts(buttons(q.o));
    on('.acts .btn', b => {
      if (over || b.disabled) return; const x = b.dataset.x;
      if (x === id) { globeIn(); return end(tries ? 50 : 100, `${any(YES)} ${esc(The(id))}`, about); }
      tries++; cross(b); if (tries === 2) { globeIn(); return end(0, `Nee, it’s in ${esc(the(id))}`, about); }
      snd('nee'); words(say('think', `Nee in ${esc(the(x))}`, `Two left. Where would you go to see ${esc(L.name)}?`));
    });
  }
  if (q.k === 'pics') {
    const L = c.landmark, seen = {}; draw(`<div class="pics">${q.o.map((x,i) => `<div><button class="pick" data-x="${x}" aria-label="Photo ${i+1}">${sightImg(x, '')}</button>${FS}</div>`).join('')}</div>`, true);
    words(`<h2>Which one is ${esc(L.name)}?</h2><p class="sub">Tap the photo.</p>`);
    const label = b => { if (!$('figcaption', b)) b.firstChild.insertAdjacentHTML('beforeend', `<figcaption>${esc(cap(C[b.dataset.x].landmark.name))}, ${esc(nm(b.dataset.x))}</figcaption>`); b.classList.add(b.dataset.x === id ? 'right' : 'off'); };
    on('.pics .fs', b => bigPhoto($('img', b.parentNode)));
    on('.pics .pick', b => {
      const x = b.dataset.x, about = `${esc(L.city)}, ${esc(nm(id))}. ${esc(L.what)}`; if (over) return bigPhoto($('img', b)); if (seen[x]) return;
      if (x === id) { $$('.pics .pick').forEach(label); return end(tries ? 50 : 100, any(YES), about); }
      seen[x] = 1; tries++; label(b); if (tries === 2) { $$('.pics .pick').forEach(label); return end(0, `Nee, that’s ${esc(C[x].landmark.name)}`, about); }
      snd('nee'); words(say('nee', `Nee, that’s ${esc(C[x].landmark.name)}`, `One more try. ${esc(cap(L.name))} is in ${esc(the(id))}.`));
    });
  }
  if (q.k === 'nee') {
    const s = q.t === 'L' ? c.landmark.tf : c.tf[q.t]; draw(q.t === 'L' ? `<div class="photos">${sightImg(id, c.landmark.name)}</div>` : gallery(id, (q.t + 1) % 3)); words(`<p class="sub">True or nee?</p><h2>${esc(s.s)}</h2>`);
    acts('<button class="btn green" data-x="1">True</button><button class="btn rose" data-x="0">Nee</button>', true);
    on('.acts .btn', b => { if (over) return; const ok = (b.dataset.x === '1') === s.a; globeIn(); end(ok ? 100 : 0, ok ? (s.a ? 'True it is' : 'Nee indeed') : s.a ? 'It’s true' : 'Nee, not this one', esc(s.why)); });
  }
  if (q.k === 'clue') {
    draw(`<div class="still"><img src="${art('think')}" alt="The cat is thinking of a country"></div>`); let n = 1;
    const show = (msg = '') => words(`${msg}<h2>Which ${q.o.includes('630') ? 'place' : 'country'} am I?</h2><ol class="clues">${c.clues.slice(0,n).map(t => `<li>${esc(t)}</li>`).join('')}</ol>`);
    acts(buttons(q.o) + '<button class="link full" id="h">Show me another clue</button>', true); show();
    on('#h', b => { n++; if (n === 3) b.remove(); show(); });
    on('.acts .plain', b => {
      if (over || b.disabled) return; const x = b.dataset.x;
      if (x === id) { globeIn(); return end(tries ? 50 : [100,80,60][n-1], `${any(YES)} ${esc(The(id))}`, esc(c.clues[2])); }
      tries++; cross(b); if (tries === 2) { globeIn(); return end(0, `Nee, I’m ${esc(the(id))}`, esc(c.clues[2])); }
      snd('nee'); const was = n; n = Math.min(3, n+1); if (n === 3) $('#h')?.remove(); show(say('nee', `Nee, I’m not ${esc(the(x))}`, n > was ? 'Here’s one more clue.' : 'Try another.'));
    });
  }
  if (q.k === 'size') {
    const pop = q.kind === 'pop', [a,b] = q.o, v = x => pop ? C[x].pop*1e6 : GEO[x].a, sh = q.o.map(outline), mx = Math.max(...sh.map(p => p.w)), cs = GEO[a].t === GEO[b].t ? [TILE[0],TILE[2]] : [col(a),col(b)];
    draw(`<div class="still" style="background:${SEA}"><div class="sizes">${sh.map((p,i) => `<div><svg viewBox="0 0 100 100" aria-hidden="true"><g style="transform:scale(${pop ? p.w/mx : 1})"><path d="${p.d}" fill="${cs[i][0]}"/></g></svg><b>${esc(nm(q.o[i]))}</b></div>`).join('')}</div></div>`);
    words(`<h2>Which has more ${pop ? 'people' : 'land'}?</h2><p class="sub">${pop ? 'The two shapes are drawn to the same scale.' : 'The shapes are nee to scale, so don’t trust them.'}</p>`); acts(buttons(q.o), true);
    on('.acts .btn', bt => {
      if (over) return; const ok = bt.dataset.x === id, sm = q.o.find(y => y !== id), t = v(id)/v(sm); if (!pop) $$('.sizes g').forEach((g,i) => g.style.transform = `scale(${sh[i].w/mx})`);
      const how = t < 1.95 ? `${Math.round((t-1)*100)}% more ${pop ? 'people' : 'land'} than` : `about ${t < 9.5 ? t.toFixed(1).replace('.0','') : Math.round(t)} times as ${pop ? 'many people' : 'much land'} as`;
      end(ok ? 100 : 0, ok ? any(YES) : `Nee, it’s ${esc(the(id))}`, `${esc(The(id))} has ${how} ${esc(the(sm))}.`, `<div class="bars">${q.o.map((y,i) => `<p>${esc(nm(y))}: ${pop ? people(C[y].pop) : num(Math.round(GEO[y].a/1000)*1000) + ' square miles'}<i style="width:${v(y)/v(id)*100}%;background:${cs[i][0]}"></i></p>`).join('')}</div>`);
    });
  }
  if (q.k === 'hunt') {
    draw('<canvas id="map"></canvas>', true); const map = use(new MapView($('#map'))), P = Object.fromEntries(q.o.map((x,i) => [x, [...TILE, ['#62c6bd','#2f8f87']][i]])), marks = {}; let s = 0, slips = 0;
    const labels = () => q.o.map(x => ({id:x, text:nm(x), pill:1}));
    const refs = () => { const w = q.steps[s]?.why; return GEO[w] && !q.o.includes(w) ? [{id:w, text:nm(w), pill:1, dark:1}] : []; };
    const show = msg => {
      const left = q.steps[s].out.filter(x => !marks[x]).length;
      words(`${msg || (s || left < q.steps[0].out.length ? '' : `<h3>Cat hunt</h3><p>The cat is hiding in one of these ${q.o.length} countries. Use each clue to cross out where it can’t be.</p>`)}<div class="clue">“${esc(q.steps[s].text)}”</div><p class="sub">Tap ${left === 1 ? 'the one country' : `the ${left} countries`} this rules out.</p>`);
      map.set({labels:[...labels(), ...refs()], marks:{...marks}});
    };
    const tap = x => {
      if (over || marks[x]) return; const st = q.steps[s];
      if (!st.out.includes(x)) { slips++; show(say('nee', `Nee, keep ${esc(the(x))}`, esc(whyStays(st, x)))); return snd('nee'); }
      marks[x] = 'x'; P[x] = ['#e6dbca','#bfae98']; snd('tap'); if (st.out.some(y => !marks[y])) return show();
      s++; if (s < q.steps.length) return show(say('head', 'Good. Next clue', `${q.o.length - Object.keys(marks).length} countries left.`));
      map.set({tap:null, go:1, labels:labels().map(l => ({...l, dark:l.id === id})), marks:{...marks, [id]:art('paw')}});
      end(Math.max(60, 150 - slips*30), `Found in ${esc(the(id))}`, slips ? 'That was the only place left. Neatly done.' : 'Nee a single slip. Full points.');
    };
    map.set({r:q.r, from:1, fit:q.o, pad:50, min:200, paint:P, only:q.o, marks:{}, labels:labels(), tap}, 1000); show();
  }
}
function outline(id) { // one country at its true proportions, centred in a 100 box; w is its real size
  const f = SHAPES.find(x => x.id === id), c = GEO[id].c, polys = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates, top = Math.max(...polys.map(p => d3.geoArea({type:'Polygon', coordinates:p})));
  const g = {type:'MultiPolygon', coordinates:polys.filter(p => { const a = d3.geoArea({type:'Polygon', coordinates:p}), d = d3.geoDistance(p[0][0], c); return a === top || a > top*.002 && d < .35 || a > top*.06 && d < .8; })};
  const pr = d3.geoAzimuthalEqualArea().rotate([-c[0],-c[1]]).scale(1000), b = d3.geoPath(pr).bounds(g), w = Math.max(b[1][0]-b[0][0], b[1][1]-b[0][1]); pr.fitExtent([[2,2],[98,98]], g);
  return {d:d3.geoPath(pr)(g), w};
}

// ---------- challenge ----------
function start(r) { S.run = {r, qs:makeChallenge(r), i:0, got:[], extra:false}; save(); resume(); }
function resume() {
  const R = S.run; if (!R) return home(); const sum = () => R.got.reduce((a,b) => a+b, 0);
  if (R.i >= R.qs.length && !R.extra) { // one more chance at what was missed
    R.extra = true; const miss = [...new Set(R.qs.filter((q,i) => R.got[i] === 0).map(q => q.id))].slice(0,2); miss.forEach(id => R.qs.push(qMap(id))); save();
    if (miss.length) { screen(`<div class="win"><img src="${art('think')}" style="height:min(34vh,300px)" alt=""><h2>Win some back</h2><p>You missed ${esc(list(miss.map(the)))}. Find ${miss.length > 1 ? 'them' : 'it'} on the map for more points.</p><button class="btn green" id="go">Show me the map</button></div>`); return on('#go', resume); }
  }
  if (R.i >= R.qs.length) {
    const p = sum(), first = R.got.slice(0,8).filter(x => x >= 100).length; S.run = null;
    return finish(award(p), {title: first > 6 ? 'Very sharp' : first > 3 ? 'Nicely done' : 'Good effort', text:`${num(p)} points, with ${first} of 8 right on the first try.`, miss:[...new Set(R.qs.slice(0,8).filter((q,i) => R.got[i] === 0).map(q => q.id))], again:() => regions('chal'), label:'Play another'});
  }
  const pips = `<div class="pips" role="img" aria-label="Question ${R.i+1} of ${R.qs.length}">${R.qs.map((_,i) => `<i class="${i === R.i ? 'now' : i > R.i ? '' : R.got[i] >= 100 ? 'ok' : R.got[i] ? 'half' : 'no'}"></i>`).join('')}</div>`;
  ask(R.qs[R.i], {pips, score:sum(), quit:home, next:'Next', done: g => { R.got[R.i] = g; R.i++; save(); resume(); }});
}

// ---------- standings ----------
const rowH = () => innerWidth >= 700 ? 74 : 69;
const board = t => `<ol class="board" style="height:${t.length*rowH()}px">${t.map((r,i) => `<li class="row ${r.id === 'me' ? 'me' : ''}" data-id="${r.id}" style="transform:translateY(${i*rowH()}px)"><em>${i+1}</em><img src="${art(r.id === 'me' ? 'paw' : r.id)}" alt=""><span>${r.n}</span><b>${num(r.p)}</b></li>`).join('')}</ol>`;
function climb(a, b) { // animate from standings a to standings b
  b.forEach((r,i) => { const el = $(`[data-id="${r.id}"]`), p0 = a.find(x => x.id === r.id).p; el.style.transform = `translateY(${i*rowH()}px)`; tween(1200, t => { $('b',el).textContent = num(Math.round(p0+(r.p-p0)*t)); }, () => { $('em',el).textContent = i+1; $('b',el).textContent = num(r.p); }); });
}
function finish(res, o) {
  const at = t => t.findIndex(r => r.id === 'me'), now = at(res.after), below = new Set(res.after.slice(now+1).map(r => r.id)), up = res.before.slice(0, at(res.before)).filter(r => below.has(r.id)).map(r => r.n);
  const me = screen(`<div class="page"><div class="done"><div class="sum"><img src="${art('pleased')}" alt=""><div><h2>${o.title}</h2><p>${esc(o.text)}</p></div></div>
  ${o.miss?.length ? `<p class="again"><b>Worth another look:</b> ${o.miss.map(i => esc(nm(i))).join(', ')}. ${o.miss.length > 1 ? 'They’ll' : 'It’ll'} come round again.</p>` : ''}
  <div><h3 style="margin-bottom:12px">${cupName(res.cup)}</h3>${board(res.before)}<p id="note" style="font-weight:600;min-height:54px" aria-live="polite"></p></div><button class="btn green" id="go">${res.won ? 'Collect your trophy' : o.label}</button>${res.won ? '' : '<button class="btn plain" id="h">Home</button>'}</div></div>`);
  if (res.won) on('#go', trophy); else { on('#go', o.again); on('#h', home); }
  setTimeout(() => {
    if (token !== me) return; climb(res.before, res.after); if (up.length) snd('good'); const ah = res.after[now-1], passed = up.length ? `You passed ${list(up)}. ` : '';
    $('#note').textContent = res.won ? `${passed}That’s first place.` : `${passed}${num(ah.p-S.my+5)} more points and you pass ${ah.n}.`;
  }, 700);
}
function trophy() {
  const name = cupName(S.cup); nextCup(); snd('win');
  screen(`<div class="win party">${still ? '' : Array.from({length:34}, (_,i) => `<i style="left:${rnd(100)}%;background:${TILE[i%5][0]};animation-delay:${(Math.random()*1.4).toFixed(2)}s;animation-duration:${(2.4+Math.random()*1.8).toFixed(2)}s;--t:${rnd(720)-360}deg"></i>`).join('')}<img src="${art('win')}" alt="The cat sitting proudly beside a gold trophy"><h2>First place</h2><p>The ${name} is yours, and it’s on your shelf. The ${cupName(S.cup)} starts now, with tougher company.</p><button class="btn" id="go">Carry on</button></div>`); on('#go', home);
}
function standings() {
  if (table()[0].id === 'me') return trophy(); // won, but the trophy was never collected
  screen(`<div class="page"><div class="top"><button class="back" id="b">Home</button></div><h2>${cupName(S.cup)}</h2><p class="lead">Reach first place to win the cup. Trips and challenges both earn points.</p>${board(table())}<p class="small" style="margin-top:6px">Your rivals are played by the game. They only earn points when you play.</p>
  <h3 style="margin-top:24px">Your shelf</h3>${S.won.length ? `<div class="shelf">${S.won.map(i => `<span>${cupName(i)}</span>`).join('')}</div>` : '<p>Nee trophies yet. This cup could be the first.</p>'}<p style="margin-top:14px">${num(S.pts)} points in all.</p></div>`); on('#b', home);
}
function more() {
  const cr = Object.values(C).flatMap(c => [...c.photos, ...(c.landmark ? [c.landmark] : [])].map(p => [c.name, p]));
  screen(`<div class="page more"><div class="top"><button class="back" id="b">Home</button></div><h2>Sound and settings</h2><p class="lead">Your progress is saved on this device.</p><button class="btn" id="s">Sound is ${S.sound ? 'on' : 'off'}</button><button class="btn plain" id="bk">Make a backup code</button><button class="btn plain" id="rs">Use a backup code</button><button class="btn plain" id="r">Start over</button>
  <details><summary>Photo and map credits</summary><p class="cred" style="padding:8px 0 0">Map outlines: Natural Earth, public domain. Photos: Wikimedia Commons, cropped to fit. Population figures are recent estimates.</p><ul class="cred">${cr.map(([n,p]) => `<li>${esc(n)}: <a href="${/^https:\/\//.test(p.source) ? esc(p.source) : '#'}" target="_blank" rel="noopener">${esc(p.cap)}</a>, ${esc(p.author)}, ${esc(p.license)}</li>`).join('')}</ul></details></div>`);
  on('#b', home); on('#s', b => { S.sound = !S.sound; save(); b.textContent = `Sound is ${S.sound ? 'on' : 'off'}`; });
  const ask = (label, html) => { app.insertAdjacentHTML('beforeend', `<div class="ask" role="dialog" aria-modal="true" aria-label="${label}"><div><h3>${label}</h3>${html}<button class="btn plain" id="x">Close</button></div></div>`); on('#x', () => $('.ask').remove()); };
  on('#bk', () => {
    ask('Your backup code', `<p>Copy this and text it to yourself or family. It brings back your countries, points and trophies on any device.</p><textarea id="code" readonly rows="3" aria-label="Backup code">${toCode()}</textarea><button class="btn green" id="cp">Copy the code</button>`);
    on('#cp', async b => { const t = $('#code'); t.focus(); t.select(); t.setSelectionRange(0, 999); let ok = false; try { await navigator.clipboard.writeText(t.value); ok = true; } catch (e) { try { ok = document.execCommand('copy'); } catch (e) {} } b.textContent = ok ? 'Copied' : 'Hold the code above, then tap Copy'; });
  });
  on('#rs', () => {
    ask('Use a backup code', '<p>Paste your code here. It replaces the progress on this device.</p><textarea id="code" rows="3" aria-label="Paste your backup code" autocapitalize="off" autocorrect="off" spellcheck="false"></textarea><p class="small" id="bad" role="status"></p><button class="btn green" id="go">Bring it back</button>');
    on('#go', () => fromCode($('#code').value) ? home() : $('#bad').textContent = 'That code is nee complete. Copy the whole thing and try again.');
  });
  on('#r', () => {
    app.insertAdjacentHTML('beforeend', '<div class="ask" role="dialog" aria-modal="true" aria-label="Start over"><div><h3>Start over?</h3><p>This clears your points, trophies and the countries you’ve met. It can’t be undone.</p><button class="btn plain" id="n">Keep my progress</button><button class="btn rose" id="y">Clear everything</button></div></div>');
    on('#n', () => $('.ask').remove()); on('#y', () => { S = fresh(); newCup(); save(); home(); }); $('#n').focus();
  });
}

// ---------- loading ----------
(async () => {
  try {
    const [geo, map, globe, cs] = await Promise.all(['geo','map','globe','countries'].map(f => fetch(`data/${f}.json?v=4`).then(r => { if (!r.ok) throw Error(f); return r.json(); })));
    FLAGS = cs.map(c => c.id); cs.forEach(c => C[c.id] = c); setMapData(geo, map, globe);
    try { await Promise.race([document.fonts.load('700 20px Figtree'), new Promise(r => setTimeout(r, 1500))]); } catch (e) {}
    ['head','pleased','nee','think','paw'].forEach(n => img(art(n))); if (S.run && !S.run.qs?.every(q => q && C[q.id])) S.run = null;
    window.catlas = {ask, home, start, finish, trophy, trip, standings, get S() { return S; }, set S(v) { S = v; }}; home();
  } catch (e) { console.error(e); document.getElementById('loading').textContent = 'The map didn’t load. Check your connection, then reload this page.'; }
})();
}
