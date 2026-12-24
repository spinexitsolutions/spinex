"use client";

import { useCallback, useEffect, useState } from "react";
import { Activity, BellRing, Hourglass, CalendarClock, CheckCircle2, Copy, DatabaseBackup, Download, History, Loader2, Play, RefreshCw, Save, TriangleAlert, Upload, Workflow } from "lucide-react";

type Settings = { morningReport?: boolean; remindersOn: boolean; reminderHour: number; whatsappSummary: boolean; backupFrequency: string; backupWeekday: number; backupEmail: string; amcRemindersOn: boolean; amcRemindDays: string; amcEmailClient: boolean; unrepliedOn: boolean; unrepliedHours: number };
type Data = {
  settings: Settings;
  state: { lastCron?: string; lastReminders?: string; lastRemindersResult?: string; lastAmc?: string; lastAmcResult?: string; lastBackup?: string; lastBackupOk?: boolean; lastBackupResult?: string; lastRestore?: string; lastRestoreResult?: string; lastUnreplied?: string; lastUnrepliedResult?: string; lastMorningReport?: string; lastMorningReportResult?: string };
  cronUrl: string;
  healthUrl: string;
  vercelCron: boolean;
};

async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, { cache: "no-store", ...init, headers: { "content-type": "application/json", ...(init?.headers ?? {}) } });
  if (res.status === 401) {
    window.location.href = "/admin/login";
    throw new Error("Please log in again.");
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || data.message || "Something went wrong. Try again.");
  return data as T;
}

const when = (iso?: string) => (iso ? new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }) : "never");
const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const hourLabel = (h: number) => `${h % 12 || 12}:00 ${h < 12 ? "AM" : "PM"}`;

