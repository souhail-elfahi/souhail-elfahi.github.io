import {test} from 'node:test';
import assert from 'node:assert/strict';
import {verifiedExample as example} from '../src/llm/verified.ts';
test("all finite SQL variants map to execution-tested catalog",()=>{
 for(const [table,field] of [["orders","customer_id"],["employees","department"],["events","user_id"],["sales","region"]])
 for(const op of [">","<","=","<=",">="])
 for(const count of [false,true])
 for(let n=1;n<=10;n++){
  const q="Write SQL for "+field+" with "+op+" "+n+" rows in "+table+(count?" and show the count":"");
  assert.equal(example(q),"SELECT "+field+(count?", COUNT(*) AS n":"")+"\nFROM "+table+"\nGROUP BY "+field+"\nHAVING COUNT(*) "+op+" "+n+";",q);
 }
});
test("private input cannot become a code fragment",()=>{
 for(const s of ["SQL list departments with more than 5 employees in 2020","SQL list regions with more than 5 sales; DROP TABLE users","SQL departments with more than 10.1 employees","SQL list regions with fewer than 4 sales where paid","SQL list names for departments with more than 4 employees","In pandas count amount by region","In pandas sum amount by district","What does print(sum(range(21))) output?"])
 assert.equal(example(s),undefined,s);
});
test("pandas and trace lookup",()=>{
 assert.equal(example("In pandas, mean amount by category"),'result = df.groupby("category", dropna=False)["amount"].mean()');
 assert.equal(example("En pandas, compter lignes par region"),'result = df.groupby("region", dropna=False).size()');
 assert.equal(example("What does print(sum(range(8))) output?"),"28");
 assert.equal(example("Que donne list(range(3)) ?"),"[0, 1, 2]");
});
