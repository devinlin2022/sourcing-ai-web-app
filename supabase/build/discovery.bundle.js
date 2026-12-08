// sourcing-ai/supabase/functions/discovery/index.ts
import { createClient as createClient2 } from "jsr:@supabase/supabase-js@2";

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

// sourcing-ai/supabase/functions/discovery/index.ts
var cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS"
};
var json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
var clean = (value, max = 500) => typeof value === "string" ? value.trim().slice(0, max) : "";
var strings = (value, maxItems = 8) => Array.isArray(value) ? value.map((item) => clean(item, 100)).filter(Boolean).slice(0, maxItems) : [];
var safeDomain = (value) => {
  const raw = clean(value, 200);
  if (!raw) return null;
  try {
    const url = new URL(raw.startsWith("http") ? raw : `https://${raw}`);
    return ["http:", "https:"].includes(url.protocol) ? url.hostname.toLowerCase() : null;
  } catch {
    return null;
  }
};
async function candidateId(userId, name, website) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${userId}|${name.toLowerCase()}|${website ?? ""}`));
  return `ai-${Array.from(new Uint8Array(digest)).map((byte) => byte.toString(16).padStart(2, "0")).join("").slice(0, 24)}`;
}
async function discoverWithModel(req, ai) {
  const system = `You are a procurement supplier-research assistant. Return only a JSON object with a "suppliers" array (maximum 8). Each item must use: name, website, description, country, locations (string array), year_founded (number or null), naics (array of {code,name}). Identify real companies relevant to the requested material and company type. A candidate must have headquarters or meaningful operations in at least one requested country; country must be one of the requested countries. Do not invent companies, websites, DUNS numbers, revenue, employee counts, risk scores, certifications or quotations. Use null or [] when uncertain. Results are unverified candidates for human review, not endorsed suppliers.`;
  const user = JSON.stringify({
    material: req.product_type,
    company_type: req.company_type,
    operating_countries: req.countries,
    keywords: req.keywords,
    instruction: "Find relevant suppliers now. Diversify candidates; do not default to corn suppliers unless corn was requested."
  });
  const response = await fetch(ai.apiUrl, {
    method: "POST",
    headers: { Authorization: `Bearer ${ai.apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: ai.model,
      messages: [{ role: "system", content: system }, { role: "user", content: user }],
      temperature: 0.2,
      max_tokens: 4e3,
      enable_thinking: false,
      response_format: { type: "json_object" }
    }),
    signal: AbortSignal.timeout(45e3)
  });
  const text = await response.text();
  if (!response.ok) throw new Error(`AI provider returned HTTP ${response.status}: ${text.slice(0, 240)}`);
  const payload = JSON.parse(text);
  const content = payload.choices?.[0]?.message?.content;
  if (!content) throw new Error("AI provider returned an empty response.");
  const parsed = JSON.parse(String(content).replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, ""));
  if (!Array.isArray(parsed.suppliers)) throw new Error("Model response did not contain a suppliers array.");
  return parsed.suppliers;
}
Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (request.method !== "POST") return json({ error: "Method not allowed" }, 405);
  try {
    const authHeader = request.headers.get("Authorization") ?? "";
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
    if (!anonKey) return json({ error: "SUPABASE_ANON_KEY not configured" }, 500);
    const client = createClient2(Deno.env.get("SUPABASE_URL") ?? "", anonKey, { global: { headers: { Authorization: authHeader } } });
    const { data: userData, error: userError } = await client.auth.getUser();
    if (userError || !userData.user) return json({ error: "Unauthorized" }, 401);
    const { data: allowed } = await client.rpc("has_feature", { p_feature: "supplier_watch" });
    if (!allowed) return json({ error: "Your plan doesn't include Supplier Watch, or your profile is missing. Run 04_ux_upgrade.sql and sign in again.", code: "feature_locked" }, 403);
    const ai = await resolveAiConfiguration(userData.user.id);
    if (!ai) return json({ error: "No AI provider is configured. Open Settings \u2192 AI provider and add your own API key, or ask the workspace administrator to configure the server default.", code: "ai_not_configured" }, 400);
    const body = await request.json();
    const payload = {
      product_type: clean(body.product_type, 100),
      company_type: clean(body.company_type, 60),
      countries: strings(body.countries, 5),
      keywords: strings(body.keywords, 8)
    };
    if (!payload.product_type) return json({ error: "product_type is required" }, 400);
    if (!payload.company_type) return json({ error: "company_type is required" }, 400);
    if (!payload.countries.length) return json({ error: "Select at least one country" }, 400);
    if (!payload.keywords.length) return json({ error: "Provide at least one keyword" }, 400);
    const jobId = crypto.randomUUID();
    const { error: jobError } = await client.from("discovery_jobs").insert({
      id: jobId,
      user_id: userData.user.id,
      product_type: payload.product_type,
      company_type: payload.company_type,
      countries: payload.countries,
      keywords: payload.keywords,
      status: "running",
      provider: ai.provider
    });
    if (jobError) throw new Error(`Could not create discovery job: ${jobError.message}`);
    try {
      const modelResults = await discoverWithModel(payload, ai);
      const results = [];
      for (const candidate of modelResults.slice(0, 8)) {
        const name = clean(candidate.name, 160);
        if (!name) continue;
        const website = safeDomain(candidate.website);
        const country = clean(candidate.country, 100) || payload.countries[0];
        const locations = strings(candidate.locations, 8);
        if (!locations.includes(country)) locations.unshift(country);
        const naics = Array.isArray(candidate.naics) ? candidate.naics.slice(0, 3).map((item) => ({
          code: clean(item?.code, 20),
          name: clean(item?.name, 160),
          level: 1
        })).filter((item) => item.code) : [];
        const year = Number(candidate.year_founded);
        const id = await candidateId(userData.user.id, name, website);
        const supplier = {
          id,
          duns: "",
          name,
          category: payload.product_type,
          location: country,
          spend: 0,
          srs: null,
          risk_level: "unrated",
          attributes: ["AI candidate", "Verification required"],
          updated_at: (/* @__PURE__ */ new Date()).toISOString().slice(0, 10),
          is_sample: false,
          followed: false,
          description: clean(candidate.description, 700),
          website,
          phone: null,
          hq: country,
          momentum: null,
          year_founded: Number.isInteger(year) && year >= 1600 && year <= (/* @__PURE__ */ new Date()).getFullYear() ? year : null,
          employees: null,
          revenue: null,
          total_funding: null,
          diversity: null,
          locations,
          naics,
          competitors: [],
          source: ai.provider,
          verification_status: "unverified"
        };
        const { error: supplierError } = await client.from("suppliers").upsert({
          id,
          duns: null,
          name,
          category: payload.product_type,
          location: country,
          spend: 0,
          risk_level: "unrated",
          attributes: supplier.attributes,
          updated_at: supplier.updated_at,
          is_sample: false,
          followed: false,
          description: supplier.description,
          website,
          hq: country,
          year_founded: supplier.year_founded,
          created_by: userData.user.id,
          source: ai.provider,
          verification_status: "unverified"
        }, { onConflict: "id" });
        if (supplierError) throw new Error(`Could not save AI candidate: ${supplierError.message}`);
        results.push(supplier);
      }
      const { error: updateError } = await client.from("discovery_jobs").update({
        status: "done",
        result_ids: results.map((supplier) => supplier.id),
        results,
        provider: ai.provider,
        finished_at: (/* @__PURE__ */ new Date()).toISOString()
      }).eq("id", jobId);
      if (updateError) throw new Error(`Could not save discovery results: ${updateError.message}`);
      return json({ job_id: jobId, count: results.length, results, provider: ai.provider, verification: "unverified" });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Model discovery failed";
      await client.from("discovery_jobs").update({ status: "failed", error_message: message, finished_at: (/* @__PURE__ */ new Date()).toISOString() }).eq("id", jobId);
      return json({ error: message, job_id: jobId }, 502);
    }
  } catch (error) {
    console.error(error);
    return json({ error: error instanceof Error ? error.message : "Unexpected error" }, 500);
  }
});
