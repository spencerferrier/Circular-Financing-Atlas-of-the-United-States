// Screens, cards, labels, the loop walk and the tour.
import { Map3D, COLORS } from './map.js?v=2';
import { KIND, DEFINE, legTitle, tour as tourStops } from './words.js?v=2';

const $ = i => document.getElementById(i), phone = matchMedia('(max-width:560px), (max-width:760px) and (min-height:521px)'), low = matchMedia('(max-height:520px)'), small = () => phone.matches, vw = () => map.w, vh = () => map.hpx, dark = () => S.night;
const el = (tag, props = {}, ...kids) => {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) k.startsWith('on') ? n.addEventListener(k.slice(2), v) : k === 'style' ? n.style.cssText = v : k in n ? n[k] = v : n.setAttribute(k, v);
  n.append(...kids.flat(3).filter(x => x || x === 0)); return n;
};
const stateOf = s => s.pl.split(', ').pop();
const TIER = { live: 'Running', part_live: 'Partly running, the rest under construction', under_construction: 'Under construction', announced_dated: 'Announced, with a start date', announced_undated: 'Announced, no start date' };
const power = mw => mw >= 1000 ? `${+(mw / 1000).toFixed(1)} GW` : `${mw} MW`;
const money = v => v >= 1e9 ? `$${+(v / 1e9).toFixed(1)}B` : `$${+(v / 1e6).toFixed(0)}M`;
const MON = ['Jan.', 'Feb.', 'Mar.', 'Apr.', 'May', 'June', 'July', 'Aug.', 'Sept.', 'Oct.', 'Nov.', 'Dec.'];
const when = d => { const [y, m, a] = (d || '').split('-'); return m ? `${MON[m - 1]} ${a ? +a + ', ' : ''}${y}` : y || ''; };
const color = k => COLORS[k][dark() ? 1 : 0];

const S = { d: null, night: 1, on: { own: 1, lend: 1, rent: 1, back: 1, chip: 1 }, ghosts: 1, view: { k: 'home' }, leg: null, walk: null, tour: -1, intro: true };
let map, byId = {}, rings = {}, next = 0, live = new Map();
const firm = i => S.d.firms[i], fname = i => firm(i)?.n || i, loopOf = n => S.d.loops[n - 1];

// --- geometry of the money ---
const OFF = { abroad: [452, -10], many: [436, 96] }; // places off the map: lenders abroad, and bond buyers with no single address
function place(i) { const f = firm(i); if (f.off) return OFF[f.off]; return f.xy ? [f.xy[0] - 500, f.xy[1] - 314] : null; }
function lay() {
  const { d } = S, curves = [], dots = [], R = 74;
  for (const s of d.sites) { s.X = s.x - 500; s.Z = s.y - 314; byId[s.id] = s; }
  // each payment to or from a campus
  const pair = {};
  d.lines.forEach((l, i) => {
    const s = byId[l.s], p = place(l.f); if (!p) return; const n = pair[l.s + l.f] = (pair[l.s + l.f] || 0) + 1, far = [p[0], map.ground(...p) + .4, p[1]], near = [s.X, map.ground(s.X, s.Z), s.Z];
    const dx = near[0] - far[0], dz = near[2] - far[2], L = Math.hypot(dx, dz), side = (n - 1.5) * .16 + (i % 3 - 1) * .03, mid = [(far[0] + near[0]) / 2 - dz * side, 26 + L * .36 + n * 9, (far[2] + near[2]) / 2 + dx * side], w = l.amt ? 1.6 + Math.sqrt(l.amt / 1e9) * .36 : 1.5, dash = { firm: 0, open: 1, up_to: 2 }[l.firm];
    curves.push({ site: l.s, firm: l.f, k: l.k, w, dash, c: mid, line: l, ...(l.out ? { a: near, b: far, from: s.mw } : { a: far, b: near, mw: s.mw }) });
  });
  for (const i of Object.keys(d.firms)) { const p = place(i); if (p) dots.push({ firm: i, p: [p[0], map.ground(...p) + .4, p[1]], r: firm(i).off ? 6 : 5 }); }
  // each loop: a ring of companies in the air above its campuses
  for (const o of d.loops) {
    const pins = o.pins.map(i => byId[i]).filter(Boolean), c = pins.length ? [pins.reduce((a, s) => a + s.X, 0) / pins.length, pins.reduce((a, s) => a + s.Z, 0) / pins.length] : [0, 0];
    c[0] = Math.min(330, Math.max(-330, c[0])); c[1] = Math.min(150, Math.max(-150, c[1]));
    const n = o.ring.length, Y = 150, at = {}, ring = rings[o.n] = { c, Y, at, legs: [], pins, spurs: [] };
    o.ring.forEach((f, i) => { const a = n === 2 ? (i ? 0 : Math.PI) : -Math.PI / 2 + i * 2 * Math.PI / n; at[f] = [c[0] + R * Math.cos(a), Y - R * .62 * Math.sin(a), c[1] + R * .62 * Math.sin(a)]; dots.push({ loop: o.n, firm: f, p: at[f], r: 9 }); });
    const seen = {};
    o.legs.forEach((g, i) => {
      const a = at[g.a], b = at[g.b], key = [g.a, g.b].sort().join(), k = seen[key] = (seen[key] || 0) + 1, m = a.map((v, j) => (v + b[j]) / 2), C = [c[0], Y, c[1]];
      let out = m.map((v, j) => v - C[j]), L = Math.hypot(...out); if (n === 2 || L < 1) { const s = (g.a === o.ring[0] ? 1 : -1); out = [0, s * .8, -s * .8]; L = 1.13; }
      const bulge = n === 2 ? [66, 66, 130][k - 1] : [48, -34, -92][k - 1], q = m.map((v, j) => v + out[j] / L * bulge), t = .5;
      curves.push({ loop: o.n, leg: i, k: g.k, w: 4.2, dash: g.pale ? 2 : 0, a, b, c: q }); ring.legs.push(a.map((v, j) => (1 - t) ** 2 * v + 2 * t * (1 - t) * q[j] + t * t * b[j]));
    });
    o.spurs.forEach((p, i) => { const b = at[p.b], dir = b[0] >= c[0] - 1 ? 1 : -1, a = [b[0] + dir * 74, b[1] + 16 - i * 44, b[2]]; curves.push({ loop: o.n, leg: o.legs.length + i, k: p.k, w: 3.4, dash: 0, a, b, c: [(a[0] + b[0]) / 2, a[1] + 16, a[2]] }); dots.push({ loop: o.n, spur: i, p: a, r: 6 }); ring.spurs.push(a); });
    const from = at[o.lands || o.ring.at(-1)];
    if (pins.length) for (const s of pins) curves.push({ loop: o.n, land: 1, k: 'land', w: 3.2, a: from, b: [s.X, map.ground(s.X, s.Z), s.Z], mw: s.mw, c: [from[0] * .35 + s.X * .65, from[1] * .92, from[2] * .35 + s.Z * .65] });
    else { ring.none = [c[0], map.ground(...c), c[1]]; curves.push({ loop: o.n, land: 1, k: 'land', w: 2.2, dash: 2, a: from, b: ring.none, c: [from[0], 60, c[1] * .5 + from[2] * .5] }); }
  }
  map.setColumns(d.sites); map.setCurves(curves); map.setDots(dots);
}

