// The napkin as real paper: a fine mesh that creases into a ball, gets tossed, and opens again.
// Next: the sheet is crumpled and thrown away, a fresh one drops in. Back: the thrown ball comes back and opens.
import * as THREE from "three";
import { gsap } from "gsap";
import { shoot } from "./paperShot.ts";

const COLS = 72, ROWS = 56;
const vertex = `varying vec2 vUv; varying vec3 vPos; varying float vFold; attribute float fold;
void main() { vUv = uv; vFold = fold; vec4 p = modelViewMatrix * vec4(position, 1.0); vPos = p.xyz; gl_Position = projectionMatrix * p; }`;
// A flat sheet facing the camera gets exactly its own colours, so nothing changes when the page takes over again.
const fragment = `uniform sampler2D map; uniform float crease; varying vec2 vUv; varying vec3 vPos; varying float vFold;
void main() {
  vec3 n = normalize(cross(dFdx(vPos), dFdy(vPos)));
  if (n.z < 0.0) n = -n;
  vec3 light = normalize(vec3(-0.42, 0.58, 0.7));
  float shade = clamp(1.0 + (dot(n, light) - light.z) * 0.9, 0.5, 1.1);
  float hollow = 1.0 - crease * 0.2 * max(0.0, -vFold);
  vec3 color = gl_FrontFacing ? texture2D(map, vUv).rgb : vec3(0.93, 0.91, 0.83);
  gl_FragColor = vec4(color * shade * hollow, 1.0);
}`;

const random = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
/** Creases: straight fold lines across the sheet. The height is continuous, so each one is a clean ridge or valley. */
function creases(seed: number) {
  const r = random(seed);
  const lines = Array.from({ length: 11 }, (_, i) => {
    const a = r() * Math.PI, x = r(), y = r();
    return [Math.cos(a), Math.sin(a), x * Math.cos(a) + y * Math.sin(a), (i % 2 ? 1 : -1) * (.6 + r())];
  });
  return (u: number, v: number) => {
    let h = 0;
    // a V along each line, levelling off a little way from it
    for (const [cos, sin, at, depth] of lines) h += depth * (Math.min(.2, Math.abs(u * cos + v * sin - at)) - .11);
    return Math.max(-1, Math.min(1, h * 4));
  };
}

type Pose = { c: number; k: number; x: number; y: number; turn: number; spin: number };
type Sheet = { pose: Pose; draw(): void; scene: THREE.Scene; free(): void };

