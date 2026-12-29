import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import type { View } from "../lab/state.ts";
import { net } from "../model/runtime.ts";
import { scene } from "./scene.ts";
import homeLoss from "../llm/land.json";
import { blocks, C, E, labels, N, threads, update, W } from "./sim.ts";

export const BACKGROUND = "#0b0b0a";
const SEG = 20, IVORY = new THREE.Color("#f1ede2"), GRAY = new THREE.Color("#6d6860"), CYAN = new THREE.Color("#58dff2"), REST = new THREE.Color("#24221f");
/** Integrated graphics start at a lower resolution. Measured on an Intel UHD laptop. */
const tier = (gl: THREE.WebGLRenderer) => {
  const g = gl.getContext(), x = g.getExtension("WEBGL_debug_renderer_info"), name = x ? String(g.getParameter(x.UNMASKED_RENDERER_WEBGL)) : "";
  return /Intel|UHD|Iris|Mali|PowerVR|Adreno|SwiftShader|llvmpipe/i.test(name) && !/Arc/i.test(name) ? 1.15 : 1.75;
};
/** Where the camera stands for each view: azimuth, elevation, half-width, half-height and the height it looks at. */
const views: Record<View | "home", { az: number; el: number; w: number; h: number; y: number }> = {
  home: { az: .12, el: .5, w: 3.35, h: 2.95, y: -.1 }, transformer: { az: 0, el: .52, w: 3.85, h: 3.3, y: -.5 }, train: { az: 0, el: .52, w: 3.85, h: 3.3, y: -.5 },
  convolution: { az: -.62, el: .24, w: 3.9, h: 2.85, y: -.35 }, diffusion: { az: -.36, el: .2, w: 4.1, h: 3.1, y: -.05 }, regression: { az: .5, el: .4, w: 3.9, h: 3.15, y: -.62 },
};
const smooth = (t: number) => t * t * (3 - 2 * t);

/** Three soft lamps for the blocks to reflect, computed in the shader. A reflection texture looks the same, but
    preparing one makes the page wait for the graphics driver: about 300 ms on a slow phone. */
const lamps: [color: string, power: number, from: [number, number, number], solidAngle: number][] = [["#fff8ea", 7, [-3, 6, 4], .25], ["#dfe6ee", 6, [6, 1, -5], .34], ["#b9b9b5", 1.6, [-7, 0, -3], .31]];
const vec = (v: number[]) => `vec3(${v.map(n => n.toFixed(4)).join(",")})`;
const reflections = lamps.map(([color, power, from, sr]) => {
  const half = Math.sqrt(sr / Math.PI), light = vec(new THREE.Color(color).multiplyScalar(power).toArray()), to = vec(new THREE.Vector3(...from).normalize().toArray());
  return `radiance += ${light} * smoothstep(${Math.cos(half + .16).toFixed(4)}, ${Math.cos(Math.max(0, half - .12)).toFixed(4)}, dot(mirror, ${to})); iblIrradiance += ${light} * ${sr.toFixed(2)} * max(0., dot(facing, ${to}));`;
}).join("\n");

