import { useEffect, useRef, useState } from "react";
import { useMedia } from "./Stage.tsx";
import { openStudio } from "./Studio.tsx";
import { model } from "../data/figures.json";
export function Desk({ close }:{close():void}) {
  const c = useRef<HTMLCanvasElement>(null);
  const calm = useMedia("(prefers-reduced-motion: reduce)");
  const [selected,pick] = useState(0), [ready,show] = useState(false);
  useEffect(()=>{
    let release:(()=>void)|undefined, gone=false;
    if (calm || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const lost=()=>show(false);
    const canvas=c.current!;
    canvas.addEventListener("webglcontextlost",lost);
    Promise.all([import("../engine/DeskScene.ts"),document.fonts.load("500 32px Caveat")]).then(([module])=>{
      if(gone)return;
      release=module.deskScene(canvas,pick);
      show(!!release);
    }).catch(lost);
    return ()=>{gone=true;canvas.removeEventListener("webglcontextlost",lost);release?.();show(false)};
  },[calm]);
  return <div className="desk">
    <div><h2>On my desk</h2><button className="link" data-start="" onClick={close}>Close ×</button></div>
    <canvas ref={c} aria-hidden="true" hidden={!ready}/>
    <div className="objects">{["Field notes","Transformer","Calculator"].map((x,i)=>
      <button key={x} aria-pressed={selected===i} onClick={()=>pick(i)}>{x}</button>)}</div>
    <div className="desk-note" aria-live="polite">
      {selected===0 ? <><p>Can a model reverse a sequence it’s never seen? The seed 1 run got all 851 right. Switching off attention took it to zero.</p>
        <a href="/lab/?view=train">Repeat the experiment →</a></> :
        selected===1 ? <><p>The terminal shows the Lab model’s batch loss over {model.steps} updates. It memorised one passage. It runs on this page, separate from Elfy.</p>
          <button className="link" onClick={()=>openStudio("paper","live-model")}>Look inside the model →</button></> :
          <><p>How long a streak would you expect from a fair coin? Flip it ten thousand times, then try a different number.</p>
          <button className="link" onClick={()=>openStudio("commands","coin")}>Run coin simulation →</button></>}
    </div>
  </div>;
}
