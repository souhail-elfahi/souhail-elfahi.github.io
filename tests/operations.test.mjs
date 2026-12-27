import {test} from "node:test";
import assert from "node:assert/strict";
import {operation} from "../src/llm/operations.ts";
test("unit conversions preserve dimensionality and direction", () => {
  for (const [q,n] of [
    ["How many feet are there in 8 meters?",8/.3048],
    ["Combien de livres dans 1 kg ?",1/.45359237],
    ["How many km are 25 mi?",40.2336],
    ["Convert 7,5 miles en km",12.07008]
  ]) assert.ok(Math.abs(operation(q,true)?.value-n)<1e-8,q);
});
test("unsupported assumptions never yield a number", () => {
  for (const q of ["-2 heads in 5 flips","at most 2 heads in 3 flips",
    "2 heads in 3 flips with a weighted coin","10 miles to km and back",
    "2 heads in 3 flips or 1 head","double six with two loaded dice",
    "2 heads in 3 flips with p=0.1","3 lb in feet","0x + 2 = 4",
    "double six with 10 dice","double six with three dice",
    "percentage change from 0 to 4","days between 2025-02-29 and 2025-05-01"])
    assert.equal(operation(q,false)?.value,undefined,q);
});
test("dates, fair flips, and time-weighted speed", () => {
  assert.equal(operation("days between 2024-02-28 and 2024-03-01",false).value,2);
  assert.equal(operation("what is the probability of exactly 2 heads in 5 flips?",false).value,10/32);
  assert.equal(operation("average speed 20 km in 30 minutes and 40 km in 2 hours",false).value,24);
});
