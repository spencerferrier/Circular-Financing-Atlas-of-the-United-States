// The 3D map: relief, campus columns, money lines, loop rings in the air, and the camera.
import * as T from '../vendor/three.min.js';
T.ColorManagement.enabled = false;

export const KINDS = ['own', 'lend', 'rent', 'back', 'chip', 'land'];
export const COLORS = { // [day, night]
  own: ['#1d2127', '#f6f2ea'], lend: ['#2467ad', '#6db3ff'], rent: ['#8a3f92', '#d991e6'],
  back: ['#0f7f73', '#4fd8c4'], chip: ['#b8325f', '#ff7fa6'], land: ['#b5562b', '#ff9a62']
};
const W = 1000, H = 628, FOV = 34, MW = .0076;           // map frame, camera angle, column height per megawatt
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t;
const rgb = h => { const n = parseInt(h.slice(1), 16); return [(n >> 16) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

const GROUND = `uniform sampler2D uHt; uniform float uExag;
float ground(vec2 p){ return texture2D(uHt, (p + vec2(500., 314.)) / vec2(1000., 628.)).r * .9 * uExag; }`;
const FOG = `uniform vec3 uSky; uniform float uFog;
float clearness(float d){ return 1. - smoothstep(uFog * 1.7, uFog * 5.2, d); }`;
// screen-space ribbon: offsets a point sideways by a width in pixels
const RIBBON = `uniform vec2 uRes; uniform float uPx;
vec4 ribbon(vec4 a, vec4 b, float side, float w){
  vec2 s = b.xy / max(b.w, .01) - a.xy / max(a.w, .01); s *= uRes; float l = length(s); s = l > 1e-5 ? s / l : vec2(1., 0.);
  if (a.w > .01) a.xy += vec2(-s.y, s.x) * side * w * uPx / uRes * 2. * a.w; return a; }`;

export class Map3D {
  constructor(canvas) {
    this.canvas = canvas;
    this.gl = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.scene = new T.Scene(); this.cam = new T.PerspectiveCamera(FOV, 1, 1, 6000);
    this.v = { x: 5, y: 0, z: 24, d: 1100, tilt: .8, az: -.12 }; this.to = { ...this.v }; this.drift = 0; this.pad = { l: 0, r: 0, t: 56, b: 90 };
    this.u = { uHt: { value: null }, uExag: { value: 7 }, uRelief: { value: null }, uNight: { value: 1 }, uSky: { value: new T.Vector3() }, uFog: { value: 900 },
      uRes: { value: new T.Vector2(1, 1) }, uPx: { value: 1 }, uScale: { value: 1 }, uTime: { value: 0 }, uGhost: { value: 1 }, uNear: { value: 0 } };
    this.night = 1; this.curves = []; this.columns = []; this.dots = [];
    this.#controls();
  }
  #mat(vertexShader, fragmentShader, more = {}) {
    const { uniforms, ...rest } = more;
    return new T.ShaderMaterial({ uniforms: { ...this.u, ...uniforms }, vertexShader, fragmentShader, transparent: true, depthWrite: false, side: T.DoubleSide, ...rest });
  }
  #add(g, m, order) { const o = new T.Mesh(g, m); o.frustumCulled = false; o.renderOrder = order; this.scene.add(o); return o; }

  build(data, heightImage, reliefImage) {
    // heights: 16-bit values packed in the red and green channels
    const c = document.createElement('canvas'); c.width = heightImage.width; c.height = heightImage.height;
    const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(heightImage, 0, 0);
    const p = x.getImageData(0, 0, c.width, c.height).data, h = this.h = new Float32Array(c.width * c.height), half = new Uint16Array(h.length);
    for (let i = 0; i < h.length; i++) { h[i] = (p[i * 4] * 256 + p[i * 4 + 1]) / 65535; half[i] = T.DataUtils.toHalfFloat(h[i]); }
    this.hw = c.width; this.hh = c.height;
    const ht = new T.DataTexture(half, c.width, c.height, T.RedFormat, T.HalfFloatType); ht.minFilter = ht.magFilter = T.LinearFilter; ht.needsUpdate = true; this.u.uHt.value = ht;
    const rt = new T.Texture(reliefImage); rt.flipY = false; rt.anisotropy = 8; rt.minFilter = T.LinearMipmapLinearFilter; rt.generateMipmaps = true; rt.needsUpdate = true; this.u.uRelief.value = rt;
    this.#terrain(); this.#lines(data); this.#ghosts(data.ghosts);
  }
  /** Ground height at a map point, in map units. */
  ground(x, z) {
    const u = clamp((x + 500) / W * this.hw - .5, 0, this.hw - 1.001), v = clamp((z + 314) / H * this.hh - .5, 0, this.hh - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * this.hw + i, h = this.h;
    return ((h[k] * (1 - a) + h[k + 1] * a) * (1 - b) + (h[k + this.hw] * (1 - a) + h[k + this.hw + 1] * a) * b) * .9 * this.u.uExag.value;
  }
  top(s) { return this.ground(s.X, s.Z) + s.mw * MW * this.u.uScale.value; }

  #terrain() {
    const sea = this.#add(new T.PlaneGeometry(9000, 9000).rotateX(-Math.PI / 2), this.#mat(`varying float vD; void main(){ vec4 m = viewMatrix * vec4(position, 1.); vD = -m.z; gl_Position = projectionMatrix * m; }`,
      `${FOG} uniform float uNight; varying float vD; void main(){ gl_FragColor = vec4(mix(uSky, mix(vec3(.835,.885,.918), vec3(.035,.055,.078), uNight), clearness(vD)), 1.); }`, { transparent: false, depthTest: false }), -2);
    sea.position.y = 0;
    const n = innerWidth < 700 ? 380 : 560;
    this.#add(new T.PlaneGeometry(W, H, n, Math.round(n * .628)).rotateX(-Math.PI / 2), this.#mat(
      `${GROUND} varying vec2 vP; varying float vD; void main(){ vP = position.xz; vec4 m = viewMatrix * vec4(position.x, ground(vP), position.z, 1.); vD = -m.z; gl_Position = projectionMatrix * m; }`,
      // relief.jpg: red is hill shading, green is land or water, blue is inside the United States
      `${FOG} uniform sampler2D uRelief; uniform float uNight, uNear; varying vec2 vP; varying float vD;
      void main(){
        vec2 uv = (vP + vec2(500., 314.)) / vec2(1000., 628.), e = min(uv, 1. - uv) * vec2(1000., 628.); float inside = smoothstep(0., 46., min(e.x, e.y));
        vec3 r = texture2D(uRelief, uv).rgb; float w = max(fwidth(r.g), .004), w2 = max(fwidth(r.b), .004);
        float land = smoothstep(.5 - w, .5 + w, r.g) * inside, us = smoothstep(.5 - w2, .5 + w2, r.b), hs = mix(r.r, .5, uNear * .5);
        vec3 day = mix(vec3(.898,.894,.871), vec3(.957,.953,.937), us), night = mix(vec3(.062,.082,.106), vec3(.105,.139,.176), us);
        vec3 c = mix(day * (.40 + 1.2 * hs), night * (.30 + 1.4 * hs), uNight), sea = mix(vec3(.835,.885,.918), vec3(.035,.055,.078), uNight);
        float shore = (1. - smoothstep(0., .02 + w * 2., abs(r.g - .5))) * inside;
        c = mix(mix(sea, c, land), mix(vec3(.72,.79,.84), vec3(.16,.22,.28), uNight), shore * .7);
        gl_FragColor = vec4(mix(uSky, c, clearness(vD)), 1.); }`, { transparent: false, depthWrite: true }), 0);
  }
  /** Flat lines on the ground: states, rivers, host counties. Each segment is one instance. */
  #lines(data) {
    const seg = [], push = (path, scale, day, night, w, near) => {
      let x = path[0] / scale, y = path[1] / scale; const delta = scale > 1;
      for (let i = 2; i < path.length; i += 2) { const a = delta ? x + path[i] / scale : path[i], b = delta ? y + path[i + 1] / scale : path[i + 1]; seg.push(x - 500, y - 314, a - 500, b - 314, ...rgb(day), ...rgb(night), w, near); x = a; y = b; }
    };
    for (const p of data.states) push(p, 10, '#b4b9bf', '#3a4855', 1, 0);
    for (const p of data.rivers) push(p, 10, '#a9c4d6', '#1f3a4e', 1.2, 0);
    for (const s of data.sites) for (const p of s.county) push(p, 1, '#b5562b', '#ff9a62', 1.8, 1);
    const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    const b = new T.InstancedInterleavedBuffer(new Float32Array(seg), 12); g.instanceCount = seg.length / 12;
    g.setAttribute('aAB', new T.InterleavedBufferAttribute(b, 4, 0)); g.setAttribute('aDay', new T.InterleavedBufferAttribute(b, 3, 4)); g.setAttribute('aNight', new T.InterleavedBufferAttribute(b, 3, 7)); g.setAttribute('aW', new T.InterleavedBufferAttribute(b, 2, 10));
    this.#add(g, this.#mat(`${GROUND}${RIBBON} attribute vec4 aAB; attribute vec3 aDay, aNight; attribute vec2 aW; uniform float uNight, uNear; varying vec3 vC; varying float vA, vD;
      void main(){ vec4 a = projectionMatrix * viewMatrix * vec4(aAB.x, ground(aAB.xy) + .02, aAB.y, 1.), b = projectionMatrix * viewMatrix * vec4(aAB.z, ground(aAB.zw) + .02, aAB.w, 1.);
        vec4 p = position.x < .5 ? a : b, q = p; p = position.x < .5 ? ribbon(p, b, position.y, aW.x * .5) : ribbon(p, p + (b - a), position.y, aW.x * .5);
        if (a.w < .05 || b.w < .05) { gl_Position = vec4(2., 2., 2., 1.); return; }
        vC = mix(aDay, aNight, uNight); vD = q.w; vA = mix(1., uNear * .9, aW.y); gl_Position = p; }`,
      `${FOG} varying vec3 vC; varying float vA, vD; void main(){ float a = vA * clearness(vD); if (a < .01) discard; gl_FragColor = vec4(vC, a); }`, { depthTest: false }), 1);
  }
  #ghosts(xy) {
    const n = xy.length / 2, p = new Float32Array(n * 3); for (let i = 0; i < n; i++) { p[i * 3] = xy[i * 2] - 500; p[i * 3 + 2] = xy[i * 2 + 1] - 314; }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3));
    const o = new T.Points(g, this.#mat(`${GROUND} uniform float uPx; varying float vD; void main(){ vec4 m = viewMatrix * vec4(position.x, ground(position.xz) + .1, position.z, 1.); vD = -m.z; gl_PointSize = 2.6 * uPx; gl_Position = projectionMatrix * m; }`,
      `${FOG} uniform float uNight, uGhost; varying float vD; void main(){ if (length(gl_PointCoord - .5) > .5) discard; gl_FragColor = vec4(mix(vec3(.45,.48,.52), vec3(.50,.58,.66), uNight), .55 * uGhost * clearness(vD)); }`, { depthTest: false }));
    o.frustumCulled = false; o.renderOrder = 2; this.scene.add(o);
  }

  /** Campus columns. Solid up to the running megawatts, clear above. */
  setColumns(list) {
    this.columns = list; const N = list.length, g = new T.InstancedBufferGeometry(), c = new T.CylinderGeometry(1, 1, 1, 40, 1, false).translate(0, .5, 0);
    for (const k of ['position', 'normal']) g.setAttribute(k, c.attributes[k]); g.setIndex(c.index); g.instanceCount = N;
    const a = new Float32Array(N * 4); list.forEach((s, i) => a.set([s.X, s.Z, s.lv, s.mw], i * 4)); g.setAttribute('aS', new T.InstancedBufferAttribute(a, 4));
    this.colShow = new Float32Array(N * 2).fill(1); this.colGoal = new Float32Array(N * 2).fill(1); for (let i = 0; i < N; i++) this.colShow[i * 2 + 1] = this.colGoal[i * 2 + 1] = 0;
    this.colAttr = new T.InstancedBufferAttribute(this.colShow, 2); g.setAttribute('aShow', this.colAttr);
    const make = (glass, order) => this.#add(g, this.#mat(`${GROUND} attribute vec4 aS; attribute vec2 aShow; uniform float uScale; varying float vMW, vTop, vD, vA, vSel; varying vec3 vN, vV; varying float vSpan;
      void main(){ float lo = ${glass ? 'aS.z' : '0.'}, hi = ${glass ? 'aS.w' : 'aS.z'}, r = (.9 + sqrt(aS.w) * .03) * uScale * ${glass ? '1.' : '.96'}; vSpan = hi - lo; vA = aShow.x; vSel = aShow.y;
        if (vSpan < 1. || vA < .01) { gl_Position = vec4(2., 2., 2., 1.); return; }
        vMW = mix(lo, hi, position.y); vec3 p = vec3(aS.x + position.x * r, ground(aS.xy) + vMW * ${MW} * uScale, aS.y + position.z * r);
        vec4 m = viewMatrix * vec4(p, 1.); vN = normal; vV = normalize(cameraPosition - p); vTop = normal.y; vD = -m.z; gl_Position = projectionMatrix * m; }`,
      `${FOG} uniform float uNight; varying float vMW, vTop, vD, vA, vSel, vSpan; varying vec3 vN, vV;
      void main(){ vec3 c = mix(vec3(.71,.337,.169), vec3(1.,.604,.384), uNight); float f = clamp(dot(normalize(vN), vV), 0., 1.), rim = pow(1. - f, 1.6);
        float w = fwidth(vMW), b = abs(fract(vMW / 1000. + .5) - .5) * 1000., tick = vTop > .5 ? 0. : (1. - smoothstep(w * .7, w * 1.7, b)) * step(500., vMW);
        ${glass ? `float a = vTop > .5 ? .40 : .20 + .46 * rim; a = max(a, tick * .6); a += vSel * .12;`
        : `float l = vTop > .5 ? 1.12 : .72 + .34 * max(dot(vN, normalize(vec3(-.5, .3, .8))), 0.); c *= mix(l, mix(.85, 1.15, rim), uNight * .6); c = mix(c, vec3(1.), tick * .55); float a = 1.;`}
        gl_FragColor = vec4(c, a * vA * clearness(vD)); }`, { depthWrite: !glass, side: glass ? T.DoubleSide : 0 }), order);
    make(false, 3); make(true, 4);
  }
  /** Every money line is one instance of a curved ribbon.
   *  {a:[x,y,z], b:[x,y,z], c:[x,y,z], k, w, dash:0 solid|1 dashed|2 dotted, mw: column height to meet at b, from: same at a} */
  setCurves(list) {
    this.curves = list; const N = list.length, S = 56, pos = [], ix = [];
    for (let i = 0; i <= S; i++) { pos.push(i / S, -1, 0, i / S, 1, 0); if (i < S) { const k = i * 2; ix.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } }
    const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(pos), 3)); g.setIndex(ix); g.instanceCount = N;
    const A = new Float32Array(N * 3), B = A.slice(), C = A.slice(), D = A.slice(), E = A.slice(), F = new Float32Array(N * 4), G = new Float32Array(N * 2);
    list.forEach((l, i) => { A.set(l.a, i * 3); B.set(l.b, i * 3); C.set(l.c, i * 3); D.set(rgb(COLORS[l.k][0]), i * 3); E.set(rgb(COLORS[l.k][1]), i * 3); const len = Math.hypot(l.b[0] - l.a[0], l.b[1] - l.a[1], l.b[2] - l.a[2]); F.set([l.w, l.dash || 0, len * 1.15, (i * .618) % 1], i * 4); G.set([l.from || 0, l.mw || 0], i * 2); });
    const at = (n, a, s) => g.setAttribute(n, new T.InstancedBufferAttribute(a, s)); at('aA', A, 3); at('aB', B, 3); at('aC', C, 3); at('aDay', D, 3); at('aNight', E, 3); at('aF', F, 4); at('aG', G, 2);
    this.curShow = new Float32Array(N * 2); this.curGoal = new Float32Array(N * 2); this.curAttr = new T.InstancedBufferAttribute(this.curShow, 2); g.setAttribute('aShow', this.curAttr);
    this.#add(g, this.#mat(`${RIBBON} attribute vec3 aA, aB, aC, aDay, aNight; attribute vec4 aF; attribute vec2 aG, aShow; uniform float uNight, uScale; varying vec3 vC; varying float vT, vS, vA, vD, vDash, vLen, vPh, vHot;
      vec3 at(float t){ vec3 a = aA, b = aB, c = aC; a.y += aG.x * ${MW} * uScale; b.y += aG.y * ${MW} * uScale; return mix(mix(a, c, t), mix(c, b, t), t); }
      void main(){ vA = aShow.x; if (vA < .01) { gl_Position = vec4(2., 2., 2., 1.); return; }
        float t = position.x, e = t > .5 ? -.01 : .01; mat4 M = projectionMatrix * viewMatrix; vec4 p = M * vec4(at(t), 1.), q = M * vec4(at(t + e), 1.);
        float w = aF.x * (1. + aShow.y * .7); vS = position.y; gl_Position = ribbon(p, q, position.y * sign(e), w * .5 + 1.6); vHot = aShow.y;
        vC = mix(aDay, aNight, uNight); vT = t; vDash = aF.y; vLen = aF.z; vPh = aF.w; vD = p.w; vS *= (w * .5 + 1.6) / (w * .5); }`,
      `${FOG} uniform float uTime, uNight; varying vec3 vC; varying float vT, vS, vA, vD, vDash, vLen, vPh, vHot;
      void main(){ float s = abs(vS), core = 1. - smoothstep(.72, 1.15, s); float d = vT * vLen;
        float dash = vDash < .5 ? 1. : vDash < 1.5 ? step(fract(d / 11.), .60) : step(fract(d / 5.), .42);
        float run = fract((d - uTime * 34.) / 92. + vPh), comet = smoothstep(.62, 1., run) * (1. - smoothstep(.985, 1., run));  // money moving from payer to payee
        float body = mix(.34, .62, vHot) * dash, a = core * max(body, comet) * smoothstep(0., .015, vT) * smoothstep(1., .985, vT);
        vec3 c = mix(vC, mix(vC * .72, vec3(1.), uNight), comet * .55); a *= vA * clearness(vD * .8); if (a < .008) discard; gl_FragColor = vec4(c, a); }`, { depthTest: false }), 6);
  }
  /** Company marks: a disc where a company sits, on the ground or on a ring. */
  setDots(list) {
    this.dots = list; const N = list.length, g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = N;
    const P = new Float32Array(N * 4); list.forEach((o, i) => P.set([...o.p, o.r], i * 4)); g.setAttribute('aP', new T.InstancedBufferAttribute(P, 4));
    this.dotShow = new Float32Array(N); this.dotGoal = new Float32Array(N); this.dotAttr = new T.InstancedBufferAttribute(this.dotShow, 1); g.setAttribute('aShow', this.dotAttr);
    this.#add(g, this.#mat(`uniform vec2 uRes; uniform float uPx; attribute vec4 aP; attribute float aShow; varying vec2 vQ; varying float vA, vD; void main(){ vQ = position.xy; vA = aShow; vec4 p = projectionMatrix * viewMatrix * vec4(aP.xyz, 1.); vD = p.w; if (vA < .01) p = vec4(2., 2., 2., 1.); else p.xy += position.xy * aP.w * uPx / uRes * 2. * p.w; gl_Position = p; }`,
      `${FOG} uniform float uNight; varying vec2 vQ; varying float vA, vD; void main(){ float r = length(vQ), w = fwidth(r), o = 1. - smoothstep(1. - w, 1., r), i = 1. - smoothstep(.62 - w, .62, r);
        vec3 ring = mix(vec3(.114,.129,.153), vec3(.95,.95,.93), uNight), mid = mix(vec3(1.), vec3(.07,.10,.14), uNight); gl_FragColor = vec4(mix(ring, mid, i), o * vA * clearness(vD * .8)); }`, { depthTest: false }), 7);
  }

  // --- camera ---
  scaleAt(d) { return clamp(Math.pow(2 * d * Math.tan(FOV * Math.PI / 360) * Math.min(1, Math.max(.62, this.cam.aspect)) / 600, .74), .02, 1.1); }
  /** Distance that fits a box of map units into the part of the screen no panel covers. */
  fit(w, h, tilt = .8) {
    const { l, r, t, b } = this.pad, fx = Math.max(this.w - l - r, 180) / this.w, fy = Math.max(this.hpx - t - b, 160) / this.hpx, k = 2 * Math.tan(FOV * Math.PI / 360);
    return Math.max(w / (k * this.cam.aspect * fx), h * Math.max(Math.cos(tilt), .35) / (k * fy));
  }
  go(o, now) {
    const a = this.v.az; this.to = { x: 0, y: 0, z: 0, d: 700, tilt: .8, az: 0, ...o }; delete this.to.drift; this.drift = calm ? 0 : o.drift || 0;
    while (this.to.az - a > Math.PI) this.to.az -= 2 * Math.PI; while (a - this.to.az > Math.PI) this.to.az += 2 * Math.PI;
    if (now || calm) this.v = { ...this.to };
    this.far = Math.max(1900, this.far || 0, this.to.d); // a tall phone needs to stand farther back to see the whole country
    this.from = { ...this.v }; this.t = 0; this.secs = clamp(1.1 + Math.abs(Math.log(this.to.d / this.v.d)) * .5 + Math.hypot(this.to.x - this.v.x, this.to.z - this.v.z) / 420, 1.1, 2.8);
  }
  nudge(o) { Object.assign(this.to, this.t < 1 ? {} : this.v, o); this.to.d = clamp(this.to.d, 9, this.far); this.to.tilt = clamp(this.to.tilt, .02, 1.42); this.from = { ...this.v }; this.t = 0; this.secs = .35; this.drift = 0; }
  #controls() {
    const c = this.canvas, pts = new Map(); let last = null;
    const pan = (dx, dy) => {
      const v = this.v, k = 2 * v.d * Math.tan(FOV * Math.PI / 360) / this.hpx, s = Math.sin(v.az), q = Math.cos(v.az), f = dy * k / Math.max(Math.cos(v.tilt), .25);
      v.x = clamp(v.x - dx * k * q + f * s, -560, 560); v.z = clamp(v.z - dx * k * s - f * q, -360, 380);
    };
    const hold = () => { this.t = 1; this.drift = 0; this.onUser?.(); };
    // Zoom keeping the ground under a screen point where it is. f above 1 comes closer.
    const zoomAt = (f, x, y) => { const v = this.v, a = this.unproject(x, y), d = clamp(v.d / f, 9, this.far), r = d / v.d; v.d = d; if (a && r < 1.6) { v.x = clamp(a[0] + (v.x - a[0]) * r, -560, 560); v.z = clamp(a[1] + (v.z - a[1]) * r, -360, 380); } };
    const turn = (dx, dy) => { const v = this.v; v.az -= dx * .005; v.tilt = clamp(v.tilt - dy * .005, .02, 1.42); };
    const drop = e => { pts.delete(e.pointerId); last = null; mode = null; }, enlarged = () => (window.visualViewport?.scale || 1) > 1.02;
    let mode = null, start = null;
    c.addEventListener('contextmenu', e => e.preventDefault());
    c.addEventListener('pointerdown', e => { if (e.isPrimary) pts.clear(); try { c.setPointerCapture(e.pointerId); } catch { } pts.set(e.pointerId, [e.clientX, e.clientY]); last = null; mode = null; start = null; });
    c.addEventListener('pointermove', e => {
      if (!pts.has(e.pointerId) || enlarged()) return; const p = pts.get(e.pointerId), dx = e.clientX - p[0], dy = e.clientY - p[1]; if (!dx && !dy) return; pts.set(e.pointerId, [e.clientX, e.clientY]); hold();
      if (pts.size === 1) { if (e.buttons & 2 || e.ctrlKey || e.shiftKey) turn(dx, dy); else pan(dx, dy); }
      else if (pts.size === 2) {
        const [a, b] = [...pts.values()], now = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), g: Math.atan2(b[1] - a[1], b[0] - a[0]), y: (a[1] + b[1]) / 2, x: (a[0] + b[0]) / 2, a: [...a], b: [...b] }; start ??= now;
        // Two fingers sliding up or down together tilt the map. Anything else zooms, turns and moves it. The first 14 pixels decide.
        if (!mode) { const u = [a[0] - start.a[0], a[1] - start.a[1]], w = [b[0] - start.b[0], b[1] - start.b[1]], far = Math.max(Math.hypot(...u), Math.hypot(...w)); if (far < 14) return; last = start; mode = u[1] * w[1] > 0 && Math.min(Math.abs(u[1]), Math.abs(w[1])) > 5 && Math.abs(now.d - start.d) < 9 ? 'tilt' : 'pinch'; }
        if (last && mode === 'tilt') turn(0, now.y - last.y);
        else if (last) { let g = now.g - last.g; if (g > Math.PI) g -= 2 * Math.PI; if (g < -Math.PI) g += 2 * Math.PI; zoomAt(now.d / Math.max(last.d, 1), last.x, last.y); if (Math.abs(g) < 1) this.v.az -= g; pan(now.x - last.x, now.y - last.y); }
        last = now;
      }
    });
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) c.addEventListener(n, drop);
    c.addEventListener('dblclick', e => { e.preventDefault(); const a = this.unproject(e.clientX, e.clientY), f = e.shiftKey ? 1.8 : .55; this.nudge({ d: this.v.d * f, ...(a && f < 1 ? { x: clamp(a[0] + (this.v.x - a[0]) * f, -560, 560), z: clamp(a[1] + (this.v.z - a[1]) * f, -360, 380) } : {}) }); this.onUser?.(); });
    // A trackpad pinch arrives as a wheel with ctrlKey set (Chrome, Edge, Firefox) or as gesture events (Safari).
    // Both are caught for the whole page, because over a label or a panel the browser would enlarge the page itself.
    const wheel = e => { if (enlarged()) return; e.preventDefault(); hold(); const d = clamp(e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1), -160, 160); zoomAt(Math.exp(-d * (e.ctrlKey && Math.abs(d) < 50 ? .01 : .0016)), e.clientX, e.clientY); };
    c.addEventListener('wheel', wheel, { passive: false }); document.addEventListener('wheel', e => { if (e.ctrlKey && e.target !== c) wheel(e); }, { passive: false });
    let g0 = 1; document.addEventListener('gesturestart', e => { if (enlarged()) return; e.preventDefault(); g0 = 1; }, { passive: false });
    document.addEventListener('gesturechange', e => { if (enlarged()) return; e.preventDefault(); if (!pts.size && !matchMedia('(pointer:coarse)').matches) { hold(); zoomAt(e.scale / g0, e.clientX, e.clientY); g0 = e.scale; } }, { passive: false });
    addEventListener('keydown', e => {
      if (/input|select|textarea/i.test(e.target.tagName) || e.metaKey || e.ctrlKey || e.altKey || this.locked) return; const v = this.v, s = v.d * .12, q = Math.cos(v.az), n = Math.sin(v.az);
      const m = { ArrowLeft: { x: v.x - s * q, z: v.z - s * n }, ArrowRight: { x: v.x + s * q, z: v.z + s * n }, ArrowUp: { x: v.x + s * n, z: v.z - s * q }, ArrowDown: { x: v.x - s * n, z: v.z + s * q }, '+': { d: v.d * .75 }, '=': { d: v.d * .75 }, '-': { d: v.d * 1.33 }, q: { az: v.az - .3 }, e: { az: v.az + .3 }, r: { tilt: v.tilt - .15 }, f: { tilt: v.tilt + .15 } }[e.key];
      if (m && (e.target === c || e.target === document.body)) { e.preventDefault(); this.nudge(m); this.onUser?.(); }
    });
  }
  resize() {
    const w = this.w = this.canvas.clientWidth || innerWidth, h = this.hpx = this.canvas.clientHeight || innerHeight, // not innerWidth: phones change that when the page itself is enlarged
       r = Math.min(devicePixelRatio || 1, 2); this.gl.setPixelRatio(r); this.gl.setSize(w, h, false); this.cam.aspect = w / h; this.u.uRes.value.set(w * r, h * r); this.u.uPx.value = r;
  }
  step(dt, time) {
    const u = this.u, v = this.v; if (this.t < 1) { this.t = Math.min(1, this.t + dt / this.secs); const k = this.t < .5 ? 4 * this.t ** 3 : 1 - (-2 * this.t + 2) ** 3 / 2; for (const n of ['x', 'y', 'z', 'tilt', 'az']) v[n] = mix(this.from[n], this.to[n], k); v.d = Math.exp(mix(Math.log(this.from.d), Math.log(this.to.d), k)); }
    else v.az += this.drift * dt;
    const ease = (a, g, attr, n) => { let ch = false; for (let i = 0; i < a.length; i++) if (a[i] !== g[i]) { a[i] += (g[i] - a[i]) * (calm ? 1 : 1 - Math.exp(-dt * n)); if (Math.abs(a[i] - g[i]) < .004) a[i] = g[i]; ch = true; } if (ch) attr.needsUpdate = true; };
    ease(this.colShow, this.colGoal, this.colAttr, 6); ease(this.curShow, this.curGoal, this.curAttr, 5); ease(this.dotShow, this.dotGoal, this.dotAttr, 6);
    u.uNight.value += (this.night - u.uNight.value) * (calm ? 1 : 1 - Math.exp(-dt * 4)); const n = u.uNight.value; u.uSky.value.set(mix(.905, .035, n), mix(.93, .055, n), mix(.945, .078, n));
    // columns narrow and hills flatten as the camera comes down, so close neighbors separate
    u.uScale.value = this.scaleAt(v.d); u.uNear.value = clamp((95 - v.d) / 45, 0, 1); u.uFog.value = v.d; u.uTime.value = calm ? 2 : time;
  }
  render() {
    const v = this.v, c = this.cam, s = Math.sin(v.tilt), k = Math.cos(v.tilt), { l, r, t, b } = this.pad, gy = v.y + this.ground(v.x, v.z) * clamp((160 - v.d) / 100, 0, 1);
    c.position.set(v.x - Math.sin(v.az) * s * v.d, gy + k * v.d, v.z + Math.cos(v.az) * s * v.d); c.position.y = Math.max(c.position.y, this.ground(c.position.x, c.position.z) + v.d * .03);
    c.up.set(Math.sin(v.az) * k, s, -Math.cos(v.az) * k); c.lookAt(v.x, gy, v.z); c.near = Math.max(v.d * .02, .05); c.far = v.d * 9;
    c.setViewOffset(this.w, this.hpx, (r - l) / 2, (b - t) / 2, this.w, this.hpx); // keeps the subject centered between panels
    c.updateMatrixWorld(); this.gl.render(this.scene, c);
  }
  screen(x, y, z) { const p = (this._p ??= new T.Vector3()).set(x, y, z).project(this.cam); return p.z > 1 || p.z < -1 ? null : [(p.x + 1) / 2 * this.w, (1 - p.y) / 2 * this.hpx]; }
  unproject(sx, sy) { const p = new T.Vector3(sx / this.w * 2 - 1, 1 - sy / this.hpx * 2, .5).unproject(this.cam).sub(this.cam.position), t = -this.cam.position.y / p.y; return t > 0 && t < this.v.d * 60 ? [this.cam.position.x + p.x * t, this.cam.position.z + p.z * t] : null; }
}
