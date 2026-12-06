"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

/**
 * The NOVA particle universe, themed for molecular hydrogen.
 *
 * One cloud of particles, six shapes. Every formation is a Float32Array
 * of target positions; the vertex shader blends between the current
 * pair, and scroll only moves one uniform. Each particle carries its own
 * random delay, so a morph sweeps through the cloud like a liquid rather
 * than crossfading — that stagger is most of the "premium" feel.
 *
 * Formations: atom → drop → lake → plume → whirl → globe.
 * "drop" is a transition-only shape (the atom condenses into a drop of
 * water on its way down to the lake) and owns no DOM chapter.
 *
 * Around the cloud ride two small side scenes: the atom's electrons, and
 * a drift of bubbles in front of the lens.
 */

const SEGMENTS = 5; // formations - 1

// ── tiny value-noise (build-time only, cheap and dependency-free) ──────
function makeNoise(seed = 7) {
  const perm = new Uint8Array(512);
  let s = seed;
  const rand = () => ((s = (s * 16807) % 2147483647) & 0xff);
  for (let i = 0; i < 256; i++) perm[i] = perm[i + 256] = rand();
  const fade = (t: number) => t * t * (3 - 2 * t);
  const grad = (h: number, x: number, y: number, z: number) =>
    ((h & 1) ? -x : x) + ((h & 2) ? -y : y) + ((h & 4) ? -z : z);
  return (x: number, y: number, z: number) => {
    const X = Math.floor(x) & 255, Y = Math.floor(y) & 255, Z = Math.floor(z) & 255;
    x -= Math.floor(x); y -= Math.floor(y); z -= Math.floor(z);
    const u = fade(x), v = fade(y), w = fade(z);
    const A = perm[X] + Y, B = perm[X + 1] + Y;
    const AA = perm[A] + Z, AB = perm[A + 1] + Z, BA = perm[B] + Z, BB = perm[B + 1] + Z;
    const lerp = (t: number, a: number, b: number) => a + t * (b - a);
    return lerp(w,
      lerp(v, lerp(u, grad(perm[AA], x, y, z), grad(perm[BA], x - 1, y, z)),
              lerp(u, grad(perm[AB], x, y - 1, z), grad(perm[BB], x - 1, y - 1, z))),
      lerp(v, lerp(u, grad(perm[AA + 1], x, y, z - 1), grad(perm[BA + 1], x - 1, y, z - 1)),
              lerp(u, grad(perm[AB + 1], x, y - 1, z - 1), grad(perm[BB + 1], x - 1, y - 1, z - 1)))) * 0.8;
  };
}

const noise = makeNoise(11);
const fbm = (x: number, y: number, z: number) =>
  noise(x, y, z) + 0.5 * noise(x * 2.1, y * 2.1, z * 2.1) + 0.25 * noise(x * 4.3, y * 4.3, z * 4.3);

// gaussian-ish
const g = () => (Math.random() + Math.random() + Math.random() - 1.5) * 0.8;

// a random direction; k = 1/3 fills a ball of radius r evenly, k = 1 keeps to its shell
const ball = (r: number, k = 1 / 3): [number, number, number] => {
  const th = Math.acos(Math.random() * 2 - 1), ph = Math.random() * Math.PI * 2;
  const rr = r * Math.pow(Math.random(), k);
  return [rr * Math.sin(th) * Math.cos(ph), rr * Math.cos(th), rr * Math.sin(th) * Math.sin(ph)];
};

// ── the atom's electron orbits — the emblem on the label ──────────────
// Three ellipses round the nucleus, each rolled in the picture plane and
// tipped into depth; w is the angular speed of the electron that rides it.
const ORBITS = [
  { roll: 0, tilt: 1.26, a: 17, b: 12.2, w: 0.42 },
  { roll: 0.6, tilt: 0.52, a: 15.4, b: 10.8, w: -0.34 },
  { roll: -0.6, tilt: 0.52, a: 15.4, b: 10.8, w: 0.3 },
];
type Orbit = (typeof ORBITS)[number];
const orbitPoint = (o: Orbit, ph: number): [number, number, number] => {
  const x = o.a * Math.cos(ph), y = o.b * Math.sin(ph);
  const yt = y * Math.cos(o.tilt);
  return [x * Math.cos(o.roll) - yt * Math.sin(o.roll), x * Math.sin(o.roll) + yt * Math.cos(o.roll), y * Math.sin(o.tilt)];
};
const NUCLEUS = 8.6;

// these are interpolated into the vertex shader, so it can never drift from them
const WATER = -7.5;
const OUTLET = { y: -10, height: 19, r: 2.6, flare: 6.4 };
const f = (x: number) => x.toFixed(2); // a number as a GLSL float literal

