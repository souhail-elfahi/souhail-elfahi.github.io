import { useEffect, useMemo, useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { PerformanceMonitor } from "@react-three/drei";
import { gsap } from "gsap";
import * as THREE from "three";
import { modeById } from "../content";
import { get, live, set, subscribe, useStore } from "../store";
import { E, N, cells, net, noise, setPrompt, step, threads, update } from "./sim";
import { looks, views } from "./looks";
import { Print, type PrintHandle } from "./Print";

const SEG = 22;
/** Integrated graphics start lighter. Measured on an Intel UHD laptop. */
const tier = (() => {
  if (typeof document === "undefined") return { dpr: 1, samples: 0, shadow: 1024 };
  const g = document.createElement("canvas").getContext("webgl2"), x = g?.getExtension("WEBGL_debug_renderer_info"), name = g && x ? String(g.getParameter(x.UNMASKED_RENDERER_WEBGL)) : "";
  g?.getExtension("WEBGL_lose_context")?.loseContext();
  const q = new URLSearchParams(location.search), light = /Intel|UHD|Iris|Mali|PowerVR|SwiftShader|llvmpipe/i.test(name) && !/Arc/i.test(name);
  const phone = Math.min(innerWidth, innerHeight) < 600;
  const t = phone ? { dpr: light ? 1.3 : 1.75, samples: 0, shadow: 1024 } : light ? { dpr: .85, samples: 0, shadow: 1024 } : { dpr: 1.6, samples: 4, shadow: 2048 };
  return { dpr: +(q.get("dpr") ?? t.dpr), samples: +(q.get("aa") ?? t.samples), shadow: +(q.get("shadow") ?? t.shadow) };
})();
const ease = (t: number) => t < .5 ? 8 * t ** 4 : 1 - (-2 * t + 2) ** 4 / 2;
const damp = (a: number, b: number, l: number, dt: number) => live.still ? b : THREE.MathUtils.damp(a, b, l, dt);

function Machine({ print }: { print: React.RefObject<PrintHandle | null> }) {
  const mesh = useRef<THREE.InstancedMesh>(null!), key = useRef<THREE.DirectionalLight>(null!), rim = useRef<THREE.PointLight>(null!), rim2 = useRef<THREE.PointLight>(null!), fill = useRef<THREE.HemisphereLight>(null!);
  const { camera, size, invalidate, gl } = useThree();
  const frame = useRef(0);
  const s = useRef({ now: new Float32Array(N * 8), from: new Float32Array(N * 8), tnow: new Float32Array(E * 11), tfrom: new Float32Array(E * 11), m: 0, first: true, x: 0, y: 0, tick: 0, write: 0, burst: 0,
    az: 1.6, el: .5, dist: 16, fov: 30, ox: 0, oy: 0, glow: .1, hot: new THREE.Color("#f4efe3"), cold: new THREE.Color("#4a4843"), c: new THREE.Color(), time: 0 }).current;

  const body = useMemo(() => {
    const m = new THREE.MeshStandardMaterial({ roughness: .42, metalness: .25 });
    m.onBeforeCompile = sh => {
      sh.uniforms.uGlow = { value: .1 }; m.userData.sh = sh;
      sh.fragmentShader = "uniform float uGlow;\n" + sh.fragmentShader.replace("#include <emissivemap_fragment>", "totalEmissiveRadiance += diffuseColor.rgb * diffuseColor.rgb * uGlow * 3.;");
    };
    return m;
  }, []);

  const wire = useMemo(() => {
    const g = new THREE.InstancedBufferGeometry(), v: number[] = [], ix: number[] = [];
    for (let i = 0; i <= SEG; i++) v.push(i / SEG, -1, 0, i / SEG, 1, 0);
    for (let i = 0; i < SEG; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    g.setAttribute("position", new THREE.Float32BufferAttribute(v, 3)); g.setIndex(ix);
    const buf = new THREE.InstancedInterleavedBuffer(new Float32Array(E * 11), 11).setUsage(THREE.DynamicDrawUsage);
    (["a", "m", "b"] as const).forEach((n, i) => g.setAttribute(n, new THREE.InterleavedBufferAttribute(buf, 3, i * 3)));
    g.setAttribute("w", new THREE.InterleavedBufferAttribute(buf, 2, 9));
    g.instanceCount = E;
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      uniforms: { uRes: { value: new THREE.Vector2(1, 1) }, uTime: { value: 0 }, uHot: { value: new THREE.Color() }, uLine: { value: new THREE.Color("#efe9dc") }, uBurst: { value: 0 }, uPx: { value: 1 } },
      vertexShader: `attribute vec3 a,m,b; attribute vec2 w; uniform vec2 uRes; uniform float uPx; varying float t; varying vec2 vw; varying float side; varying float id;
        vec3 q(float t){ vec3 c = 2.*m - .5*(a+b); return mix(mix(a,c,t), mix(c,b,t), t); }
        void main(){ t = position.x; vw = w; side = position.y; id = float(gl_InstanceID);
          vec4 p = projectionMatrix * modelViewMatrix * vec4(q(t),1.), n = projectionMatrix * modelViewMatrix * vec4(q(t+.02),1.);
          vec2 d = (n.xy/n.w - p.xy/p.w)*uRes; d = length(d) > 1e-5 ? normalize(d) : vec2(1.,0.);
          float px = (w.y > .5 ? 3.4 : .7 + w.x*1.3) * uPx * step(.001, w.x);
          p.xy += vec2(-d.y,d.x) * position.y * px / uRes * p.w; if (w.y > .5) p.z = -.98*p.w; gl_Position = p; }`,
      fragmentShader: `uniform float uTime,uBurst; uniform vec3 uHot,uLine; varying float t,side,id; varying vec2 vw;
        void main(){ float pulse = pow(fract(t*.5 - uTime*.32 + fract(id*.618)), 14.);
          float run = pow(fract(t - uTime*.7), 5.);
          float wave = exp(-pow((t - fract(uBurst)) * 5., 2.)) * step(.001,uBurst) * (1.-uBurst);
          float edge = 1. - smoothstep(.55, 1., abs(side));
          vec3 c = vw.y > .5 ? mix(uHot, vec3(1.), .25)*(.9 + run*1.8) : mix(uLine, uHot, .35)*(vw.x*vw.x*.42 + .035 + pulse*vw.x*.9);
          gl_FragColor = vec4((c + uHot*wave*.9)*edge, 1.); }`,
    });
    const line = new THREE.Mesh(g, mat); line.frustumCulled = false;
    return { line, buf, mat };
  }, []);

  const floor = useMemo(() => {
    const R = 128, W = 17, g = new THREE.PlaneGeometry(W, W, R, R).rotateX(-Math.PI / 2), p = g.attributes.position, land = net.land;
    let lo = Infinity, hi = -Infinity;
    for (const r of land) for (const v of r) { lo = Math.min(lo, Math.log(v)); hi = Math.max(hi, Math.log(v)); }
    const at = (r: number, c: number) => (Math.log(land[Math.min(31, Math.max(0, r))][Math.min(31, Math.max(0, c))]) - lo) / (hi - lo);
    const w4 = (t: number) => [(1 - t) ** 3 / 6, (3 * t ** 3 - 6 * t * t + 4) / 6, (-3 * t ** 3 + 3 * t * t + 3 * t + 1) / 6, t ** 3 / 6];
    for (let i = 0; i < p.count; i++) { // cubic B-spline through the 32 x 32 losses
      const u = (p.getX(i) / W + .5) * 31, v = (p.getZ(i) / W + .5) * 31, c = Math.floor(u), r = Math.floor(v), wu = w4(u - c), wv = w4(v - r);
      let h = 0;
      for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) h += wv[a] * wu[b] * at(r + a - 1, c + b - 1);
      p.setY(i, h * 3.1);
    }
    g.computeVertexNormals();
    const m = new THREE.MeshLambertMaterial({ color: "#0b0b0a" });
    const u = { uP: { value: new THREE.Vector2() }, uTime: { value: 0 }, uAmp: { value: 0 }, uInk: { value: new THREE.Color() } };
    m.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, u);
      sh.vertexShader = "uniform vec2 uP; uniform float uTime,uAmp; varying vec3 vL;\n" + sh.vertexShader.replace("#include <begin_vertex>", `vec3 transformed = position;
        float d = distance(position.xz, uP); transformed.y += sin(d*3.4 - uTime*3.2)*exp(-d*.62)*uAmp; vL = transformed;`);
      sh.fragmentShader = "uniform vec3 uInk; varying vec3 vL;\n" + sh.fragmentShader.replace("#include <emissivemap_fragment>", `
        float h = vL.y*7.; float l = abs(fract(h-.5)-.5)/fwidth(h); float major = step(abs(fract(h/5.+.5)-.5), .11);
        float fade = 1. - smoothstep(3.5, 8.3, length(vL.xz));
        totalEmissiveRadiance += uInk * (1.-min(l,1.)) * fade * mix(.16,.5,major);
        `).replace("#include <opaque_fragment>", "float gone = 1. - smoothstep(3., 8., length(vL.xz)); outgoingLight = min(outgoingLight, vec3(.34)) * gone * gone;\n#include <opaque_fragment>");
    };
    return { g, m, u };
  }, []);

  useEffect(() => () => { body.dispose(); floor.g.dispose(); floor.m.dispose(); wire.line.geometry.dispose(); wire.mat.dispose(); }, [body, floor, wire]);

  // A new architecture or mode: remember where every cell is, then travel to the new wiring.
  useEffect(() => {
    let a = get();
    const morph = (d: number) => {
      s.from.set(s.now); s.tfrom.set(s.tnow); gsap.killTweensOf(s, "m"); s.m = live.still ? 1 : 0;
      if (!live.still) gsap.to(s, { m: 1, duration: d, ease: "none" });
    };
    const kick = () => { if (live.still) for (let i = 0; i < 3; i++) setTimeout(invalidate, i * 40); };
    const inject = () => { gsap.killTweensOf(live, "burst"); live.burst = .001; if (live.still) live.burst = 0; else gsap.to(live, { burst: 1, duration: 1.3, ease: "power2.out", onComplete: () => { live.burst = 0; } }); };
    setPrompt(a.inject); morph(2.6); kick();
    const off = subscribe(() => {
      const b = get();
      if (a.arch !== b.arch || a.mode !== b.mode) morph(a.arch !== b.arch ? 1.9 : 1.4);
      if (a.inject !== b.inject) { setPrompt(b.inject); s.write = -2.5; inject(); }
      a = b; kick();
    });
    const scroll = () => kick();
    addEventListener("scroll", scroll, { passive: true });
    return () => { off(); removeEventListener("scroll", scroll); gsap.killTweensOf(s); };
  }, [invalidate, s]);

  const clear = useRef({ n: 0, top: 0, h: 0 });
  const slow = useRef({ n: 0, t: 0 });
  useFrame((_, raw) => {
    // Under 9 frames a second after the first moments, a still picture is the better page.
    if (!live.still && !document.hidden && raw < 1 && slow.current.n < 70) { const q = slow.current; if (++q.n > 20) q.t += raw; if (q.n === 70 && q.t / 50 > .11) { document.documentElement.classList.remove("lit"); set({ webgl: false }); return; } }
    const dt = Math.min(raw, .05), { arch, mode, inject, page } = get(), L = looks[mode], V = views[arch], low = size.height <= 500 && size.width > size.height, mob = !low && (size.width < 820 || size.width <= 1100 && size.height >= size.width);
    s.time += live.still ? 0 : dt;
    // Pointer, or a slow drift when nobody is touching anything.
    const idle = performance.now() - live.touched > 5000 && !live.still;
    const tx = idle ? Math.sin(s.time * .31) * .72 : live.x, ty = idle ? Math.sin(s.time * .47 + 1) * .5 : live.y;
    s.x = damp(s.x, tx, 5, dt); s.y = damp(s.y, ty, 5, dt);
    s.write += dt;
    if (arch === "transformer" && s.write > 2.1 && !live.still) { s.write = 0; step(); }
    update(arch, mode, inject, s.x, s.y, dt, live.still);

    if (s.first) for (let i = 0; i < N; i++) { // the first frame is a cloud of every block, never an empty stage
      for (let k = 0; k < 8; k++) s.from[i * 8 + k] = cells[i * 8 + k];
      for (let k = 0; k < 3; k++) s.from[i * 8 + k] = cells[i * 8 + k] * .6 + noise[i * 3 + k] * .95;
    }
    const im = mesh.current, mat = im.instanceMatrix.array as Float32Array, col = im.instanceColor!.array as Float32Array;
    const hot = s.hot.lerp(s.c.set(L.hot), live.still ? 1 : 1 - Math.exp(-dt * 4)), cold = s.cold.lerp(s.c.set(L.cold), live.still ? 1 : 1 - Math.exp(-dt * 4));
    const moving = s.m < 1, wave = live.burst;
    for (let i = 0; i < N; i++) {
      const o = i * 8, q = i * 16;
      let t = 1, air = 0;
      if (moving) { t = ease(Math.min(1, Math.max(0, s.m * 1.55 - (i * .618034 % 1) * .55))); air = Math.sin(t * Math.PI) * .55; }
      for (let k = 0; k < 8; k++) s.now[o + k] = s.from[o + k] + (cells[o + k] - s.from[o + k]) * t;
      const n = s.now, x = n[o] + noise[i * 3] * air, y = n[o + 1] + noise[i * 3 + 1] * air, z = n[o + 2] + noise[i * 3 + 2] * air;
      const c = Math.cos(n[o + 6]), d = Math.sin(n[o + 6]);
      const hit = wave > 0 ? Math.exp(-((((i / N) - wave * 1.2 + .1) * 7) ** 2)) * (1 - wave) : 0, g = 1 + hit * .8;
      mat[q] = c * n[o + 3] * g; mat[q + 1] = 0; mat[q + 2] = -d * n[o + 3] * g; mat[q + 3] = 0;
      mat[q + 4] = 0; mat[q + 5] = n[o + 4] * g; mat[q + 6] = 0; mat[q + 7] = 0;
      mat[q + 8] = d * n[o + 5] * g; mat[q + 9] = 0; mat[q + 10] = c * n[o + 5] * g; mat[q + 11] = 0;
      mat[q + 12] = x; mat[q + 13] = y; mat[q + 14] = z; mat[q + 15] = 1;
      const v = n[o + 7], a = Math.min(1, Math.abs(v)), p = a * a * .95 + .025, r = v >= 0 ? hot : cold;
      col[i * 3] = r.r * p + hot.r * hit * 1.5 + .008; col[i * 3 + 1] = r.g * p + hot.g * hit * 1.5 + .008; col[i * 3 + 2] = r.b * p + hot.b * hit * 1.5 + .008;
    }
    im.instanceMatrix.needsUpdate = true; im.instanceColor!.needsUpdate = true;
    const et = moving ? ease(s.m) : 1, dip = moving ? 1 - Math.sin(et * Math.PI) * .85 : 1;
    for (let i = 0; i < s.tnow.length; i++) s.tnow[i] = s.tfrom[i] + (threads[i] - s.tfrom[i]) * et;
    const wb = wire.buf.array as Float32Array; wb.set(s.tnow);
    if (dip < 1) for (let i = 0; i < E; i++) wb[i * 11 + 9] *= dip;
    wire.buf.needsUpdate = true;
    const wu = wire.mat.uniforms;
    wu.uRes.value.set(size.width, size.height); wu.uTime.value = s.time; wu.uHot.value.copy(hot); wu.uBurst.value = wave;
    s.glow = damp(s.glow, L.glow, 4, dt);
    if (body.userData.sh) body.userData.sh.uniforms.uGlow.value = s.glow;

    // Light
    const kl = key.current, dl = live.still ? 1 : 1 - Math.exp(-dt * 3);
    kl.position.lerp(new THREE.Vector3(...L.key), dl); kl.color.lerp(s.c.set(L.keyC), dl); kl.intensity += (L.keyI - kl.intensity) * dl;
    for (const r of [rim.current, rim2.current]) { r.color.lerp(s.c.set(L.rim), dl); r.intensity += (L.rimI * 6 - r.intensity) * dl; }
    fill.current.intensity += (L.fill * 2.4 - fill.current.intensity) * dl;
    floor.u.uP.value.set(s.x * 4, -s.y * 3 + .5); floor.u.uTime.value = s.time; floor.u.uAmp.value = live.still ? 0 : .2; floor.u.uInk.value.copy(hot).lerp(s.c.set("#efe9dc"), .35);

    // Camera
    const cam = camera as THREE.PerspectiveCamera, p = page === "home" ? live.scroll : 0, dive = live.dive;
    const aspect = size.width / size.height;
    const band = mob && page === "home" ? p : 0;
    // On small screens the machine fits the space between the menu and the name, whatever its shape.
    const c = clear.current;
    if (page === "home" && c.n++ % 15 === 0) { const t = document.querySelector<HTMLElement>(".title"); if (t) { c.top = t.offsetTop; c.h = t.offsetHeight; } }
    const end = c.top + (low ? c.h * .45 : 0), snug = page === "home" && (mob || low) && end > 90;
    const tall = snug ? Math.max(1, .6 * size.height / (end - 50)) : mob ? 1.45 : page === "home" ? 1 + Math.max(0, 1.5 - size.width / size.height) * 2.8 : 1, mid = .5 - (50 + end) / 2 / size.height;
    const room = mob ? 1.2 : 1.36, fit = V.size * room / Math.tan(L.fov * Math.PI / 360) * Math.max(!mob ? THREE.MathUtils.lerp(tall, 1, p) : tall, (mob ? .92 : 1.25) / aspect) * (1 + (mob ? band * 1.1 : p * .42));
    s.fov = damp(s.fov, L.fov + dive * 40, 4, dt); s.dist = damp(s.dist, fit, 3.2, dt);
    s.az = damp(s.az, L.az * V.turn + V.az + s.x * .16 + p * .5 + Math.sin(s.time * .1) * .06, 2.6, dt); s.el = damp(s.el, L.el + V.el + s.y * .1 + p * .1, 2.6, dt);
    const r = s.dist * (1 - dive * .97), look = -.25 - dive * .1;
    cam.position.set(Math.sin(s.az) * Math.cos(s.el) * r, Math.sin(s.el) * r + look, Math.cos(s.az) * Math.cos(s.el) * r); cam.lookAt(0, look, 0);
    // Where the machine sits in the frame, without changing its perspective.
    const wantX = mob ? 0 : page === "home" ? THREE.MathUtils.lerp(.012, -.295, p) : -.2, wantY = mob ? THREE.MathUtils.lerp(snug ? mid : page === "home" ? .292 : .2, .335, band) : THREE.MathUtils.lerp(snug ? mid : .07, 0, p);
    s.ox = damp(s.ox, wantX * (1 - dive), 4, dt); s.oy = damp(s.oy, wantY * (1 - dive), 5, dt);
    cam.fov = s.fov; cam.near = .05; cam.far = 90;
    cam.setViewOffset(size.width, size.height, s.ox * size.width, s.oy * size.height, size.width, size.height);
    print.current?.set(L.bloom + dive * 1.5, L.dots, s.time, dive);
    wu.uPx.value = Math.max(1, gl.getPixelRatio() * .8) / gl.getPixelRatio() * (mob ? .95 : 1.6);
    gl.shadowMap.autoUpdate = false; gl.shadowMap.needsUpdate = live.still || frame.current++ % 2 === 0;
    if (s.first) { s.first = false; document.documentElement.classList.add("lit"); }
  });

  return <>
    <color attach="background" args={["#070706"]} />
    <fog attach="fog" args={["#070706", 18, 60]} />
    <hemisphereLight ref={fill} args={["#ffffff", "#1a1815", .3]} />
    <directionalLight ref={key} castShadow position={[2.5, 8, 3.5]} intensity={0} shadow-mapSize={[tier.shadow, tier.shadow]} shadow-bias={-.0004} shadow-normalBias={.02} shadow-radius={5}
      shadow-camera-left={-6} shadow-camera-right={6} shadow-camera-top={6} shadow-camera-bottom={-6} shadow-camera-far={24} />
    <pointLight ref={rim} position={[-5, 1.5, -5]} intensity={0} decay={1.6} />
    <pointLight ref={rim2} position={[4.5, -1.2, 3.5]} intensity={0} decay={2} />
    <instancedMesh ref={m => { if (m) { mesh.current = m; if (!m.instanceColor) m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(N * 3), 3); } }} args={[undefined, undefined, N]} material={body} castShadow receiveShadow frustumCulled={false}>
      <boxGeometry />
    </instancedMesh>
    <primitive object={wire.line} />
    <mesh geometry={floor.g} material={floor.m} position={[0, -3.7, 0]} receiveShadow />
  </>;
}

