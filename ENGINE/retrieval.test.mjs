import test from "node:test";
import assert from "node:assert/strict";
import { normalizeText, tokenize, searchKnowledge, classifyQuberaScope, expandQuery } from "./retrieval.js";
const records=[
 {id:"file",title:"QUBERA FILE",keywords:["ملفات","pdf"],answer:"أدوات الملفات داخل الموقع."},
 {id:"cloud",title:"Cloudflare Worker",keywords:["worker","السحابة"],answer:"تشغيل الموقع."},
 {id:"d1",title:"Cloudflare D1 database",keywords:["قاعدة البيانات","sql"],answer:"قاعدة بيانات SQL علائقية."}
];
test("normalizes Arabic letter variants",()=>assert.equal(normalizeText("أداة الملفات"),normalizeText("اداة الملفات")));
test("tokenizes Arabic and technical terms",()=>assert.ok(tokenize("QUBERA FILE / أدوات الملفات").includes("qubera")));
test("ranks the relevant record first",()=>assert.equal(searchKnowledge(records,"كيف أستخدم أدوات الملفات؟")[0].record.id,"file"));
test("returns no results for an empty query",()=>assert.deepEqual(searchKnowledge(records,"   "),[]));
test("expands Arabic technical synonyms",()=>{const x=expandQuery("كيف أعيد نشر الووركر؟");assert.ok(x.terms.includes("worker"));assert.ok(x.terms.includes("workers"));});
test("uses IDF and matched-term coverage to rank more relevant records",()=>assert.equal(searchKnowledge(records,"Cloudflare D1 قاعدة البيانات")[0].record.id,"d1"));
test("indexes summaries and explanations as searchable fields",()=>assert.equal(searchKnowledge([{id:"x",title:"Infra",summary:"تشغيل عامل Cloudflare" }],"عامل Cloudflare")[0].record.id,"x"));
test("returns matched terms and coverage metadata",()=>{const hit=searchKnowledge(records,"Cloudflare Worker")[0];assert.ok(hit.matched_terms.length);assert.ok(hit.coverage>0);});
test("allows explicit QUBERA platform requests",()=>{
 assert.equal(classifyQuberaScope("كيف أستخدم QUBERA FILE؟"),"in_scope");
 assert.equal(classifyQuberaScope("مشكلة في حساب كيوبيرا"),"in_scope");
 assert.equal(classifyQuberaScope("هل يعمل qubera.us.ci؟"),"in_scope");
});
test("rejects unrelated general requests",()=>{
 assert.equal(classifyQuberaScope("ما عاصمة اليابان؟"),"out_of_scope");
 assert.equal(classifyQuberaScope("اكتب قصيدة عن البحر"),"out_of_scope");
});
test("marks empty input ambiguous",()=>assert.equal(classifyQuberaScope("  "),"ambiguous"));
test("allows platform intents on known QUBERA routes",()=>{
 assert.equal(classifyQuberaScope("كيف أرفع ملف؟","/tools/"),"in_scope");
 assert.equal(classifyQuberaScope("How do I reset my password?","/forgot-password"),"in_scope");
});
test("rejects unrelated prompts even on homepage",()=>{
 assert.equal(classifyQuberaScope("اكتب قصيدة عن البحر","/"),"out_of_scope");
 assert.equal(classifyQuberaScope("What is the weather?","/"),"out_of_scope");
});
test("does not grant scope from a random route",()=>assert.equal(classifyQuberaScope("كيف أرفع ملف؟","/random"),"out_of_scope"));
test("allows account support from QUBERA homepage",()=>{
 assert.equal(classifyQuberaScope("How do I reset my password?","/"),"in_scope");
 assert.equal(classifyQuberaScope("كيف أسجل الدخول؟","/"),"in_scope");
 assert.equal(classifyQuberaScope("كيف اسجل الدخول؟","/"),"in_scope");
 assert.equal(classifyQuberaScope("كيف أستعيد حسابي؟","/"),"in_scope");
});
test("welcomes greetings",()=>{assert.equal(classifyQuberaScope("مرحبا"),"greeting");assert.equal(classifyQuberaScope("Hello!"),"greeting");});
test("recognizes QUBERA site overview",()=>{assert.equal(classifyQuberaScope("ماذا يقدم الموقع؟","/"),"in_scope");assert.equal(classifyQuberaScope("What does this site offer?","/"),"in_scope");});
test("recognizes Word/PDF requests",()=>{assert.equal(classifyQuberaScope("ساعدني على تحويل وورد الى بي دي اف","/tools/"),"in_scope");});
test("recognizes common conversational variations",()=>{
 for(const q of ["السلام عليكم ورحمة الله وبركاته","شكراً لك","شكرا جزيلا","كيف حالك يا مساعد","من طورك يا مساعد","كيف تعمل؟","ماذا تفعل؟"]) {
  assert.equal(classifyQuberaScope(q),q.startsWith("السلام")?"greeting":"conversation",q);
 }
});
test("recognizes privacy, licensing and API docs",()=>{
 assert.equal(classifyQuberaScope("ما سياسة الخصوصية؟","/privacy"),"in_scope");
 assert.equal(classifyQuberaScope("ما التراخيص؟","/licenses"),"in_scope");
 assert.equal(classifyQuberaScope("كيف أستخدم مستكشف API؟","/runtime/api"),"in_scope");
});
test("recognizes broader technical platform topics",()=>{
 for(const q of ["كيف أستخدم Cloudflare Workers؟","اشرح نظام حماية QUBERA","كيف أتعامل مع النطاق والدومين؟","ما أدوات الذكاء الاصطناعي في المنصة؟","كيف تعمل صفحات Cloudflare؟"]) assert.equal(classifyQuberaScope(q,"/"),"in_scope",q);
});
