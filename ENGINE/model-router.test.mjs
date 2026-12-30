import test from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_QUBIRA_MODEL, resolveQubiraModel } from "./model-router.js";

test("uses the balanced model by default without increasing spend",()=>{
 const result=resolveQubiraModel({});
 assert.equal(result.model,DEFAULT_QUBIRA_MODEL);assert.equal(result.source,"safe_default");
});
test("allows an explicitly configured advanced reasoning model",()=>{
 const result=resolveQubiraModel({QUBIRA_AI_MODEL:"@cf/zai-org/glm-5.2"});
 assert.equal(result.tier,"advanced");assert.equal(result.model,"@cf/zai-org/glm-5.2");
});
test("rejects unknown model IDs back to the safe default",()=>{
 const result=resolveQubiraModel({QUBIRA_AI_MODEL:"@cf/unknown/model"});
 assert.equal(result.model,DEFAULT_QUBIRA_MODEL);assert.equal(result.source,"fallback_unrecognized_config");
});
test("does not silently select paid model by default",()=>{
 assert.notEqual(resolveQubiraModel({}).model,"@cf/zai-org/glm-5.2");
});