export function createFold(host: HTMLElement) {
  const canvas = document.createElement("canvas");
  canvas.className = "fold-canvas";
  canvas.setAttribute("aria-hidden", "true");
  // Ask quietly first: three.js writes errors to the console before it gives up.
  const context = canvas.getContext("webgl2", { alpha: true, antialias: true });
  if (!context) throw new Error("no WebGL");
  const renderer = new THREE.WebGLRenderer({ canvas, context, alpha: true, antialias: true });
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  renderer.autoClear = false;
  host.appendChild(canvas);
  const camera = new THREE.PerspectiveCamera(30, 1, 10, 20000);
  let sheets: Sheet[] = [], timeline: gsap.core.Timeline | undefined, hidden: HTMLElement | undefined, done: (() => void) | undefined;
  let width = 0, height = 0, seed = 11;

  const shade = (() => {
    const c = document.createElement("canvas");
    c.width = c.height = 256;
    const g = c.getContext("2d")!;
    g.shadowColor = "rgba(0,0,0,.75)"; g.shadowBlur = 40; g.shadowOffsetX = 600; g.fillRect(-552, 48, 160, 160);
    return new THREE.CanvasTexture(c);
  })();

  function make(el: HTMLElement, start: Partial<Pose>): Sheet {
    const box = el.getBoundingClientRect(), w = box.width, h = box.height;
    const scale = Math.min(devicePixelRatio || 1, 2);
    const map = new THREE.CanvasTexture(shoot(el, scale));
    map.colorSpace = THREE.NoColorSpace; map.generateMipmaps = false; map.minFilter = THREE.LinearFilter;
    const geometry = new THREE.PlaneGeometry(w, h, COLS, ROWS);
    const count = geometry.attributes.position.count;
    // uneven triangles, so a fold never follows the grid in stair-steps
    const jitter = random(seed += 13), uv = geometry.attributes.uv, position = geometry.attributes.position;
    for (let i = 0; i < count; i++) {
      const u = uv.getX(i), v = uv.getY(i);
      const du = u > 0 && u < 1 ? (jitter() - .5) * .6 / COLS : 0, dv = v > 0 && v < 1 ? (jitter() - .5) * .6 / ROWS : 0;
      uv.setXY(i, u + du, v + dv); position.setXY(i, position.getX(i) + du * w, position.getY(i) + dv * h);
    }
    const flat = new Float32Array(position.array);
    const ball = new Float32Array(count * 3), fold = new Float32Array(count);
    const bumps = creases(seed += 97), lumps = creases(seed += 31), R = Math.min(w, h) * .19;
    for (let i = 0; i < count; i++) {
      const u = uv.getX(i), v = uv.getY(i);
      fold[i] = bumps(u, v);
      const lump = lumps(u, v), a = (u - .5) * Math.PI * 1.75 + lump * .5, b = (v - .5) * Math.PI * .92 + fold[i] * .35, rad = R * (1 + .42 * lump);
      ball.set([rad * Math.cos(b) * Math.sin(a), rad * Math.sin(b), rad * Math.cos(b) * Math.cos(a) * .9 + R * fold[i] * .3], i * 3);
    }
    geometry.setAttribute("fold", new THREE.BufferAttribute(fold, 1));
    const material = new THREE.ShaderMaterial({ vertexShader: vertex, fragmentShader: fragment, uniforms: { map: { value: map }, crease: { value: 0 } }, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.frustumCulled = false;
    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: shade, transparent: true, depthWrite: false }));
    shadow.renderOrder = -1;
    const scene = new THREE.Scene();
    scene.add(shadow, mesh);
    const pose: Pose = { c: 0, k: 0, x: 0, y: 0, turn: 0, spin: 0, ...start };
    const cx = box.left + w / 2 - width / 2, cy = height / 2 - (box.top + h / 2);
    const draw = () => {
      const { c, k, x, y, turn, spin } = pose;
      const gather = Math.min(1, Math.max(0, c)), e = gather * gather * (3 - 2 * gather);
      const crease = Math.min(1, Math.max(k, 4 * gather * (1 - gather)));
      const amp = Math.min(w, h) * .055 * crease;
      const at = geometry.attributes.position.array as Float32Array;
      for (let i = 0; i < count; i++) {
        const j = i * 3, fx = flat[j], fy = flat[j + 1], f = fold[i];
        // the corners give way first, the middle follows
        const edge = Math.max(Math.abs(fx) / w, Math.abs(fy) / h) * 2;
        const m = Math.min(1, Math.max(0, e * (1.55 - .55 * (1 - edge) * (1 - e))));
        at[j] = fx + (ball[j] - fx) * m + f * amp * .25;
        at[j + 1] = fy + (ball[j + 1] - fy) * m - f * amp * .2;
        at[j + 2] = ball[j + 2] * m + f * amp * (1 - e * .6);
      }
      geometry.attributes.position.needsUpdate = true;
      material.uniforms.crease.value = crease;
      mesh.position.set(cx + x, cy + y, 0);
      mesh.rotation.set(spin * .9 * e, spin * 1.3 * e, turn);
      const sw = w + (R * 2.6 - w) * e, sh = h + (R * 2.6 - h) * e;
      shadow.scale.set(sw * 1.6, sh * 1.6, 1);
      shadow.position.set(cx + x + 10 + 30 * e, cy + y - 24 - 50 * e, -R * 2);
      shadow.rotation.z = turn;
      shadow.material.opacity = 1 - .7 * e; // a ball throws a much lighter shadow than a sheet covers
    };
    return { pose, draw, scene, free() { geometry.dispose(); material.dispose(); map.dispose(); shadow.geometry.dispose(); shadow.material.dispose(); } };
  }

  function render() {
    renderer.clear();
    for (const s of sheets) { s.draw(); renderer.clearDepth(); renderer.render(s.scene, camera); }
  }
  function fit() {
    width = canvas.clientWidth || innerWidth; height = canvas.clientHeight || innerHeight;
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.position.z = height / 2 / Math.tan(Math.PI / 12);
    camera.updateProjectionMatrix();
  }
  /** Ends whatever is moving: the page shows again and nothing is left behind. */
  function stop() {
    timeline?.kill(); timeline = undefined;
    sheets.forEach(s => s.free()); sheets = [];
    renderer.clear();
    if (hidden) { hidden.style.opacity = ""; delete hidden.dataset.folding; hidden = undefined; }
    const d = done; done = undefined; d?.();
  }
  function play(el: HTMLElement, build: (tl: gsap.core.Timeline) => void) {
    hidden = el; el.style.opacity = "0"; el.dataset.folding = "";
    return new Promise<void>(resolve => {
      done = resolve;
      timeline = gsap.timeline({ onUpdate: render, onComplete: stop });
      build(timeline);
      timeline.timeScale(1.18); // about three quarters of a second for a turn
      render();
    });
  }

  return {
    busy: () => !!timeline,
    stop,
    /** `change` must put the next napkin's words on the page at once. */
    turn(direction: 1 | -1, el: HTMLElement, change: () => void) {
      stop(); fit();
      const old = make(el, {});
      change();
      if (direction > 0) {
        const next = make(el, { c: .6, k: 1, x: width * .8, y: height * .85, turn: -.28, spin: .5 });
        sheets = [next, old];
        return play(el, tl => tl
          .to(old.pose, { c: 1, turn: .2, duration: .3, ease: "power2.in" }, 0)
          .to(old.pose, { x: -width * .62, duration: .3, ease: "power1.in" }, .27)
          .to(old.pose, { y: -height * .8, duration: .3, ease: "back.in(2.2)" }, .27)
          .to(old.pose, { spin: 3.4, turn: 1.4, duration: .3, ease: "none" }, .27)
          .to(next.pose, { x: 0, y: 0, turn: 0, duration: .34, ease: "power3.out" }, .3)
          .to(next.pose, { c: 0, spin: 0, duration: .36, ease: "power2.out" }, .38)
          .to(next.pose, { k: 0, duration: .3, ease: "power1.in" }, .56));
      }
      const back = make(el, { c: 1, k: 1, x: -width * .6, y: -height * .7, turn: 1.3, spin: 3 });
      sheets = [old, back];
      return play(el, tl => tl
        .to(back.pose, { x: 0, duration: .3, ease: "power2.out" }, 0)
        .to(back.pose, { y: 0, duration: .34, ease: "back.out(1.4)" }, 0)
        .to(back.pose, { turn: 0, spin: 0, duration: .32, ease: "power2.out" }, 0)
        .to(back.pose, { c: 0, duration: .34, ease: "power2.out" }, .22)
        .to(old.pose, { y: -10, k: .35, duration: .12, yoyo: true, repeat: 1 }, .22)
        .to(back.pose, { k: 0, duration: .26, ease: "power1.in" }, .36));
    },
    /** A napkin opening from a ball: the first one, or the latest one after quick clicks. */
    arrive(el: HTMLElement, quick = false) {
      stop(); fit();
      const next = make(el, { c: quick ? .5 : .92, k: 1, x: 0, y: quick ? 30 : 90, turn: quick ? -.08 : -.3, spin: quick ? .3 : 1 });
      sheets = [next];
      const t = quick ? .26 : .46;
      return play(el, tl => tl
        .to(next.pose, { y: 0, turn: 0, spin: 0, duration: t * .8, ease: "power3.out" }, 0)
        .to(next.pose, { c: 0, duration: t, ease: "power2.out" }, 0)
        .to(next.pose, { k: 0, duration: t * .6, ease: "power1.in" }, t * .7));
    },
    toss(el: HTMLElement) {
      stop(); fit();
      const old = make(el, {});
      sheets = [old];
      return play(el, tl => tl
        .to(old.pose, { c: 1, turn: .2, duration: .24, ease: "power2.in" }, 0)
        .to(old.pose, { x: -width * .6, y: -height * .75, spin: 3, turn: 1.3, duration: .22, ease: "power2.in" }, .2));
    },
    dispose() { done = undefined; stop(); shade.dispose(); renderer.dispose(); renderer.forceContextLoss(); canvas.remove(); },
  };
}
export type Fold = ReturnType<typeof createFold>;
