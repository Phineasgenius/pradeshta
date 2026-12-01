import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

// Runs the sweep (assignment + escalation) and emails any escalation that has a
// contact address and hasn't been sent yet. Vercel Cron calls this with
// "Authorization: Bearer $CRON_SECRET" when the CRON_SECRET env var is set.

type IssueInfo = {
  category: string | null;
  description: string | null;
  address: string | null;
  due_at: string | null;
  report_count: number | null;
};

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

async function run(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    return NextResponse.json({ error: "supabase env missing" }, { status: 500 });
  }
  const db = createClient(url, key, { auth: { persistSession: false } });

  const { data: swept, error: sweepErr } = await db.rpc("run_sweep", { p_limit: 100 });
  if (sweepErr) console.error("run_sweep failed:", sweepErr.message);

  const resendKey = process.env.RESEND_API_KEY;
  if (!resendKey) {
    return NextResponse.json({ swept, emailed: 0, note: "RESEND_API_KEY missing" });
  }

  const { data: pending, error } = await db
    .from("escalation_log")
    .select("id, issue_id, level, authority_name, contact_email, issues(category, description, address, due_at, report_count)")
    .is("emailed_at", null)
    .not("contact_email", "is", null)
    .order("created_at")
    .limit(25);
  if (error) {
    return NextResponse.json({ swept, error: error.message }, { status: 500 });
  }

  const site = process.env.NEXT_PUBLIC_SITE_URL ?? "https://pradeshta.vercel.app";
  const from = process.env.RESEND_FROM ?? process.env.EMAIL_FROM ?? "Pradeshta <onboarding@resend.dev>";
  let emailed = 0;
  let failed = 0;

  for (const row of pending ?? []) {
    const raw = row.issues as unknown;
    const issue = (Array.isArray(raw) ? raw[0] : raw) as IssueInfo | null;
    const link = `${site}/issues/${row.issue_id}`;
    const category = (issue?.category ?? "civic").replace(/_/g, " ");
    const lines = [
      `A ${category} complaint has passed its resolution deadline and is escalated to ${row.authority_name} (level ${row.level}).`,
      issue?.address ? `Location: ${issue.address}` : null,
      issue?.report_count && issue.report_count > 1 ? `Reported by ${issue.report_count} citizens.` : null,
      issue?.due_at ? `Deadline was: ${new Date(issue.due_at).toUTCString()}` : null,
      issue?.description ? `Details: ${issue.description.slice(0, 400)}` : null,
      `View the complaint: ${link}`,
    ].filter(Boolean) as string[];

    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${resendKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from,
        to: [row.contact_email],
        subject: `[Escalation L${row.level}] Overdue ${category} complaint`,
        text: lines.join("\n\n"),
        html: lines.map((l) => `<p>${esc(l)}</p>`).join(""),
      }),
    });

    if (res.ok) {
      await db.from("escalation_log").update({ emailed_at: new Date().toISOString() }).eq("id", row.id);
      emailed++;
    } else {
      failed++;
      console.error("escalation email failed:", row.id, res.status);
    }
  }

  return NextResponse.json({ swept, emailed, failed });
}

export const GET = run;
export const POST = run;
