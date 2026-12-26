import data from "../data/figures.json";
export type Point = [number, number, number];
export type Stroke = { points: Point[]; ink: boolean; opacity: number };
const tau = Math.PI * 2;

// The sculptures and their SVG projections share every vertex. Positions in
// between measured observations are visual connections, never estimates.
export const legends: Record<string,string> = {
  "live-model": "Sixteen spokes, one per word. The two rims trace attention before and after a push toward “model”. Radius grows with the square root of attention.",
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
    const { before, after } = data.attention.looked;
    const spoke = (i:number, t:number):Point => {
      const r = .87 + 3.55*((1-t)*Math.sqrt(before[i])+t*Math.sqrt(after[i]));
      return polar(r, tau*i/16 + 1.35*t, 3.3*(t-.5));
    };
    for(let j=0;j<=70;j++) draw(j>=58, j%5===0?.85:.3, 16, a => spoke(Math.round(a*16)%16,j/70));
    for(let i=0;i<16;i++) {
      draw(i===8,.9,60,t=>spoke(i,t));
      for (const t of [0,1]) draw(t===1,.46,1,u=>spoke(i,t).map((v,j)=>j===1?v:v*u) as Point);
    }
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