/** Decides which lines, columns and marks are lit for the current view. */
function light() {
  const { view: v, leg, on } = S, L = v.k === 'loop' ? v.id : 0, lit = new Set();
  map.curves.forEach((c, i) => {
    let a = 0, hot = 0;
    if (c.loop) { if (c.loop === L) { a = 1; if (leg !== null) { const yes = leg === 'land' ? c.land : c.leg === leg; a = yes ? 1 : .22; hot = yes ? 1 : 0; } } }
    else if (!L && on[c.k]) { if (v.k === 'home') a = .62; else if (v.k === 'site') { a = c.site === v.id ? 1 : 0; hot = a * .4; } else if (v.k === 'firm') { a = c.firm === v.id ? 1 : 0; hot = a * .4; } else if (v.k === 'state') a = v.ids.includes(c.site) ? 1 : 0; }
    if (a && !c.loop) lit.add(c.firm);
    if (v.near && !c.loop) a *= .55;
    map.curGoal[i * 2] = a; map.curGoal[i * 2 + 1] = hot;
  });
  const lines = map.curves.filter(c => !c.loop), sites = L ? new Set(rings[L].pins.map(s => s.id)) : v.k === 'firm' ? new Set([...lines.filter(c => c.firm === v.id).map(c => c.site), ...S.d.loops.filter(o => o.lands === v.id).flatMap(o => o.pins)]) : v.k === 'state' ? new Set(v.ids) : null;
  map.columns.forEach((s, i) => { map.colGoal[i * 2] = !sites || sites.has(s.id) ? (v.k === 'site' && s.id !== v.id ? .45 : 1) : .22; map.colGoal[i * 2 + 1] = v.k === 'site' && s.id === v.id ? 1 : 0; });
  map.dots.forEach((o, i) => { map.dotGoal[i] = o.loop ? (o.loop === L ? 1 : 0) : !L && lit.has(o.firm) ? 1 : 0; });
  map.u.uGhost.value = S.ghosts ? (L ? .35 : 1) : 0;
  S.lit = lit; next = 0; foot();
}
function foot() {
  const lines = map.curves.filter((c, i) => !c.loop && map.curGoal[i * 2] > 0).length, d = S.d, loops = d.sites.filter(s => !s.analog), v = S.view;
  const s = v.k === 'site' ? [byId[v.id]] : v.k === 'loop' ? rings[v.id].pins : loops;
  $('count').textContent = v.k === 'loop' ? `Loop ${v.id}` : `${lines} money lines`;
  $('countl').textContent = v.k === 'loop' ? loopOf(v.id).name : v.k === 'home' ? `to ${loops.length} loop campuses and Hyperion. Tap a kind to hide or show it.` : v.k === 'site' ? `at ${s[0].n}` : v.k === 'firm' ? `from or to ${fname(v.id)}` : `in ${v.name}`;
  $('kinds').replaceChildren(...Object.keys(KIND).map(k => el('button', { style: `--c:${color(k)}`, 'aria-pressed': String(!!S.on[k]), title: KIND[k].d, disabled: v.k === 'loop', onclick: () => { S.on[k] ^= 1; light(); $('kinds').children[Object.keys(KIND).indexOf(k)].focus(); } }, KIND[k].n)));
}

// --- camera moves ---
function pads() { const p = { l: 0, r: 0, t: 56, b: small() ? 118 : low.matches ? 72 : 90 }; if (!$('card').hidden) small() ? (p.b = vh() * .46, p.r = 48) : p.r = $('card').offsetWidth + 14; if (!$('tour').hidden) small() ? (p.b = $('tour').offsetHeight + 10, p.r = 48) : p.l = $('tour').offsetWidth + 20; map.pad = p;
  document.body.style.setProperty('--over', `${small() ? p.b : 12}px`); }
function flyHome(o = {}) { pads(); const wide = vw() / vh() > .9; if (S.intro && !small()) map.pad.l = 180; map.go({ x: wide ? 26 : 8, z: 14, d: map.fit(wide ? 1010 : 1000, 560, .75), tilt: wide ? .78 : .5, az: 0, ...o }); }
function flyLoop(n, o = {}) {
  pads(); const r = rings[n], xs = r.pins.map(s => s.X), x0 = Math.min(r.c[0] - 150, ...xs), x1 = Math.max(r.c[0] + 150, ...xs), tilt = small() ? 1.02 : 1.1, w = (x1 - x0) * 1.12 + 60, { l, r: R, t, b } = map.pad;
  const needH = 300 + (r.pins.length ? Math.max(0, ...r.pins.map(s => s.Z - r.c[1])) * .5 : 0), k = 2 * Math.tan(17 * Math.PI / 180), d = Math.max(w / (k * vw() / vh() * Math.max(vw() - l - R, 200) / vw()), needH / (k * Math.max(vh() - t - b, 180) / vh()));
  map.go({ x: (x0 + x1) / 2, y: 92, z: r.c[1], d: Math.min(d, 1700), tilt, az: 0, drift: .012, ...o });
}
function flyTo(pts, o = {}) { pads(); const xs = pts.map(p => p[0]), zs = pts.map(p => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs), tilt = o.tilt ?? .86; map.go({ x: (x0 + x1) / 2, z: (z0 + z1) / 2, d: Math.max(map.fit((x1 - x0) * 1.2 + 110, (z1 - z0) * 1.2 + 110, tilt), 230), tilt, az: 0, ...o }); }
const flySite = (id, o) => flyTo([[byId[id].X, byId[id].Z], ...S.d.lines.filter(l => l.s === id).map(l => place(l.f)).filter(Boolean)], o);
function flyNear(id) { const s = byId[id]; S.view = { k: 'site', id, near: 1 }; light(); pads(); const d = small() ? 46 : 36; map.go({ x: s.X, z: s.Z, y: s.mw * .0076 * map.scaleAt(d) * .4, d, tilt: 1.08, az: map.v.az * .3 + .25, drift: .03 }); }