function Machine({ onSlow, onLit, onReady }: { onSlow(): void; onLit(): void; onReady(): void }) {
  const mesh = useRef<THREE.InstancedMesh>(null!), { camera, size, invalidate, gl, scene: world, setDpr, frameloop } = useThree();
  const s = useRef({ now: new Float32Array(N * C), from: new Float32Array(N * C), tnow: new Float32Array(E * W), tfrom: new Float32Array(E * W), m: 1, first: true, key: "", time: 0, awake: 0,
    az: 0, el: 0, dist: 0, y: 0, x: 0, focus: 0, px: 0, py: 0, n: 0, spent: 0, dpr: 0, frames: 0, span: 0, v: new THREE.Vector3(), c: new THREE.Color() }).current;

  const body = useMemo(() => {
    const m = new THREE.MeshStandardMaterial({ roughness: .34, metalness: .08 }), sky = vec(new THREE.Color("#12110f").toArray());
    m.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace("#include <lights_fragment_maps>", `#include <lights_fragment_maps>
      { vec3 mirror = inverseTransformDirection(reflect(-geometryViewDir, geometryNormal), viewMatrix), facing = inverseTransformDirection(geometryNormal, viewMatrix);
        radiance += ${sky}; iblIrradiance += ${sky} * PI;\n${reflections}\nradiance *= .9; iblIrradiance *= .9; }`); };
    return m;
  }, []);
  const wire = useMemo(() => {
    const g = new THREE.InstancedBufferGeometry(), v: number[] = [], ix: number[] = [];
    for (let i = 0; i <= SEG; i++) v.push(i / SEG, -1, 0, i / SEG, 1, 0);
    for (let i = 0; i < SEG; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    g.setAttribute("position", new THREE.Float32BufferAttribute(v, 3)); g.setIndex(ix);
    const buf = new THREE.InstancedInterleavedBuffer(new Float32Array(E * W), W).setUsage(THREE.DynamicDrawUsage);
    (["a", "m", "b", "w"] as const).forEach((n, i) => g.setAttribute(n, new THREE.InterleavedBufferAttribute(buf, 3, i * 3)));
    g.instanceCount = E;
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      uniforms: { uRes: { value: new THREE.Vector2(1, 1) }, uLine: { value: new THREE.Color("#a49e91") }, uMain: { value: IVORY }, uMark: { value: CYAN } },
      vertexShader: `attribute vec3 a,m,b,w; uniform vec2 uRes; varying vec3 vw; varying float side;
        vec3 q(float t){ vec3 c = 2.*m - .5*(a+b); return mix(mix(a,c,t), mix(c,b,t), t); }
        void main(){ vw = w; side = position.y; float t = position.x;
          vec4 p = projectionMatrix * modelViewMatrix * vec4(q(t),1.), n = projectionMatrix * modelViewMatrix * vec4(q(t+.02),1.);
          vec2 d = (n.xy/n.w - p.xy/p.w)*uRes; d = length(d) > 1e-5 ? normalize(d) : vec2(1.,0.);
          float px = (w.y > .5 ? 3.4 : .9 + w.x*1.9 + w.z*1.1) * step(.001, w.x);
          p.xy += vec2(-d.y,d.x) * position.y * px / uRes * p.w; gl_Position = p; }`,
      fragmentShader: `uniform vec3 uLine,uMain,uMark; varying vec3 vw; varying float side;
        void main(){ float edge = 1. - smoothstep(.45, 1., abs(side)); vec3 c = mix(mix(uLine, uMain, vw.y), uMark, clamp(vw.z*1.3, 0., 1.));
          gl_FragColor = vec4(c * edge * (vw.y > .5 ? .95 : .05 + vw.x*vw.x*.62 + vw.z*vw.x*.3), 1.); }`,
    });
    const line = new THREE.Mesh(g, mat); line.frustumCulled = false; line.renderOrder = 2;
    return { line, buf, mat };
  }, []);

  // The ground: the model's own training loss around its trained weights, on a log scale, with contour lines.
  const floor = useMemo(() => {
    const R = 112, size = 17, g = new THREE.PlaneGeometry(size, size, R, R).rotateX(-Math.PI / 2), p = g.attributes.position, land = scene.mode === "home" ? homeLoss : net.land;
    const logs = land.map(r => r.map(Math.log)), lo = Math.min(...logs.flat()), hi = Math.max(...logs.flat()), n = R + 1, half = new Float32Array(32 * n);
    const w4 = (t: number) => [(1 - t) ** 3 / 6, (3 * t ** 3 - 6 * t * t + 4) / 6, (-3 * t ** 3 + 3 * t * t + 3 * t + 1) / 6, t ** 3 / 6];
    // Cubic B-spline through the 32 x 32 losses, along the rows and then along the columns.
    const knots = Array.from({ length: n }, (_, i) => { const u = i / R * 31, c = Math.floor(u); return { w: w4(u - c), at: [-1, 0, 1, 2].map(k => Math.min(31, Math.max(0, c + k))) }; });
    knots.forEach((q, i) => { for (let r = 0; r < 32; r++) { let h = 0; for (let k = 0; k < 4; k++) h += q.w[k] * logs[r][q.at[k]]; half[r * n + i] = h; } });
    knots.forEach((q, j) => { for (let i = 0; i < n; i++) { let h = 0; for (let k = 0; k < 4; k++) h += q.w[k] * half[q.at[k] * n + i]; p.setY(j * n + i, (h - lo) / (hi - lo) * 3); } });
    g.computeVertexNormals();
    const m = new THREE.MeshLambertMaterial({ color: "#141311", emissive: "#0a0a09", transparent: true }), u = { uFlat: { value: 0 } };
    m.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, u);
      sh.vertexShader = "uniform float uFlat; varying vec3 vL;\n" + sh.vertexShader.replace("#include <begin_vertex>", "vec3 transformed = position; transformed.y *= 1.-uFlat; transformed.y += uFlat*.75; vL = transformed;");
      sh.fragmentShader = "uniform float uFlat; varying vec3 vL;\n" + sh.fragmentShader.replace("#include <emissivemap_fragment>", `
        float h = vL.y*7.; float l = abs(fract(h-.5)-.5)/fwidth(h); float major = step(abs(fract(h/5.+.5)-.5), .11);
        totalEmissiveRadiance += vec3(.47,.45,.41) * (1.-min(l,1.)) * (1.-uFlat) * mix(.22,.62,major);`)
        .replace("#include <opaque_fragment>", `diffuseColor.a = 1. - smoothstep(2.8, 7.2, length(vL.xz));\n#include <opaque_fragment>`);
    };
    return { g, m, u };
  }, []);

  useEffect(() => {
    // The driver builds the shaders on its own thread. Nothing is drawn, and the page isn't held up, until they're ready.
    let gone = false;
    const step = setTimeout(() => gl.compileAsync(world, camera).then(() => { if (!gone) onReady(); }));
    s.dpr = gl.getPixelRatio();
    scene.wake = (ms = 1400) => { s.awake = Math.max(s.awake, performance.now() + (scene.still ? 0 : ms)); invalidate(); };
    const seen = () => { if (!document.hidden) scene.wake(200); };
    document.addEventListener("visibilitychange", seen);
    return () => { gone = true; clearTimeout(step); document.removeEventListener("visibilitychange", seen); scene.wake = () => {}; body.dispose(); floor.g.dispose(); floor.m.dispose(); wire.line.geometry.dispose(); wire.mat.dispose(); };
  }, [gl, world, camera, invalidate, body, floor, wire, s]);
  useEffect(() => { if (frameloop === "demand") scene.wake(2400); }, [frameloop]);

  useFrame((_, raw) => {
    const { still, mode, lab } = scene, self = mode === "home" && !scene.paused && !still, dt = Math.min(raw, .05), ease = (k: number) => still || s.first ? 1 : 1 - Math.exp(-dt * k);
    if (mode === "home" && !scene.reader) return;
    // Too slow to be useful (under 7 frames a second): the still picture is the better page.
    if (!still && s.n < 16 && raw < 2) { s.n++; if (s.n > 4) s.spent += raw; if (s.spent > 1.8) { s.n = 99; onSlow(); return; } }
    // Otherwise trade sharpness for speed, never the other way round.
    if (!still && s.n >= 16 && raw < .2) { s.span += raw; if (++s.frames === 40) { const t = s.span / 40, top = Math.min(devicePixelRatio, tier(gl)); s.frames = s.span = 0; const d = t > .024 ? Math.max(.7, s.dpr * .85) : t < .0125 ? Math.min(top, s.dpr * 1.1) : s.dpr; if (Math.abs(d - s.dpr) > .03) { s.dpr = d; setDpr(d); } } }

    if (self) s.time += dt;
    s.focus += (scene.focus - s.focus) * ease(2.6); s.px += (scene.px - s.px) * ease(4); s.py += (scene.py - s.py) * ease(4);
    const key = mode + lab.view;
    if (key !== s.key) { s.from.set(s.now); s.tfrom.set(s.tnow); s.m = s.first || still ? 1 : 0; s.key = key; scene.wake(1600); }
    update(mode, lab, s.focus, ease(7), scene.yours);
    s.m = Math.min(1, s.m + dt / 1.05);

    const im = mesh.current, mat = im.instanceMatrix.array as Float32Array, col = im.instanceColor!.array as Float32Array, moving = s.m < 1, n = s.now, c = s.c;
    for (let i = 0; i < N; i++) {
      const o = i * C, q = i * 16, t = moving ? smooth(Math.min(1, Math.max(0, s.m * 1.4 - (i * .618034 % 1) * .4))) : 1;
      for (let k = 0; k < C; k++) n[o + k] = t === 1 ? blocks[o + k] : s.from[o + k] + (blocks[o + k] - s.from[o + k]) * t;
      const cos = Math.cos(n[o + 6]), sin = Math.sin(n[o + 6]);
      mat[q] = cos * n[o + 3]; mat[q + 1] = 0; mat[q + 2] = -sin * n[o + 3]; mat[q + 3] = 0; mat[q + 4] = 0; mat[q + 5] = n[o + 4]; mat[q + 6] = 0; mat[q + 7] = 0;
      mat[q + 8] = sin * n[o + 5]; mat[q + 9] = 0; mat[q + 10] = cos * n[o + 5]; mat[q + 11] = 0; mat[q + 12] = n[o]; mat[q + 13] = n[o + 1]; mat[q + 14] = n[o + 2]; mat[q + 15] = 1;
      const v = n[o + 7], a = Math.min(1, Math.abs(v));
      c.copy(REST).lerp(v >= 0 ? IVORY : GRAY, a ** 1.35).lerp(CYAN, Math.min(.9, n[o + 8] * (.25 + a * .75)));
      col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
    }
    im.instanceMatrix.needsUpdate = true; im.instanceColor!.needsUpdate = true;
    const e = moving ? smooth(s.m) : 1, wb = wire.buf.array as Float32Array;
    for (let i = 0; i < wb.length; i++) wb[i] = s.tnow[i] = moving ? s.tfrom[i] + (threads[i] - s.tfrom[i]) * e : threads[i];
    if (moving) { const dip = 1 - Math.sin(e * Math.PI) * .9; for (let i = 0; i < E; i++) { wb[i * W + 9] *= dip; if (dip < .6) wb[i * W + 10] = 0; } }
    wire.buf.needsUpdate = true; wire.mat.uniforms.uRes.value.set(size.width, size.height);
    const flat = mode === "home" || lab.view === "transformer" ? 0 : 1; floor.u.uFlat.value += (flat - floor.u.uFlat.value) * ease(4);

    // One fixed lens. Moving in brings the chosen word to the front, moving back returns to the reading position.
    const V = views[mode === "home" ? "home" : lab.view], cam = camera as THREE.PerspectiveCamera, f = lab.view === "transformer" && mode === "lab" ? s.focus : 0;
    const tan = Math.tan(cam.fov * Math.PI / 360), far = Math.max(V.h / tan, V.w / (tan * size.width / size.height)) * (1 - f * .3) * (mode === "home" ? 1.17 : 1.06);
    const az = V.az + Math.sin(s.time * .16) * .16 * (mode === "home" ? 1 : 0) + s.px * .14, el = V.el + s.py * .07 - f * .06, k = ease(3);
    s.az += (az - s.az) * k; s.el += (el - s.el) * k; s.dist += (far - s.dist) * k; s.y += (V.y - f * .8 - s.y) * k;
    cam.position.set(Math.sin(s.az) * Math.cos(s.el) * s.dist, Math.sin(s.el) * s.dist + s.y, Math.cos(s.az) * Math.cos(s.el) * s.dist); cam.lookAt(0, s.y, f * .5); cam.updateMatrixWorld();
    gl.shadowMap.autoUpdate = false; gl.shadowMap.needsUpdate = true;

    // Labels are HTML, placed over the picture, so they stay sharp and use the page's type.
    const box = scene.labels;
    if (box) for (let i = 0; i < box.children.length; i++) {
      const el = box.children[i] as HTMLElement, l = moving && s.m < .7 ? undefined : labels[i];
      if (!l) { el.style.opacity = "0"; continue; }
      const depth = s.v.set(l.x, l.y, l.z).distanceTo(cam.position) - s.dist; s.v.project(cam);
      const text = scene.language === "fr" ? localizeLabel(l.text) : l.text;
      if (el.textContent !== text) el.textContent = text;
      const english = mode === "lab" && lab.view === "transformer" && (l.kind === "word" || l.kind === "chosen");
      if (el.lang !== (english ? "en" : "")) el.lang = english ? "en" : "";
      if (el.className !== l.kind) el.className = l.kind;
      const x = (s.v.x + 1) / 2 * size.width, y = Math.min(size.height - 13, Math.max(13, (1 - s.v.y) / 2 * size.height)); // never cut by the frame
      el.style.transform = `translate(-50%,-50%) translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;
      el.style.opacity = l.kind === "word" ? depth > .9 || x < 24 || x > size.width - 24 ? "0" : String(Math.min(1, .95 - depth * .3)) : "1";
    }
    if (s.first) { s.first = false; requestAnimationFrame(onLit); }
    if (!scene.covered && scene.visible && !document.hidden && (self || moving || performance.now() < s.awake)) invalidate();
  });

  return <>
    <color attach="background" args={[BACKGROUND]} />
    <directionalLight castShadow color="#fff8ea" position={[-3.5, 7.5, 5]} intensity={2.5} shadow-mapSize={[1024, 1024]} shadow-bias={-.0005} shadow-normalBias={.02} shadow-radius={4}
      shadow-camera-left={-5} shadow-camera-right={5} shadow-camera-top={5} shadow-camera-bottom={-5} shadow-camera-far={20} />
    <directionalLight color="#dfe6ee" position={[5, 1.5, -6]} intensity={2.6} />
    <instancedMesh ref={m => { if (m) { mesh.current = m; if (!m.instanceColor) m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(N * 3), 3); } }} args={[undefined, undefined, N]} material={body} castShadow receiveShadow frustumCulled={false}><boxGeometry /></instancedMesh>
    <primitive object={wire.line} />
    <mesh geometry={floor.g} material={floor.m} position={[0, -3.45, 0]} renderOrder={-1} receiveShadow />
  </>;
}

function localizeLabel(text: string) {
  if (text.startsWith("next: ")) return `suivant : ${text.slice(6)}`;
  return ({
    data: "données",
    "pure noise": "bruit pur",
    "artificial point": "point artificiel",
    "driver age": "âge du conducteur",
    "random direction 1": "direction aléatoire 1",
    "random direction 2": "direction aléatoire 2",
  } as Record<string, string>)[text] ?? text;
}

export default function Scene({ onLit, onSlow, onLost, onBack }: { onLit(): void; onSlow(): void; onLost(): void; onBack(): void }) {
  const [ready, setReady] = useState(false), begin = useCallback(() => setReady(true), []);
  return <Canvas shadows="percentage" resize={{ offsetSize: true }} dpr={1} frameloop={ready ? "demand" : "never"} gl={{ antialias: true, powerPreference: "high-performance", stencil: false }} camera={{ fov: 26, near: .5, far: 60, position: [0, 6, 14] }}
    onCreated={({ gl, setDpr }) => {
      gl.debug.checkShaderErrors = import.meta.env.DEV; // reading the logs would wait for the driver
      gl.toneMapping = THREE.ACESFilmicToneMapping; gl.toneMappingExposure = 1.05; setDpr(Math.min(devicePixelRatio, tier(gl)));
      gl.domElement.addEventListener("webglcontextlost", e => { e.preventDefault(); onLost(); });
      gl.domElement.addEventListener("webglcontextrestored", () => { onBack(); scene.wake(400); });
    }}>
    <Machine onSlow={onSlow} onLit={onLit} onReady={begin} />
  </Canvas>;
}
