# QUBERA assistant widget

This file is the standalone browser widget source used by the Worker build.

## Runtime contract
- QUBERA-only scope gate runs before loading or searching knowledge.
- Explicit QUBERA references are in scope. General requests are refused.
- On known QUBERA routes, documented platform-intent terms may establish scope without repeating the brand.
- The widget retrieves only from `/assistant/knowledge.json`; it does not browse external sites or call an LLM provider.
- It displays source links, refuses unsupported answers, and never asks for credentials.
- No conversation history is persisted by this client.
- This is retrieval-based assistance, not a trained or generative model.
