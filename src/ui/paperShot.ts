// Copies what is written on the napkin onto a canvas, so the folding paper carries its own writing.
// It only needs to know what the napkins use: text, boxes, borders, <path>, <text>, a slider and a select.

export const PAPER = "#f7f2df";
let grain: HTMLCanvasElement | undefined;
/** The fibres of the paper. The same tile is the CSS background, so the swap to the canvas is invisible. */
export function tile(): HTMLCanvasElement {
  if (grain) return grain;
  grain = document.createElement("canvas");
  grain.width = grain.height = 220;
  const g = grain.getContext("2d")!;
  let s = 7;
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 900; i++) {
    g.strokeStyle = r() < .7 ? `rgba(89,59,19,${.03 + r() * .06})` : `rgba(255,255,255,${.3 + r() * .4})`;
    g.lineWidth = .6 + r() * .6;
    const x = r() * 220, y = r() * 220, a = r() * 6.3, len = 2 + r() * 7;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len); g.stroke();
  }
  return grain;
}

function paper(g: CanvasRenderingContext2D, w: number, h: number) {
  g.fillStyle = PAPER; g.fillRect(0, 0, w, h);
  g.fillStyle = g.createPattern(tile(), "repeat")!; g.fillRect(0, 0, w, h);
  // the two old creases, as in paper.css
  for (const [x, y] of [[w, 0], [0, h]]) {
    const f = g.createLinearGradient(0, 0, x, y);
    f.addColorStop(.44, "rgba(64,45,19,0)"); f.addColorStop(.497, "rgba(64,45,19,.06)"); f.addColorStop(.501, "rgba(255,255,255,.6)"); f.addColorStop(.57, "rgba(255,255,255,0)");
    g.fillStyle = f; g.fillRect(0, 0, w, h);
  }
}

const clear = (c: string) => !c || c === "transparent" || c === "none" || /,\s*0\)$/.test(c);

export function shoot(sheet: HTMLElement, scale: number): HTMLCanvasElement {
  const box = sheet.getBoundingClientRect();
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(box.width * scale); canvas.height = Math.round(box.height * scale);
  const g = canvas.getContext("2d")!;
  const base = () => g.setTransform(scale, 0, 0, scale, 0, 0);
  base(); paper(g, box.width, box.height);
  const range = document.createRange();

  const font = (s: CSSStyleDeclaration) => { g.font = `${s.fontStyle} ${s.fontWeight} ${s.fontSize} ${s.fontFamily}`; };

  function text(node: Text, s: CSSStyleDeclaration) {
    font(s); g.fillStyle = s.color; g.textAlign = "left"; g.textBaseline = "alphabetic";
    for (const m of node.data.matchAll(/\S+/g)) {
      range.setStart(node, m.index); range.setEnd(node, m.index + m[0].length);
      const r = range.getClientRects()[0];
      if (!r) continue;
      const t = g.measureText(m[0]), up = t.fontBoundingBoxAscent, down = t.fontBoundingBoxDescent;
      const x = r.left - box.left, y = r.top - box.top + (r.height - up - down) / 2 + up;
      g.fillText(m[0], x, y);
      if (s.textDecorationLine.includes("underline")) g.fillRect(x, y + 3, r.width, 1);
    }
  }

  function ink(el: SVGGraphicsElement, s: CSSStyleDeclaration, alpha: number) {
    const m = el.getScreenCTM();
    if (!m) return;
    g.setTransform(scale * m.a, scale * m.b, scale * m.c, scale * m.d, scale * (m.e - box.left), scale * (m.f - box.top));
    g.globalAlpha = alpha;
    if (el.tagName === "path") {
      const p = new Path2D(el.getAttribute("d") ?? "");
      if (!clear(s.fill)) { g.fillStyle = s.fill; g.fill(p); }
      if (!clear(s.stroke)) {
        g.strokeStyle = s.stroke; g.lineWidth = parseFloat(s.strokeWidth); g.lineCap = s.strokeLinecap as CanvasLineCap;
        g.setLineDash(el.hasAttribute("stroke-dasharray") ? el.getAttribute("stroke-dasharray")!.split(/[ ,]+/).map(Number) : []);
        g.stroke(p); g.setLineDash([]);
      }
    } else {
      font(s); g.fillStyle = s.fill; g.textBaseline = "alphabetic";
      g.textAlign = s.textAnchor === "middle" ? "center" : s.textAnchor === "end" ? "right" : "left";
      const t = el as SVGTextElement, x = t.x.baseVal.length ? t.x.baseVal[0].value : 0, y = t.y.baseVal.length ? t.y.baseVal[0].value : 0;
      g.fillText(el.textContent ?? "", x, y);
    }
    base(); g.globalAlpha = 1;
  }

  function walk(el: Element, alpha: number) {
    const s = getComputedStyle(el);
    if (s.display === "none" || s.visibility === "hidden" || el.classList.contains("sr")) return;
    const a = alpha * (el === sheet ? 1 : Number(s.opacity));
    if (a < .01) return;
    if (el instanceof SVGElement) {
      if (el.tagName === "path" || el.tagName === "text") ink(el as SVGGraphicsElement, s, a);
      else for (const c of el.children) walk(c, a);
      return;
    }
    const r = el.getBoundingClientRect(), x = r.left - box.left, y = r.top - box.top;
    g.globalAlpha = a;
    if (el !== sheet && !clear(s.backgroundColor) && !(el instanceof HTMLInputElement)) { g.fillStyle = s.backgroundColor; g.fillRect(x, y, r.width, r.height); }
    for (const [side, x1, y1, x2, y2] of [["Top", x, y, x + r.width, y], ["Bottom", x, y + r.height, x + r.width, y + r.height], ["Left", x, y, x, y + r.height], ["Right", x + r.width, y, x + r.width, y + r.height]] as const) {
      const w = parseFloat(s[`border${side}Width`]);
      if (!w || s[`border${side}Style`] === "none" || clear(s[`border${side}Color`])) continue;
      g.strokeStyle = s[`border${side}Color`]; g.lineWidth = w; g.setLineDash(s[`border${side}Style`] === "dashed" ? [4, 3] : []);
      g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); g.setLineDash([]);
    }
    if (el instanceof HTMLInputElement) {
      const at = (Number(el.value) - Number(el.min)) / (Number(el.max) - Number(el.min) || 1), cy = y + r.height / 2;
      g.fillStyle = s.getPropertyValue("--pen") || s.color;
      g.fillRect(x, cy - 2, r.width, 4); g.beginPath(); g.arc(x + 8 + at * (r.width - 16), cy, 8, 0, 7); g.fill();
    } else if (el instanceof HTMLSelectElement) {
      font(s); g.fillStyle = s.color; g.textAlign = "left"; g.textBaseline = "middle";
      g.fillText(el.selectedOptions[0]?.text ?? "", x + 3, y + r.height / 2);
    } else {
      const clip = s.overflowY !== "visible" && el !== sheet;
      if (clip) { g.save(); g.beginPath(); g.rect(x, y, r.width, r.height); g.clip(); }
      for (const c of el.childNodes) {
        if (c instanceof Element) walk(c, a);
        else if (c instanceof Text) { g.globalAlpha = a; text(c, s); }
      }
      if (clip) g.restore();
    }
    g.globalAlpha = 1;
  }
  walk(sheet, 1);
  return canvas;
}
