import test from "node:test";
import assert from "node:assert/strict";
import { normalizeText, tokenize, searchKnowledge, classifyQuberaScope } from "./retrieval.js";
const records=[
 {id:"file",title:"QUBERA FILE",keywords:["ملفات","pdf"],answer:"أدوات الملفات داخل الموقع."},
 {id:"cloud",title:"Cloudflare Worker",keywords:["worker","السحابة"],answer:"تشغيل الموقع."}
];
test("normalizes Arabic letter variants",()=>assert.equal(normalizeText("أداة الملفات"),normalizeText("اداة الملفات")));
test("tokenizes Arabic and technical terms",()=>assert.deepEqual(tokenize("QUBERA FILE / أدوات الملفات"),["qubera","file","ادوات","الملفات"]));
test("ranks the relevant record first",()=>assert.equal(searchKnowledge(records,"كيف أستخدم أدوات الملفات؟")[0].record.id,"file"));
test("returns no results for an empty query",()=>assert.deepEqual(searchKnowledge(records,"   "),[]));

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
test("rejects unrelated prompts even on the homepage",()=>{
 assert.equal(classifyQuberaScope("اكتب قصيدة عن البحر","/"),"out_of_scope");
 assert.equal(classifyQuberaScope("What is the weather?","/"),"out_of_scope");
});
test("does not grant scope from a random route",()=>{
 assert.equal(classifyQuberaScope("كيف أرفع ملف؟","/random"),"out_of_scope");
});

test("allows account support from the QUBERA homepage",()=>{
 assert.equal(classifyQuberaScope("How do I reset my password?","/"),"in_scope");
 assert.equal(classifyQuberaScope("كيف أسجل الدخول؟","/"),"in_scope");
 assert.equal(classifyQuberaScope("كيف اسجل الدخول؟","/"),"in_scope");
 assert.equal(classifyQuberaScope("كيف أستعيد حسابي؟","/"),"in_scope");
});

test("welcomes greetings without treating them as unrelated",()=>{ assert.equal(classifyQuberaScope("مرحبا"),"greeting"); assert.equal(classifyQuberaScope("Hello!"),"greeting"); });
test("recognizes general QUBERA site questions on the site",()=>{ assert.equal(classifyQuberaScope("ماذا يقدم الموقع؟","/"),"in_scope"); assert.equal(classifyQuberaScope("What does this site offer?","/"),"in_scope"); });
test("recognizes document-tool requests on QUBERA tool pages",()=>{ assert.equal(classifyQuberaScope("ساعدني على تحويل وورد الى بي دي اف","/tools/"),"in_scope"); });


test("recognizes greetings with punctuation and short follow-up words",()=>{
 assert.equal(classifyQuberaScope("مرحبا!"),"greeting");
 assert.equal(classifyQuberaScope("Good morning"),"greeting");
});
test("allows brief social conversation without opening general knowledge scope",()=>{
 for (const q of ["من أنت؟","من طورك؟","كيف حالك؟","شكراً","Who are you?","Who developed you?","What can you do?"]) {
   assert.equal(classifyQuberaScope(q),"conversation",q);
 }
 assert.equal(classifyQuberaScope("ما عاصمة اليابان؟"),"out_of_scope");
});
test("recognizes common Arabic platform overview phrasings",()=>{
 for (const q of ["ماذا تقدم المنصة؟","ما هي QUBERA؟","عرفني على المنصة","ما خدمات الموقع؟"]) {
   assert.equal(classifyQuberaScope(q,"/"),"in_scope",q);
 }
});
test("recognizes Word and PDF requests with proper word boundaries",()=>{
 assert.equal(classifyQuberaScope("ساعدني على تحويل Word إلى PDF","/tools/"),"in_scope");
 assert.equal(classifyQuberaScope("كيف أحول ملف وورد إلى بي دي اف؟","/"),"in_scope");
});

test("handles natural conversational variations",()=>{
 for (const q of ["السلام عليكم ورحمة الله وبركاته","شكراً لك","شكرا جزيلا","كيف حالك يا مساعد","من طورك يا مساعد","كيف تعمل؟","ماذا تفعل؟"]) {
   const expected = q.startsWith("السلام") ? "greeting" : "conversation";
   assert.equal(classifyQuberaScope(q),expected,q);
 }
});

test("recognizes QUBERA privacy, licensing and API documentation questions",()=>{
 assert.equal(classifyQuberaScope("ما سياسة الخصوصية؟","/privacy"),"in_scope");
 assert.equal(classifyQuberaScope("ما التراخيص؟","/licenses"),"in_scope");
 assert.equal(classifyQuberaScope("كيف أستخدم مستكشف API؟","/runtime/api"),"in_scope");
});

test("recognizes additional Arabic greetings and colloquial small talk",()=>{
 for (const q of ["أهلاً وسهلاً","يا هلا","هلا","صباح النور","مساء النور"]) assert.equal(classifyQuberaScope(q),"greeting",q);
 for (const q of ["أنت مين؟","من الذي طورك؟","من الشركة المطورة؟","ما وظيفتك؟","شو بتقدر تعمل؟","هل أنت روبوت؟","شلونك؟"]) assert.equal(classifyQuberaScope(q),"conversation",q);
 assert.equal(classifyQuberaScope("ما عاصمة اليابان؟"),"out_of_scope");
});

test("recognizes broader QUBERA technical platform topics from the homepage",()=>{
 for (const q of ["كيف أستخدم Cloudflare Workers؟","اشرح نظام حماية QUBERA","كيف أتعامل مع النطاق والدومين؟","ما أدوات الذكاء الاصطناعي في المنصة؟","كيف تعمل صفحات Cloudflare؟"]) {
   assert.equal(classifyQuberaScope(q,"/"),"in_scope",q);
 }
});
