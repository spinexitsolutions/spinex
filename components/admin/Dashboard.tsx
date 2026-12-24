"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Cpu, HardDrive, MemoryStick, Server } from "lucide-react";
import { ArrowDownRight, ArrowUpRight, BellRing, Hourglass, Minus, Trophy, MessageCircleReply, CalendarClock, LifeBuoy, ReceiptIndianRupee, FileText, GraduationCap, Image as ImageIcon, Inbox, IndianRupee, Loader2, TrendingUp, Award, Briefcase } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { leadStatusLabel, LEAD_SOURCES, type LeadStatus } from "@/lib/leads";
import { statusLabel, type Status } from "@/lib/interns";
import { useBadgeCounts } from "./live";
import { Ph, type PhName } from "./ph-icons";

type Stats = {
  months: string[];
  leads?: {
    total: number; newThisWeek: number; byStatus: Record<string, number>; bySource: Record<string, number>;
    perMonth: { all: number; won: number }[]; wonValue: number; followUpsDue: number; topServices: [string, number][];
    latest: { id: string; name: string; status: LeadStatus; source: string; createdAt: string }[];
    week?: { leads: number; leadsBefore: number; won: number; wonBefore: number; wonValue: number; answered: number; waiting: number; waitHours: number; bySource: [string, number][] };
  };
  people?: { interns: number; jobApplicants: number; byStatus: Record<string, number>; certificates: number; perMonth: number[] };
  content?: { published: number; drafts: number; images: number };
  today?: { newLeads?: number; followUps?: number; callsToday?: number; nextCall?: { time: string; name: string } | null; unpaid?: number; unpaidCount?: number; overdue?: number; openRequests?: number };
};

const PALETTE = ["#6E59D9", "#A595FB", "#120F1B", "#34C78C", "#FFBD2E", "#FF7896", "#C2B6FF"];

type Shortcut = { id: string; label: string; where: string; Icon: LucideIcon };

