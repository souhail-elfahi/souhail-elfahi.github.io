import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { projects } from "../content/index.ts";
import { form, legends, type Stroke } from "../engine/forms.ts";
import { useMedia } from "./Stage.tsx";
import { Break } from "./Studio.tsx";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { positionGallery } from "./motion.ts";

const Sculpture = lazy(()=>import("../engine/Sculpture.tsx").catch(()=>({default:Projection})));
function Projection({lines,yaw}:{lines:Stroke[]; yaw:number}) {
  const paths = new Map<string, string[]>();
  for (const {points,ink,opacity} of lines){
    const key=ink+" "+opacity;
    if (!paths.has(key)) paths.set(key,[]);
    paths.get(key)!.push("M"+points.map(([x,y,z])=>{
      const u=Math.cos(yaw)*x+Math.sin(yaw)*z;
      const v=(z*Math.cos(yaw)-x*Math.sin(yaw))*Math.sin(.47)-y*Math.cos(.47);
      return (u*100).toFixed(1)+","+(v*100).toFixed(1);
    }).join(" "));
  }
  return <svg aria-hidden="true" viewBox="-360 -314 720 628" fill="none" strokeWidth="1.5">
    {[...paths].map(([key,d])=><path key={key} d={d.join(" ")} stroke={key.startsWith("true")?"var(--cyan)":"var(--ivory)"} opacity={+key.split(" ")[1]}/>)}
  </svg>;
}
const works = projects.filter(p=>Object.hasOwn(legends,p.slug));
export function Gallery() {
  const [index,pick] = useState(0), p=works[index], [yaw,rotate] = useState(-.34);
  const [near,setNear] = useState(false), [flat,disable]=useState(false);
  const calm = useMedia("(prefers-reduced-motion: reduce)");
  const art = useRef<HTMLDivElement>(null), drag = useRef<{x:number;yaw:number} | null>(null);
  const track = useRef<HTMLDivElement>(null), tour = useRef<ScrollTrigger | null>(null);
  const scrollAngle=useRef(0);
  const lines=useMemo(()=>form(p.slug),[p.slug]);
  const fallback=useCallback(()=>disable(true),[]);
  useEffect(()=>{
    const observer=new IntersectionObserver(([entry])=>setNear(entry.isIntersecting),{rootMargin:"200px"});
    observer.observe(art.current!);
    return ()=>observer.disconnect();
  },[]);
  useEffect(()=>{
    const el=track.current!, inner=el.firstElementChild as HTMLElement;
    let previous=-1;
    function progress({progress}:ScrollTrigger){
      const u=progress*works.length, i=Math.min(works.length-1,Math.floor(u));
      if(i!==previous) { pick(i); rotate(-.34); previous=i; }
      inner.style.setProperty("--progress",String(progress));
      scrollAngle.current=(u-i-.5)*1.25;
      art.current?.dispatchEvent(new CustomEvent("rotate-plate",{detail:scrollAngle.current}));
    }
    function mount(){
      const distance=el.clientHeight-inner.offsetHeight;
      if(distance>2 && !tour.current){
        tour.current=ScrollTrigger.create({trigger:el,start:()=> "top "+getComputedStyle(inner).top,
          end:()=>"+="+(el.clientHeight-inner.offsetHeight),onUpdate:progress,onRefresh:progress});
      } else if(distance<=2 && tour.current) {
        tour.current.kill();tour.current=null;scrollAngle.current=0;
      } else tour.current?.refresh();
    }
    const size=new ResizeObserver(mount);
    size.observe(el);size.observe(inner);
    return ()=>{size.disconnect();tour.current?.kill();tour.current=null};
  },[]);
  const change = (i:number) => {
    const t=tour.current;
    if (t) positionGallery(t.start+(t.end-t.start)*(i+.5)/works.length);
    pick(i);rotate(-.34);
  };
  return <div className="exhibition live" ref={track}><div id="gallery" className="gallery">
    <div className="plates">
      <div className="tour-hint">Scroll through the collection <span aria-hidden="true">↓</span></div>
      {works.map((work,i)=><button key={work.slug} aria-pressed={index===i} onClick={()=>change(i)}>
        <small>{work.id}</small>{work.shortTitle}<span aria-hidden="true">{i===index?"←":""}</span>
      </button>)}
      <div className="acts"><a href={"#work-"+p.slug}>View findings ↓</a><Break slug={p.slug}/></div>
    </div>
    <figure aria-label={p.shortTitle+" sculpture"}>
      <div ref={art} className="object" onPointerDown={e=>{
        e.currentTarget.setPointerCapture(e.pointerId);drag.current={x:e.clientX,yaw};
      }} onLostPointerCapture={()=>{drag.current=null}}
        onPointerMove={e=>{ if(drag.current)rotate(drag.current.yaw+(e.clientX-drag.current.x)*.012); }}>
        {near && !flat && !calm ? <Suspense fallback={<Projection lines={lines} yaw={yaw}/>}>
          <Sculpture lines={lines} yaw={yaw} offset={scrollAngle.current} fallback={fallback}/>
        </Suspense> : near && <Projection lines={lines} yaw={yaw}/>}
      </div>
      <div className="spin"><button aria-label="Rotate left" onClick={()=>rotate(yaw-.5)}>↶</button>
        <span>Drag to rotate</span><button aria-label="Rotate right" onClick={()=>rotate(yaw+.5)}>↷</button>
      </div>
      <figcaption aria-live="polite">{legends[p.slug]}</figcaption>
    </figure>
  </div></div>;
}