// ── formation generators ───────────────────────────────────────────────
function atom(n: number): Float32Array {
  // a dotted nucleus in latitude rings, like a globe drawn in beads, wrapped
  // in three electron orbits threaded from the same beads
  const a = new Float32Array(n * 3);
  const RINGS = 96;
  for (let i = 0; i < n; i++) {
    if (i % 5 < 2) {
      const [x, y, z] = orbitPoint(ORBITS[i % 3], Math.random() * Math.PI * 2);
      a[i * 3] = x + g() * 0.16;
      a[i * 3 + 1] = y + g() * 0.16;
      a[i * 3 + 2] = z + g() * 0.16;
      continue;
    }
    const ring = i % RINGS;
    const th = (Math.PI * (ring + 0.5)) / RINGS;
    const ph = Math.random() * Math.PI * 2;
    const wr = 1 + 0.06 * fbm(Math.sin(th) * Math.cos(ph) * 1.9, Math.cos(th) * 1.9, Math.sin(th) * Math.sin(ph) * 1.9);
    const r = NUCLEUS * wr;
    a[i * 3] = r * Math.sin(th) * Math.cos(ph);
    a[i * 3 + 1] = r * Math.cos(th);
    a[i * 3 + 2] = r * Math.sin(th) * Math.sin(ph);
  }
  return a;
}

function drop(n: number): Float32Array {
  // the nucleus condenses into a drop: round below, drawn to a point above
  const a = new Float32Array(n * 3);
  const RINGS = 110, R = 6.4;
  for (let i = 0; i < n; i++) {
    const ct = Math.cos((Math.PI * ((i % RINGS) + 0.5)) / RINGS); // 1 at the top
    const ph = Math.random() * Math.PI * 2;
    // the upper half is drawn out into a tail: its height deficit shrinks
    // faster than its radius, so the top closes in a cusp
    const y = ct < 0 ? ct : 1 - Math.pow(1 - ct, 0.77);
    const r = R * Math.sqrt(1 - ct * ct);
    a[i * 3] = r * Math.cos(ph);
    a[i * 3 + 1] = R * 1.75 * y - 2;
    a[i * 3 + 2] = r * Math.sin(ph);
  }
  return a;
}

function lake(n: number): Float32Array {
  // the drop has landed: mountains across the far shore, still water in
  // front of them, and a small sun hanging over the ridge
  const a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    if (i % 7 === 0) {
      const [x, y, z] = ball(4.4, 0.5);
      a[i * 3] = x;
      a[i * 3 + 1] = 6 + y;
      a[i * 3 + 2] = -48 + z;
      continue;
    }
    const x = (Math.random() * 2 - 1) * 46;
    let z = (Math.random() * 2 - 1) * 26 - 8;
    if (z > -8 + 5 * noise(x * 0.045, 0, 7.3)) {
      // past the shoreline: still water, spread evenly over the picture
      // instead of piling up at the far edge (density ~ 1 / distance²)
      z = 26 - 1 / (1 / 12 - Math.random() * (1 / 12 - 1 / 44));
      a[i * 3] = x;
      a[i * 3 + 1] = WATER + g() * 0.06;
      a[i * 3 + 2] = z;
      continue;
    }
    const ridge = 1 - Math.abs(noise(x * 0.045, 0, z * 0.045)) * 1.9;
    const h = ridge * 5.5 + fbm(x * 0.11, 0, z * 0.11) * 1.6 - 7.5;
    a[i * 3] = x;
    a[i * 3 + 1] = Math.max(h, WATER + 0.12); // the valleys are flooded to the waterline
    a[i * 3 + 2] = z;
  }
  return a;
}

function plume(n: number): Float32Array {
  // a tablet dissolving at the foot of a column of bubbles. The rising
  // particles are parked on the outlet ring — the vertex shader carries them
  // up from there — and every sixth particle stands still as the tablet
  const a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    if (i % 6 === 0) {
      const [x, y, z] = ball(2.6, 0.6);
      a[i * 3] = x;
      a[i * 3 + 1] = OUTLET.y - 2.2 + y;
      a[i * 3 + 2] = z;
      continue;
    }
    const r = OUTLET.r * Math.pow(Math.random(), 0.75), ph = Math.random() * Math.PI * 2;
    a[i * 3] = r * Math.cos(ph);
    a[i * 3 + 1] = OUTLET.y;
    a[i * 3 + 2] = r * Math.sin(ph);
  }
  return a;
}