export default function AutomationPanel({ goApiKeys }: { goApiKeys: () => void }) {
  const [data, setData] = useState<Data | null>(null);
  const [s, setS] = useState<Settings | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");
  const [note, setNote] = useState<Record<string, { ok: boolean; text: string }>>({});
  const [health, setHealth] = useState<{ ok: boolean; text: string } | null>(null);

  const load = useCallback(async () => {
    try {
      const d = await api<Data>("/api/admin/automation");
      setData(d);
      setS(d.settings);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't load.");
    }
  }, []);
  useEffect(() => { load(); }, [load]);

  if (error) return <div className="rounded-3xl border border-red-200 bg-white p-8 text-center"><p className="font-semibold text-red-700">{error}</p><button onClick={load} className="btn-ghost mt-4"><RefreshCw size={16} /> Try again</button></div>;
  if (!data || !s) return <div className="grid place-items-center rounded-3xl border border-line bg-white p-16 text-muted"><Loader2 className="animate-spin" /></div>;

  const dirty = JSON.stringify(s) !== JSON.stringify(data.settings);
  const save = async () => {
    setBusy("save");
    try {
      const out = await api<Settings>("/api/admin/automation", { method: "PUT", body: JSON.stringify(s) });
      setData({ ...data, settings: out });
      setS(out);
      setNote((n) => ({ ...n, save: { ok: true, text: "Saved" } }));
    } catch (e) {
      setNote((n) => ({ ...n, save: { ok: false, text: e instanceof Error ? e.message : "Couldn't save." } }));
    } finally {
      setBusy("");
    }
  };
  const run = async (job: "reminders" | "backup" | "amc") => {
    setBusy(job);
    try {
      const r = await api<{ ok: boolean; message: string }>("/api/admin/automation/run", { method: "POST", body: JSON.stringify({ job }) });
      setNote((n) => ({ ...n, [job]: { ok: r.ok, text: r.message } }));
      load();
    } catch (e) {
      setNote((n) => ({ ...n, [job]: { ok: false, text: e instanceof Error ? e.message : "Failed." } }));
    } finally {
      setBusy("");
    }
  };
  const checkHealth = async () => {
    setBusy("health");
    try {
      const res = await fetch("/api/health", { cache: "no-store" });
      const j = await res.json().catch(() => ({}));
      setHealth({ ok: res.ok, text: res.ok ? `Website and database are up (answered in ${j.ms ?? "?"} ms).` : `Problem: ${j.status ?? res.status}` });
    } catch {
      setHealth({ ok: false, text: "No answer from the website." });
    } finally {
      setBusy("");
    }
  };
  const copy = (text: string, key: string) => navigator.clipboard?.writeText(text).then(() => setNote((n) => ({ ...n, [key]: { ok: true, text: "Copied" } })));

  const cronOk = data.state.lastCron && Date.now() - new Date(data.state.lastCron).getTime() < 26 * 3600 * 1000;

  const overview: [string, boolean, string][] = [
    ["Scheduler", !!cronOk, cronOk ? "Working" : "Not running"],
    ["Follow-up reminders", !!s.remindersOn, s.remindersOn ? `On · ${hourLabel(s.reminderHour)}` : "Off"],
    ["Unanswered leads", s.unrepliedOn ?? true, (s.unrepliedOn ?? true) ? `After ${s.unrepliedHours ?? 2} h` : "Off"],
    ["Database backup", s.backupFrequency !== "off", s.backupFrequency === "daily" ? "Every day" : s.backupFrequency === "weekly" ? "Every week" : "Off"],
  ];
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4" data-stat-cards>
        {overview.map(([label, on, text]) => (
          <div key={label} className="rounded-[18px] bg-white px-4 py-3.5 shadow-[0_0_0_1px_rgba(20,16,40,0.05),0_14px_34px_-30px_rgba(30,20,70,0.3)]">
            <span className="block text-[12.5px] text-muted">{label}</span>
            <span className={`mt-1.5 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[12.5px] font-semibold ${on ? "bg-emerald-50 text-emerald-700" : label === "Scheduler" ? "bg-amber-50 text-amber-800" : "bg-ink/[0.05] text-muted"}`}><span className={`h-1.5 w-1.5 rounded-full ${on ? "bg-emerald-500" : label === "Scheduler" ? "bg-amber-500" : "bg-ink/25"}`} />{text}</span>
          </div>
        ))}
      </div>
      <Card icon={<Workflow size={18} />} title="1. Scheduler (needed for reminders and backups)" note="Reminders and automatic backups run when a scheduler opens the link below. Set it up once.">
        <p className={`flex items-center gap-2 rounded-xl px-4 py-3 text-sm ${cronOk ? "bg-emerald-50 text-emerald-800" : "bg-amber-50 text-amber-900"}`}>
          {cronOk ? <CheckCircle2 size={16} /> : <TriangleAlert size={16} />}
          {cronOk ? `Working. Last run: ${when(data.state.lastCron)}.` : data.state.lastCron ? `Last run ${when(data.state.lastCron)}: more than a day ago. Check the scheduler.` : "Not set up yet: the link has never been opened."}
        </p>
        <label className="mt-4 block">
          <span className="mb-1.5 block text-[13px] font-semibold">Scheduler link (keep it private)</span>
          <div className="flex gap-2">
            <input readOnly className="input font-mono text-xs" value={data.cronUrl} onFocus={(e) => e.target.select()} />
            <button onClick={() => copy(data.cronUrl, "cron")} className="btn-ghost shrink-0"><Copy size={15} /> Copy</button>
          </div>
          {note.cron && <span className="mt-1 block text-xs text-emerald-700">{note.cron.text}</span>}
        </label>
        <div className="mt-4 rounded-2xl bg-lav-100/30 p-4 text-[13px] leading-relaxed text-muted shadow-[inset_0_0_0_1px_rgb(var(--c-lav-200))]">
          <p className="font-semibold text-ink">Easiest way (free): cron-job.org</p>
          <ol className="mt-1 list-decimal space-y-0.5 pl-5">
            <li>Make a free account on cron-job.org and press <b>Create cronjob</b>.</li>
            <li>Paste the link above as the URL.</li>
            <li>Choose <b>Every 1 hour</b> and save. That&apos;s it.</li>
          </ol>
          <p className="mt-3">On <b>Vercel</b> it runs once a day at 9 AM by itself: just add <code>CRON_SECRET</code> (any long random text) in Vercel → Settings → Environment Variables.{data.vercelCron ? " (Already set.)" : ""}</p>
        </div>
      </Card>

      <Card icon={<BellRing size={18} />} title="2. Follow-up reminders" note="Every morning, each person gets one email listing the leads they should follow up with today (set the date and note on the lead). Leads given to nobody go to you.">
        <Toggle checked={s.remindersOn} onChange={(v) => setS({ ...s, remindersOn: v })} label="Send follow-up reminders" />
        <div className="mt-3"><Toggle checked={s.morningReport !== false} onChange={(v) => setS({ ...s, morningReport: v })} label="Also send me a morning report (new leads, follow-ups, calls, money to collect, requests and applications)" /></div>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1.5 block text-[13px] font-semibold">Send at (India time)</span>
            <select className="input" value={s.reminderHour} onChange={(e) => setS({ ...s, reminderHour: Number(e.target.value) })}>
              {Array.from({ length: 24 }, (_, h) => <option key={h} value={h}>{hourLabel(h)}</option>)}
            </select>
            <span className="mt-1 block text-xs text-muted">Sent the first time the scheduler runs after this hour.</span>
            {data.vercelCron && !cronOk && s.reminderHour > 9 && <span className="mt-1 block text-xs text-amber-700">Vercel runs the scheduler once a day at 9 AM, so pick 9 AM or earlier, or also add cron-job.org (every hour).</span>}
          </label>
          <div className="pt-6"><Toggle checked={s.whatsappSummary} onChange={(v) => setS({ ...s, whatsappSummary: v })} label="Also send me a WhatsApp summary" /></div>
        </div>
        <Status label="Last sent" value={data.state.lastReminders ? `${data.state.lastReminders}: ${data.state.lastRemindersResult ?? ""}` : "never"} />
        <Status label="Morning report" value={data.state.lastMorningReport ? `${data.state.lastMorningReport}: ${data.state.lastMorningReportResult ?? ""}` : "not sent yet"} />
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button onClick={() => run("reminders")} disabled={!!busy} className="btn-ghost">{busy === "reminders" ? <Loader2 size={15} className="animate-spin" /> : <Play size={15} />} Send today&apos;s reminders now</button>
          {note.reminders && <Msg {...note.reminders} />}
        </div>
      </Card>

      <Card icon={<Hourglass size={18} />} title="3. New leads nobody answered" note="If a new lead is still “New” after the time you pick (nobody marked it Contacted or logged a call or message), you get a WhatsApp alert and the person the lead is given to gets an email. One alert per lead, only between 9 AM and 9 PM.">
        <Toggle checked={s.unrepliedOn ?? true} onChange={(v) => setS({ ...s, unrepliedOn: v })} label="Alert me about leads waiting for a reply" />
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1.5 block text-[13px] font-semibold">Alert after</span>
            <select className="input" value={s.unrepliedHours ?? 2} onChange={(e) => setS({ ...s, unrepliedHours: Number(e.target.value) })}>
              {[1, 2, 3, 4, 6, 12, 24].map((h) => <option key={h} value={h}>{h} hour{h === 1 ? "" : "s"}</option>)}
            </select>
            <span className="mt-1 block text-xs text-muted">Checked every time the scheduler runs (every hour).</span>
          </label>
        </div>
        <Status label="Last alert" value={data.state.lastUnreplied ? `${new Date(data.state.lastUnreplied).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}: ${data.state.lastUnrepliedResult ?? ""}` : "none yet"} />
      </Card>

      <Card icon={<CalendarClock size={18} />} title="4. AMC renewal reminders" note="For clients with a maintenance plan (Client portal → client → AMC). Before the plan ends, the client gets a polite renewal email with a “Renew my plan” button, and you get a list of renewals due. Sent at the same time as follow-up reminders.">
        <Toggle checked={s.amcRemindersOn} onChange={(v) => setS({ ...s, amcRemindersOn: v })} label="Send AMC renewal reminders" />
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1.5 block text-[13px] font-semibold">Days before the end</span>
            <input className="input" value={s.amcRemindDays} onChange={(e) => setS({ ...s, amcRemindDays: e.target.value })} placeholder="30, 7, 1, 0" />
            <span className="mt-1 block text-xs text-muted">0 = on the last day. One more email goes 1 day after it ends if it isn&apos;t renewed.</span>
          </label>
          <div className="pt-6"><Toggle checked={s.amcEmailClient} onChange={(v) => setS({ ...s, amcEmailClient: v })} label="Email the client too (off = only me)" /></div>
        </div>
        <Status label="Last checked" value={data.state.lastAmc ? `${data.state.lastAmc}: ${data.state.lastAmcResult ?? ""}` : "never"} />
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button onClick={() => run("amc")} disabled={!!busy} className="btn-ghost">{busy === "amc" ? <Loader2 size={15} className="animate-spin" /> : <Play size={15} />} Check renewals now</button>
          {note.amc && <Msg {...note.amc} />}
        </div>
      </Card>

      <Card icon={<DatabaseBackup size={18} />} title="5. Automatic database backup" note="A full copy of leads, interns, blog posts, quotations, invoices, website content and settings, emailed to you as a .json.gz file. Images and API keys are not included. Passwords are never included.">
        <div className="grid gap-4 sm:grid-cols-3">
          <label className="block">
            <span className="mb-1.5 block text-[13px] font-semibold">How often</span>
            <select className="input" value={s.backupFrequency} onChange={(e) => setS({ ...s, backupFrequency: e.target.value })}>
              <option value="daily">Every day</option>
              <option value="weekly">Once a week</option>
              <option value="off">Off</option>
            </select>
          </label>
          {s.backupFrequency === "weekly" && (
            <label className="block">
              <span className="mb-1.5 block text-[13px] font-semibold">Day</span>
              <select className="input" value={s.backupWeekday} onChange={(e) => setS({ ...s, backupWeekday: Number(e.target.value) })}>
                {DAYS.map((d, i) => <option key={d} value={i}>{d}</option>)}
              </select>
            </label>
          )}
          <label className="block">
            <span className="mb-1.5 block text-[13px] font-semibold">Send to email</span>
            <input className="input" type="email" value={s.backupEmail} onChange={(e) => setS({ ...s, backupEmail: e.target.value })} placeholder="Same as 'Send alerts to'" />
          </label>
        </div>
        <p className="mt-3 text-xs text-muted">Tip: use a separate Gmail just for backups, so they don&apos;t fill your main inbox. Email is set up in <button onClick={goApiKeys} className="font-semibold text-lav-700 underline">API keys → Email alerts</button>.</p>
        <Status label="Last backup" value={data.state.lastBackup ? `${when(data.state.lastBackup)}: ${data.state.lastBackupResult ?? ""}` : "never"} bad={data.state.lastBackup ? data.state.lastBackupOk === false : false} />
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button onClick={() => run("backup")} disabled={!!busy} className="btn-ghost">{busy === "backup" ? <Loader2 size={15} className="animate-spin" /> : <Play size={15} />} Email a backup now</button>
          <a href="/api/admin/backup" className="btn-ghost"><Download size={15} /> Download backup now</a>
          {note.backup && <Msg {...note.backup} />}
        </div>
        <RestoreBox lastRestore={data.state.lastRestore ? `${when(data.state.lastRestore)}: ${data.state.lastRestoreResult ?? ""}` : ""} onDone={load} />
      </Card>

      <div className="flex items-center gap-3">
        <button onClick={save} disabled={!dirty || busy === "save"} className="btn-dark px-5 py-2.5 text-sm disabled:bg-line disabled:text-muted">{busy === "save" ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />} Save settings</button>
        {note.save && <Msg {...note.save} />}
      </div>

      <Card icon={<Activity size={18} />} title="6. Alert when the website is down (uptime monitoring)" note="A website can't tell you it is down, so an outside service checks it every few minutes and alerts you by email or on its phone app.">
        <label className="block">
          <span className="mb-1.5 block text-[13px] font-semibold">Health check link</span>
          <div className="flex gap-2">
            <input readOnly className="input font-mono text-xs" value={data.healthUrl} onFocus={(e) => e.target.select()} />
            <button onClick={() => copy(data.healthUrl, "health")} className="btn-ghost shrink-0"><Copy size={15} /> Copy</button>
          </div>
        </label>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button onClick={checkHealth} disabled={!!busy} className="btn-ghost">{busy === "health" ? <Loader2 size={15} className="animate-spin" /> : <Activity size={15} />} Check now</button>
          {health && <Msg ok={health.ok} text={health.text} />}
        </div>
        <div className="mt-4 rounded-2xl bg-mist p-4 text-sm leading-relaxed text-muted">
          <p className="font-semibold text-ink">Set it up free with UptimeRobot (5 minutes)</p>
          <ol className="mt-1 list-decimal space-y-0.5 pl-5">
            <li>Make a free account on uptimerobot.com and press <b>New monitor</b>.</li>
            <li>Type <b>HTTP(s)</b>, paste the health check link above, check every 5 minutes.</li>
            <li>Pick how you want alerts (email, and the UptimeRobot phone app for instant alerts) and save.</li>
          </ol>
          <p className="mt-2">It alerts you when the website or its database stops answering, and again when it is back.</p>
        </div>
      </Card>
    </div>
  );
}

