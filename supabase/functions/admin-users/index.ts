// Admin-only endpoint: add and remove staff and members, including their logins.
// Called from admin.html with the signed-in admin's access token.
import { createClient } from "npm:@supabase/supabase-js@2.49.8";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

const PLANS: Record<string, { fee: number; months: number }> = {
  Monthly: { fee: 5000, months: 1 },
  Quarterly: { fee: 13500, months: 3 },
  Yearly: { fee: 48000, months: 12 },
};

const clean = (v: unknown, max = 120) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const emailOk = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Use POST." }, 405);

  const url = Deno.env.get("SUPABASE_URL")!;
  const service = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });

  // Who is calling? Only an admin may use this endpoint.
  const token = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
  const { data: who, error: whoErr } = await service.auth.getUser(token);
  if (whoErr || !who?.user) return json({ error: "Sign in again: your session has expired." }, 401);
  const { data: prof } = await service.from("profiles").select("role").eq("id", who.user.id).maybeSingle();
  if (prof?.role !== "admin") return json({ error: "Only the admin can do this." }, 403);

  let body: Record<string, unknown>;
  try { body = await req.json(); } catch { return json({ error: "The request was not valid JSON." }, 400); }
  const action = clean(body.action, 40);

  // Next code such as ZF-0021 or ZS-09
  const nextCode = async (table: "members" | "staff", prefix: string, pad: number) => {
    const { data } = await service.from(table).select("code").like("code", prefix + "%");
    const max = (data || []).reduce((m, r) => Math.max(m, parseInt(String(r.code).slice(prefix.length)) || 0), 0);
    return prefix + String(max + 1).padStart(pad, "0");
  };

  // Create a login when email and password are both given
  const makeLogin = async (email: string, password: string, role: "staff" | "member", full_name: string) => {
    if (!email && !password) return { id: null as string | null };
    if (!emailOk(email)) throw new Error("Enter a valid email address.");
    if (password.length < 8) throw new Error("The password needs at least 8 characters.");
    const { data, error } = await service.auth.admin.createUser({
      email, password, email_confirm: true,
      app_metadata: { role }, user_metadata: { full_name },
    });
    if (error) throw new Error(/already/i.test(error.message) ? "That email already has an account." : error.message);
    const id = data.user!.id;
    const { error: pErr } = await service.from("profiles").insert({ id, role, full_name });
    if (pErr) { await service.auth.admin.deleteUser(id); throw new Error(pErr.message); }
    return { id };
  };

  try {
    if (action === "create_member") {
      const full_name = clean(body.full_name);
      if (!full_name) return json({ error: "Enter the member's full name." }, 400);
      const plan = PLANS[clean(body.plan, 20)] ? clean(body.plan, 20) : "Monthly";
      const email = clean(body.email).toLowerCase();
      const login = await makeLogin(email, String(body.password || ""), "member", full_name);
      const trainer_id = clean(body.trainer_id, 40) || null;
      const today = new Date().toISOString().slice(0, 10);
      const paid = body.paid_now === true;
      const { data: m, error } = await service.from("members").insert({
        user_id: login.id, code: await nextCode("members", "ZF-", 4), full_name, email: email || null,
        phone: clean(body.phone, 30) || null, plan, trainer_id, join_date: today, last_payment: paid ? today : null,
      }).select().single();
      if (error) { if (login.id) await service.auth.admin.deleteUser(login.id); throw new Error(error.message); }
      if (paid) {
        const p = PLANS[plan];
        await service.from("payments").insert({
          member_id: m.id, plan, with_trainer: !!trainer_id,
          amount: p.fee + (trainer_id ? 8000 * p.months : 0), paid_on: today, method: clean(body.method, 30) || "Cash",
        });
      }
      return json({ member: m });
    }

    if (action === "create_staff") {
      const full_name = clean(body.full_name);
      if (!full_name) return json({ error: "Enter the staff member's full name." }, 400);
      const email = clean(body.email).toLowerCase();
      const login = await makeLogin(email, String(body.password || ""), "staff", full_name);
      const num = (v: unknown) => Math.max(0, Math.round(Number(v) || 0));
      const { data: s, error } = await service.from("staff").insert({
        user_id: login.id, code: await nextCode("staff", "ZS-", 2), full_name, email: email || null,
        phone: clean(body.phone, 30) || null, role_title: clean(body.role_title, 60) || "Trainer",
        specialty: clean(body.specialty) || null, years: body.years ? num(body.years) : null,
        base_salary: num(body.base_salary), bonus: num(body.bonus), paid: false,
      }).select().single();
      if (error) { if (login.id) await service.auth.admin.deleteUser(login.id); throw new Error(error.message); }
      return json({ staff: s });
    }

    if (action === "delete_member" || action === "delete_staff") {
      const table = action === "delete_member" ? "members" : "staff";
      const id = clean(body.id, 40);
      const { data: row } = await service.from(table).select("id, user_id").eq("id", id).maybeSingle();
      if (!row) return json({ error: "That person no longer exists." }, 404);
      if (row.user_id === who.user.id) return json({ error: "You can't remove your own admin account." }, 400);
      const { error } = await service.from(table).delete().eq("id", id);
      if (error) throw new Error(error.message);
      if (row.user_id) await service.auth.admin.deleteUser(row.user_id);
      return json({ removed: id });
    }

    return json({ error: "Unknown action." }, 400);
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : String(e) }, 400);
  }
});