// --- cards ---
const setHash = h => { try { history.replaceState(null, '', h ? '#' + h : location.pathname + location.search); } catch { } };
function panels(id) { for (const p of ['loops', 'search', 'panelkey']) { const show = p === id && $(p).hidden; $(p).hidden = !show; $({ loops: 'b-loops', search: 'b-search', panelkey: 'b-key' }[p]).setAttribute('aria-expanded', show); } document.body.classList.toggle('paneled', ['loops', 'search', 'panelkey'].some(p => !$(p).hidden)); next = 0; }
function card(...kids) { endWalk(); panels(); const c = $('card'); c.replaceChildren(el('button', { className: 'x', onclick: home }, 'Close'), ...kids.flat(3).filter(Boolean)); c.hidden = false; c.scrollTop = 0; c.classList.remove('tall'); document.body.classList.add('carded'); }
function hideCard() { $('card').hidden = true; document.body.classList.remove('carded'); }
function home() { hideCard(); S.view = { k: 'home' }; S.leg = null; setHash(''); light(); flyHome(); }
const row = (b, em, note, go) => el('button', { className: 'row', onclick: go }, el('b', {}, b), el('em', {}, em || ''), note && el('small', {}, note));
const srcList = refs => { const seen = new Set(), li = []; for (const s of refs.flat()) if (s && !seen.has(s[3] || s[0])) { seen.add(s[3] || s[0]); const t = `${s[1]}${s[2] ? ', ' + when(s[2]) : ''}`; li.push(el('li', {}, s[3] ? el('a', { href: s[3], target: '_blank', rel: 'noopener' }, s[0]) : s[0], ` ${t}`)); } return li.length ? el('details', {}, el('summary', {}, 'Where this comes from'), el('ul', { className: 'srcs' }, li)) : null; };
const ROLE = { own: 'owns part of it', invest_back: 'sells the chips and owns part of it', lend: 'lends', lease: 'pays rent', offtake: 'buys its computing', guarantee: 'guarantees', secure: 'backs the debt', supply: 'is paid for chips' };
const MANY = { lend: 'lend', own: 'own part of it' }, SOON = { lend: 'in talks to lend', own: 'due to own part of it' };
const role = l => l.amt && l.firm === 'open' && SOON[l.t] || (l.with || l.f === 'bond_buyers') && MANY[l.t] || ROLE[l.t], payer = l => fname(l.f) + (l.with ? ' ' + l.with : '');
function amount(l) { const d = S.d.deals[l.d]; if (l.part) return [l.part, 'no']; if (l.amt) return [l.firm === 'up_to' ? `up to ${money(l.amt)}` : money(l.amt), '']; return [d.amt && l.k !== 'chip' ? 'share not public' : 'not public', 'no']; }
const pay = (l, who, go) => { const [a, no] = amount(l), d = S.d.deals[l.d]; return el('button', { className: 'pay', style: `--c:${color(l.k)}`, onclick: go }, el('b', {}, who), el('em', { className: no }, a), el('small', {}, `${d.n}. ${d.st}${l.conf === 'single' ? ' One source only.' : ''}`)); };

