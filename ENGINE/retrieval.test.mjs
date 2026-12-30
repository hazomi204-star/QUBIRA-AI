import test from "node:test";
import assert from "node:assert/strict";
import { normalizeText, tokenize, searchKnowledge } from "./retrieval.js";
const records=[
 {id:"file",title:"QUBERA FILE",keywords:["ملفات","pdf"],answer:"أدوات الملفات داخل الموقع."},
 {id:"cloud",title:"Cloudflare Worker",keywords:["worker","السحابة"],answer:"تشغيل الموقع."}
];
test("normalizes Arabic letter variants",()=>assert.equal(normalizeText("أداة الملفات"),normalizeText("اداة الملفات")));
test("tokenizes Arabic and technical terms",()=>assert.deepEqual(tokenize("QUBERA FILE / أدوات الملفات"),["qubera","file","ادوات","الملفات"]));
test("ranks the relevant record first",()=>assert.equal(searchKnowledge(records,"كيف أستخدم أدوات الملفات؟")[0].record.id,"file"));
test("returns no results for an empty query",()=>assert.deepEqual(searchKnowledge(records,"   "),[]));
