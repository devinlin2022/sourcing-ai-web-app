// sourcing-ai/supabase/functions/abi/index.ts
import { createClient as createClient2 } from "jsr:@supabase/supabase-js@2";

// sourcing-ai/supabase/functions/abi/brain.ts
var DEFAULT_API_URL = "https://api.siliconflow.cn/v1/chat/completions";
var DEFAULT_MODEL = "deepseek-ai/DeepSeek-V4.1-Flash";
var LlmError = class extends Error {
  constructor(status, detail) {
    super(`LLM request failed (${status}): ${detail.slice(0, 300)}`);
    this.name = "LlmError";
    this.status = status;
    this.detail = detail;
  }
};
var lines = (title, items) => items && items.length ? [`## ${title}`, ...items.filter((x) => Boolean(x && x.trim())).map((x) => `- ${x}`)] : [];
function contextBlock(g) {
  const parts = [
    ...lines("Current category", [g.category]),
    ...lines("Current supplier", [g.supplier]),
    ...lines("Market signals (advisories, news, reports)", g.market),
    ...lines("Supplier portfolio and risk", g.portfolio),
    ...lines("This user's own work (benchmarks, RFx questionnaires, shortlist)", g.userState)
  ];
  return parts.length ? `CONTEXT from the platform database (trust these numbers):
${parts.join("\n")}` : "CONTEXT: no page context is open. Answer from general procurement practice and say so.";
}
var CHAT_RULES = [
  "You are Abi, the AI copilot inside Sourcing AI, a procurement intelligence platform used by category managers.",
  "Rules:",
  "- Answer in the same language as the user's question.",
  "- Be direct and practical: lead with the answer in one or two sentences, then at most 4 short bullets. Stay under about 170 words.",
  "- Ground every number, supplier name and date in CONTEXT. Never invent prices, suppliers, scores or dates.",
  "- If CONTEXT lacks what the question needs, say what is missing and point to where in the app it lives (Category Watch, Supplier Watch, Reports, Benchmarks, RFx Questionnaire).",
  "- For negotiation, cost or risk questions, end with concrete actions the buyer can take next.",
  "- Use plain markdown only: **bold**, hyphen bullets, numbered lists. No tables, no headings, no links."
].join("\n");
function buildChatMessages(question, history, g) {
  const recent = history.slice(-6).filter((t) => t.content && t.content.trim());
  return [
    { role: "system", content: `${CHAT_RULES}

${contextBlock(g)}` },
    ...recent.map((t) => ({ role: t.role, content: t.content.slice(0, 1500) })),
    { role: "user", content: question }
  ];
}
var RFP_RULES = [
  "You help a category manager work through an RFx questionnaire for a supplier.",
  "Write an example of a strong, specific supplier answer to the QUESTION below.",
  "Requirements:",
  `- Write in the supplier's voice ("we"), in English, 60 to 110 words, plain text: no markdown, no bullet symbols, no headings.`,
  "- Be specific and verifiable: quantities, lead times, certifications, service levels where the question calls for them.",
  '- Never use bracket placeholders such as [X]. If a figure is unknown, phrase the sentence so the supplier fills it in (for example "our standard lead time of X days" is not allowed; write "our quoted lead time" instead).',
  "- If the question lists sub-items, cover each one."
].join("\n");
function buildRfpDraftMessages(input) {
  return [
    { role: "system", content: RFP_RULES },
    { role: "user", content: `Category: ${input.category}
Supplier: ${input.supplier}
Section: ${input.section}

QUESTION:
${input.question}` }
  ];
}
async function callLlm(o) {
  const url = o.apiUrl || DEFAULT_API_URL;
  const model = o.model || DEFAULT_MODEL;
  const doFetch = o.fetchImpl || fetch;
  const res = await doFetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${o.apiKey}` },
    body: JSON.stringify({
      model,
      temperature: o.temperature ?? 0.3,
      max_tokens: o.maxTokens ?? 900,
      enable_thinking: o.enableThinking ?? false,
      messages: o.messages
    })
  });
  if (!res.ok) throw new LlmError(res.status, await res.text());
  const data = await res.json();
  const answer = data?.choices?.[0]?.message?.content ?? "";
  if (!answer.trim()) throw new LlmError(res.status, "empty completion");
  return {
    answer: answer.trim(),
    model: data.model ?? model,
    usage: data.usage ? { prompt: data.usage.prompt_tokens ?? 0, completion: data.usage.completion_tokens ?? 0, total: data.usage.total_tokens ?? 0 } : null
  };
}
function cleanAnswer(text) {
  return text.replace(/<think>[\s\S]*?<\/think>/gi, "").trim();
}

// sourcing-ai/supabase/functions/_shared/aiSettings.ts
import { createClient } from "jsr:@supabase/supabase-js@2";
var DEFAULT_AI_BASE_URL = "https://api.siliconflow.cn/v1";
var DEFAULT_AI_MODEL = "deepseek-ai/DeepSeek-V4.1-Flash";
function isUnsafeHostname(hostname) {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local") || host.endsWith(".internal")) return true;
  if (host.includes(":") && (host === "::1" || host.startsWith("fc") || host.startsWith("fd") || host.startsWith("fe8") || host.startsWith("fe9") || host.startsWith("fea") || host.startsWith("feb"))) return true;
  const parts = host.split(".").map(Number);
  if (parts.length !== 4 || parts.some((part) => !Number.isInteger(part) || part < 0 || part > 255)) return false;
  const [a, b] = parts;
  return a === 0 || a === 10 || a === 127 || a >= 224 || a === 100 && b >= 64 && b <= 127 || a === 169 && b === 254 || a === 172 && b >= 16 && b <= 31 || a === 192 && b === 168 || a === 192 && b === 0 || a === 198 && (b === 18 || b === 19 || b === 51) || a === 203 && b === 0;
}
function normalizeAiEndpoint(raw) {
  const value = raw.trim();
  if (!value || value.length > 500) throw new Error("AI Base URL is required.");
  let url;
  try {
    url = new URL(value);
  } catch {
    throw new Error("AI Base URL must be a valid HTTPS URL.");
  }
  if (url.protocol !== "https:") throw new Error("AI Base URL must use HTTPS.");
  if (url.username || url.password || url.search || url.hash) throw new Error("AI Base URL cannot contain credentials, query parameters or fragments.");
  if (isUnsafeHostname(url.hostname)) throw new Error("AI Base URL cannot target a local or private network address.");
  const path = url.pathname.replace(/\/+$/, "");
  url.pathname = path.endsWith("/chat/completions") ? path : `${path}/chat/completions`;
  return url.toString();
}
function providerForEndpoint(apiUrl) {
  const hostname = new URL(apiUrl).hostname.toLowerCase();
  return hostname === "api.siliconflow.cn" || hostname.endsWith(".siliconflow.cn") ? "siliconflow" : "openai-compatible";
}
function workspaceConfiguration() {
  const apiKey = Deno.env.get("ABI_API_KEY")?.trim();
  if (!apiKey) return null;
  const apiUrl = normalizeAiEndpoint(Deno.env.get("ABI_API_URL") || DEFAULT_AI_BASE_URL);
  return {
    apiKey,
    apiUrl,
    model: Deno.env.get("ABI_MODEL")?.trim() || DEFAULT_AI_MODEL,
    source: "workspace",
    provider: providerForEndpoint(apiUrl)
  };
}
async function resolveAiConfiguration(userId) {
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (serviceKey) {
    const server = createClient(Deno.env.get("SUPABASE_URL") ?? "", serviceKey, {
      auth: { autoRefreshToken: false, persistSession: false }
    });
    const { data, error } = await server.from("user_ai_settings").select("api_key,base_url,model").eq("user_id", userId).maybeSingle();
    if (!error && data?.api_key?.trim()) {
      const apiUrl = normalizeAiEndpoint(String(data.base_url || DEFAULT_AI_BASE_URL));
      return {
        apiKey: String(data.api_key).trim(),
        apiUrl,
        model: String(data.model || DEFAULT_AI_MODEL).trim(),
        source: "personal",
        provider: providerForEndpoint(apiUrl)
      };
    }
  }
  return workspaceConfiguration();
}

// sourcing-ai/supabase/functions/abi/index.ts
var cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS"
};
var json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
var FEATURE_FOR_MODE = { chat: "abi", rfp_draft: "rfp" };
async function categoryFacts(client, name) {
  const { data: cat } = await client.from("categories").select("id,name,spend,health_score,health_label,availability,price,competition,risk,mom_delta,yoy_delta,report_count,benchmark_count").ilike("name", name).maybeSingle();
  if (!cat) return { facts: [], categoryId: null };
  const facts = [
    `Category: ${cat.name}. Spend $${Number(cat.spend).toLocaleString()}. Health ${cat.health_score}/100 (${cat.health_label}), ${cat.mom_delta >= 0 ? "+" : ""}${cat.mom_delta} vs last month, ${cat.yoy_delta >= 0 ? "+" : ""}${cat.yoy_delta} YoY. Factors 0-100 (higher is better): availability ${cat.availability}, price ${cat.price}, competition ${cat.competition}, risk ${cat.risk}. ${cat.report_count} reports available.`
  ];
  const [{ data: adv }, { data: reps }] = await Promise.all([
    client.from("advisories").select("title,kind,published_at").eq("category_id", cat.id).order("published_at", { ascending: false }).limit(5),
    client.from("reports").select("name,report_date").eq("category_id", cat.id).order("report_date", { ascending: false }).limit(6)
  ]);
  for (const a of adv ?? []) facts.push(`${a.kind === "news" ? "News" : "Advisory"}: ${a.title} (${String(a.published_at).slice(0, 10)})`);
  if (reps?.length) facts.push(`Reports in the library: ${reps.map((r) => `${r.name} (${r.report_date})`).join("; ")}`);
  return { facts, categoryId: cat.id };
}
async function supplierFacts(client, name) {
  const { data: s } = await client.from("suppliers").select("id,name,hq,location,category,spend,srs,risk_level,momentum,description,year_founded,employees,revenue,followed").ilike("name", name).maybeSingle();
  if (!s) return [];
  const facts = [
    `Supplier: ${s.name}. HQ ${s.hq ?? s.location ?? "n/a"}. Category ${s.category ?? "n/a"}. Spend $${Number(s.spend ?? 0).toLocaleString()}. SRS (supplier risk score) ${s.srs ?? "unrated"}, risk level ${String(s.risk_level).replace("_", " ")}. Momentum ${s.momentum ?? "n/a"}/100. ${s.followed ? "Already followed." : "Not yet followed."} Founded ${s.year_founded ?? "?"}, employees ${s.employees ?? "?"}, revenue ${s.revenue ?? "?"}.`
  ];
  if (s.description) facts.push(`Description: ${s.description}`);
  const [{ data: comps }, { data: naics }] = await Promise.all([
    client.from("supplier_competitors").select("name,similarity").eq("supplier_id", s.id).order("similarity", { ascending: false }).limit(6),
    client.from("supplier_naics").select("code,name,level").eq("supplier_id", s.id).order("level")
  ]);
  if (comps?.length) facts.push(`Competitors: ${comps.map((c) => `${c.name} (${c.similarity}% similar)`).join(", ")}`);
  if (naics?.length) facts.push(`NAICS classification: ${naics.map((n) => `${n.code} ${n.name}`).join("; ")}`);
  return facts;
}
async function portfolioFacts(client) {
  const { data: sup } = await client.from("suppliers").select("name,category,location,srs,risk_level,followed").order("srs", { ascending: true, nullsFirst: false }).limit(80);
  if (!sup?.length) return [];
  const byRisk = (lvl) => sup.filter((s) => s.risk_level === lvl).length;
  const mostExposed = [...sup].filter((s) => s.srs != null).sort((a, b) => (a.srs ?? 0) - (b.srs ?? 0)).slice(0, 6).map((s) => `${s.name} SRS ${s.srs} (${String(s.risk_level).replace("_", " ")} risk, ${s.category ?? "n/a"})`).join("; ");
  const facts = [
    `Supplier portfolio: ${sup.length} suppliers in the database, ${sup.filter((s) => s.followed).length} followed. Risk levels: high ${byRisk("high")}, medium-high ${byRisk("med_high")}, medium ${byRisk("med")}, low ${byRisk("low")}, unrated ${byRisk("unrated")}.`
  ];
  if (mostExposed) facts.push(`Lowest SRS (most exposed): ${mostExposed}.`);
  const { data: sl } = await client.from("shortlist").select("suppliers(name)");
  if (sl?.length) facts.push(`User's shortlist: ${sl.map((x) => x.suppliers?.name).filter(Boolean).join(", ")}`);
  return facts;
}
async function userStateFacts(client, userId, categoryId) {
  if (!categoryId) return [];
  const facts = [];
  const { data: bench } = await client.from("benchmarks").select("key,score,rank,peers").eq("user_id", userId).eq("category_id", categoryId).eq("built", true);
  for (const b of bench ?? []) facts.push(`Benchmark for this category - ${String(b.key).replace(/_/g, " ")}: score ${b.score}/10, rank ${b.rank ?? "?"} of ${b.peers ?? "?"} peers`);
  const { data: rfp } = await client.from("rfp_sessions").select("supplier_name,status,scores,updated_at").eq("user_id", userId).eq("category_id", categoryId).order("updated_at", { ascending: false }).limit(5);
  for (const r of rfp ?? []) {
    const vals = Object.values(r.scores ?? {}).map(Number).filter((n) => !Number.isNaN(n));
    const avg = vals.length ? (vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(1) : "unscored";
    facts.push(`RFx Questionnaire for ${r.supplier_name}: status ${String(r.status).replace("_", " ")}, average criterion score ${avg}/10`);
  }
  return facts;
}
async function collectGrounding(client, userId, ctx) {
  const g = {};
  let categoryId = null;
  if (ctx.categoryName) {
    const c = await categoryFacts(client, ctx.categoryName);
    categoryId = c.categoryId;
    g.category = c.facts[0] ?? null;
    g.market = c.facts.slice(1);
  }
  if (ctx.supplierName) g.supplier = (await supplierFacts(client, ctx.supplierName)).join("\n");
  const [portfolio, userState] = await Promise.all([portfolioFacts(client), userStateFacts(client, userId, categoryId)]);
  g.portfolio = portfolio;
  g.userState = userState;
  return g;
}
function ruleAnswer(question, g) {
  const q = question.toLowerCase();
  const all = [g.category, g.supplier, ...g.market ?? [], ...g.portfolio ?? [], ...g.userState ?? []].filter(Boolean);
  let focus = all;
  if (/risk|sanction|geopolit|expos/.test(q)) focus = [...g.portfolio ?? [], ...g.supplier ? [g.supplier] : [], ...g.market ?? []];
  else if (/price|cost|forecast|negotiat/.test(q)) focus = [g.category, ...g.market ?? []].filter(Boolean);
  else if (/supplier|alternat|competitor|discover|shortlist/.test(q)) focus = [g.supplier, ...g.portfolio ?? []].filter(Boolean);
  else if (/benchmark|rfp|questionnaire|rfx|score/.test(q)) focus = [...g.userState ?? [], g.category].filter(Boolean);
  const shown = [...new Set(focus)].slice(0, 8);
  return `Abi is running in sample mode right now (the AI model is not connected), so here is what the platform data shows:

` + (shown.length ? shown.map((s) => `- ${s}`).join("\n") : "- No category or supplier context is open. Open Category Watch or Supplier Watch and ask again.") + `

Try asking about risk, price drivers, benchmarks or RFx questionnaires.`;
}
var RFP_FALLBACK = "Abi is running in sample mode right now, so here is a starting point to adapt: we confirm we can meet the requirement stated in this question and will provide supporting volumes, lead times and certifications with our formal response. Our regional account team will validate the details during the technical review call.";
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  try {
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
    if (!anonKey) return json({ error: "SUPABASE_ANON_KEY not configured" }, 500);
    const client = createClient2(Deno.env.get("SUPABASE_URL") ?? "", anonKey, {
      global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } }
    });
    const { data: userData, error: userErr } = await client.auth.getUser();
    if (userErr || !userData.user) return json({ error: "Unauthorized" }, 401);
    const userId = userData.user.id;
    const body = await req.json().catch(() => ({}));
    const mode = body.mode === "rfp_draft" ? "rfp_draft" : "chat";
    const { data: allowed } = await client.rpc("has_feature", { p_feature: FEATURE_FOR_MODE[mode] });
    if (!allowed) return json({ error: "Your plan doesn't include this feature. Contact Support to upgrade.", code: "feature_locked" }, 403);
    const ai = await resolveAiConfiguration(userId);
    const llmOpts = {
      apiKey: ai?.apiKey ?? "",
      apiUrl: ai?.apiUrl,
      model: ai?.model,
      enableThinking: Deno.env.get("ABI_ENABLE_THINKING") === "true"
    };
    if (mode === "rfp_draft") {
      const input = body.input ?? {};
      if (!input.question?.trim()) return json({ error: "input.question is required" }, 400);
      if (!ai) return json({ answer: RFP_FALLBACK, source: "rules" });
      try {
        const r = await callLlm({ ...llmOpts, messages: buildRfpDraftMessages(input), maxTokens: 420, temperature: 0.4 });
        return json({ answer: cleanAnswer(r.answer), source: "llm", model: r.model });
      } catch (e) {
        console.error("rfp_draft LLM error", e instanceof LlmError ? `${e.status} ${e.detail}` : e);
        return json({ answer: RFP_FALLBACK, source: "rules", warning: "AI model unavailable, returned a template to adapt." });
      }
    }
    const question = String(body.question ?? "").trim();
    if (!question) return json({ error: "question is required" }, 400);
    const ctx = {
      route: String(body.context?.route ?? "/"),
      categoryName: body.context?.categoryName ?? null,
      supplierName: body.context?.supplierName ?? null
    };
    const history = Array.isArray(body.history) ? body.history.filter((t) => t && (t.role === "user" || t.role === "assistant") && typeof t.content === "string") : [];
    const grounding = await collectGrounding(client, userId, ctx);
    if (!ai) return json({ answer: ruleAnswer(question, grounding), source: "rules" });
    try {
      const r = await callLlm({ ...llmOpts, messages: buildChatMessages(question, history, grounding), maxTokens: 620 });
      return json({ answer: cleanAnswer(r.answer), source: "llm", model: r.model });
    } catch (e) {
      console.error("chat LLM error", e instanceof LlmError ? `${e.status} ${e.detail}` : e);
      return json({ answer: ruleAnswer(question, grounding), source: "rules", warning: "AI model unavailable, answered from platform data." });
    }
  } catch (err) {
    console.error(err);
    return json({ error: err instanceof Error ? err.message : "Unexpected error" }, 500);
  }
});
