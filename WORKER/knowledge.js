import platform from "../KNOWLEDGE/platform/overview.json" with { type: "json" };
import catalog from "../KNOWLEDGE/site/catalog.json" with { type: "json" };
import scale from "../KNOWLEDGE/architecture/scale-strategy.json" with { type: "json" };
import behavior from "../KNOWLEDGE/site/assistant-behavior.json" with { type: "json" };
import searchSecurity from "../KNOWLEDGE/architecture/search-and-session-security.json" with { type: "json" };
import workers from "../KNOWLEDGE/technical/workers.json" with { type: "json" };
import pages from "../KNOWLEDGE/technical/pages.json" with { type: "json" };
import d1 from "../KNOWLEDGE/technical/d1.json" with { type: "json" };
import kvR2 from "../KNOWLEDGE/technical/kv-r2.json" with { type: "json" };
import security from "../KNOWLEDGE/technical/security.json" with { type: "json" };
import deploy from "../KNOWLEDGE/technical/deploy.json" with { type: "json" };
import ai from "../KNOWLEDGE/technical/ai.json" with { type: "json" };
import nerve from "../KNOWLEDGE/technical/nerve.json" with { type: "json" };
import identity from "../KNOWLEDGE/identity/qubera-ai.json" with { type: "json" };

export const records = [platform,catalog,scale,behavior,searchSecurity,workers,pages,d1,kvR2,security,deploy,ai,nerve,identity];
