import { useLanguage } from "./language.tsx";
import { useEffect, useRef, useState } from "react";
import { useMedia } from "./Stage.tsx";
import { openStudio } from "./Studio.tsx";
import { model } from "../data/figures.json";
export function Desk({ close }:{close():void}) {
  const { t } = useLanguage();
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
      release=module.deskScene(canvas,pick,t);
      show(!!release);
    }).catch(lost);
    return ()=>{gone=true;canvas.removeEventListener("webglcontextlost",lost);release?.();show(false)};
  },[calm,t]);
  return <div className="desk">
    <div><h2>{t("On my desk", "Sur mon bureau")}</h2><button className="link" data-start="" onClick={close}>{t("Close ×", "Fermer ×")}</button></div>
    <canvas ref={c} aria-hidden="true" hidden={!ready}/>
    <div className="objects">{[t("Field notes", "Notes de terrain"),"Transformer",t("Calculator", "Calculatrice")].map((x,i)=>
      <button key={x} aria-pressed={selected===i} onClick={()=>pick(i)}>{x}</button>)}</div>
    <div className="desk-note" aria-live="polite">
      {selected===0 ? <><p>{t("Can a model reverse a sequence it’s never seen? The seed 1 run got all 851 right. Switching off attention took it to zero.", "Un modèle peut-il inverser une séquence inédite ? Avec la graine 1, il réussit les 851 essais. Quand on coupe l’attention, il n’en réussit plus aucun.")}</p>
        <a href="/lab/?view=train">{t("Repeat the experiment →", "Refaire l’expérience →")}</a></> :
        selected===1 ? <><p>{t("The terminal shows the Lab model’s batch loss over ", "Le terminal affiche la perte par lot du modèle du labo sur ")}{model.steps}{t(" updates. It memorised one passage. It runs on this page, separate from Elfy.", " itérations. Le modèle a mémorisé un passage. Il tourne sur cette page, indépendamment d’Elfy.")}</p>
          <button className="link" onClick={()=>openStudio("paper","live-model")}>{t("Look inside the model →", "Explorer le modèle →")}</button></> :
          <><p>{t("How long a streak would you expect from a fair coin? Flip it ten thousand times, then try a different number.", "Combien de fois de suite une pièce équilibrée peut-elle tomber du même côté ? Lancez-la dix mille fois, puis essayez un autre nombre de lancers.")}</p>
          <button className="link" onClick={()=>openStudio("commands","coin")}>{t("Run coin simulation →", "Simuler les lancers →")}</button></>}
    </div>
  </div>;
}
