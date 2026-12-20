// The morning report: one email to the owner with what needs attention today (leads, follow-ups, calls,
// money to collect, support requests and new applications). Sent once a day at the reminder hour.
import { getDb } from "./db";
import { billingCol, getProfile, toBill } from "./billing-db";
import { computeTotals } from "./billing";
import { leadTeam } from "./team";
import { emailPerson } from "./notify";
import { writeState } from "./settings-db";

const inr = (n: number) => `₹${Math.round(n).toLocaleString("en-IN")}`;
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export async function runMorningReport(origin: string) {
  const db = await getDb();
  const today = new Date(Date.now() + 5.5 * 3600e3).toISOString().slice(0, 10);
  const dayAgo = new Date(Date.now() - 24 * 3600e3).toISOString();
  const leads = db.collection("leads");
  const [newYesterday, notCalled, followUps, calls, openRequests, applications] = await Promise.all([
    leads.countDocuments({ createdAt: { $gte: dayAgo } }),
    leads.countDocuments({ status: "new" }),
    leads.countDocuments({ followUp: { $gt: "", $lte: today }, status: { $nin: ["won", "lost"] } }),
    db.collection("bookings").find({ date: today, status: "confirmed" }, { projection: { time: 1, name: 1 } }).sort({ time: 1 }).limit(20).toArray(),
    db.collection("portal_tickets").countDocuments({ status: { $ne: "closed" } }),
    db.collection("interns").countDocuments({ createdAt: { $gte: dayAgo } }),
  ]);
  let unpaid = 0;
  let overdue = 0;
  const docs = await (await billingCol()).find({ type: "invoice", status: { $in: ["unpaid", "partly-paid"] } }).limit(2000).toArray();
  const profile = await getProfile();
  for (const d of docs) {
    const b = toBill(d);
    const bal = computeTotals(b, profile).balance;
    unpaid += bal;
    if (b.dueDate && b.dueDate < today && bal > 0) overdue++;
  }

  const todo: string[] = [];
  if (notCalled) todo.push(`• Call ${plural(notCalled, "new lead")} (not contacted yet)`);
  if (followUps) todo.push(`• ${plural(followUps, "follow-up")} due today or late`);
  if (calls.length) todo.push(`• ${plural(calls.length, "call")} booked today${calls[0] ? `, first at ${calls[0].time}${calls[0].name ? ` with ${calls[0].name}` : ""}` : ""}`);
  if (unpaid > 0) todo.push(`• Collect ${inr(unpaid)} from ${plural(docs.length, "invoice")}${overdue ? ` (${overdue} overdue)` : ""}`);
  if (openRequests) todo.push(`• ${plural(openRequests, "support request")} open`);
  if (applications) todo.push(`• ${plural(applications, "new application")} since yesterday`);

  const owner = (await leadTeam()).find((m) => m.id === "env");
  if (!owner?.email) {
    await writeState("automation", { lastMorningReport: today, lastMorningReportResult: "no email to send to" });
    return { skipped: "no email" };
  }
  const ok = await emailPerson(
    owner.email,
    todo.length ? `Today: ${plural(todo.length, "thing")} need you` : "Today: all caught up",
    "Good morning! Here is your day",
    [
      `Since yesterday: ${plural(newYesterday, "new lead")}.`,
      todo.length ? todo.join("\n") : "Nothing is waiting for you today. Nice work.",
    ],
    { label: "Open the admin", url: `${origin}/admin` },
  );
  await writeState("automation", { lastMorningReport: today, lastMorningReportResult: ok ? `sent, ${todo.length} to-dos` : "email failed" });
  return { sent: ok, todo: todo.length };
}