export default function Scene() {
  const print = useRef<PrintHandle | null>(null), page = useStore(s => s.page), mode = useStore(s => s.mode);
  const top = Math.min(devicePixelRatio, tier.dpr);
  return (
    <Canvas shadows="percentage" dpr={top} frameloop={live.still ? "demand" : "always"} gl={{ antialias: false, powerPreference: "high-performance", stencil: false }}
      camera={{ fov: 30, position: [0, 3, 14] }} aria-hidden="true" data-mode={modeById[mode].id} data-page={page}
      onCreated={({ gl, setDpr }) => {
        gl.toneMapping = THREE.NoToneMapping; void setDpr;
        gl.domElement.addEventListener("webglcontextlost", e => { e.preventDefault(); document.documentElement.classList.remove("lit"); });
        gl.domElement.addEventListener("webglcontextrestored", () => document.documentElement.classList.add("lit"));
      }}>
      <Quality top={top} />
      <Machine print={print} />
      <Print ref={print} samples={tier.samples} />
    </Canvas>
  );
}
/** Trades sharpness for frame rate, never the other way round. */
function Quality({ top }: { top: number }) {
  const setDpr = useThree(s => s.setDpr);
  return <PerformanceMonitor flipflops={4} onChange={({ factor }) => { if (!live.still) setDpr(Math.round((top * (.7 + .3 * factor)) * 20) / 20); }} factor={1} onFallback={() => setDpr(Math.min(1, top))} />;
}