function Card({ icon, title, note, children }: { icon: React.ReactNode; title: string; note: string; children: React.ReactNode }) {
  const m = title.match(/^(\d+)\.\s*(.*)$/);
  return (
    <section data-admin-sec={m ? m[2].replace(/\s*\(.*\)$/, "") : title} className="scroll-mt-28 overflow-clip rounded-[22px] bg-white shadow-[0_0_0_1px_rgba(20,16,40,0.05),0_1px_2px_rgba(20,16,40,0.03),0_18px_40px_-32px_rgba(30,20,70,0.3)]">
      <div className="flex items-start gap-3.5 border-b border-ink/[0.06] px-5 py-4 sm:px-6">
        <span className="relative grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-lav-100 text-lav-700">{icon}{m && <span className="absolute -right-1 -top-1 grid h-[18px] w-[18px] place-items-center rounded-full bg-ink text-[10px] font-bold text-white">{m[1]}</span>}</span>
        <div className="min-w-0">
          <h3 className="text-[15.5px] font-semibold tracking-tight">{m ? m[2] : title}</h3>
          <p className="mt-0.5 text-[13px] leading-snug text-muted">{note}</p>
        </div>
      </div>
      <div className="p-5 text-[14px] sm:p-6">{children}</div>
    </section>
  );
}

