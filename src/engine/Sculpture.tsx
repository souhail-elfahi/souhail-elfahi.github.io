import { useEffect, useRef } from "react";
import * as THREE from "three";
import { gsap } from "gsap";
import type { Stroke } from "./forms.ts";

// One batched draw per sculpture. Keep a single renderer alive across the
// whole scroll sequence, including the dissolve between two sets of lines.
function build(lines:Stroke[]) {
  const geometry = new THREE.BufferGeometry(), positions:number[]=[], colors:number[]=[];
  const ivory=new THREE.Color("#fff4d9"),cyan=new THREE.Color("#6eeaff");
  for(const line of lines) {
    const color=line.ink?cyan:ivory;
    for(let j=1;j<line.points.length;j++){
      positions.push(...line.points[j-1], ...line.points[j]);
      for(let k=0;k<2;k++) colors.push(color.r,color.g,color.b,line.opacity);
    }
  }
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute("color",new THREE.Float32BufferAttribute(colors,4));
  const mat = new THREE.LineBasicMaterial({vertexColors:true,transparent:true,depthWrite:false});
  return new THREE.LineSegments(geometry,mat);
}
type Plate = ReturnType<typeof build>;
export default function Sculpture({ lines, yaw, offset, fallback }: { lines: Stroke[]; yaw:number; offset:number; fallback():void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const motion = useRef<(v:number)=>void>(()=>{});
  const display = useRef<(l:Stroke[],v:number)=>void>(()=>{});
  useEffect(()=>{
    const c = canvas.current!;
    const gl = c.getContext("webgl2", { antialias:true, alpha:true });
    if(!gl){ fallback(); return; }
    const renderer = new THREE.WebGLRenderer({ canvas:c, context:gl, alpha:true });
    renderer.setPixelRatio(Math.min(1.75,devicePixelRatio));
    const world = new THREE.Scene(), camera = new THREE.OrthographicCamera(-4,4,3,-3,.1,80);
    camera.position.z=20;
    const shape=new THREE.Group();
    world.add(shape);
    shape.rotation.set(.47,yaw+offset-.42,0);
    const paint=()=>{ if(!document.hidden) renderer.render(world,camera); };
    const resize = new ResizeObserver(()=>{
      const w=c.clientWidth,h=c.clientHeight;
      if (!w || !h) return;
      const half = Math.max(3.14,3.56*h/w);
      camera.left=-half*w/h; camera.right=-camera.left; camera.top=half;camera.bottom=-half;
      camera.updateProjectionMatrix();renderer.setSize(w,h,false);paint();
    });
    resize.observe(c);
    const height = gsap.quickTo(shape.rotation, "x", {duration:.45, ease:"power2.out", onUpdate:paint});
    const angle = gsap.quickTo(shape.rotation, "y", {duration:.38, ease:"power2.out", onUpdate:paint});
    let manual=yaw, automatic=offset;
    motion.current = v=>{manual=v;angle(manual+automatic)};
    const turn=(e:Event)=>{automatic=(e as CustomEvent<number>).detail;angle(manual+automatic)};
    const holder=c.parentElement!;
    holder.addEventListener("rotate-plate",turn);
    const lean = (e: PointerEvent)=>{
      if (e.pointerType !== "mouse" || e.buttons) return;
      height(.47 + .48 * (e.offsetY / c.clientHeight - .5));
    };
    const reset=()=>height(.47);
    c.addEventListener("pointermove",lean);
    c.addEventListener("pointerleave",reset);
    let previous:Plate|undefined, current:Plate|undefined;
    const remove=(obj?:Plate)=>{
      if(!obj)return;
      gsap.killTweensOf(obj.material);
      shape.remove(obj);
      obj.geometry.dispose();obj.material.dispose();
    };
    display.current=(segments,rotation)=>{
      automatic=rotation;
      remove(previous);
      previous=current;
      if(previous) {
        gsap.to(previous.material,{opacity:0,duration:.27,overwrite:true,onUpdate:paint,
          onComplete:()=>{remove(previous);previous=undefined;}});
      }
      const incoming=build(segments);
      current=incoming;
      const length=incoming.geometry.attributes.position.count;
      incoming.geometry.setDrawRange(0,0);
      incoming.material.opacity=0;
      shape.add(incoming);
      gsap.to(incoming.material, {opacity:1,duration:.52,ease:"power2.out",
        onUpdate:()=>{
          incoming.geometry.setDrawRange(0,Math.round(length*incoming.material.opacity/2)*2);
          paint();
        }});
    };
    c.addEventListener("webglcontextlost",fallback);
    document.addEventListener("visibilitychange",paint);
    return ()=>{
      gsap.killTweensOf(shape.rotation);
      remove(previous);remove(current);
      holder.removeEventListener("rotate-plate",turn);
      c.removeEventListener("pointermove",lean);
      c.removeEventListener("pointerleave",reset);
      document.removeEventListener("visibilitychange",paint);
      c.removeEventListener("webglcontextlost",fallback);
      resize.disconnect();renderer.dispose();
    };
  },[fallback]);
  useEffect(()=>{display.current(lines,offset)},[lines]);
  useEffect(()=>{motion.current(yaw)},[yaw,lines]);
  return <canvas ref={canvas} aria-hidden="true"/>;
}
