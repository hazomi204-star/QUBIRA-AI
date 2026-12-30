import test from "node:test";
import assert from "node:assert/strict";
import { buildScaleCatalog } from "./generate-scale-corpus.mjs";

test("builds exactly 10,000 labelled routing examples",()=>{
 const corpus=buildScaleCatalog();
 assert.equal(corpus.examples.length,10000);
 assert.equal(new Set(corpus.examples.map(x=>x.id)).size,10000);
 assert.ok(corpus.examples.every(x=>x.query&&x.grounding_required));
});
test("builds 1,000 clearly labelled skill blueprints, not fake installed libraries",()=>{
 const corpus=buildScaleCatalog();
 assert.equal(corpus.skills.length,1000);
 assert.ok(corpus.skills.every(x=>x.status==="catalog_blueprint"&&x.requires_verified_sources));
});