function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <label className="flex cursor-pointer items-center gap-3 rounded-2xl bg-ink/[0.02] px-3.5 py-3 shadow-[inset_0_0_0_1px_rgba(20,16,40,0.06)] transition hover:bg-lav-100/30">
      <span className="min-w-0 flex-1 text-[13.5px] font-semibold">{label}</span>
      <input type="checkbox" className="peer sr-only" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span aria-hidden className={`relative h-[22px] w-[38px] shrink-0 rounded-full transition-colors peer-focus-visible:ring-4 peer-focus-visible:ring-lav-100 ${checked ? "bg-lav-600" : "bg-ink/15"}`}>
        <span className={`absolute top-[3px] h-4 w-4 rounded-full bg-white shadow transition-all ${checked ? "left-[19px]" : "left-[3px]"}`} />
      </span>
    </label>
  );
}

function Status({ label, value, bad }: { label: string; value: string; bad?: boolean }) {
  return <p className={`mt-3 flex items-start gap-2 text-[12.5px] ${bad ? "text-red-700" : "text-muted"}`}><span className={`mt-[5px] h-1.5 w-1.5 shrink-0 rounded-full ${bad ? "bg-red-500" : /never|not /i.test(value) ? "bg-ink/20" : "bg-emerald-500"}`} /><span><span className="font-semibold text-ink/80">{label}:</span> {value}</span></p>;
}