function whirl(n: number): Float32Array {
  // a whirlpool: spiral arms swept out across the water and drawn down into
  // a funnel at the centre
  const a = new Float32Array(n * 3);
  const IN = 4, OUT = 36, ARMS = 4, SWEEP = 9;
  for (let i = 0; i < n; i++) {
    const t = Math.pow(Math.random(), 0.75); // denser toward the throat
    const r = IN + (OUT - IN) * t;
    // every third particle is loose spray; the rest ride an arm, which stays
    // tight near the throat and frays into spray as it runs outward
    const arm = ((i % ARMS) * Math.PI * 2) / ARMS - SWEEP * (1 - t);
    const ang = i % 3 === 0 ? Math.random() * Math.PI * 2 : arm + g() * (0.16 + 0.9 * t * t);
    // the disk rides high enough to stay azure; only the throat falls into deep blue
    const depth = 4 - 15 * Math.exp(-(r - IN) * 0.07);
    const thick = Math.exp(-(r - IN) * 0.1);
    a[i * 3] = r * Math.cos(ang);
    a[i * 3 + 1] = depth + g() * (0.4 + thick * 2.6);
    a[i * 3 + 2] = r * Math.sin(ang);
  }
  return a;
}

// every 50 particles: 4 motes (oversized — and the knots of the globe's
// network), 22 on the wireframe, 18 on chords through the middle, 6 in the core
const MOTE = (i: number) => i % 50 < 4;

function globe(n: number): Float32Array {
  // the partner globe from the business card: a wireframe of meridians and
  // belts, its crossings knotted into nodes, chords threaded from node to
  // node, and a bright core at the centre of it all
  const a = new Float32Array(n * 3);
  const R = 12.5, MERIDIANS = 14, BELTS = 7;
  const onSphere = (th: number, ph: number): [number, number, number] =>
    [R * Math.sin(th) * Math.cos(ph), R * Math.cos(th), R * Math.sin(th) * Math.sin(ph)];
  const nodes: [number, number, number][] = [];
  for (const b of [1, 3, 5]) {
    for (let m = 0; m < MERIDIANS; m += 2) nodes.push(onSphere((Math.PI * (b + 0.5)) / BELTS, (m * 2 * Math.PI) / MERIDIANS));
  }
  const links: [number, number][] = [];
  nodes.forEach((p, i) => {
    const near = nodes
      .map((q, j) => [p.reduce((s, v, k) => s + (v - q[k]) ** 2, 0), j] as [number, number])
      .sort((x, y) => x[0] - y[0]);
    for (const [, j] of near.slice(1, 3)) {
      if (!links.some(([x, y]) => (x === j && y === i) || (x === i && y === j))) links.push([i, j]);
    }
  });
  for (let i = 0; i < n; i++) {
    const duty = i % 50;
    let x: number, y: number, z: number;
    if (duty < 4) {
      // a node: the motes bunch up at a crossing
      const p = nodes[i % nodes.length];
      [x, y, z] = [p[0] + g() * 0.5, p[1] + g() * 0.5, p[2] + g() * 0.5];
    } else if (duty < 26) {
      // the wireframe: half the beads on a meridian, half on a belt
      const [px, py, pz] = i % 2
        ? onSphere((Math.PI * (Math.floor(Math.random() * BELTS) + 0.5)) / BELTS, Math.random() * Math.PI * 2)
        : onSphere(Math.random() * Math.PI, (Math.PI * 2 * Math.floor(Math.random() * MERIDIANS)) / MERIDIANS);
      [x, y, z] = [px, py, pz];
    } else if (duty < 44) {
      // a chord through the middle of the globe
      const [from, to] = links[i % links.length];
      const p = nodes[from], q = nodes[to];
      const t = Math.random();
      x = p[0] + (q[0] - p[0]) * t + g() * 0.1;
      y = p[1] + (q[1] - p[1]) * t + g() * 0.1;
      z = p[2] + (q[2] - p[2]) * t + g() * 0.1;
    } else {
      [x, y, z] = ball(2.6, 0.45); // the core: kept sparse, so it glows instead of whiting out
    }
    a[i * 3] = x;
    a[i * 3 + 1] = y;
    a[i * 3 + 2] = z;
  }
  return a;
}

// ── camera path (one keyframe per formation) ───────────────────────────
const CAM: { pos: [number, number, number]; look: [number, number, number]; fov: number }[] = [
  { pos: [0, 0, 30],    look: [0, 0, 0],   fov: 50 }, // atom
  { pos: [0, -1.5, 27], look: [0, 0.5, 0], fov: 56 }, // drop — closing in
  { pos: [0, 2.2, 26],  look: [0, -1, 0],  fov: 55 }, // lake, down the water to the ridge
  { pos: [0, -1.5, 31], look: [0, -1, 0],  fov: 52 }, // plume, from the tablet up the column
  { pos: [0, 27, 11],   look: [0, -2, 0],  fov: 55 }, // whirl — the funnel mouth face-on
  { pos: [0, 7, 36],    look: [0, 0, 0],   fov: 48 }, // globe
];

