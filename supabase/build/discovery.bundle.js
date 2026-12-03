// supabase/functions/discovery/index.ts
import { createClient } from "jsr:@supabase/supabase-js@2";
var cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS"
};
var json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
var safe = (s) => s.replace(/[^a-z0-9\s\u0080-\ufffe]/gi, "").trim();
async function searchSuppliers(client, req, keywords) {
  const terms = keywords.map(safe).filter(Boolean).map((k) => `*${k}*`);
  if (!terms.length) return [];
  const or = terms.flatMap((t) => [`name.ilike.${t}`, `description.ilike.${t}`, `category.ilike.${t}`]).join(",");
  const countryFilter = req.countries.map(safe).filter(Boolean);
  const { data: matches, error } = await client.from("suppliers").select("id,name,category,location,hq,description,website,momentum,srs,risk_level,followed").or(or).order("momentum", { ascending: false, nullsFirst: false }).limit(50);
  if (error) throw error;
  return (matches ?? []).map((s) => ({
    s,
    w: (s.location && countryFilter.some((c) => (s.location ?? "").toLowerCase().includes(c.toLowerCase())) ? 2 : 0) + (s.followed ? -1 : 0) + (s.momentum ?? 0) / 100
  })).sort((a, b) => b.w - a.w).map((x) => x.s).slice(0, 12);
}
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  try {
    const authHeader = req.headers.get("Authorization") ?? "";
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
    if (!anonKey) return json({ error: "SUPABASE_ANON_KEY not configured" }, 500);
    const client = createClient(Deno.env.get("SUPABASE_URL") ?? "", anonKey, {
      global: { headers: { Authorization: authHeader } }
    });
    const { data: userData, error: userErr } = await client.auth.getUser();
    if (userErr || !userData.user) return json({ error: "Unauthorized" }, 401);
    const { data: allowed } = await client.rpc("has_feature", { p_feature: "supplier_watch" });
    if (!allowed) return json({ error: "Your plan doesn't include Supplier Watch.", code: "feature_locked" }, 403);
    const body = await req.json();
    const payload = {
      product_type: (body.product_type ?? "").trim(),
      company_type: (body.company_type ?? "").trim(),
      countries: Array.isArray(body.countries) ? body.countries.map(String) : [],
      keywords: Array.isArray(body.keywords) ? body.keywords.map((k) => k.trim()).filter(Boolean) : []
    };
    if (!payload.product_type) return json({ error: "product_type is required" }, 400);
    if (payload.keywords.length < 1) return json({ error: "Provide at least 1 keyword" }, 400);
    const { data: job, error: jobErr } = await client.from("discovery_jobs").insert({
      user_id: userData.user.id,
      product_type: payload.product_type,
      company_type: payload.company_type,
      countries: payload.countries,
      keywords: payload.keywords,
      status: "running"
    }).select("id").single();
    if (jobErr) throw jobErr;
    const results = await searchSuppliers(client, payload, payload.keywords);
    const { error: updErr } = await client.from("discovery_jobs").update({ status: "done", result_ids: results.map((r) => r.id), finished_at: (/* @__PURE__ */ new Date()).toISOString() }).eq("id", job.id);
    if (updErr) console.error("job update failed", updErr);
    return json({ job_id: job.id, count: results.length, results });
  } catch (err) {
    console.error(err);
    return json({ error: err instanceof Error ? err.message : "Unexpected error" }, 500);
  }
});