function Msg({ ok, text }: { ok: boolean; text: string }) {
  return <span className={`text-sm ${ok ? "text-emerald-700" : "text-red-700"}`}>{text}</span>;
}

// What each part of a backup is, in plain words.
const PART_LABEL: Record<string, string> = {
  settings: "Website content and settings (pages, services, projects, billing details…)",
  content_versions: "Older versions of website content (History)",
  leads: "Leads / enquiries",
  billing: "Quotations and invoices",
  counters: "Quotation, invoice and certificate numbers",
  interns: "Interns, applicants and certificates",
  posts: "Blog posts",
};

function RestoreBox({ lastRestore, onDone }: { lastRestore: string; onDone: () => void }) {
  const [file, setFile] = useState<File | null>(null);
  const [info, setInfo] = useState<{ createdAt: string; collections: { name: string; count: number }[] } | null>(null);
  const [pick, setPick] = useState<string[]>([]);
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [safety, setSafety] = useState<{ id: string; name: string; at: string }[]>([]);

  const loadSafety = () => fetch("/api/admin/backup/safety").then((r) => (r.ok ? r.json() : [])).then(setSafety).catch(() => undefined);
  useEffect(() => { loadSafety(); }, []);

  const send = async (mode: "inspect" | "restore", f: File) => {
    const fd = new FormData();
    fd.append("file", f);
    fd.append("mode", mode);
    if (mode === "restore") {
      fd.append("confirm", confirm);
      fd.append("collections", JSON.stringify(pick));
    }
    const res = await fetch("/api/admin/backup/restore", { method: "POST", body: fd });
    const d = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(d.error || "Something went wrong.");
    return d;
  };

  const choose = async (f: File | undefined) => {
    setInfo(null); setMsg(null); setConfirm("");
    if (!f) return;
    setFile(f);
    setBusy("inspect");
    try {
      const d = await send("inspect", f);
      setInfo(d);
      setPick(d.collections.map((c: { name: string }) => c.name));
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : "Couldn't read the file." });
    } finally {
      setBusy("");
    }
  };

  const restore = async () => {
    if (!file) return;
    setBusy("restore");
    setMsg(null);
    try {
      const d = await send("restore", file);
      const parts = Object.entries(d.restored as Record<string, number>).map(([k, n]) => `${PART_LABEL[k]?.split(" (")[0] ?? k}: ${n}`).join(", ");
      setMsg({ ok: true, text: `Restored. ${parts}. A copy of the data from before the restore was saved below, in case you need it.` });
      setInfo(null); setFile(null); setConfirm("");
      onDone();
      loadSafety();
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : "Restore failed." });
    } finally {
      setBusy("");
    }
  };

  return (
    <div className="mt-6 border-t border-line pt-6">
      <h4 className="flex items-center gap-2 font-semibold"><History size={17} className="text-lav-600" /> Restore from a backup</h4>
      <p className="mt-1 text-sm text-muted">Puts data back from a backup file (the .json.gz from your email or the download button). Team logins and API keys are never changed. Before restoring, a copy of the current data is saved automatically.</p>
      <label className="btn-ghost mt-4 w-fit cursor-pointer px-4 py-2.5 text-sm">
        {busy === "inspect" ? <Loader2 size={15} className="animate-spin" /> : <Upload size={15} />} Choose backup file
        <input type="file" accept=".gz,.json,application/gzip,application/json" className="hidden" onChange={(e) => { choose(e.target.files?.[0]); e.target.value = ""; }} />
      </label>

      {info && (
        <div className="mt-4 rounded-2xl border border-line p-4">
          <p className="text-sm"><b>{file?.name}</b> <span className="text-muted">· made on {info.createdAt ? new Date(info.createdAt).toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" }) : "unknown date"}</span></p>
          <p className="mt-3 text-sm font-semibold">What to put back</p>
          <div className="mt-2 space-y-2">
            {info.collections.map((c) => (
              <label key={c.name} className="flex items-start gap-3 text-sm">
                <input type="checkbox" className="mt-0.5 h-4 w-4 accent-lav-600" checked={pick.includes(c.name)} onChange={(e) => setPick((p) => (e.target.checked ? [...p, c.name] : p.filter((x) => x !== c.name)))} />
                <span>{PART_LABEL[c.name] ?? c.name} <span className="text-muted">({c.count})</span></span>
              </label>
            ))}
          </div>
          <p className="mt-4 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900">The ticked parts will be replaced with the backup. Anything added after the backup date in those parts will be removed (it stays in the safety copy).</p>
          <label className="mt-4 block max-w-xs">
            <span className="mb-1.5 block text-[13px] font-semibold">Type RESTORE to confirm</span>
            <input className="input" value={confirm} onChange={(e) => setConfirm(e.target.value)} placeholder="RESTORE" />
          </label>
          <button onClick={restore} disabled={busy === "restore" || confirm.trim().toUpperCase() !== "RESTORE" || !pick.length} className="btn-dark mt-4 px-5 py-2.5 text-sm disabled:bg-line disabled:text-muted">
            {busy === "restore" ? <><Loader2 size={15} className="animate-spin" /> Restoring…</> : "Restore now"}
          </button>
        </div>
      )}
      {msg && <p className={`mt-3 text-sm ${msg.ok ? "text-emerald-700" : "text-red-700"}`}>{msg.text}</p>}
      {lastRestore && <Status label="Last restore" value={lastRestore} />}
      {safety.length > 0 && (
        <div className="mt-4 text-sm">
          <p className="font-semibold">Copies saved before a restore</p>
          <ul className="mt-1 space-y-1">
            {safety.map((s) => (
              <li key={s.id}><a href={`/api/admin/backup/safety?id=${s.id}`} className="inline-flex items-center gap-1.5 text-lav-700 underline"><Download size={13} /> {new Date(s.at).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}</a> <span className="text-muted">(restore this file the same way to undo)</span></li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
