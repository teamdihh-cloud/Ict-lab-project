// Public sign-up: creates a member account that can log in straight away.
// The member pays at the front desk on the first visit, so no payment is recorded here.
import { createClient } from "npm:@supabase/supabase-js@2.49.8";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
const clean = (v: unknown, max = 120) => (typeof v === "string" ? v.trim().slice(0, max) : "");

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Use POST." }, 405);

  let b: Record<string, unknown>;
  try { b = await req.json(); } catch { return json({ error: "The request was not valid JSON." }, 400); }

  const full_name = clean(b.full_name);
  const email = clean(b.email).toLowerCase();
  const password = String(b.password || "");
  const phone = clean(b.phone, 30);
  const plan = ["Monthly", "Quarterly", "Yearly"].includes(clean(b.plan, 20)) ? clean(b.plan, 20) : "Monthly";
  const trainer_id = clean(b.trainer_id, 40) || null;

  if (!full_name) return json({ error: "Enter your full name." }, 400);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json({ error: "Enter a valid email address." }, 400);
  if (password.length < 8) return json({ error: "Your password needs at least 8 characters." }, 400);
  if (b.agreed !== true) return json({ error: "Tick the box to confirm you've read the gym rules." }, 400);

  const service = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });

  if (trainer_id) {
    const { data: t } = await service.from("staff").select("id").eq("id", trainer_id).maybeSingle();
    if (!t) return json({ error: "That trainer is no longer available. Pick another." }, 400);
  }

  const { data, error } = await service.auth.admin.createUser({
    email, password, email_confirm: true, app_metadata: { role: "member" }, user_metadata: { full_name },
  });
  if (error) return json({ error: /already/i.test(error.message) ? "That email already has an account. Log in instead." : error.message }, 400);
  const uid = data.user!.id;

  const { data: codes } = await service.from("members").select("code").like("code", "ZF-%");
  const max = (codes || []).reduce((m, r) => Math.max(m, parseInt(String(r.code).slice(3)) || 0), 0);

  const p = await service.from("profiles").insert({ id: uid, role: "member", full_name });
  const m = p.error ? p : await service.from("members").insert({
    user_id: uid, code: "ZF-" + String(max + 1).padStart(4, "0"), full_name, email, phone: phone || null, plan, trainer_id,
  });
  if (m.error) {
    await service.auth.admin.deleteUser(uid);
    return json({ error: "We couldn't create your account. Try again, or ask at the front desk." }, 500);
  }
  return json({ ok: true });
});