function openSite(id, fly = true) {
  const s = byId[id], d = S.d; if (!s) return; S.view = { k: 'site', id }; S.leg = null; setHash(id); light();
  const lines = d.lines.filter(l => l.s === id), local = d.local.filter(l => l.s === id), dd = (a, b) => b && [el('dt', {}, a), el('dd', {}, b)];
  card(el('h2', {}, s.n), el('p', { className: 'sub' }, `${s.pl}. ${s.co}`), el('p', { className: 'big' }, power(s.mw)),
    el('p', {}, `${TIER[s.tier]}${s.lv && s.lv < s.mw ? `: ${power(s.lv)} so far` : ''}.`),
    s.analog && el('p', { className: 'nt' }, 'Not a loop, but a close relative: a separate company owns the campus and carries the debt, while Meta rents it and promises to cover part of its value.'),
    s.note && el('p', { className: 'nt' }, s.note),
    el('div', { className: 'act' }, s.loops.map(n => el('button', { className: 'main', onclick: () => openLoop(n) }, `See loop ${n}`)), el('button', { onclick: () => S.view.near ? openSite(id) : (flyNear(id), $('b-near').textContent = 'See who pays') , id: 'b-near' }, 'Go to the ground')),
    lines.length ? [el('h3', {}, 'Who puts money or promises in'), Object.keys(KIND).flatMap(k => lines.filter(l => l.k === k)).map(l => pay(l, `${payer(l)} ${role(l)}`, () => openFirm(l.f)))] : el('p', { className: 'nt' }, 'No filed or reported money deal names this campus. It is here because a company in the loop rents it.'),
    local.length && [el('h3', {}, 'What the community agreed to'), local.map(({ d: r }) => { const q = d.deals[r]; return el('p', { className: 'nt' }, el('b', {}, `${q.n}. `), `${q.st} ${q.note || ''}`); })],
    el('h3', {}, 'The campus'), el('dl', {}, dd('Owner', s.owner), dd('Tenant', s.tenant), dd('Used by', s.user), dd('Electricity', s.util), dd('Size from', s.basis), s.rough && dd('Location', 'Approximate, not the exact site.')),
    el('h3', {}, 'On the plates'), el('ul', { className: 'plates' }, s.plates.map(p => el('li', {}, el('a', { href: d.site + d.plates[p][0], target: '_blank', rel: 'noopener' }, `${p}: ${d.plates[p][1]}`)))),
    srcList([s.src, ...lines.map(l => d.deals[l.d].src), ...local.map(l => d.deals[l.d].src)]));
  if (fly) flySite(id);
}
function openFirm(id) {
  const f = firm(id), d = S.d; if (!f) return; S.view = { k: 'firm', id }; S.leg = null; setHash('company-' + id); light();
  const lines = d.lines.filter(l => l.f === id), loops = d.loops.filter(o => o.ring.includes(id));
  card(el('h2', {}, f.n), el('p', { className: 'sub' }, [f.role, f.city].filter(Boolean).join(', ')), f.full !== f.n && el('p', { className: 'nt' }, f.full),
    loops.length && [el('h3', {}, loops.length === 1 ? 'In one loop' : `In ${loops.length} loops`), loops.map(o => row(o.name, `Loop ${o.n}`, o.legs.filter(g => g.a === id).map(g => `To ${fname(g.b)}: ${g.l}`).join('. ') || null, () => openLoop(o.n)))],
    lines.length ? [el('h3', {}, lines.length === 1 ? 'At one campus' : `At ${new Set(lines.map(l => l.s)).size} campuses`), lines.map(l => pay(l, `${byId[l.s].n}: ${l.with ? l.with.replace('and', 'with') + ', ' : ''}${l.with && SOON[l.t] && l.firm === 'open' ? SOON[l.t] : ROLE[l.t]}`, () => openSite(l.s)))] : el('p', { className: 'nt' }, 'No money line in this atlas ties it to a single campus.'),
    srcList([...lines.map(l => d.deals[l.d].src), ...loops.flatMap(o => o.legs.filter(g => g.a === id || g.b === id).map(g => d.deals[g.d].src))]));
  const p = place(id), pts = lines.map(l => [byId[l.s].X, byId[l.s].Z]); if (lines.length && p) flyTo([p, ...pts]); else flyHome();
}
const legs = o => [...o.legs, ...o.spurs.map(p => ({ ...p, a: null, spur: 1 }))];
const legHead = (o, g) => g.spur ? `${g.who} ${g.kind === 'loan' ? (/s$/.test(g.who) ? 'lend' : 'lends') + ' to' : g.kind === 'stake' ? 'controls' : (/s$/.test(g.who) ? 'buy' : 'buys') + ' from'} ${fname(g.b)}` : legTitle(o.n, g, fname);
const legSum = g => { if (/package/.test(g.l) || g.kind === 'stake') return ''; const m = g.l.match(/(about |more than |up to )?\$[\d.,]+[BM]?/i); return m ? m[0].charAt(0).toUpperCase() + m[0].slice(1) : ''; };
function openLoop(n, fly = true) {
  const o = loopOf(n); if (!o) return; S.view = { k: 'loop', id: n }; S.leg = null; setHash('loop-' + n); light();
  const pick = (i, b) => { S.leg = S.leg === i ? null : i; for (const x of $('card').querySelectorAll('.pay[aria-pressed]')) x.setAttribute('aria-pressed', x === b && S.leg !== null); light(); };
  card(el('h2', {}, o.name), el('p', { className: 'sub' }, `Loop ${o.n} of ${S.d.loops.length}`), o.note && el('p', { className: 'nt' }, o.note),
    el('div', { className: 'act' }, el('button', { className: 'main', onclick: () => walk(n, 0) }, 'Follow the money'), el('button', { onclick: () => openLoop(n % S.d.loops.length + 1) }, 'Next loop')),
    el('h3', {}, 'The payments'), legs(o).map((g, i) => el('button', { className: 'pay', style: `--c:${color(g.k)}`, 'aria-pressed': 'false', onclick: e => pick(i, e.currentTarget) }, el('b', {}, legHead(o, g)), el('em', {}, ''), el('small', {}, g.l + '.'))),
    el('h3', {}, 'Where it lands'), o.pins.length ? o.pins.map(i => byId[i]).filter(Boolean).map(s => row(s.n, power(s.mw), `${s.pl}. ${TIER[s.tier]}`, () => openSite(s.id))) : el('p', { className: 'nt' }, `${o.place}.`),
    el('p', { className: 'nt' }, 'Payments are different kinds of money. They are never added together.'),
    srcList(legs(o).flatMap(g => [g.d, ...(g.also || [])]).map(r => S.d.deals[r].src)));
  if (fly) flyLoop(n);
}
function openState(name) {
  const ids = S.d.sites.filter(s => stateOf(s) === name).map(s => s.id); S.view = { k: 'state', name, ids }; S.leg = null; setHash(''); light();
  card(el('h2', {}, name), el('p', { className: 'sub' }, `${ids.length} campus${ids.length > 1 ? 'es' : ''} in this atlas`), ids.map(i => byId[i]).map(s => row(s.n, power(s.mw), `${s.pl}. ${TIER[s.tier]}`, () => openSite(s.id))));
  flyTo(ids.map(i => [byId[i].X, byId[i].Z]));
}
function openHub(name, ids) { card(el('h2', {}, name), el('p', { className: 'sub' }, `${ids.length} companies with money at these campuses`), ids.map(i => row(firm(i).n, '', [firm(i).role, firm(i).city].filter(Boolean).join(', '), () => openFirm(i)))); flyKeep(); }
const flyKeep = () => { pads(); };
/** Frames the current view again, for example after a phone is turned on its side. */
function reframe() { const v = S.view, t = S.tour >= 0 && stops[S.tour]; if (v.k === 'loop') flyLoop(v.id); else if (v.k === 'site') v.near ? flyNear(v.id) : flySite(v.id, t ? { drift: .012 } : undefined); else if (v.k === 'firm') { const p = place(v.id), at = S.d.lines.filter(l => l.f === v.id).map(l => [byId[l.s].X, byId[l.s].Z]); at.length && p ? flyTo([p, ...at]) : flyHome(); } else if (v.k === 'state') flyTo(v.ids.map(i => [byId[i].X, byId[i].Z])); else flyHome(); }

