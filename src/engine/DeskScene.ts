import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { gsap } from "gsap";
import type { Copy } from "../ui/language.tsx";
import { history } from "../data/figures.json";

// A small still life. Each piece of equipment has a corresponding HTML
// control. Geometry is built on opening the desk and disposed on dismissal.
export function deskScene(canvas:HTMLCanvasElement, choose:(i:number)=>void,t: Copy = english => english) {
  const context=canvas.getContext("webgl2",{antialias:true,alpha:true});
  if(!context) return;
  const renderer = new T.WebGLRenderer({canvas,context,alpha:true});
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.6));
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFShadowMap;
  const world=new T.Scene(),camera=new T.OrthographicCamera(-5.5,5.5,3,-3,.1,45);
  camera.position.set(0,10,11);camera.lookAt(0,.65,0);
  const light=new T.DirectionalLight(0xfff1d4,3.1);
  light.position.set(-4,7,4);
  light.castShadow=true;
  Object.assign(light.shadow.camera,{left:-7,right:7,top:6,bottom:-6});
  light.shadow.mapSize.set(1024,1024);light.shadow.normalBias=.018;
  const rim=new T.DirectionalLight(0x86cbff,2.4);rim.position.set(4,3,-6);
  world.add(light,rim,new T.HemisphereLight(0xfff6ed,0x8092ac,1.12));
  const mats=new Map<number,T.MeshStandardMaterial>();
  const cream=0xe6dfc9, dark=0x232122, blue=0x125282,white=0xfff9e3;
  function piece(parent:T.Object3D,geo:T.BufferGeometry,color:number,x:number,y:number,z:number) {
    if(!mats.has(color))mats.set(color,new T.MeshStandardMaterial({color,roughness:.68}));
    const obj=new T.Mesh(geo,mats.get(color));
    obj.castShadow=true;obj.receiveShadow=true;
    obj.position.set(x,y,z);parent.add(obj);return obj;
  }
  const box=(p:T.Object3D,w:number,h:number,d:number,col:number,x:number,y:number,z:number,r=.024) =>
    piece(p,new RoundedBoxGeometry(w,h,d,1,r),col,x,y,z);
  const groups=[-3.36,0,3.36].map((x,i)=>{
    const g=new T.Group();world.add(g);g.position.x=x;g.rotation.y=[.18,-.12,-.22][i];g.userData.slot=i;return g;
  });
  const [book,monitor,calc]=groups;
  box(world,10.75,.17,5.3,0x292625,0,-.1,0,.08);
  // Text and measurements are rasterised only for the small instrument faces.
  function print(group:T.Group,y:number,z:number,w:number,h:number,rows:string[],bg:string,ink:string,vertical=false) {
    const sheet=document.createElement("canvas");sheet.width=720;sheet.height=Math.round(720*h/w);
    const ctx=sheet.getContext("2d")!;
    ctx.fillStyle=bg;ctx.fillRect(0,0,720,sheet.height);ctx.fillStyle=ink;
    ctx.font=vertical?"48px monospace":"500 64px Caveat, cursive";
    rows.forEach((line,i)=>ctx.fillText(line,36,76+i*86,650));
    if(vertical){
      ctx.fillStyle="#72cddb";
      history.forEach((loss,i)=>ctx.fillRect(36+i*640/history.length,sheet.height-35-loss*31,6,loss*31));
    }
    const map=new T.CanvasTexture(sheet);map.colorSpace=T.SRGBColorSpace;
    const face=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map}));
    face.position.set(0,y,z);face.rotation.x=vertical?0:-Math.PI/2;group.add(face);
  }
  // Stitch-bound notes and a row of wire loops.
  box(book,2.49,.18,3.48,blue,0,.14,.21);
  box(book,2.34,.13,3.34,cream,0,.26,.21);
  print(book,.332,.21,2.32,3.32,[t("  What if …", "  Et si…"),"","  A B E D   →   ?","  D E B A","","  851 / 851","",t("  no attention", "  sans attention"),"  0 / 851"],"#fcf4d9","#143e71");
  for(let i=0;i<14;i++)piece(book,new T.TorusGeometry(.115,.022,5,16),dark,-1.15,.32,-1.28+i*.225).rotation.x=.18;
  box(book,.116,.118,2.86,blue,.81,.414,.72).rotation.y=.27;
  // Compact cream terminal with a genuine miniature training-loss trace.
  box(monitor,2.65,.19,1.75,0x8d897f,0,.13,-.86);
  box(monitor,2.98,2.32,1.85,cream,0,1.38,-.91,.13);
  box(monitor,2.67,1.88,.08,0x454342,0,1.51,.023,.035);
  print(monitor,1.51,.068,2.51,1.7,[t("> batch loss", "> perte par lot"),t("  step 0 → 2500", "  étape 0 → 2500")],"#111e23","#a6eafa",true);
  box(monitor,.17,.05,.03,0x79fdf2,1.1,.402,.014);
  for(let i=0;i<12;i++)box(monitor,1.44,.018,.048,0x373531,0,2.544,-.5-i*.093);
  box(monitor,2.94,.16,1.18,0xa5a094,0,.13,1.14);
  const key=new RoundedBoxGeometry(.207,.133,.21,1,.026);
  for(let r=0;r<4;r++)for(let j=0;j<12;j++){
    if(r===3 && j>2 && j<9)continue;
    piece(monitor,key,j===11?blue:r===3?0x888277:white,(j-5.5)*.235,.263,.74+r*.263);
  }
  box(monitor,1.355,.133,.21,white,0,.263,1.53);
  // Probability calculator.
  box(calc,2.12,.38,3.06,dark,0,.25,.23,.105);
  box(calc,1.88,.037,.6,0x80978a,0,.451,-.79);
  print(calc,.475,-.79,1.78,.52,[t("p(H)   =   0.5", "p(pile) = 0,5")],"#a2b39e","#122329");
  const pad=new RoundedBoxGeometry(.391,.153,.395,2,.05);
  for(let i=0;i<16;i++)piece(calc,pad,i===15?0x46bfd9:i<4?cream:0x64625d,(i%4-1.5)*.48,.518,-.094+Math.floor(i/4)*.47);
  const render=()=>{if(!document.hidden)renderer.render(world,camera)};
  const size=new ResizeObserver(()=>{
    if(!canvas.clientWidth)return;
    const a=canvas.clientWidth/canvas.clientHeight,half=Math.max(5.65,2.86*a);
    Object.assign(camera,{left:-half,right:half,top:half/a,bottom:-half/a});
    camera.updateProjectionMatrix();renderer.setSize(canvas.clientWidth,canvas.clientHeight,false);render();
  });
  size.observe(canvas);
  const ray=new T.Raycaster(),at=new T.Vector2();
  let last=-1;
  function locate(e:PointerEvent|MouseEvent) {
    const b=canvas.getBoundingClientRect();
    at.set((e.clientX-b.left)/b.width*2-1,1-(e.clientY-b.top)/b.height*2);
    ray.setFromCamera(at,camera);
    return ray.intersectObjects(groups,true)[0]?.object.parent?.userData.slot ?? -1;
  }
  function highlight(i:number){
    if(last===i)return;
    last=i;
    groups.forEach((group,j)=>gsap.to(group.position,{y:i===j?.22:0,duration:.25,overwrite:true,onUpdate:render}));
  }
  const move=(e:PointerEvent)=>{const i=locate(e);canvas.style.cursor=i>=0?"pointer":"";highlight(i)};
  const leave=()=>highlight(-1);
  const click=(e:MouseEvent)=>{ const i=locate(e);if(i>=0)choose(i) };
  canvas.addEventListener("click",click);canvas.addEventListener("pointermove",move);canvas.addEventListener("pointerleave",leave);
  document.addEventListener("visibilitychange",render);
  return ()=>{
    size.disconnect();groups.forEach(g=>gsap.killTweensOf(g.position));
    canvas.removeEventListener("click",click);canvas.removeEventListener("pointermove",move);canvas.removeEventListener("pointerleave",leave);
    document.removeEventListener("visibilitychange",render);
    world.traverse(obj=>{if(obj instanceof T.Mesh){obj.geometry.dispose();obj.material.map?.dispose();obj.material.dispose()}});
    light.shadow.dispose(); renderer.dispose();
  };
}