export default function Dashboard({ go, name, shortcuts = [] }: { go: (s: string) => void; name: string; shortcuts?: Shortcut[] }) {
  const [stats, setStats] = useState<Stats | null>(null);
  const badges = useBadgeCounts();
  const [error, setError] = useState("");

  useEffect(() => {
    fetch("/api/admin/stats")
      .then(async (r) => {
        const d = await r.json();
        if (!r.ok) throw new Error(d.error || "Couldn't load the dashboard.");
        setStats(d);
      })
      .catch((e) => setError(e.message));
  }, []);

  const hour = new Date().getHours();
  const greet = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";

  if (error) return <p className="rounded-2xl bg-red-50 p-5 text-sm text-red-700">{error}</p>;
  if (!stats) return <div className="grid place-items-center rounded-3xl border border-line bg-white p-16 text-muted"><Loader2 className="animate-spin" /></div>;

  const { leads, content, months } = stats;
  const t = stats.today ?? {};
  const work: { key: string; Icon: LucideIcon; label: string; value: string | number; sub?: string; hot: boolean; go: string }[] = [];
  if (t.newLeads !== undefined) work.push({ key: "new", Icon: Inbox, label: "New leads to call", value: t.newLeads, sub: t.newLeads ? "Not contacted yet" : "All contacted", hot: t.newLeads > 0, go: "leads" });
  if (t.followUps !== undefined) work.push({ key: "fu", Icon: BellRing, label: "Follow-ups for today", value: t.followUps, sub: t.followUps ? "Due today or late" : "Nothing due", hot: t.followUps > 0, go: "leads" });
  if (t.callsToday !== undefined) work.push({ key: "calls", Icon: CalendarClock, label: "Calls today", value: t.callsToday, sub: t.nextCall ? `Next: ${t.nextCall.time}${t.nextCall.name ? ` · ${t.nextCall.name}` : ""}` : "No calls booked", hot: t.callsToday > 0, go: "bookings" });
  if (t.unpaid !== undefined) work.push({ key: "pay", Icon: ReceiptIndianRupee, label: "Payment to collect", value: `₹${t.unpaid.toLocaleString("en-IN")}`, sub: t.unpaidCount ? `${t.unpaidCount} invoice${t.unpaidCount === 1 ? "" : "s"}${t.overdue ? `, ${t.overdue} overdue` : ""}` : "All invoices paid", hot: (t.overdue ?? 0) > 0, go: "billing" });
  if (t.openRequests !== undefined) work.push({ key: "sup", Icon: LifeBuoy, label: "Open support requests", value: t.openRequests, sub: t.openRequests ? "Clients waiting" : "None open", hot: t.openRequests > 0, go: "clients" });

  // One list of what needs you today, most urgent first.
  const n = (k: string) => badges[k]?.count ?? 0;
  const todo: { key: string; icon: PhName; tone: string; title: string; sub: string; action: string; go: string }[] = [];
  if (t.newLeads) todo.push({ key: "new", icon: "phone", tone: "bg-lav-100 text-lav-700", title: `Call ${t.newLeads} new lead${t.newLeads === 1 ? "" : "s"}`, sub: "Not contacted yet", action: "Open leads", go: "leads" });
  if (t.followUps) todo.push({ key: "fu", icon: "clock", tone: "bg-amber-50 text-amber-700", title: `${t.followUps} follow-up${t.followUps === 1 ? " is" : "s are"} due`, sub: "Due today or late", action: "Open", go: "followups" });
  if (t.callsToday) todo.push({ key: "calls", icon: "video-camera", tone: "bg-sky-50 text-sky-700", title: `${t.callsToday} call${t.callsToday === 1 ? "" : "s"} booked today`, sub: t.nextCall ? `Next: ${t.nextCall.time}${t.nextCall.name ? ` · ${t.nextCall.name}` : ""}` : "See the times", action: "See calls", go: "bookings" });
  if (t.unpaid) todo.push({ key: "pay", icon: "currency-inr", tone: "bg-emerald-50 text-emerald-700", title: `Collect ₹${t.unpaid.toLocaleString("en-IN")}`, sub: `${t.unpaidCount ?? 0} invoice${t.unpaidCount === 1 ? "" : "s"}${t.overdue ? `, ${t.overdue} overdue` : ""}`, action: "Open", go: "billing" });
  if (t.openRequests) todo.push({ key: "sup", icon: "chat-circle-text", tone: "bg-rose-50 text-rose-700", title: `${t.openRequests} support request${t.openRequests === 1 ? "" : "s"} open`, sub: "Clients waiting for you", action: "Open", go: "clients" });
  if (n("attendance")) todo.push({ key: "leave", icon: "calendar-check", tone: "bg-sky-50 text-sky-700", title: `${n("attendance")} leave request${n("attendance") === 1 ? "" : "s"}`, sub: "Waiting for your yes or no", action: "Review", go: "attendance" });
  if (n("interns")) todo.push({ key: "apps", icon: "graduation-cap", tone: "bg-pink-50 text-pink-700", title: `${n("interns")} new application${n("interns") === 1 ? "" : "s"}`, sub: "Interns and job applicants", action: "See", go: "interns" });
  if (n("billing")) todo.push({ key: "bill", icon: "receipt", tone: "bg-emerald-50 text-emerald-700", title: `${n("billing")} update${n("billing") === 1 ? "" : "s"} on quotes`, sub: "Accepted, changes asked or paid", action: "Open", go: "billing" });
  void work;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-[28px] font-semibold leading-tight tracking-tight">{greet}, {name.split(" ")[0]}</h1>
          <p className="mt-1 text-[14px] text-muted">{new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" })}{todo.length ? ` · ${todo.length} thing${todo.length === 1 ? "" : "s"} need you today. Start with number 1.` : " · Nothing waiting. All caught up."}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => go("leads")} className="inline-flex h-10 items-center gap-2 rounded-full bg-white px-4 text-[13px] font-semibold shadow-[inset_0_0_0_1px_rgba(20,16,40,0.1)] hover:bg-mist"><Ph name="plus" size={15} /> Add a lead</button>
          <button type="button" onClick={() => go("billing")} className="inline-flex h-10 items-center gap-2 rounded-full bg-ink px-4 text-[13px] font-semibold text-white hover:bg-ink/85"><Ph name="file-text" size={15} /> New quote</button>
        </div>
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.35fr_1fr]">
        <section className="rounded-[20px] bg-white p-5 shadow-[0_0_0_1px_rgba(20,16,40,0.05),0_18px_40px_-32px_rgba(30,20,70,0.3)] sm:p-6" data-today>
          <div className="flex items-center justify-between gap-3">
            <div><p className="text-[15.5px] font-semibold">Do these today</p><p className="text-[12.5px] text-muted">Sorted by what matters most</p></div>
            {todo.length > 0 && <span className="rounded-full bg-lav-100 px-2.5 py-1 text-[11.5px] font-semibold text-lav-700">{todo.length} left</span>}
          </div>
          {todo.length ? (
            <ol className="mt-3">
              {todo.map((w, i) => (
                <li key={w.key} className="flex items-center gap-3 border-t border-ink/[0.06] py-3">
                  <span className="grid h-[22px] w-[22px] shrink-0 place-items-center rounded-full border-[1.5px] border-ink/15 text-[11px] text-muted">{i + 1}</span>
                  <span className={`grid h-[34px] w-[34px] shrink-0 place-items-center rounded-[10px] ${w.tone}`}><Ph name={w.icon} size={16} /></span>
                  <span className="min-w-0 flex-1"><span className="block truncate text-[13.5px] font-semibold">{w.title}</span><span className="block truncate text-[12.5px] text-muted">{w.sub}</span></span>
                  <button type="button" onClick={() => go(w.go)} className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border border-ink/[0.09] bg-white px-3 text-[12.5px] font-medium hover:border-lav-300 hover:text-lav-700">{w.action} <Ph name="arrow-right" size={13} /></button>
                </li>
              ))}
            </ol>
          ) : (
            <p className="mt-4 rounded-2xl bg-emerald-50 px-4 py-6 text-center text-sm font-medium text-emerald-800">Nothing waiting for you. Nice work.</p>
          )}
        </section>
        <div className="grid content-start gap-4">
          {leads && <Card title="Leads per month" note="Last 6 months. The darker part of each bar is leads you won."><Bars labels={months} series={leads.perMonth.map((m) => [m.all, m.won])} /></Card>}
        </div>
      </div>

      {leads?.week && <WeekReport w={leads.week} go={go} />}

      {shortcuts.length > 0 && (
        <section data-admin-shortcuts>
          <p className="mb-2.5 text-[11.5px] font-bold uppercase tracking-[0.1em] text-muted">What do you want to change?</p>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
            {shortcuts.map((x) => (
              <button key={x.id} type="button" onClick={() => go(x.id)} className="rounded-2xl border border-line bg-white p-4 text-left transition hover:border-lav-300 hover:shadow-[0_16px_30px_-22px_rgba(87,69,181,0.5)]">
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-lav-100 text-lav-600"><x.Icon size={19} /></span>
                <span className="mt-3 block text-[14.5px] font-semibold">{x.label}</span>
                <span className="block truncate text-xs text-muted">{x.where}</span>
              </button>
            ))}
          </div>
        </section>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {leads && <Kpi Icon={Inbox} label="New leads this week" value={leads.newThisWeek} onClick={() => go("leads")} />}
        {leads && <Kpi Icon={IndianRupee} label="Won so far" value={`₹${leads.wonValue.toLocaleString("en-IN")}`} />}
        {leads && <Kpi Icon={TrendingUp} label="Win rate" value={`${leads.total ? Math.round(((leads.byStatus.won ?? 0) / leads.total) * 100) : 0}%`} />}
        {content && <Kpi Icon={FileText} label="Blog posts live" value={content.published} onClick={() => go("blog")} />}
        {content && <Kpi Icon={ImageIcon} label="Images in media" value={content.images} onClick={() => go("media")} />}
      </div>

      {leads && (
        <div className="grid gap-6 xl:grid-cols-[1fr_1fr]">
          <Card title="Where leads come from">
            <HBars data={Object.entries(leads.bySource).map(([k, v]) => [LEAD_SOURCES[k as keyof typeof LEAD_SOURCES] ?? k, v])} />
          </Card>
          <Card title="Lead status">
            <Donut data={Object.entries(leads.byStatus).map(([k, v]) => [leadStatusLabel[k as LeadStatus] ?? k, v])} />
          </Card>
        </div>
      )}

      {leads && (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card title="Most asked services">
            {leads.topServices.length ? <HBars data={leads.topServices} /> : <Empty />}
          </Card>
          <Card title="Latest leads">
            {leads.latest.length ? (
              <ul className="divide-y divide-line">
                {leads.latest.map((l) => (
                  <li key={l.id} className="flex items-center justify-between gap-3 py-2.5">
                    <span className="min-w-0">
                      <span className="block truncate font-medium">{l.name}</span>
                      <span className="text-xs text-muted">{new Date(l.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}</span>
                    </span>
                    <span className="rounded-full bg-mist px-2.5 py-0.5 text-xs">{leadStatusLabel[l.status] ?? l.status}</span>
                  </li>
                ))}
              </ul>
            ) : <Empty />}
          </Card>
        </div>
      )}


    </div>
  );
}

// Interns and job applicants charts, shown on People > Applications.
export function PeopleCharts() {
  const [stats, setStats] = useState<Stats | null>(null);
  useEffect(() => { fetch("/api/admin/stats").then((r) => (r.ok ? r.json() : null)).then((d) => d && setStats(d)).catch(() => undefined); }, []);
  const people = stats?.people;
  if (!stats || !people) return null;
  return (
    <div className="mb-6 grid gap-4 lg:grid-cols-2" data-people-charts>
      <Card title="Applications per month" note="Interns and job applicants together.">
        <Bars labels={stats.months} series={people.perMonth.map((n) => [n, 0])} />
      </Card>
      <Card title="Interns by status">
        <Donut data={Object.entries(people.byStatus).map(([k, v]) => [statusLabel[k as Status] ?? k, v])} />
      </Card>
    </div>
  );
}

// Server size and use: processors, memory and disk (only shown to people who can see Integrations).
type ServerInfo = { cpu: { cores: number; model: string; load: number[] }; memory: { totalGb: number; usedGb: number; freeGb: number }; disk: { totalGb: number; usedGb: number; freeGb: number }; uptimeDays: number; app: { memoryMb: number } };
export function ServerCard() {
  const [d, setD] = useState<ServerInfo | null>(null);
  useEffect(() => {
    let alive = true;
    const load = () => fetch("/api/admin/server").then((r) => (r.ok ? r.json() : null)).then((x) => alive && x && setD(x)).catch(() => undefined);
    load();
    const t = setInterval(load, 30000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, []);
  if (!d) return null;
  const cpuPct = Math.min(100, Math.round((d.cpu.load[0] / Math.max(1, d.cpu.cores)) * 100));
  const rows: { Icon: LucideIcon; label: string; pct: number; text: string }[] = [
    { Icon: Cpu, label: "Processor", pct: cpuPct, text: `${cpuPct}% busy · ${d.cpu.cores} cores` },
    { Icon: MemoryStick, label: "Memory (RAM)", pct: d.memory.totalGb ? Math.round((d.memory.usedGb / d.memory.totalGb) * 100) : 0, text: `${d.memory.usedGb} of ${d.memory.totalGb} GB used · ${d.memory.freeGb} GB free` },
    { Icon: HardDrive, label: "Disk", pct: d.disk.totalGb ? Math.round((d.disk.usedGb / d.disk.totalGb) * 100) : 0, text: `${d.disk.usedGb} of ${d.disk.totalGb} GB used · ${d.disk.freeGb} GB free` },
  ];
  const worst = Math.max(...rows.map((r) => r.pct));
  const state = worst > 85 ? ["Needs attention", "bg-red-50 text-red-700", "bg-red-500"] : worst > 65 ? ["Busy", "bg-amber-50 text-amber-800", "bg-amber-500"] : ["All good", "bg-emerald-50 text-emerald-700", "bg-emerald-500"];
  return (
    <section className="overflow-clip rounded-[22px] bg-white shadow-[0_0_0_1px_rgba(20,16,40,0.05),0_1px_2px_rgba(20,16,40,0.03),0_18px_40px_-32px_rgba(30,20,70,0.3)]" data-server-card>
      <div className="flex flex-wrap items-center gap-3 border-b border-ink/[0.06] px-5 py-4 sm:px-6">
        <span className="grid h-9 w-9 place-items-center rounded-xl bg-lav-100 text-lav-700"><Server size={17} /></span>
        <div className="min-w-0 flex-1">
          <h3 className="text-[15.5px] font-semibold tracking-tight">Server health</h3>
          <p className="text-[12.5px] text-muted">Running {d.uptimeDays} days · website uses {d.app.memoryMb} MB · updates every 30 s</p>
        </div>
        <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[12px] font-semibold ${state[1]}`}><span className={`h-1.5 w-1.5 animate-pulse rounded-full ${state[2]}`} />{state[0]}</span>
      </div>
      <div className="grid divide-y divide-ink/[0.06] sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        {rows.map((r) => {
          const tone = r.pct > 85 ? "#ef4444" : r.pct > 65 ? "#f59e0b" : "#10b981";
          const C = 2 * Math.PI * 26;
          return (
            <div key={r.label} className="flex items-center gap-4 px-5 py-5 sm:px-6">
              <span className="relative grid h-[68px] w-[68px] shrink-0 place-items-center">
                <svg viewBox="0 0 64 64" className="absolute inset-0 -rotate-90" aria-hidden>
                  <circle cx="32" cy="32" r="26" fill="none" stroke="rgba(20,16,40,0.07)" strokeWidth="7" />
                  <circle cx="32" cy="32" r="26" fill="none" stroke={tone} strokeWidth="7" strokeLinecap="round" strokeDasharray={`${(C * r.pct) / 100} ${C}`} style={{ transition: "stroke-dasharray .6s ease" }} />
                </svg>
                <span className="text-[15px] font-semibold tabular-nums">{r.pct}%</span>
              </span>
              <span className="min-w-0">
                <span className="flex items-center gap-1.5 text-[13.5px] font-semibold"><r.Icon size={14} className="text-muted" /> {r.label}</span>
                <span className="mt-0.5 block text-[12px] leading-snug text-muted">{r.text}</span>
              </span>
            </div>
          );
        })}
      </div>
    </section>
  );
}

// "This week": leads, wins and replies in the last 7 days, next to the 7 days before.
function WeekReport({ w, go }: { w: NonNullable<NonNullable<Stats["leads"]>["week"]>; go: (s: string) => void }) {
  const answeredPct = w.leads ? Math.round((w.answered / w.leads) * 100) : 0;
  const from = new Date(Date.now() - 6 * 86400000).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
  const to = new Date().toLocaleDateString("en-IN", { day: "numeric", month: "short" });
  const tiles: { Icon: LucideIcon; label: string; value: string | number; change?: [number, number]; sub?: string; warn?: boolean }[] = [
    { Icon: Inbox, label: "New leads", value: w.leads, change: [w.leads, w.leadsBefore] },
    { Icon: Trophy, label: "Won", value: w.won, change: [w.won, w.wonBefore], sub: w.wonValue ? `₹${w.wonValue.toLocaleString("en-IN")}` : undefined },
    { Icon: MessageCircleReply, label: "Answered", value: `${answeredPct}%`, sub: w.leads ? `${w.answered} of ${w.leads} leads contacted` : "No leads this week" },
    { Icon: Hourglass, label: "Waiting for a reply", value: w.waiting, sub: w.waiting ? `New for over ${w.waitHours} hour${w.waitHours === 1 ? "" : "s"}` : "Nobody waiting", warn: w.waiting > 0 },
  ];
  return (
    <section className="rounded-3xl border border-line bg-white p-5 sm:p-6" data-week-report>
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h3 className="font-display text-lg font-semibold">This week</h3>
          <p className="text-sm text-muted">{from} – {to}, compared with the 7 days before</p>
        </div>
        <button type="button" onClick={() => go("leads")} className="inline-flex items-center gap-1 text-sm font-semibold text-lav-700 hover:text-ink">Open leads <ArrowUpRight size={15} /></button>
      </div>
      <div className="mt-5 grid gap-6 lg:grid-cols-[1.6fr_1fr]">
        <div className="grid grid-cols-2 gap-3">
          {tiles.map((t) => (
            <button key={t.label} type="button" onClick={() => go("leads")} className={`rounded-2xl p-4 text-left transition ${t.warn ? "bg-amber-50 ring-1 ring-amber-200 hover:ring-amber-300" : "bg-mist hover:bg-lav-100/60"}`}>
              <span className={`flex items-center gap-2 text-sm ${t.warn ? "text-amber-800" : "text-muted"}`}><t.Icon size={15} /> {t.label}</span>
              <span className="mt-1.5 flex items-baseline gap-2">
                <span className="font-display text-3xl font-semibold tabular-nums">{t.value}</span>
                {t.change && <Change now={t.change[0]} before={t.change[1]} />}
              </span>
              {t.sub && <span className={`mt-0.5 block truncate text-xs ${t.warn ? "text-amber-700" : "text-muted"}`}>{t.sub}</span>}
            </button>
          ))}
        </div>
        <div>
          <p className="mb-3 text-sm font-semibold">Where this week&apos;s leads came from</p>
          {w.bySource.length ? <HBars data={w.bySource.map(([k, v]) => [LEAD_SOURCES[k as keyof typeof LEAD_SOURCES] ?? k, v])} /> : <Empty />}
        </div>
      </div>
    </section>
  );
}

// Up or down against last week.
function Change({ now, before }: { now: number; before: number }) {
  const d = now - before;
  if (!d) return <span className="inline-flex items-center gap-0.5 text-xs text-muted"><Minus size={12} /> same as last week</span>;
  const up = d > 0;
  return (
    <span className={`inline-flex items-center gap-0.5 text-xs font-semibold ${up ? "text-emerald-600" : "text-red-600"}`}>
      {up ? <ArrowUpRight size={13} /> : <ArrowDownRight size={13} />}{Math.abs(d)} vs last week
    </span>
  );
}

function Kpi({ Icon, label, value, tone, onClick }: { Icon: typeof Inbox; label: string; value: number | string; tone?: "red"; onClick?: () => void }) {
  const Tag = onClick ? "button" : "div";
  return (
    <Tag onClick={onClick} className={`rounded-2xl border p-4 text-left transition-colors ${tone === "red" ? "border-red-200 bg-red-50" : "border-line bg-white"} ${onClick ? "hover:border-ink" : ""}`}>
      <Icon size={18} className={tone === "red" ? "text-red-600" : "text-lav-600"} />
      <p className="mt-3 font-display text-3xl font-semibold">{value}</p>
      <p className="text-sm text-muted">{label}</p>
    </Tag>
  );
}

function Card({ title, note, children }: { title: string; note?: string; children: React.ReactNode }) {
  return (
    <section className="rounded-3xl border border-line bg-white p-6">
      <h3 className="font-display text-lg font-semibold">{title}</h3>
      {note && <p className="mt-0.5 text-sm text-muted">{note}</p>}
      <div className="mt-5">{children}</div>
    </section>
  );
}

const Empty = () => <p className="py-8 text-center text-sm text-muted">No data yet.</p>;

// Vertical bars; each item is [total, highlighted part].
function Bars({ labels, series }: { labels: string[]; series: [number, number][] }) {
  const max = Math.max(1, ...series.map((s) => s[0]));
  if (series.every((s) => s[0] === 0)) return <Empty />;
  return (
    <div className="flex h-56 items-end gap-3">
      {series.map(([all, part], i) => (
        <div key={i} className="flex h-full flex-1 flex-col items-center justify-end gap-2">
          <span className="text-xs font-semibold">{all}</span>
          <div className="relative w-full max-w-[56px] overflow-hidden rounded-t-xl bg-lav-200" style={{ height: `${(all / max) * 100}%`, minHeight: all ? 6 : 2 }}>
            <motion.div initial={{ scaleY: 0 }} animate={{ scaleY: 1 }} transition={{ duration: 0.7, delay: i * 0.05 }} className="absolute inset-0 origin-bottom bg-lav-400" />
            {part > 0 && <motion.div initial={{ height: 0 }} animate={{ height: `${(part / all) * 100}%` }} transition={{ duration: 0.7, delay: 0.3 + i * 0.05 }} className="absolute inset-x-0 bottom-0 bg-lav-700" />}
          </div>
          <span className="text-xs text-muted">{labels[i]}</span>
        </div>
      ))}
    </div>
  );
}

function HBars({ data }: { data: [string, number][] }) {
  const max = Math.max(1, ...data.map((d) => d[1]));
  if (!data.length) return <Empty />;
  return (
    <ul className="space-y-3">
      {data.map(([label, n], i) => (
        <li key={label}>
          <div className="mb-1 flex justify-between text-sm"><span className="truncate pr-2">{label}</span><span className="font-semibold">{n}</span></div>
          <div className="h-2.5 overflow-hidden rounded-full bg-mist">
            <motion.div initial={{ width: 0 }} animate={{ width: `${(n / max) * 100}%` }} transition={{ duration: 0.7, delay: i * 0.06 }} className="h-full rounded-full" style={{ background: PALETTE[i % PALETTE.length] }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

function Donut({ data }: { data: [string, number][] }) {
  const total = data.reduce((n, d) => n + d[1], 0);
  if (!total) return <Empty />;
  const r = 60, c = 2 * Math.PI * r;
  let offset = 0;
  return (
    <div className="flex flex-wrap items-center gap-6">
      <svg viewBox="0 0 160 160" className="h-40 w-40 -rotate-90" aria-hidden>
        <circle cx="80" cy="80" r={r} fill="none" stroke="#F5F3FA" strokeWidth="22" />
        {data.map(([label, n], i) => {
          const len = (n / total) * c;
          const el = <circle key={label} cx="80" cy="80" r={r} fill="none" stroke={PALETTE[i % PALETTE.length]} strokeWidth="22" strokeDasharray={`${len} ${c - len}`} strokeDashoffset={-offset} />;
          offset += len;
          return el;
        })}
      </svg>
      <ul className="space-y-1.5 text-sm">
        {data.map(([label, n], i) => (
          <li key={label} className="flex items-center gap-2">
            <span className="h-3 w-3 rounded-full" style={{ background: PALETTE[i % PALETTE.length] }} />
            {label} <span className="font-semibold">{n}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