// --- walking a loop, and the tour. Both use the same panel. ---
function panel(parts, dots, prev, nxt, end) {
  hideCard(); panels(); document.body.classList.add('touring'); $('tour').hidden = false; $('t-text').replaceChildren(...parts.filter(Boolean)); $('tour').scrollTop = 0; $('t-dots').textContent = dots;
  $('t-prev').disabled = !prev; $('t-prev').onclick = prev; $('t-next').textContent = nxt[0]; $('t-next').onclick = nxt[1]; $('t-end').hidden = !end; if (end) { $('t-end').textContent = end[0]; $('t-end').onclick = end[1]; }
}
function endWalk() { S.walk = null; S.tour = -1; $('tour').hidden = true; document.body.classList.remove('touring'); map.drift = 0; }
function walk(n, i) {
  const o = loopOf(n), all = legs(o), last = all.length, g = all[i]; intro(false); S.tour = -1; S.walk = [n, i]; S.view = { k: 'loop', id: n }; S.leg = i === last ? 'land' : i; setHash('loop-' + n); light();
  const parts = [];
  if (g) {
    const d = S.d.deals[g.d], sum = legSum(g), first = all.findIndex(x => x.kind === g.kind) === i, def = first && DEFINE[/warrant/i.test(g.l) ? 'warrant' : g.kind], s = d.src[0];
    parts.push(el('p', { className: 'num' + (sum ? '' : ' no'), style: `color:${color(g.k)}` }, sum || (/package/.test(g.l) ? 'Share not public' : g.kind === 'stake' ? 'Ownership' : 'Amount not public')), el('h2', {}, legHead(o, g)), el('p', {}, `${g.l}.`), !g.also?.length && !/closed.*announced/.test(g.l) && el('p', { className: 'note' }, `Status: ${d.st}`), def && el('p', { className: 'note' }, def),
      s && el('p', { className: 'src' }, 'Source: ', s[3] ? el('a', { href: s[3], target: '_blank', rel: 'noopener' }, s[1] || s[0]) : s[1], s[2] ? `, ${when(s[2])}` : ''));
  } else {
    const pins = rings[n].pins; parts.push(el('p', { className: 'num', style: `color:${color('land')}` }, pins.length ? `${pins.length} campus${pins.length > 1 ? 'es' : ''}` : 'No address'), el('h2', {}, pins.length ? `It lands ${pins.length > 1 ? 'in these places' : `in ${pins[0].pl}`}` : 'Where it lands has not been published'),
      pins.length ? pins.map(s => row(s.n, power(s.mw), `${s.pl}. ${TIER[s.tier]}`, () => openSite(s.id))) : el('p', {}, `${o.place}.`));
  }
  panel(parts.flat(), `${i + 1} of ${last + 1}`, i ? () => walk(n, i - 1) : null, i < last ? ['Next', () => walk(n, i + 1)] : ['See the whole loop', () => openLoop(n)], i < last && ['Leave', () => openLoop(n)]);
  flyLoop(n);
}
let stops = [];
function goTour(i) {
  intro(false); const t = stops[i]; S.walk = null; S.leg = null; S.tour = i; for (const k in S.on) S.on[k] = 1; setNight(t.night);
  S.view = t.loop ? { k: 'loop', id: t.loop } : t.site ? { k: 'site', id: t.site } : { k: 'home' }; setHash(''); light();
  const done = () => { endWalk(); home(); };
  panel([t.num && el('p', { className: 'num' }, t.num), el('h2', {}, t.h), ...t.p.map(x => el('p', {}, x)), t.note && el('p', { className: 'note' }, t.note)], `${i + 1} of ${stops.length}`, i ? () => goTour(i - 1) : null,
    t.last ? ['Open the loops', () => { done(); panels('loops'); }] : ['Next', () => goTour(i + 1)], t.last ? ['Just the map', done] : ['End tour', done]);
  if (t.loop) flyLoop(t.loop); else if (t.site) flySite(t.site, { drift: .012 }); else flyHome({ drift: .01, az: -.08 });
}
function intro(on) { if (on || !S.intro) return; S.intro = false; $('intro').classList.add('off'); document.body.classList.remove('quiet'); next = 0; }

// --- panels ---
function setNight(n) { S.night = n; map.night = n; document.documentElement.classList.toggle('night', !!n); $('b-light').lastElementChild.textContent = n ? 'Day' : 'Night'; $('b-light').setAttribute('aria-label', n ? 'Switch to day' : 'Switch to night'); foot(); keys(); }
function loopList() { $('looplist').replaceChildren(...S.d.loops.map(o => row(o.name, '', `${o.ring.map(fname).join(', ')}. ${o.pins.length ? `Lands at ${o.pins.length} campus${o.pins.length > 1 ? 'es' : ''}` : 'Location not published'}.`, () => openLoop(o.n)))); }
function keys() {
  const d = S.d, p = (...t) => el('p', {}, ...t);
  $('keybody').replaceChildren(el('h3', {}, 'Kinds of money'), ...Object.entries(KIND).map(([k, v]) => el('div', { className: 'pay', style: `--c:${color(k)}` }, el('b', {}, v.n), el('em', {}, ''), el('small', {}, v.d))),
    el('h3', {}, 'How firm it is'), el('div', { className: 'lk' }, el('i'), 'Paid, closed or signed'), el('div', { className: 'lk' }, el('i', { className: 'd1' }), 'Announced or in talks'), el('div', { className: 'lk' }, el('i', { className: 'd2' }), 'An up-to promise, or not yet firm'),
    p('Bright pulses run from the payer to the payee. A thicker line has a larger public amount. Thin lines have no public amount of their own.'),
    el('h3', {}, 'Campuses'), p('Orange columns are campuses. Height is planned megawatts, with a line at every 1,000. Solid is running and clear is not running yet. Circles are company headquarters.'),
    el('button', { className: 'opt', 'aria-pressed': String(!!S.ghosts), style: '--c:var(--mute)', onclick: () => { S.ghosts ^= 1; light(); keys(); } }, el('span', { className: 'sw' }), el('span', {}, 'Other data center campuses'), el('em', {}, String(d.ghosts.length / 2))),
    el('h3', {}, 'Rings in the air'), p('A loop links companies, not places, so it is drawn as a ring above the campuses it pays for. The orange lines drop to those campuses.'),
    el('details', {}, el('summary', {}, 'What to keep in mind'), p('Lines are schematic. They point to the city where a company has its headquarters, not along a route. Lenders abroad and bond buyers sit off the coast because they have no place on this map.'), p('Loan sizes are what lenders committed. Guarantees are ceilings. Different kinds of money are never added together.'),
      p('Megawatts mix grid power and computing load, depending on what each source gives. Each campus card says which.'), p('Cheyenne has a column here but not on plate CF-1.0, because no filed or reported money deal names it. Columns are not to scale with buildings, and mountains are drawn taller than life.')),
    el('details', {}, el('summary', {}, 'Sources and dates'), p(`Campuses and their deals: company filings, press releases and news reports, as of ${when(d.asof)}. Deals between companies: as of ${when(d.loops_asof)}. Every card lists its own sources.`), p('Base map: Natural Earth. County lines: U.S. Census Bureau, 2010. Towns: US Cities Database. Relief: Mapzen terrain tiles on AWS (USGS 3DEP, SRTM, GMTED2010, ETOPO1). 3D engine: three.js.'), p('Plates, maps, text and data: CC BY-NC 4.0. Code: MIT.'), p('Created by Spencer Ferrier.')),
    el('h3', {}, 'The plates'), el('ul', { className: 'plates' }, Object.entries(d.plates).map(([k, v]) => el('li', {}, el('a', { href: d.site + v[0], target: '_blank', rel: 'noopener' }, `${k}: ${v[1]}`)))));
}
const flat = t => t.toLowerCase().normalize('NFD').replace(/[^a-z0-9 ]/g, '');
function search(q) {
  const d = S.d, w = flat(q).split(' ').filter(Boolean), hit = t => { t = flat(t); return w.every(x => t.includes(x)); }, out = [];
  if (!w.length) out.push(el('h3', {}, 'Companies in the most loops'), ...Object.keys(d.firms).map(i => [i, d.loops.filter(o => o.ring.includes(i)).length]).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([i, n]) => row(fname(i), `${n} loop${n > 1 ? 's' : ''}`, firm(i).role, () => openFirm(i))), el('h3', {}, 'Largest campuses'), ...[...d.sites].sort((a, b) => b.mw - a.mw).slice(0, 6).map(s => row(s.n, power(s.mw), s.pl, () => openSite(s.id))));
  else {
    for (const n of new Set(d.sites.map(stateOf))) if (hit(n)) { const k = d.sites.filter(s => stateOf(s) === n).length; out.push(row(n, `${k} campus${k > 1 ? 'es' : ''}`, 'State', () => openState(n))); }
    for (const i in d.firms) if (hit(`${fname(i)} ${firm(i).full} ${firm(i).city || ''}`)) out.push(row(fname(i), '', [firm(i).role, firm(i).city].filter(Boolean).join(', '), () => openFirm(i)));
    for (const s of d.sites) if (hit(`${s.n} ${s.pl} ${s.co} ${s.owner} ${s.tenant || ''} ${s.user || ''} ${s.towns.map(t => t[0]).join(' ')}`)) out.push(row(s.n, power(s.mw), `${s.pl}. ${TIER[s.tier]}`, () => openSite(s.id)));
    for (const o of d.loops) if (hit(`${o.name} ${o.ring.map(fname).join(' ')} loop ${o.n}`)) out.push(row(o.name, `Loop ${o.n}`, o.ring.map(fname).join(', '), () => openLoop(o.n)));
    if (!out.length) out.push(el('p', { className: 'nt' }, `Nothing here matches “${q}”. This atlas covers only the campuses tied to circular deals. The Compute Atlas has the rest.`));
  }
  $('hits').replaceChildren(...out);
}

