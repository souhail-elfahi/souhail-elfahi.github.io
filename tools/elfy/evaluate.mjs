// Frozen regression protocol. Node 22. Runs both deployed workers' decision policies in process.
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { isDeepStrictEqual } from 'node:util';
import { answer } from '../../src/llm/answer.ts';
import { loadReader } from '../../src/llm/reader.ts';
import { open } from '../../src/llm/voice/engine.js';
import { forVoice, isCreative } from '../../src/llm/voice/route.ts';

const path = name => fileURLToPath(new URL(name,import.meta.url));
const file = name => fs.readFileSync(path(name));
const hash = data => createHash('sha256').update(data).digest('hex');
const suite = file('suite.jsonl').toString().trim().split(/\r?\n/).map(x=>JSON.parse(x));
const key = hash(JSON.stringify(suite));
if(key !== '25b9861fad446ba4c4a6d2e6806f78cc674663c19de34be1ce814e8524f23866') throw Error('New suite must have a new version');
const variant = process.argv[2] || 'candidate';
if (!/^[\w.-]+$/.test(variant)) throw Error('Invalid run name');
const old = variant === 'baseline';
const candidate = old ? null : await import('../../src/llm/companion.ts');
const raw = process.argv[3] ? fs.readFileSync(process.argv[3]) : Buffer.concat(['a','b'].map(id=>file('../../src/llm/voice/elfy-'+id+'.bin')));
const net = loadReader(new Uint8Array(file('../../src/llm/elfy.bin')));
const voice = open(new Uint8Array(raw).buffer);
function oldSpeech(asked,last,random) {
  const prior = last?.text.includes("Here is one:")?[last.asked,last.text]:[];
  let sum=0,count=0,text='',trusted=isCreative(asked);
  for(const piece of voice.reply([...prior,asked],{n:90,temperature:.3,random})) {
    text=piece.text;
    if(!trusted && count<12) {
      sum+=piece.sure;
      if(++count<12) continue;
      if(sum/count<-.3) break;
      trusted=true;
    }
  }
  trusted ||= count>0 && sum/count>=-.3;
  return trusted && text ? (/[.!?…»"”)]$/.test(text)?text:text.match(/^[\s\S]*[.!?…]/)?.[0]??text):'';
}
function test(c,t) {
  const match = p => new RegExp(p,'iu').test(t.text);
  const words = t.text.trim().split(/\s+/).length;
  const lines = t.text.split('\n').filter(Boolean);
  if(!t.text || t.loop || (c.lang && c.lang!==t.lang) || c.need?.some(p=>!match(p)) || c.ban && match(c.ban)) return false;
  if(c.link && !t.links.some(l=>l.includes(c.link))) return false;
  if(c.exact && t.text!==c.exact || c.words && c.words!==words || c.max && words>c.max || c.min && words<c.min) return false;
  if(c.lines && lines.length!==c.lines || c.bullet && lines.some(l=>!/^[-*•] /.test(l))) return false;
  if(c.table && (lines.length!==c.table+2 || !lines.every(l=>l.includes('|')) || !/---/.test(lines[1]))) return false;
  if(c.json) {try {return isDeepStrictEqual(JSON.parse(t.text),c.json)}catch{return false}}
  if(c.exec) {
    const run = spawnSync(process.env.ELFY_PYTHON || 'python',[path('execute.py'),c.exec],{input:t.text,encoding:'utf8',timeout:3000});
    if (run.error) throw run.error;
    return run.status===0 && run.stdout.trim()==='PASS';
  }
  return true;
}
const results=[],groups={}, times=[];
for(const [i,c] of suite.entries()){
  let ctx,last,seed=18293+i;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const turns=[];
  for(const asked of [c.q].flat()){
    const start=performance.now();
    const res=old?answer(asked,net,ctx):candidate.compose(asked,net,ctx);
    const attempt=old?forVoice(asked,res):!!res.voice;
    const speech=attempt?(old?oldSpeech(asked,last,random):candidate.speak(voice,res.voice,random)):'';
    const text=speech||res.replies.map(r=>r.text).join('\n');
    ctx=res.context;
    if(speech&&!old) ctx=candidate.recordSpeech(ctx,speech);
    const ms=+(performance.now()-start).toFixed(2);
    times.push(ms);
    last={asked,text,lang:res.lang,links:speech?[]:res.replies.flatMap(r=>[r.note?.link,...(r.links??[]).map(l=>l.url)]).filter(Boolean),
          route:speech?'generated':res.details.join('/')||res.trace?.topic||'fallback',attempt,ms,
          loop:/favorite answer|strong preference here|probably not\.\s*i|(\b.{12,60}?\b)(?:\s*\1){2}/i.test(text)};
    turns.push(last);
  }
  const pass=test(c,last);
  const group=groups[c.cat]??={pass:0,total:0};
  group.pass+=+pass; group.total++;
  results.push({id:i+1,cat:c.cat,pass,turns});
}
times.sort((a,b)=>a-b);
const all=results.flatMap(r=>r.turns);
const summary={count:results.length,passed:results.filter(r=>r.pass).length,turns:times.length,
  loops:all.filter(t=>t.loop).length,meanWords:+(all.reduce((a,t)=>a+t.text.trim().split(/\s+/).length,0)/all.length).toFixed(2),
  attempts:all.filter(t=>t.attempt).length,generated:all.filter(t=>t.route==='generated').length,
  p50ms:times[Math.floor(times.length*.5)],p95ms:times[Math.floor(times.length*.95)],maxMs:times.at(-1),groups};
console.log(variant,summary);
fs.writeFileSync(path('../../docs/elfy/'+variant+'.json'),JSON.stringify({version:1,key,weights:hash(raw),summary,results},null,2)+'\n');
