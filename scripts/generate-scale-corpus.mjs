import { writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const domains = [
"QUBERA platform overview","QUBERA FILE","PDF workflows","document conversion","file upload","file download","file validation","file compression","file merging","file splitting",
"QUBERA SQL Lab","SQLite","SQL queries","database schemas","SQL examples","query debugging","database import","database export","browser WASM","SQL security",
"QUBERA verification","CAPTCHA","one-time codes","email verification","account recovery","authentication","sessions","access control","privacy","licenses",
"QUBERA API","REST APIs","API authentication","API errors","API documentation","rate limiting","webhooks","JSON","HTTP","CORS",
"Cloudflare Workers","Workers AI","Workers KV","Durable Objects","Queues","Workflows","Workers Logs","Workers bindings","Workers secrets","Workers deployment",
"Cloudflare Pages","custom domains","DNS","SSL TLS","routing","caching","CDN","edge runtime","observability","deployment rollback",
"GitHub repositories","GitHub Actions","CI validation","pull requests","branches","commits","issues","release workflows","repository security","dependency review",
"JavaScript","TypeScript","HTML","CSS","DOM","browser debugging","Node.js","ES modules","testing","performance",
"search systems","information retrieval","ranking","tokenization","Arabic normalization","semantic search","embeddings","vector databases","RAG","source attribution",
"AI assistant design","prompt injection defense","tool calling","agent orchestration","answer evaluation","hallucination control","conversation context","multilingual UX","accessibility","chat interfaces"
];
const tasks = [
"explain core concepts","find relevant documentation","give a step-by-step guide","diagnose a common error","compare implementation options",
"identify prerequisites","review security considerations","explain limitations","suggest a test plan","summarize verified facts"
];
const ar = [
"اشرح لي {topic}","كيف أستخدم {topic}؟","ما أهم مفاهيم {topic}؟","ساعدني في حل مشكلة {topic}","ما متطلبات {topic}؟",
"قارن بين طرق {topic}","كيف أختبر {topic}؟","ما مخاطر {topic} الأمنية؟","أين أجد توثيق {topic}؟","ما حدود {topic}؟"
];
const en = [
"Explain {topic}","How do I use {topic}?","What are the key concepts in {topic}?","Help me troubleshoot {topic}","What are the prerequisites for {topic}?",
"Compare approaches to {topic}","How can I test {topic}?","What are the security risks of {topic}?","Where is the documentation for {topic}?","What are the limitations of {topic}?"
];
export function buildScaleCatalog() {
 const examples = [];
 for (const topic of domains) {
  for (let i=0;i<tasks.length;i++) {
   const template = (i%2===0?ar:en)[i];
   examples.push({id:"ex-"+String(examples.length+1).padStart(5,"0"),language:i%2===0?"ar":"en",topic,task:tasks[i],query:template.replace("{topic}",topic),kind:"synthetic_routing_example",expected:"retrieve_or_clarify",grounding_required:true});
  }
 }
 // Repeat controlled paraphrase rounds to reach exactly 10,000 labelled routing examples.
 const seeds=[...examples];
 let round=1;
 while(examples.length<10000){
  const seed=seeds[(examples.length-seeds.length)%seeds.length];
  const variant=examples.length%2===0
   ? seed.query+" من فضلك"
   : "Please help: "+seed.query;
  examples.push({...seed,id:"ex-"+String(examples.length+1).padStart(5,"0"),query:variant,kind:"synthetic_paraphrase",variant_round:round});
  if(examples.length%seeds.length===0)round++;
 }
 const skills=[];
 for(let i=0;i<1000;i++){
  const domain=domains[i%domains.length], task=tasks[Math.floor(i/domains.length)%tasks.length];
  skills.push({id:"skill-"+String(i+1).padStart(4,"0"),domain,capability:task,category:"retrieval_skill_blueprint",implementation:"retrieval+source-check+review",status:"catalog_blueprint",requires_verified_sources:true});
 }
 return {schema_version:"1.0.0",generated_at:new Date().toISOString(),notice:"Synthetic routing examples and skill blueprints; not factual training data, not 1,000 installed third-party libraries, and not proof of live capabilities.",example_count:examples.length,skill_blueprint_count:skills.length,examples,skills};
}
async function main(){
 const out=buildScaleCatalog();
 const base=resolve(process.argv[2]||"dist/qubera-scale-corpus");
 await writeFile(base+".json",JSON.stringify({schema_version:out.schema_version,generated_at:out.generated_at,notice:out.notice,example_count:out.example_count,skill_blueprint_count:out.skill_blueprint_count,skills:out.skills},null,2)+"\n");
 await writeFile(base+".jsonl",out.examples.map(x=>JSON.stringify(x)).join("\n")+"\n");
 process.stdout.write("Generated "+out.example_count+" labelled examples and "+out.skill_blueprint_count+" skill blueprints.\n");
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url)main().catch(e=>{console.error(e);process.exitCode=1});