// --- labels ---
const REGION = [[60, 262, 282, 'Bay Area', 30], [905, 205, 230, 'New York', 870], [115, 45, 56, 'Seattle', 100]];
function hubs() {
  const g = {}; for (const i of S.lit || []) { const f = firm(i), p = place(i); let k; if (f.off) k = f.off === 'abroad' ? 'Lenders and builders abroad' : 'Bond buyers'; else k = REGION.find(r => f.xy[0] < r[0] && f.xy[0] > r[4] && f.xy[1] > r[1] && f.xy[1] < r[2])?.[3] || f.city.split(',')[0]; (g[k] ??= { k, ids: [], p }).ids.push(i); } return Object.values(g);
}
const COUNT = i => S.d.lines.filter(l => l.f === i).length;
function wanted() {
  const v = S.view, o = [], add = (key, p, b, i, cls, pr, hit, up) => o.push({ key, p, b, i, cls, pr, hit, up });
  if (v.k === 'loop') {
    const r = rings[v.id], L = loopOf(v.id), all = legs(L);
    for (const f of L.ring) add('n' + v.id + f, r.at[f], fname(f), firm(f).role, 'node', 9, () => openFirm(f), 1);
    all.forEach((g, i) => { if (S.leg !== null && S.leg !== i) return; const s = legSum(g); if (g.spur) add('u' + v.id + i, r.spurs[i - L.legs.length], g.who, s, 'co', 7, null, 1); else if (s) add('g' + v.id + i, r.legs[i], s, S.leg === i ? '' : null, 'leg', S.leg === i ? 12 : 8); });
    if (r.none) add('none' + v.id, r.none, 'Location not published', null, 'land', 6);
    for (const s of r.pins) add('s' + s.id, [s.X, map.top(s), s.Z], s.n, S.leg === null || S.leg === 'land' ? power(s.mw) : null, 'site', S.leg === 'land' ? 11 : 6, () => openSite(s.id), 1);
    return o;
  }
  const near = map.v.d < 95; const sel = v.k === 'site' ? v.id : null;
  for (const s of S.d.sites) { if (v.k === 'state' && !v.ids.includes(s.id)) continue; const i = map.columns.indexOf(s); if (!near && (map.colGoal[i * 2] < .3 || sel && s.id !== sel)) continue; add('s' + s.id, [s.X, map.top(s), s.Z], s.n, s.lv && s.lv < s.mw ? `${power(s.lv)} of ${power(s.mw)} running` : `${power(s.mw)}${s.lv ? ' running' : ' planned'}`, 'site', (s.id === sel ? 20 : v.k === 'site' ? 1 : 5) + s.mw / 9000, () => openSite(s.id), 1); }
  if (near) for (const s of S.d.sites) { if (Math.hypot(s.X - map.v.x, s.Z - map.v.z) > 45) continue; s.towns.forEach((t, i) => add(`t${s.id}${i}`, [t[1] - 500, map.ground(t[1] - 500, t[2] - 314), t[2] - 314], null, t[0], 'place', 3 - i * .1)); }
  if (!near) for (const h of hubs()) {
    const n = h.ids.length, by = [...h.ids].sort((a, b) => COUNT(b) - COUNT(a)), names = by.map(fname), only = n === 1; let b, i;
    if (h.k === 'Bond buyers') { b = 'Bond buyers'; i = 'No single place'; } else if (n <= 2) { b = names.join(', '); i = h.k; } else { b = h.k; i = `${names.slice(0, 2).join(', ')} and ${n - 2} more`; }
    add('h' + h.k, [h.p[0], map.ground(...h.p), h.p[1]], b, i, 'co', (v.k === 'home' ? 4 : 10) + n * .3, () => only ? openFirm(h.ids[0]) : openHub(h.k, by), 1);
  }
  return o;
}
function layLabels() {
  const boxes = S.intro ? [$('intro').getBoundingClientRect()] : ['card', 'tour', 'stage', 'loops', 'search', 'panelkey', 'moves', 'home'].map($).concat(document.querySelector('#top nav')).filter(e => e && !e.hidden && getComputedStyle(e).visibility !== 'hidden').map(e => e.getBoundingClientRect());
  const used = boxes.map(r => [r.left - 4, r.top - 4, r.right + 4, r.bottom + 4]), max = small() ? 9 : 26, keep = new Set(), want = wanted();
  for (const l of want) if (l.cls === 'node') { const q = map.screen(...l.p); if (q) used.push([q[0] - 9, q[1] - 9, q[0] + 9, q[1] + 9]); }
  for (const l of want.sort((a, b) => b.pr - a.pr)) {
    if (keep.size >= max) break; const q = map.screen(...l.p); if (!q) continue; const w = Math.max((l.b || '').length * (l.cls === 'node' ? 9 : l.cls === 'leg' ? 10.5 : 7.8), (l.i || '').length * 6.6) + 6, h = l.b && l.i ? 36 : 19;
    const tries = l.cls === 'leg' ? [0] : l.up ? [-h / 2 - 11, h / 2 + 12] : [0]; let at = null, sx = 0;
    find: for (const dx of l.cls === 'leg' ? [0] : [0, -34, 34, -70, 70]) for (const off of tries) { const b = [q[0] + dx - w / 2, q[1] + off - h / 2, q[0] + dx + w / 2, q[1] + off + h / 2]; if (b[0] < 3 || b[2] > map.w - 3 || b[1] < 3 || b[3] > map.hpx - 3 || used.some(u => u[0] < b[2] && u[2] > b[0] && u[1] < b[3] && u[3] > b[1])) continue; used.push(b); at = off; sx = dx; break find; }
    if (at === null) continue; keep.add(l.key); let e = live.get(l.key);
    if (!e) { const n = el('div'); $('labels').append(n); live.set(l.key, e = { n }); }
    const t = `${l.b}|${l.i}`; if (e.t !== t) { e.t = t; e.n.replaceChildren(...[l.b && el('b', {}, l.b), l.i && el('i', {}, l.i)].filter(Boolean)); } e.l = l; e.off = at; e.dx = sx; e.n.className = `${l.cls} ${e.n.classList.contains('on') ? 'on' : ''}`; e.gone = false; requestAnimationFrame(() => e.gone || e.n.classList.add('on'));
  }
  for (const [k, e] of live) if (!keep.has(k)) { if (e.gone) { e.n.remove(); live.delete(k); } else { e.gone = true; e.n.classList.remove('on'); } }
}
function moveLabels() { for (const e of live.values()) { const p = e.l.cls === 'site' ? [e.l.p[0], map.top(byId[e.l.key.slice(1)]), e.l.p[2]] : e.l.p, q = map.screen(...p); e.n.style.transform = q ? `translate(${(q[0] + e.dx).toFixed(1)}px,${(q[1] + e.off).toFixed(1)}px) translate(-50%,-50%)` : 'translate(-999px,-999px)'; } }

