import { answerQuberaWithAI } from "./workers-ai.js";
import { activateNerve, buildNervePromptContext } from "./nerve.js";
import { buildCausalContext } from "./causal-core.js";

export const QUBIRA_CENTRAL_BRAIN = Object.freeze({
  id: "QUBIRA_CENTRAL_CAUSAL_BRAIN",
  version: "1.0.0",
  pipeline: [
    "intent_and_scope",
    "reviewed_knowledge_retrieval",
    "associative_activation",
    "explicit_causal_graph",
    "contradiction_and_cycle_gate",
    "language_model_generation",
    "response_review"
  ],
  data_policy: "Hugging Face data is candidate training material only until human review; it is not runtime factual evidence by default."
});

export async function answerWithCentralBrain(input) {
  return answerQuberaWithAI(input);
}

export { activateNerve, buildNervePromptContext, buildCausalContext };
