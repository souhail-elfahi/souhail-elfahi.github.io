import {mkdirSync} from "node:fs";
import assert from "node:assert/strict";
import {launch,serve,wait} from "./browser.mjs";
const out="qa/studio";
mkdirSync(out,{recursive:true});
const server=await serve("dist");
const p=await launch();
const click=s=>p.js("document.querySelector("+JSON.stringify(s)+").click()");
const shot=async(name,t=550)=>{await wait(t);await p.shot(out+"/"+name+".png")};
const check=async exp=>assert.ok(await p.until(exp),exp);
try{
  await p.size(1440,900);
  await p.goto(server.url+"/",800);
  await check("document.querySelector('.stage').dataset.status==='live'");
  await shot("home");
  await click(".ink-word");await shot("paper",1000);
  await p.key("ArrowRight");await shot("insurance");
  await p.key("Escape");await wait(300);
  await click(".out button");await shot("desk",1200);
  await click(".objects button:last-child");await click(".desk-note button");
  await shot("console");
  await p.key("Escape");
  await p.js("document.querySelector('.wide a').click()");
  await check("document.querySelector('.object canvas')");
  for(let i=1;i<=4;i++){
    await click(".plates>button:nth-of-type("+i+")");await shot("gallery-"+i,900);
  }
  console.log("desktop",p.log,p.bad);
  await p.size(390,844,true);
  await p.goto(server.url+"/",1000);
  await shot("phone");
  await click(".napkin-trigger");await shot("phone-paper",1000);
  await p.key("Escape");await wait(200);
  await click("[data-challenge=lasso-ridge]");await shot("phone-lasso",950);
  await p.key("Escape");await wait(200);
  await p.js("document.querySelector('#gallery').scrollIntoView()");
  await shot("phone-gallery",1000);
  console.log("mobile",p.log,p.bad);
} finally {await p.close();server.close()}
