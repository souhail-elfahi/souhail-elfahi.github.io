import { useEffect } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";
import "lenis/dist/lenis.css";

if (typeof window !== "undefined") gsap.registerPlugin(ScrollTrigger);
let wheel: Lenis | undefined;
export function positionGallery(top:number) {
  if (wheel) wheel.scrollTo(top,{immediate:true});
  else window.scrollTo({top,behavior:"instant"});
}

// Native fragment focus and scroll restoration remain under browser control.
export function useExhibitionMotion() {
  useEffect(()=>{
    const media=gsap.matchMedia();
    media.add("(prefers-reduced-motion: no-preference)",()=>{
      if (!location.hash && scrollY<10) {
        gsap.from(".hero h1 span, .hero .role, .hero .line, .hero .span",{
          duration:.65,stagger:.055,y:15,opacity:.68,ease:"power3.out",clearProps:"transform,opacity"
        });
      }
      // Animate contents, never the fragment targets themselves.
      gsap.fromTo(".work > h2",{letterSpacing:".025em",opacity:.55},{letterSpacing:"-.028em",opacity:1,
        ease:"none",scrollTrigger:{trigger:".work",start:"top bottom",end:"top 58%",scrub:true}});
      gsap.fromTo(".timeline li:not(:last-child)",{"--draw":0},{"--draw":1,duration:1,stagger:1,ease:"none",
        scrollTrigger:{trigger:".timeline",start:"top 88%",endTrigger:".timeline li:last-child",end:"top 68%",scrub:true}});
      document.querySelectorAll(".index > li").forEach(row=>{
        const enter={trigger:row,start:"top 98%",end:"top 56%",scrub:.35};
        gsap.from(row.querySelector(".say"),{y:38,opacity:.62,ease:"power1.out",scrollTrigger:enter});
        gsap.from(row.querySelector("figure"),{y:65,opacity:.5,scale:.95,ease:"power1.out",scrollTrigger:{...enter}});
      });
      let gone=false;
      document.fonts.ready.then(()=>{ if(!gone)ScrollTrigger.refresh() });
      return ()=>{gone=true};
    });
    media.add("(min-width:900px) and (prefers-reduced-motion: no-preference)",()=>{
      gsap.to(".hero .id > *",{y:55,stagger:.025,ease:"none",
        scrollTrigger:{trigger:".hero",start:"top top",end:"bottom 20%",scrub:true}});
    });
    media.add("(pointer: fine) and (prefers-reduced-motion: no-preference)",()=>{
      const lenis=new Lenis({lerp:.19,anchors:false,prevent:node=>node.matches(".talk,dialog,[data-lenis-prevent]")});
      wheel=lenis;
      lenis.on("scroll",ScrollTrigger.update);
      const frame=(seconds:number)=>lenis.raf(seconds*1000);
      gsap.ticker.add(frame);
      return ()=>{gsap.ticker.remove(frame);lenis.destroy();wheel=undefined};
    });
    return ()=>media.revert();
  },[]);
}
