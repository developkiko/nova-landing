"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

/**
 * The NOVA particle universe.
 *
 * One cloud of particles, six shapes. Every formation is a Float32Array
 * of target positions; the vertex shader blends between the current
 * pair, and scroll only moves one uniform. Each particle carries its own
 * random delay, so a morph sweeps through the cloud like a liquid rather
 * than crossfading — that stagger is most of the "premium" feel.
 *
 * Formations: orb → pinch → helix → terrain → vortex → galaxy.
 * "pinch" is a transition-only shape (the orb cinching into an hourglass
 * as the camera dives through) and owns no DOM chapter.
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

// ── formation generators ───────────────────────────────────────────────
function orb(n: number): Float32Array {
  // dotted latitude rings, like a globe drawn in beads
  const a = new Float32Array(n * 3);
  const RINGS = 110, R = 11.5;
  for (let i = 0; i < n; i++) {
    const ring = i % RINGS;
    const th = (Math.PI * (ring + 0.5)) / RINGS;
    const ph = Math.random() * Math.PI * 2;
    const wr = 1 + 0.085 * fbm(Math.sin(th) * Math.cos(ph) * 1.9, Math.cos(th) * 1.9, Math.sin(th) * Math.sin(ph) * 1.9);
    const r = R * wr;
    a[i * 3] = r * Math.sin(th) * Math.cos(ph);
    a[i * 3 + 1] = r * Math.cos(th);
    a[i * 3 + 2] = r * Math.sin(th) * Math.sin(ph);
  }
  return a;
}

function pinch(n: number): Float32Array {
  // the orb cinched at the equator — an hourglass mid-collapse
  const a = new Float32Array(n * 3);
  const RINGS = 110, R = 12.5;
  for (let i = 0; i < n; i++) {
    const ring = i % RINGS;
    const th = (Math.PI * (ring + 0.5)) / RINGS;
    const ph = Math.random() * Math.PI * 2;
    const waist = 1 - 0.92 * Math.pow(Math.sin(th), 5);
    const r = R * waist * (1 + 0.05 * fbm(th * 3, ph, 0));
    a[i * 3] = r * Math.sin(th) * Math.cos(ph);
    a[i * 3 + 1] = R * 1.35 * Math.cos(th);
    a[i * 3 + 2] = r * Math.sin(th) * Math.sin(ph);
  }
  return a;
}

function helix(n: number): Float32Array {
  const a = new Float32Array(n * 3);
  const H = 34, TURNS = 2.6, R = 3.4;
  for (let i = 0; i < n; i++) {
    const u = Math.random();
    const kind = i % 10;
    const y = (u - 0.5) * H;
    const ang = u * TURNS * Math.PI * 2;
    if (kind < 4) {
      // strand A with glow scatter
      a[i * 3] = R * Math.cos(ang) + g() * 0.55;
      a[i * 3 + 1] = y + g() * 0.3;
      a[i * 3 + 2] = R * Math.sin(ang) + g() * 0.55;
    } else if (kind < 8) {
      // strand B
      a[i * 3] = R * Math.cos(ang + Math.PI) + g() * 0.55;
      a[i * 3 + 1] = y + g() * 0.3;
      a[i * 3 + 2] = R * Math.sin(ang + Math.PI) + g() * 0.55;
    } else {
      // rungs between the strands at discrete steps
      const step = Math.floor(u * 26) / 26 + 0.5 / 26;
      const sa = step * TURNS * Math.PI * 2;
      const t = Math.random() * 2 - 1;
      a[i * 3] = R * t * Math.cos(sa) + g() * 0.18;
      a[i * 3 + 1] = (step - 0.5) * H + g() * 0.18;
      a[i * 3 + 2] = R * t * Math.sin(sa) + g() * 0.18;
    }
  }
  return a;
}

function terrain(n: number): Float32Array {
  const a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const x = (Math.random() * 2 - 1) * 46;
    const z = (Math.random() * 2 - 1) * 30 - 4;
    const ridge = 1 - Math.abs(noise(x * 0.045, 0, z * 0.045)) * 1.9;
    const h = ridge * 5.5 + fbm(x * 0.11, 0, z * 0.11) * 1.6;
    a[i * 3] = x;
    a[i * 3 + 1] = h - 7.5;
    a[i * 3 + 2] = z;
  }
  return a;
}

function vortex(n: number): Float32Array {
  // accretion disk with a hollow core
  const a = new Float32Array(n * 3);
  const IN = 6.8, OUT = 36;
  for (let i = 0; i < n; i++) {
    const r = IN + (OUT - IN) * Math.pow(Math.random(), 1.7);
    const ang = Math.random() * Math.PI * 2 + r * 0.14; // slight spiral shear
    const thick = 0.9 * Math.exp(-(r - IN) * 0.09);
    a[i * 3] = r * Math.cos(ang);
    a[i * 3 + 1] = g() * (0.5 + thick * 2.6);
    a[i * 3 + 2] = r * Math.sin(ang);
  }
  return a;
}

function galaxy(n: number): Float32Array {
  const a = new Float32Array(n * 3);
  const ARMS = 3;
  for (let i = 0; i < n; i++) {
    if (i % 5 === 0) {
      // core bulge
      a[i * 3] = g() * 3.2;
      a[i * 3 + 1] = g() * 1.6;
      a[i * 3 + 2] = g() * 3.2;
      continue;
    }
    const t = Math.pow(Math.random(), 0.8);
    const arm = i % ARMS;
    const ang = t * 4.4 * Math.PI + (arm * Math.PI * 2) / ARMS + (g() * 0.26) / (t + 0.18);
    const r = 2.5 + 27 * t;
    a[i * 3] = r * Math.cos(ang);
    a[i * 3 + 1] = g() * (1.7 * (1 - t) + 0.22);
    a[i * 3 + 2] = r * Math.sin(ang);
  }
  return a;
}

// ── camera path (one keyframe per formation) ───────────────────────────
const CAM: { pos: [number, number, number]; look: [number, number, number]; fov: number }[] = [
  { pos: [0, 0, 30],    look: [0, 0, 0],  fov: 50 }, // orb
  { pos: [0, 1.5, 17],  look: [0, 0, 0],  fov: 60 }, // pinch — diving in
  { pos: [1, 0, 24],    look: [0, 0, 0],  fov: 50 }, // helix
  { pos: [0, 2.2, 26],  look: [0, -1, 0], fov: 55 }, // terrain horizon
  { pos: [0, 30, 10],   look: [0, 0, 0],  fov: 55 }, // vortex — the hole face-on
  { pos: [0, 22, 15],   look: [0, 0, 0],  fov: 50 }, // galaxy, tilted
];

// spin weight + speed per formation (terrain must not rotate)
const SPIN_W = [0.25, 0.5, 1, 0, 1, 1];
const SPIN_V = [0.05, 0.07, 0.1, 0, 0.28, 0.12];
// idle wobble amplitude per formation
const WOBBLE = [0.14, 0.2, 0.1, 0.08, 0.22, 0.12];
// surface ripple + pointer-field weight — the hero orb is alive and
// touchable; the effect fully unwinds before the helix forms
const RIPPLE = [1, 0.45, 0, 0, 0, 0];

const VERT = /* glsl */ `
attribute vec3 aPosB;
attribute vec4 aRand; // size, phase, tint, delay
uniform float uMix, uTime, uSize, uWobA, uWobB, uSpin, uSpinW, uRipW, uPtrAmp;
uniform vec3 uPtr;
varying float vGrad, vTw, vCore, vPush;

vec2 rot(vec2 p, float a){ float c=cos(a), s=sin(a); return vec2(c*p.x-s*p.y, s*p.x+c*p.y); }

void main(){
  // per-particle staggered morph — the cloud flows instead of crossfading
  float S = 0.55;
  float k = clamp((uMix * (1.0 + S) - aRand.w * S), 0.0, 1.0);
  k = k * k * (3.0 - 2.0 * k);
  vec3 p = mix(position, aPosB, k);

  float wob = mix(uWobA, uWobB, k);
  p += wob * vec3(
    sin(p.y * 0.35 + uTime * 0.55 + aRand.y * 6.2832),
    sin(p.z * 0.30 + uTime * 0.45 + aRand.z * 6.2832),
    sin(p.x * 0.32 + uTime * 0.65 + aRand.y * 3.1416)
  );

  // hero only: slow waves travel across the shell, and the cursor
  // presses a soft dent into the field
  vPush = 0.0;
  if (uRipW > 0.001) {
    vec3 dir = normalize(p + 1e-4);
    float w1 = sin(dir.x * 4.0 + dir.y * 3.0 - uTime * 1.05);
    float w2 = sin(dir.y * 5.0 - dir.z * 4.0 + uTime * 0.8);
    float w3 = sin(dir.z * 3.5 + dir.x * 2.5 + uTime * 0.55);
    p += dir * (w1 * w2 * 0.5 + w3 * 0.3) * uRipW;
    float pd = distance(p, uPtr);
    float push = exp(-pd * pd * 0.022) * uPtrAmp * uRipW;
    p += normalize(p - uPtr + 1e-4) * push * 3.2;
    vPush = push;
  }

  p.xz = rot(p.xz, uSpin * uSpinW);

  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_PointSize = uSize * aRand.x * (280.0 / -mv.z);

  // warm above/right, cool below/left — one law for every formation
  vGrad = clamp(0.5 + p.y * 0.055 + p.x * 0.016 + (aRand.z - 0.5) * 0.22, 0.0, 1.0);
  vTw = 0.7 + 0.3 * sin(uTime * (1.2 + aRand.z * 2.2) + aRand.y * 6.2832);
  vCore = aRand.z;
  gl_Position = projectionMatrix * mv;
}
`;