// --- pointing at things ---
/** The label under a point. Labels let touches through to the map, so that a pinch can start on one. */
function labelAt(x, y) { for (const e of live.values()) { if (!e.l.hit || e.gone) continue; const b = e.n.getBoundingClientRect(); if (x > b.left - 4 && x < b.right + 4 && y > b.top - 4 && y < b.bottom + 4) return e.l; } }
function pick(x, y, r) {
  let best = r, hit = null; const v = S.view;
  for (const s of S.d.sites) { const a = map.screen(s.X, map.ground(s.X, s.Z), s.Z), b = map.screen(s.X, map.top(s), s.Z); if (!a || !b) continue; const dx = b[0] - a[0], dy = b[1] - a[1], t = Math.min(1, Math.max(0, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1))), d = Math.hypot(a[0] + dx * t - x, a[1] + dy * t - y) - 4; if (d < best) { best = d; hit = { s }; } }
  map.dots.forEach((o, i) => { if (map.dotGoal[i] < .5 || !o.firm) return; const p = map.screen(...o.p); if (p) { const d = Math.hypot(p[0] - x, p[1] - y) - o.r * .6; if (d < best) { best = d; hit = { f: o.firm }; } } });
  if (hit) return hit; best = Math.min(r, 8);
  map.curves.forEach((c, i) => { if (map.curGoal[i * 2] < .3) return; for (let k = 1; k < 24; k++) { const t = k / 24, m = .0076 * map.u.uScale.value, a = [...c.a], b = [...c.b]; a[1] += (c.from || 0) * m; b[1] += (c.mw || 0) * m; const p = map.screen(...a.map((q, j) => (1 - t) ** 2 * q + 2 * t * (1 - t) * c.c[j] + t * t * b[j])); if (p) { const d = Math.hypot(p[0] - x, p[1] - y); if (d < best) { best = d; hit = { c }; } } } });
  return hit;
}
function hubOf(f) { return hubs().find(h => h.ids.includes(f)); }
function tip(h, x, y) {
  let b, t; if (h.s) { b = h.s.n; t = `${power(h.s.mw)}. ${TIER[h.s.tier]}`; } else if (h.f) { const u = S.view.k !== 'loop' && hubOf(h.f); b = u && u.ids.length > 1 ? u.k : fname(h.f); t = u && u.ids.length > 1 ? u.ids.map(fname).join(', ') : [firm(h.f).role, firm(h.f).city].filter(Boolean).join(', '); }
  else if (h.c.line) { const l = h.c.line; b = l.out ? `${byId[l.s].n} to ${fname(l.f)}` : `${payer(l)} to ${byId[l.s].n}`; t = `${KIND[l.k].n}: ${amount(l)[0]}`; } else { const o = loopOf(h.c.loop), g = legs(o)[h.c.leg]; b = g ? legHead(o, g) : 'Where it lands'; t = g ? g.l : 'The campuses this loop pays for'; }
  const n = $('tip'); n.replaceChildren(el('b', {}, b), el('span', {}, t)); n.hidden = false; const r = n.getBoundingClientRect(); n.style.left = Math.max(8, Math.min(x + 14, innerWidth - r.width - 8)) + 'px'; n.style.top = Math.max(y - r.height - 12, 8) + 'px';
}
function act(h, x, y, touch) {
  if (h.s) openSite(h.s.id); else if (h.f) { const u = S.view.k !== 'loop' && hubOf(h.f); u && u.ids.length > 1 ? openHub(u.k, u.ids) : openFirm(h.f); } else if (h.c.line) openSite(h.c.line.s); else if (h.c.leg !== undefined) walk(h.c.loop, h.c.leg); if (touch && h.c) tip(h, x, y);
}