// spin weight + speed per formation (the lake must not rotate)
const SPIN_W = [0.22, 0.35, 0, 0, 1, 1];
const SPIN_V = [0.05, 0.07, 0, 0, 0.26, 0.12];
// idle wobble amplitude per formation
const WOBBLE = [0.14, 0.2, 0.08, 0.16, 0.22, 0.1];
// each formation's own life, as a weight per formation: the nucleus's ripple
// and pointer field, the waves on the lake, the rise of the column
const RIPPLE = [1, 0, 0, 0, 0, 0];
const WAVE = [0, 0, 1, 0, 0, 0];
const FLOW = [0, 0, 0, 1, 0, 0];

const VERT = /* glsl */ `
attribute vec3 aPosB;
attribute vec4 aRand; // size, phase, tint, delay
attribute float aAux; // 1 = a bubble of the rising column
uniform float uMix, uTime, uSize, uWobA, uWobB, uSpin, uSpinW, uPtrAmp;
uniform float uRipA, uRipB, uWaveA, uWaveB, uFlowA, uFlowB;
uniform vec3 uPtr, uE0, uE1, uE2;
varying float vGrad, vTw, vCore, vGlow, vDim, vLife;

vec2 rot(vec2 p, float a){ float c=cos(a), s=sin(a); return vec2(c*p.x-s*p.y, s*p.x+c*p.y); }

void main(){
  // per-particle staggered morph — the cloud flows instead of crossfading
  float S = 0.55;
  float k = clamp((uMix * (1.0 + S) - aRand.w * S), 0.0, 1.0);
  k = k * k * (3.0 - 2.0 * k);
  vec3 p = mix(position, aPosB, k);

  // how much of formation A and of formation B this particle is right now:
  // each formation's own life weighs exactly that much
  float hereA = 1.0 - k, hereB = k;
  float rip = uRipA * hereA + uRipB * hereB;
  vGlow = 0.0;
  vDim = 1.0;
  vLife = 1.0;

  // the nucleus: slow waves travel across the shell and the cursor presses a
  // soft dent into the field; the electrons kindle the beads they run past
  if (rip > 0.001) {
    vec3 dir = normalize(p + 1e-4);
    float w1 = sin(dir.x * 4.0 + dir.y * 3.0 - uTime * 1.05);
    float w2 = sin(dir.y * 5.0 - dir.z * 4.0 + uTime * 0.8);
    float w3 = sin(dir.z * 3.5 + dir.x * 2.5 + uTime * 0.55);
    p += dir * (w1 * w2 * 0.5 + w3 * 0.3) * rip;
    vec3 away = p - uPtr;
    float push = exp(-dot(away, away) * 0.03) * uPtrAmp * rip;
    p += normalize(away + 1e-4) * push * 3.2;
    vGlow += push;
    vec3 e0 = p - uE0, e1 = p - uE1, e2 = p - uE2;
    vGlow += rip * 0.8 * (exp(-dot(e0, e0) * 0.03) + exp(-dot(e1, e1) * 0.03) + exp(-dot(e2, e2) * 0.03));
    // the copy sits over the middle of the nucleus, where its near and far
    // shells stack: let that window breathe
    vDim -= 0.4 * rip * exp(-dot(p.xy, p.xy) * 0.018);
  }

  // the lake: still water lies dark; two wave trains cross on it and only
  // their crests catch the light — most of all under the sun
  float wv = uWaveA * hereA + uWaveB * hereB;
  if (wv > 0.001) {
    float on = (1.0 - smoothstep(${f(WATER)}, ${f(WATER + 0.5)}, p.y)) * wv; // the water only, never the mountains
    float w = sin(p.x * 0.42 + p.z * 0.18 - uTime * 1.1) * sin(p.z * 0.55 + uTime * 0.7 - p.x * 0.1);
    float crest = 0.5 + 0.5 * w;
    p.y += w * 0.45 * on;
    vGlow += on * (crest * 0.35 + exp(-p.x * p.x * 0.06) * (1.0 - smoothstep(-2.0, 8.0, p.z)) * 0.4);
    vDim -= on * 0.45 * (1.0 - crest);
  }

  // the column: bubbles leave the outlet, open with the flare and spiral up;
  // one that reaches the top is reborn at the bottom
  float fl = aAux * (uFlowA * hereA + uFlowB * hereB);
  float grow = 1.0;
  if (fl > 0.001) {
    float u = fract(uTime * (0.09 + 0.06 * aRand.x) + aRand.y);
    float ang = atan(p.z, p.x) + u * 9.4;
    float rad = length(p.xz) * (${f(OUTLET.r)} + ${f(OUTLET.flare)} * pow(u, 1.3)) / ${f(OUTLET.r)};
    p = mix(p, vec3(rad * cos(ang), ${f(OUTLET.y)} + u * ${f(OUTLET.height)}, rad * sin(ang)), fl);
    vLife = mix(1.0, 0.55 * smoothstep(0.0, 0.07, u) * (1.0 - smoothstep(0.7, 1.0, u)), fl);
    grow = mix(1.0, 0.7 + 0.9 * u, fl);
  }

  float wob = mix(uWobA, uWobB, k);
  p += wob * vec3(
    sin(p.y * 0.35 + uTime * 0.55 + aRand.y * 6.2832),
    sin(p.z * 0.30 + uTime * 0.45 + aRand.z * 6.2832),
    sin(p.x * 0.32 + uTime * 0.65 + aRand.y * 3.1416)
  );

  p.xz = rot(p.xz, uSpin * uSpinW);

  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_PointSize = uSize * aRand.x * grow * (280.0 / -mv.z);

  // ice above/right, deep blue below/left — one law for every formation
  vGrad = clamp(0.44 + p.y * 0.04 + p.x * 0.014 + (aRand.z - 0.5) * 0.26, 0.0, 1.0);
  vTw = 0.7 + 0.3 * sin(uTime * (1.2 + aRand.z * 2.2) + aRand.y * 6.2832);
  vCore = aRand.z;
  gl_Position = projectionMatrix * mv;
}
`;

