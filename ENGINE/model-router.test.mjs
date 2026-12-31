import test from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_QUBIRA_MODEL, resolveQubiraModel } from "./model-router.js";
test("uses balanced model by default",()=>{const r=resolveQubiraModel({});assert.equal(r.model,DEFAULT_QUBIRA_MODEL);assert.equal(r.source,"safe_default");});
test("allows explicitly configured advanced reasoning model",()=>{const r=resolveQubiraModel({QUBIRA_AI_MODEL:"@cf/zai-org/glm-5.2"});assert.equal(r.tier,"advanced");});
test("rejects unknown model IDs",()=>{const r=resolveQubiraModel({QUBIRA_AI_MODEL:"@cf/unknown/model"});assert.equal(r.model,DEFAULT_QUBIRA_MODEL);});
test("does not silently select paid model",()=>{assert.notEqual(resolveQubiraModel({}).model,"@cf/zai-org/glm-5.2");});