function bind() {
  const c = $('map'); let down = null, t0 = 0, wait = 0; const touching = new Set();
  c.addEventListener('pointerdown', e => { clearTimeout(wait); if (e.isPrimary) touching.clear(); touching.add(e.pointerId); down = touching.size === 1 ? [e.clientX, e.clientY, performance.now()] : null; $('tip').hidden = true; });
  c.addEventListener('pointercancel', e => { touching.delete(e.pointerId); down = null; });
  c.addEventListener('pointerup', e => { const alone = touching.size === 1; touching.delete(e.pointerId); if (!down || !alone || e.button > 0 || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 7 || performance.now() - down[2] > 600 || S.intro) return; const l = labelAt(e.clientX, e.clientY); if (l) return l.hit(); const h = pick(e.clientX, e.clientY, e.pointerType === 'mouse' ? 7 : 18); $('tip').hidden = true; if (h) act(h, e.clientX, e.clientY, e.pointerType !== 'mouse');
    else { panels(); wait = setTimeout(() => { if (S.view.k !== 'home' && S.tour < 0 && !S.walk) home(); }, 320); } }); // the wait leaves room for a double tap, which zooms
  c.addEventListener('pointermove', e => { if (e.pointerType !== 'mouse' || e.buttons || S.intro || performance.now() - t0 < 45) return; t0 = performance.now(); if (labelAt(e.clientX, e.clientY)) { c.classList.add('hit'); $('tip').hidden = true; return; } const h = pick(e.clientX, e.clientY, 6); c.classList.toggle('hit', !!h); h ? tip(h, e.clientX, e.clientY) : $('tip').hidden = true; });
  c.addEventListener('pointerleave', () => { $('tip').hidden = true; });
  $('home').onclick = () => { if (S.intro) return; endWalk(); panels(); home(); };
  $('i-tour').onclick = $('b-tour').onclick = () => goTour(0); $('i-map').onclick = () => { intro(false); home(); };
  $('b-loops').onclick = () => panels('loops'); $('b-key').onclick = () => panels('panelkey'); $('b-search').onclick = () => { panels('search'); $('q').value = ''; search(''); if (!$('search').hidden && !small()) $('q').focus(); };
  $('q').oninput = e => search(e.target.value); document.querySelectorAll('[data-close]').forEach(b => b.onclick = () => panels());
  $('b-light').onclick = () => { setNight(S.night ? 0 : 1); const v = S.view; if (!$('card').hidden) { const top = $('card').scrollTop; v.k === 'site' && !v.near ? openSite(v.id, false) : v.k === 'loop' ? openLoop(v.id, false) : 0; $('card').scrollTop = top; } else if (S.walk) walk(...S.walk); };
  $('m-in').onclick = () => map.nudge({ d: map.v.d * .62 }); $('m-out').onclick = () => map.nudge({ d: map.v.d * 1.6 }); $('m-tilt').onclick = () => map.nudge({ tilt: map.v.tilt > 1.05 ? .15 : map.v.tilt + .42 }); $('m-turn').onclick = () => map.nudge({ az: map.v.az + Math.PI / 4 });
  $('card').onscroll = () => { if (small() && $('card').scrollTop > 12) $('card').classList.add('tall'); };
  addEventListener('keydown', e => {
    if (e.key === 'Escape') { if (document.body.classList.contains('paneled')) panels(); else if (S.walk) openLoop(S.walk[0]); else if (S.tour >= 0) { endWalk(); home(); } else if (!$('card').hidden) home(); }
    if (e.key === '/' && !S.intro && !/input/i.test(e.target.tagName)) { e.preventDefault(); if ($('search').hidden) $('b-search').click(); }
  });
  let wide = map.w, turned = 0; new ResizeObserver(() => { map.resize(); pads(); next = 0; if (Math.abs(map.w - wide) > 60) { wide = map.w; clearTimeout(turned); turned = setTimeout(reframe, 150); } }).observe(c);
  // If the page itself still gets enlarged (an accessibility gesture, or a field taking focus), let the browser's own pinch work on the map, so there is always a way back.
  const vv = window.visualViewport; if (vv) { const see = () => document.documentElement.classList.toggle('enlarged', vv.scale > 1.02); vv.addEventListener('resize', see); see(); } addEventListener('hashchange', route); map.onUser = () => { $('tip').hidden = true; };
}
function route() {
  const h = decodeURIComponent(location.hash.slice(1)); if (!h) return false; const n = h.match(/^loop-(\d+)$/), f = h.match(/^company-(\w+)$/);
  if (n && loopOf(+n[1])) { intro(false); openLoop(+n[1]); } else if (f && S.d.firms[f[1]]) { intro(false); openFirm(f[1]); } else if (byId[h]) { intro(false); openSite(h); } else return false; return true;
}
let was = 0;
function frame(now) {
  requestAnimationFrame(frame); if (document.hidden) return; const dt = Math.min((now - was) / 1000, .1); was = now; map.step(dt, now / 1000); map.render();
  if (now > next) { layLabels(); next = now + 260; } moveLabels();
}
const image = u => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = u; });

(async () => {
  document.documentElement.classList.add('night');
  try { map = new Map3D($('map')); } catch { $('i-tour').textContent = 'The 3D map cannot start'; $('lede').textContent = 'This browser has 3D graphics turned off or does not support them. The printed plates show the same campuses and deals.'; $('i-map').replaceWith(el('a', { href: 'https://spencerferrier.github.io/Circular-Financing-Atlas-of-the-United-States/', target: '_blank', rel: 'noopener' }, 'Open the plates')); return; }
  try {
    const [d, h, r] = await Promise.all([fetch('data/atlas.json').then(x => { if (!x.ok) throw new Error(x.status); return x.json(); }), image('data/height.png'), image('data/relief.jpg')]); S.d = d; map.resize(); map.build(d, h, r); lay();
  } catch (e) { console.error(e); $('i-tour').textContent = 'The map did not load'; $('lede').textContent = 'The map data did not load. Check your connection and reload the page.'; return; }
  const d = S.d; stops = tourStops({ loopSites: d.sites.filter(s => !s.analog).length, google: new Set(d.lines.filter(l => l.f === 'google').map(l => l.s)).size, nowhere: d.loops.filter(o => !o.pins.length).length });
  setNight(1); loopList(); bind(); light(); flyHome({ az: -.14, tilt: .9, drift: .008 }); map.v = { ...map.to }; map.t = 1;
  $('i-tour').textContent = 'Take the tour'; $('i-tour').disabled = $('i-map').disabled = false; route(); requestAnimationFrame(frame);
})();