const FRAG = /* glsl */ `
precision mediump float;
uniform vec3 uDeep, uIce;
uniform float uBright;
varying float vGrad, vTw, vCore, vGlow, vDim, vLife;

void main(){
  float d = length(gl_PointCoord - 0.5);
  if (d > 0.5) discard;
  float a = smoothstep(0.5, 0.04, d);
  vec3 col = mix(uDeep, uIce, vGrad) * vDim;
  col += vec3(0.85, 0.95, 1.0) * pow(max(1.0 - d * 2.0, 0.0), 4.0) * (0.12 + 0.22 * vCore);
  col += (uIce + 0.6) * vGlow; // kindled particles flare white
  gl_FragColor = vec4(col * uBright * vTw, a * 0.8 * vLife);
}
`;

// an electron: a white-hot bead with a comet's tail behind it
const E_VERT = /* glsl */ `
attribute float aHead; // 1 at the head, fading down the tail
uniform float uSize;
varying float vHead;
void main(){
  vHead = aHead;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_PointSize = uSize * (0.2 + 0.8 * aHead * aHead) * (280.0 / -mv.z);
  gl_Position = projectionMatrix * mv;
}
`;
const E_FRAG = /* glsl */ `
precision mediump float;
uniform vec3 uIce;
uniform float uAlpha;
varying float vHead;
void main(){
  float d = length(gl_PointCoord - 0.5);
  if (d > 0.5) discard;
  float core = pow(max(1.0 - d * 2.0, 0.0), 3.0);
  float a = smoothstep(0.5, 0.0, d);
  gl_FragColor = vec4(mix(uIce, vec3(1.0), core) * (1.2 + core), a * vHead * vHead * uAlpha);
}
`;

// a bubble: a glass sphere, visible only at its rim and in the sky it reflects
const B_VERT = /* glsl */ `
attribute vec4 aBub; // size, phase, speed, sway
uniform float uTime;
varying float vA;
void main(){
  vec3 p = position;
  p.y = mod(p.y + 16.0 + uTime * aBub.z, 32.0) - 16.0; // rises, and wraps back to the bottom
  p.x += sin(uTime * 0.4 + aBub.y * 6.2832) * aBub.w;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_PointSize = aBub.x * (30.0 / -mv.z);
  vA = (1.0 - smoothstep(13.0, 16.0, p.y)) * smoothstep(-16.0, -13.0, p.y); // gone before it wraps
  gl_Position = projectionMatrix * mv;
}
`;
const B_FRAG = /* glsl */ `
precision mediump float;
uniform vec3 uTint;
uniform float uOpacity;
varying float vA;
void main(){
  vec2 q = gl_PointCoord * 2.0 - 1.0;
  float r2 = dot(q, q);
  if (r2 > 1.0) discard;
  vec3 n = vec3(q.x, -q.y, sqrt(1.0 - r2)); // the sphere's normal under this pixel
  float rim = pow(1.0 - n.z, 2.6);
  float spec = pow(max(dot(n, normalize(vec3(-0.45, 0.55, 0.7))), 0.0), 48.0);
  float counter = pow(max(dot(n, normalize(vec3(0.6, -0.5, 0.6))), 0.0), 24.0) * 0.25;
  gl_FragColor = vec4(uTint * (0.28 + 0.7 * rim) + (spec + counter) * 0.9, (rim * 0.55 + spec + counter + 0.07) * uOpacity * vA);
}
`;

