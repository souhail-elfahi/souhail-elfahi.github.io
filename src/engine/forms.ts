import figure from "../data/incontext-figure.json";
export type Point = [number, number, number];
export type Stroke = { points: Point[]; ink: boolean; opacity: number };
const tau = Math.PI * 2;

// The sculptures and their SVG projections share every vertex. Positions in
// between measured observations are visual connections, never estimates.
export const legends: Record<string,string> = {
  "live-model": "Seven points with a jump. Each slice is the transformer’s predicted probability of y at one x. Where it cannot know which side of the jump it is on, the slice splits in two.",
  "fremtpl2-insurance": "Two stacks of claims. Each ring stands for about 100 claims. The 97 cyan rings represent the amounts we don’t have.",
  "lasso-ridge": "Two ways to constrain a model with three coefficients. LASSO has sharp corners. Ridge is round. These are the unit surfaces.",
  stagehunt: "A sketch of two feeds becoming one. Curves show possible matches, not a count of actual jobs.",
};
export function form(slug: string) {
  const lines: Stroke[] = [];
  function draw(ink: boolean, opacity: number, count: number, point: (t:number) => Point) {
    lines.push({ink, opacity, points:Array.from({length:count+1}, (_,i) => point(i/count))});
  }
  const polar = (r:number, a:number, y:number): Point => [r*Math.cos(a), y, r*Math.sin(a)];
  if (slug==="live-model") {
    const { xs, density, mean, points } = figure, peak = Math.max(...density.map(d=>Math.max(...d)));
    const at = (x:number, y:number, p=0):Point => [x*2.7, y*1.7, Math.sqrt(p/peak)*1.9 - .5];
    density.forEach((d,i) => {
      const unsure = Math.abs(xs[i]-.1) <= .11;
      draw(unsure, unsure?.9:i%2?.22:.42, d.length-1, t => { const j=Math.round(t*(d.length-1)); return at(xs[i], -1.5+(j+.5)/16, d[j]); });
    });
    draw(true, .95, xs.length-1, t => { const i=Math.round(t*(xs.length-1)); return at(xs[i], mean[i]); });
    for (const q of points) draw(false, 1, 12, t => { const [x,y,z]=at(q.x,q.y); return [x+.09*Math.cos(t*tau), y+.09*Math.sin(t*tau), z]; });
  } else if (slug==="lasso-ridge") {
    for (const oct of [false,true]) {
      const surface = (a:number,b:number):Point => {
        let [x,y,z] = polar(Math.cos(b),a,Math.sin(b));
        const k = 1.55/(oct?Math.abs(x)+Math.abs(z)+Math.abs(y):1);
        return [x*k+(oct?1.55:-1.55),y*k,z*k];
      };
      for(let j=0;j<48;j++){
        draw(oct,.45,96,t=>surface(t*tau,(j/48-.5)*Math.PI));
        draw(oct,.62,64,t=>surface(j*tau/48,(t-.5)*Math.PI));
      }
    }
  } else if(slug==="fremtpl2-insurance"){
    for(let i=0;i<361;i++){
      const missing=i<97, t=missing?i/96:(i-97)/263;
      draw(missing,missing?.54:.28,64,f=>{
        const [x,y,z]=polar(1.12+.22*Math.sin(3*tau*f+3*t),f*tau, missing ? 1.31*t-1.8 : 3.6*t-1.8);
        return [x+(missing?1.44:-1.44),y,z];
      });
    }
  } else {
    for(let i=0;i<112;i++) draw(i%2===0,.55,68,t=>{
      const a=i/112*tau*2+3*t;
      return [5.6*(t-.5), Math.sin(a)*.81+(i%2?-1.24:1.24)*(1-Math.min(1,t*1.48)), Math.cos(a)*.81];
    });
  }
  return lines;
}
