// The last pass: exposure, halftone, grain and vignette, as if the frame had been printed.
import { forwardRef, useImperativeHandle, useMemo, useRef } from "react";
import { EffectComposer, Bloom } from "@react-three/postprocessing";
import { Effect, type BloomEffect } from "postprocessing";
import { Uniform } from "three";

export type PrintHandle = { set(bloom: number, dots: number, time: number, dive: number): void };
class PrintEffect extends Effect {
  constructor() {
    super("Print", `uniform float dots, time, dive;
      float hash(vec2 p){ vec3 q = fract(vec3(p.xyx)*.1031); q += dot(q, q.yzx+33.33); return fract((q.x+q.y)*q.z); }
      void mainImage(const in vec4 c, const in vec2 uv, out vec4 o){
        vec3 x = c.rgb*1.15; x = (x*(2.51*x+.03))/(x*(2.43*x+.59)+.14); x = clamp(x,0.,1.);
        float l = dot(x, vec3(.3,.59,.11));
        vec2 p = gl_FragCoord.xy * mat2(.7071,-.7071,.7071,.7071) / (resolution.y/300.);
        float r = length(fract(p)-.5), ink = smoothstep(.18, -.18, r - .62*sqrt(clamp(l*1.35,0.,1.)));
        float mid = smoothstep(.015,.12,l)*(1.-smoothstep(.45,.95,l));
        x *= mix(1., .5 + ink*.85, mid*dots*.75);
        x += (hash(gl_FragCoord.xy + fract(time)*517.) - .5)*(.012 + .05*sqrt(clamp(l,0.,1.)));
        vec2 v = uv-.5; x *= 1. - smoothstep(.32,.95,length(v*vec2(1.,.9)))*.85;
        o = vec4(x*(1.-dive*dive*.9), 1.);
      }`, { uniforms: new Map([["dots", new Uniform(.5)], ["time", new Uniform(0)], ["dive", new Uniform(0)]]) });
  }
}
export const Print = forwardRef<PrintHandle, { samples: number }>(({ samples }, ref) => {
  const fx = useMemo(() => new PrintEffect(), []), bloom = useRef<BloomEffect>(null);
  useImperativeHandle(ref, () => ({
    set(b, d, t, v) {
      const u = fx.uniforms, k = .06;
      if (bloom.current) bloom.current.intensity += (b - bloom.current.intensity) * k;
      u.get("dots")!.value += (d - u.get("dots")!.value) * k; u.get("time")!.value = t; u.get("dive")!.value = v;
    },
  }), [fx]);
  return <EffectComposer multisampling={samples}>
    <Bloom ref={bloom} intensity={.3} luminanceThreshold={.55} luminanceSmoothing={.35} mipmapBlur radius={.7} levels={6} resolutionScale={.5} />
    <primitive object={fx} />
  </EffectComposer>;
});