const FRAG = /* glsl */ `
precision mediump float;
uniform vec3 uWarm, uCool;
uniform float uBright;
varying float vGrad, vTw, vCore, vPush;

void main(){
  float d = length(gl_PointCoord - 0.5);
  if (d > 0.5) discard;
  float a = smoothstep(0.5, 0.04, d);
  vec3 col = mix(uCool, uWarm, vGrad);
  col += vec3(0.9, 0.85, 0.8) * pow(max(1.0 - d * 2.0, 0.0), 4.0) * (0.12 + 0.22 * vCore);
  col += (uWarm + uCool) * 0.5 * vPush * 0.9; // touched particles kindle
  gl_FragColor = vec4(col * uBright * vTw, a * 0.8);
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

    // formations — generated once, uploaded once
    const forms = [orb(N), pinch(N), helix(N), terrain(N), vortex(N), galaxy(N)];
    const attrs = forms.map((f) => new THREE.BufferAttribute(f, 3));

    const rand = new Float32Array(N * 4);
    for (let i = 0; i < N; i++) {
      // mostly dust, a few bright motes — additive blending does the rest
      rand[i * 4] = 0.3 + Math.pow(Math.random(), 2.6) * 1.5;
      rand[i * 4 + 1] = Math.random();              // phase
      rand[i * 4 + 2] = Math.random();              // tint/core
      rand[i * 4 + 3] = Math.random();              // morph delay
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", attrs[0]);
    geo.setAttribute("aPosB", attrs[1]);
    geo.setAttribute("aRand", new THREE.BufferAttribute(rand, 4));

    const uniforms = {
      uMix: { value: 0 }, uTime: { value: 0 },
      uSize: { value: mobile ? 0.62 : 0.58 },
      uWobA: { value: WOBBLE[0] }, uWobB: { value: WOBBLE[1] },
      uSpin: { value: 0 }, uSpinW: { value: SPIN_W[0] },
      uRipW: { value: RIPPLE[0] }, uPtrAmp: { value: 0 },
      uPtr: { value: new THREE.Vector3(0, 0, 999) },
      uWarm: { value: new THREE.Color("#ff5a3c") },
      uCool: { value: new THREE.Color("#3f6dff") },
      uBright: { value: 1.0 },
    };

    const mat = new THREE.ShaderMaterial({
      uniforms, vertexShader: VERT, fragmentShader: FRAG,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    });
    const points = new THREE.Points(geo, mat);
    scene.add(points);

    // faint far starfield, fades in for the space chapters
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
      color: new THREE.Color("#cfd6ff"), depthWrite: false,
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
    // segments, passing through the hourglass pinch (which owns no
    // chapter) on the way from orb to helix.
    const ease = (t: number) => t * t * (3 - 2 * t);
    document.querySelectorAll<HTMLElement>("[data-chapter]").forEach((el, i) => {
      if (i === 0) return; // the orb IS formation 0 — nothing to morph into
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

    const resize = () => {
      const w = canvas.clientWidth, h = canvas.clientHeight;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      if (reduced) renderer.render(scene, camera); // no loop → resizing would blank the canvas
    };
    resize();
    window.addEventListener("resize", resize);

    const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
    const v = new THREE.Vector3(), lk = new THREE.Vector3();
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
      uniforms.uRipW.value = lerp(RIPPLE[s], RIPPLE[s + 1], t);

      // cursor → a point on the orb's front shell (ray ∩ sphere, R=11.5)
      if (uniforms.uRipW.value > 0.001) {
        const R = 11.5;
        ray.setFromCamera(ptrNdc, camera);
        const o = ray.ray.origin, d2 = ray.ray.direction;
        const b = o.dot(d2), c = o.lengthSq() - R * R;
        const disc = b * b - c;
        const tHit = disc >= 0 ? -b - Math.sqrt(disc) : -b; // miss → closest approach
        ptrWorld.copy(d2).multiplyScalar(tHit).add(o);
        uniforms.uPtr.value.lerp(ptrWorld, Math.min(1, dt * 7));
        uniforms.uPtrAmp.value = lerp(uniforms.uPtrAmp.value, ptrActive ? 1 : 0, dt * 3);
      } else {
        uniforms.uPtrAmp.value = 0;
      }

      // camera along the keyframes, with a breath of mouse drift
      mouse.x += (mouse.tx - mouse.x) * dt * 2.5;
      mouse.y += (mouse.ty - mouse.y) * dt * 2.5;
      const e = t * t * (3 - 2 * t);
      const A = CAM[s], B = CAM[Math.min(s + 1, SEGMENTS)];
      v.set(
        lerp(A.pos[0], B.pos[0], e) + mouse.x * 1.4,
        lerp(A.pos[1], B.pos[1], e) - mouse.y * 0.9,
        lerp(A.pos[2], B.pos[2], e),
      );
      lk.set(lerp(A.look[0], B.look[0], e), lerp(A.look[1], B.look[1], e), lerp(A.look[2], B.look[2], e));
      camera.position.copy(v);
      camera.fov = lerp(A.fov, B.fov, e);
      camera.updateProjectionMatrix();
      camera.lookAt(lk);

      // stars appear once we leave the orb
      starMat.opacity = lerp(starMat.opacity, prog > 1.6 ? 0.65 : 0, dt * 2);

      renderer.render(scene, camera);
    };

    if (reduced) {
      // a single, still frame of the orb — no motion at all. The camera has
      // to be placed on the first keyframe first: it starts at the origin,
      // i.e. inside the sphere.
      camera.position.set(...CAM[0].pos);
      camera.lookAt(...CAM[0].look);
      uniforms.uTime.value = 4;
      resize();
    } else {
      frame();
    }

    return () => {
      cancelAnimationFrame(raf);
      triggers.forEach((tr) => tr.kill());
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerdown", onMove);
      document.documentElement.removeEventListener("pointerleave", onLeave);
      window.removeEventListener("resize", resize);
      geo.dispose(); starGeo.dispose(); mat.dispose(); starMat.dispose();
      renderer.dispose();
    };
  }, []);

  return (
    <canvas
      ref={wrap}
      aria-hidden
      className="fixed inset-0 h-full w-full"
      style={{ background: "radial-gradient(120% 100% at 50% 40%, #0a0a10 0%, #030306 70%)" }}
    />
  );
}
