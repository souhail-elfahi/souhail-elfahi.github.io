import {test} from "node:test";
import assert from "node:assert/strict";
import {portfolioFacet} from "../src/llm/portfolio-facet.ts";
import {facts} from "../src/llm/facts.ts";
test("portfolio facets reference existing English and French evidence",()=>{
 for(const [text,project,id,key] of [
  ["a quelle frequence","stagehunt","stagehunt","schedule"],
  ["why did he keep the glm","insurance-pricing","insurance-pricing","glm"],
  ["what if the bot is offline","stagehunt","stagehunt","sync"],
  ["number of simulations","lasso-ridge","lasso-ridge","method"],
  ["que fait son outil de stages en cas de panne",undefined,"stagehunt","sync"],
  ["taux de sinistres sans montant",undefined,"insurance-pricing","missing"]
 ]){
  assert.deepEqual(portfolioFacet(text,project),[id,key]);
  for(const lang of ["fr","en"]) assert.ok(facts[id][key][lang].length>5);
 }
});
test("do not infer personal facts from generic or unsupported questions",()=>{
 for(const q of ["which journal published his thesis","what is a programming language","explain regression","his phd thesis title","qui a rachete son outil de stages","who funded his research","where is his next internship"])
 assert.equal(portfolioFacet(q),undefined,q);
});