export function NovaEngine() {
  const wrap = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = wrap.current!;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const mobile = window.innerWidth < 768;
    const N = mobile ? 32000 : 90000;

    const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: true, powerPreference: "high-performance" });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, mobile ? 1.8 : 2));
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 400);
    scene.add(camera); // the bubbles ride on it

    // formations — generated once, uploaded once
    const forms = [atom(N), drop(N), lake(N), plume(N), whirl(N), globe(N)];
    const attrs = forms.map((f) => new THREE.BufferAttribute(f, 3));

    const rand = new Float32Array(N * 4), aux = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      // mostly dust, a few bright motes — additive blending does the rest.
      // The motes are the globe's nodes, so they are picked by index
      rand[i * 4] = MOTE(i) ? 1.3 + Math.random() * 0.7 : 0.3 + Math.pow(Math.random(), 2.6) * 1.5;
      rand[i * 4 + 1] = Math.random();              // phase
      rand[i * 4 + 2] = Math.random();              // tint/core
      rand[i * 4 + 3] = Math.random();              // morph delay
      aux[i] = i % 6 === 0 ? 0 : 1;                 // a rising bubble of the column
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", attrs[0]);
    geo.setAttribute("aPosB", attrs[1]);
    geo.setAttribute("aRand", new THREE.BufferAttribute(rand, 4));
    geo.setAttribute("aAux", new THREE.BufferAttribute(aux, 1));

    const uniforms = {
      uMix: { value: 0 }, uTime: { value: 0 },
      uSize: { value: mobile ? 0.7 : 0.58 },
      uWobA: { value: WOBBLE[0] }, uWobB: { value: WOBBLE[1] },
      uSpin: { value: 0 }, uSpinW: { value: SPIN_W[0] },
      uRipA: { value: RIPPLE[0] }, uRipB: { value: RIPPLE[1] },
      uWaveA: { value: WAVE[0] }, uWaveB: { value: WAVE[1] },
      uFlowA: { value: FLOW[0] }, uFlowB: { value: FLOW[1] },
      uPtrAmp: { value: 0 },
      uPtr: { value: new THREE.Vector3(0, 0, 999) },
      uE0: { value: new THREE.Vector3() }, uE1: { value: new THREE.Vector3() }, uE2: { value: new THREE.Vector3() },
      uDeep: { value: new THREE.Color("#155cff") },
      uIce: { value: new THREE.Color("#7fe9ff") },
      uBright: { value: 1.0 },
    };

    const mat = new THREE.ShaderMaterial({
      uniforms, vertexShader: VERT, fragmentShader: FRAG,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    });
    const points = new THREE.Points(geo, mat);
    scene.add(points);

    // ── the electrons: one per orbit, each dragging a tail ──────────────
    const TRAIL = 10;
    const ePos = new Float32Array(ORBITS.length * TRAIL * 3);
    const eHead = new Float32Array(ORBITS.length * TRAIL);
    for (let j = 0; j < eHead.length; j++) eHead[j] = 1 - (j % TRAIL) / TRAIL;
    const eGeo = new THREE.BufferGeometry();
    eGeo.setAttribute("position", new THREE.BufferAttribute(ePos, 3));
    eGeo.setAttribute("aHead", new THREE.BufferAttribute(eHead, 1));
    const eUni = { uSize: { value: mobile ? 7 : 6 }, uIce: uniforms.uIce, uAlpha: { value: 0 } };
    const eMat = new THREE.ShaderMaterial({
      uniforms: eUni, vertexShader: E_VERT, fragmentShader: E_FRAG,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    });
    const electrons = new THREE.Points(eGeo, eMat);
    electrons.frustumCulled = false;
    scene.add(electrons);

    // ── the bubbles: the page is seen through hydrogen water. They drift up
    // in front of the lens, so they live in camera space and are never left
    // behind by the camera path ──────────────────────────────────────────
    const bN = mobile ? 110 : 220;
    const bPos = new Float32Array(bN * 3), bDat = new Float32Array(bN * 4);
    for (let i = 0; i < bN; i++) {
      bPos[i * 3] = (Math.random() * 2 - 1) * 18;
      bPos[i * 3 + 1] = (Math.random() * 2 - 1) * 16;
      bPos[i * 3 + 2] = -12 - Math.random() * 22;
      const s = 5 + Math.pow(Math.random(), 3) * 40; // many small, a few large
      bDat[i * 4] = s;
      bDat[i * 4 + 1] = Math.random();               // phase
      bDat[i * 4 + 2] = 0.5 + s / 45;                // speed: large bubbles rise faster
      bDat[i * 4 + 3] = 0.3 + Math.random() * 0.9;   // sway
    }
    const bGeo = new THREE.BufferGeometry();
    bGeo.setAttribute("position", new THREE.BufferAttribute(bPos, 3));
    bGeo.setAttribute("aBub", new THREE.BufferAttribute(bDat, 4));
    const bUni = { uTime: uniforms.uTime, uTint: { value: new THREE.Color("#7fd8ff") }, uOpacity: { value: mobile ? 0.9 : 0.75 } };
    const bMat = new THREE.ShaderMaterial({
      uniforms: bUni, vertexShader: B_VERT, fragmentShader: B_FRAG,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    });
    const bubbles = new THREE.Points(bGeo, bMat);
    bubbles.frustumCulled = false;
    camera.add(bubbles);

    // faint far starfield, fades in for the open-air chapters
    const starGeo = new THREE.BufferGeometry();
    const sN = 1400, sPos = new Float32Array(sN * 3);
    for (let i = 0; i < sN; i++) {
      const r = 150 + Math.random() * 90;
      const th = Math.acos(Math.random() * 2 - 1), ph = Math.random() * Math.PI * 2;
      sPos[i * 3] = r * Math.sin(th) * Math.cos(ph);
      sPos[i * 3 + 1] = r * Math.cos(th);
      sPos[i * 3 + 2] = r * Math.sin(th) * Math.sin(ph);
    }
    starGeo.setAttribute("position", new THREE.BufferAttribute(sPos, 3));
    const starMat = new THREE.PointsMaterial({
      size: 1.6, sizeAttenuation: false, transparent: true, opacity: 0,
      color: new THREE.Color("#9fc4ff"), depthWrite: false,
    });
    scene.add(new THREE.Points(starGeo, starMat));

    // ── scroll → progress (0..SEGMENTS) ─────────────────────────────────
    let target = 0, prog = 0, seg = -1;
    const triggers: ScrollTrigger[] = [];
    // Chapter i's copy must sit over its OWN formation, so each morph runs
    // across the chapter boundary instead of inside the chapter: it begins
    // while the section is still 30vh below the viewport and settles once
    // its top reaches the upper fifth — fully formed before the headline
    // finishes revealing, held for the whole read. Chapter 1 sweeps two
    // segments, passing through the drop (which owns no chapter) on the way
    // from atom to lake.
    const ease = (t: number) => t * t * (3 - 2 * t);
    document.querySelectorAll<HTMLElement>("[data-chapter]").forEach((el, i) => {
      if (i === 0) return; // the atom IS formation 0 — nothing to morph into
      triggers.push(ScrollTrigger.create({
        trigger: el, start: "top 130%", end: "top 20%",
        onUpdate: (self) => {
          const e = ease(self.progress);
          target = i === 1 ? e * 2 : i + e;
        },
      }));
    });

    const applySeg = (s: number) => {
      seg = s;
      geo.setAttribute("position", attrs[s]);
      geo.setAttribute("aPosB", attrs[Math.min(s + 1, SEGMENTS)]);
    };
    applySeg(0);

    // mouse drift + pointer field
    const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
    const ptrNdc = new THREE.Vector2(0, -2);
    const ptrWorld = new THREE.Vector3();
    const ray = new THREE.Raycaster();
    let ptrActive = false;
    const onMove = (e: PointerEvent) => {
      mouse.tx = (e.clientX / window.innerWidth - 0.5) * 2;
      mouse.ty = (e.clientY / window.innerHeight - 0.5) * 2;
      ptrNdc.set(mouse.tx, -mouse.ty);
      ptrActive = true;
    };
    const onLeave = () => { ptrActive = false; };
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerdown", onMove, { passive: true });
    document.documentElement.addEventListener("pointerleave", onLeave);

    const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
    const v = new THREE.Vector3(), lk = new THREE.Vector3();
    // a portrait screen is half as wide: the camera backs off by `fit` so the
    // formations still reach across it
    let fit = 1;
    // the camera rides the keyframes, with a breath of mouse drift
    const place = (e: number, s: number) => {
      const A = CAM[s], B = CAM[Math.min(s + 1, SEGMENTS)];
      lk.set(lerp(A.look[0], B.look[0], e), lerp(A.look[1], B.look[1], e), lerp(A.look[2], B.look[2], e));
      v.set(lerp(A.pos[0], B.pos[0], e), lerp(A.pos[1], B.pos[1], e), lerp(A.pos[2], B.pos[2], e))
        .sub(lk).multiplyScalar(fit).add(lk);
      v.x += mouse.x * 1.4;
      v.y -= mouse.y * 0.9;
      camera.position.copy(v);
      camera.fov = lerp(A.fov, B.fov, e);
      camera.updateProjectionMatrix();
      camera.lookAt(lk);
    };

    // the electrons run their orbits; the cloud kindles where they pass
    const eHeads = [uniforms.uE0, uniforms.uE1, uniforms.uE2];
    const runElectrons = (time: number) => {
      const spin = uniforms.uSpin.value * uniforms.uSpinW.value;
      const c = Math.cos(spin), s = Math.sin(spin);
      ORBITS.forEach((o, j) => {
        for (let m = 0; m < TRAIL; m++) {
          // the tail lags behind the head, whichever way the orbit is run
          const [x, y, z] = orbitPoint(o, time * o.w - m * 0.045 * Math.sign(o.w));
          const k = (j * TRAIL + m) * 3;
          ePos[k] = x * c - z * s;
          ePos[k + 1] = y;
          ePos[k + 2] = x * s + z * c;
          if (m === 0) eHeads[j].value.set(ePos[k], ePos[k + 1], ePos[k + 2]);
        }
      });
      eGeo.attributes.position.needsUpdate = true;
    };

    const resize = () => {
      const w = canvas.clientWidth, h = canvas.clientHeight;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      fit = camera.aspect < 1.15 ? Math.min(1.15 / camera.aspect, 1.7) : 1;
      camera.updateProjectionMatrix();
      bubbles.scale.x = Math.min(camera.aspect, 1.8); // keep the drift over the picture, not beside it
      if (reduced) { place(0, 0); renderer.render(scene, camera); } // no loop → resizing would blank the canvas
    };
    window.addEventListener("resize", resize);

    const timer = new THREE.Timer();
    let raf = 0;

    const frame = () => {
      raf = requestAnimationFrame(frame);
      timer.update();
      const dt = Math.min(timer.getDelta(), 0.05);
      uniforms.uTime.value += dt;

      // smooth the scroll signal — this is the glide
      prog += (target - prog) * (reduced ? 1 : Math.min(1, dt * 5.2));
      const s = Math.min(Math.floor(prog), SEGMENTS - 1);
      const t = prog - s;
      if (s !== seg) applySeg(s);
      uniforms.uMix.value = t;
      uniforms.uWobA.value = WOBBLE[s];
      uniforms.uWobB.value = WOBBLE[s + 1];
      uniforms.uSpinW.value = lerp(SPIN_W[s], SPIN_W[s + 1], t);
      uniforms.uSpin.value += dt * lerp(SPIN_V[s], SPIN_V[s + 1], t);
      uniforms.uRipA.value = RIPPLE[s];
      uniforms.uRipB.value = RIPPLE[s + 1];
      uniforms.uWaveA.value = WAVE[s];
      uniforms.uWaveB.value = WAVE[s + 1];
      uniforms.uFlowA.value = FLOW[s];
      uniforms.uFlowB.value = FLOW[s + 1];

      // the electrons belong to the atom alone
      eUni.uAlpha.value = lerp(eUni.uAlpha.value, s === 0 ? 1 - t : 0, dt * 4);
      runElectrons(uniforms.uTime.value);

      // cursor → a point on the nucleus's front shell
      if (RIPPLE[s] > 0.001 || RIPPLE[s + 1] > 0.001) {
        ray.setFromCamera(ptrNdc, camera);
        const o = ray.ray.origin, d2 = ray.ray.direction;
        const b = o.dot(d2), c = o.lengthSq() - NUCLEUS * NUCLEUS;
        const disc = b * b - c;
        const tHit = disc >= 0 ? -b - Math.sqrt(disc) : -b; // miss → closest approach
        ptrWorld.copy(d2).multiplyScalar(tHit).add(o);
        uniforms.uPtr.value.lerp(ptrWorld, Math.min(1, dt * 7));
        uniforms.uPtrAmp.value = lerp(uniforms.uPtrAmp.value, ptrActive ? 1 : 0, dt * 3);
      } else {
        uniforms.uPtrAmp.value = 0;
      }

      mouse.x += (mouse.tx - mouse.x) * dt * 2.5;
      mouse.y += (mouse.ty - mouse.y) * dt * 2.5;
      place(t * t * (3 - 2 * t), s);

      // stars appear once we leave the atom
      starMat.opacity = lerp(starMat.opacity, prog > 1.6 ? 0.65 : 0, dt * 2);

      renderer.render(scene, camera);
    };

    // the camera has to be placed on the first keyframe first: it starts at
    // the origin, i.e. inside the nucleus
    if (reduced) {
      // a single, still frame of the atom — no motion at all
      uniforms.uTime.value = 4;
      eUni.uAlpha.value = 1;
      runElectrons(4);
      resize();
    } else {
      resize();
      frame();
    }

    return () => {
      cancelAnimationFrame(raf);
      triggers.forEach((tr) => tr.kill());
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerdown", onMove);
      document.documentElement.removeEventListener("pointerleave", onLeave);
      window.removeEventListener("resize", resize);
      geo.dispose(); eGeo.dispose(); bGeo.dispose(); starGeo.dispose();
      mat.dispose(); eMat.dispose(); bMat.dispose(); starMat.dispose();
      renderer.dispose();
    };
  }, []);

  return (
    <canvas
      ref={wrap}
      aria-hidden
      className="fixed inset-0 h-full w-full"
      style={{ background: "radial-gradient(120% 100% at 50% 40%, #081a3c 0%, #030306 70%)" }}
    />
  );
}
