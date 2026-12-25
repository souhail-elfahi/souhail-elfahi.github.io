import { gsap } from "gsap";
import { bySlug, archs, modes, type Slug } from "./content";
import { get, live, set, type State } from "./store";

export const parse = (path: string): State["page"] => {
  const p = path.replace(/index\.html$/, "").split("/").filter(Boolean);
  if (!p.length || (p.length === 1 && p[0] === "projects")) return "home";
  if (p[0] === "about" && p.length === 1) return "about";
  if (p[0] === "projects" && p.length === 2 && p[1] in bySlug) return p[1] as Slug;
  return "missing";
};
let busy = false, homeY = 0;
const frame = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));

/** Dives into the machine, swaps the page at the bottom of the dive, and comes back out. */
export async function go(url: string, push = true, title?: HTMLElement | null) {
  const to = new URL(url, location.href), page = parse(to.pathname), from = get().page;
  if (busy) return;
  const land = async () => {
    if (push) history.pushState(null, "", to.pathname + to.hash);
    set({ page, ...(page in bySlug ? { inject: page as Slug } : {}) });
    await frame();
    const mark = to.hash ? document.querySelector(to.hash) : to.pathname.startsWith("/projects") && page === "home" ? document.getElementById("experiments") : null;
    if (mark) mark.scrollIntoView({ behavior: "instant" }); else scrollTo({ top: !push && page === "home" ? homeY : 0, behavior: "instant" });
    document.title = titleOf(page);
    document.getElementById("main")?.focus({ preventScroll: true });
  };
  if (page === from) { if (to.hash) { if (push) history.pushState(null, "", to.pathname + to.hash); document.querySelector(to.hash)?.scrollIntoView({ behavior: live.still ? "instant" : "smooth" }); } else scrollTo({ top: 0, behavior: live.still ? "instant" : "smooth" }); return; }
  if (from === "home") homeY = scrollY;
  if (live.still) return land();
  busy = true;
  try {
    const main = document.getElementById("main"), slide = !!title;
    let ghost: HTMLElement | null = null;
    if (title) {
      const b = title.getBoundingClientRect();
      ghost = title.cloneNode(true) as HTMLElement;
      ghost.className = "ghost"; ghost.setAttribute("aria-hidden", "true"); ghost.removeAttribute("id");
      Object.assign(ghost.style, { left: b.left + "px", top: b.top + "px", width: b.width + "px", fontSize: getComputedStyle(title).fontSize });
      document.body.append(ghost); title.style.visibility = "hidden";
      const grow = Math.min(2.6, (innerWidth - 40) / b.width);
      gsap.to(ghost, { x: (innerWidth - b.width * grow) / 2 - b.left, y: innerHeight * .5 - b.top - b.height * grow / 2, scale: grow, duration: 1.05, ease: "expo.inOut" });
    }
    gsap.to(main, { opacity: 0, duration: .4, ease: "power2.in" });
    await gsap.to(live, { dive: 1, duration: slide ? 1.15 : .75, ease: "power3.in" });
    if (title) title.style.visibility = "";
    await land();
    if (ghost) gsap.to(ghost, { opacity: 0, scale: "+=.25", filter: "blur(6px)", duration: .5, ease: "power2.in", onComplete: () => ghost!.remove() });
    gsap.to(live, { dive: 0, duration: 1.5, ease: "expo.out" });
    gsap.fromTo(main, { opacity: 0 }, { opacity: 1, duration: .7, delay: slide ? .25 : 0, ease: "power2.out", clearProps: "opacity" });
    const rise = document.querySelectorAll("#main .rise");
    if (rise.length) gsap.fromTo(rise, { y: 44 }, { y: 0, duration: 1.2, stagger: .07, delay: slide ? .2 : 0, ease: "expo.out", clearProps: "transform" });
  } finally { busy = false; }
}
export const titleOf = (p: State["page"]) => p === "home" ? "Souhail Elfahi, data science, deep learning and econometrics" : p === "about" ? "About | Souhail Elfahi" : p === "missing" ? "Page not found | Souhail Elfahi" : `${bySlug[p].title} | Souhail Elfahi`;

/** One draw from everything the lab can be: architecture, mode, and an experiment from that mode. */
export function sample() {
  const now = get(), any = <T,>(a: readonly T[]) => a[Math.floor(Math.random() * a.length)];
  for (;;) {
    const arch = any(archs).id, mode = any(modes);
    const inject = any(mode.collection);
    if (arch !== now.arch && mode.id !== now.mode) return { arch, mode: mode.id, inject };
  }
}
