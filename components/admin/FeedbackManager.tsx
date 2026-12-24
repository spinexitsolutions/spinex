"use client";

import { useCallback, useEffect, useState } from "react";
import { Check, EyeOff, Loader2, MessageSquareHeart, Save, Send, Star, Undo2, X } from "lucide-react";
import { feedbackStatusLabel, type Feedback, type FeedbackSettings } from "@/lib/feedback";
import { useLive } from "./live";
import { Avatar, MsgToast, Panel, StatCards, ToggleRow, listCard, listRow, softBtn } from "./ui";

async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, { cache: "no-store", ...init, headers: { "content-type": "application/json", ...(init?.headers ?? {}) } });
  if (res.status === 401) {
    window.location.href = "/admin/login";
    throw new Error("Please log in again.");
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Something went wrong. Try again.");
  return data as T;
}
type Data = { settings: FeedbackSettings; list: Feedback[]; stats: { asked: number; answered: number; avg: number; waitingApproval: number }; canEdit: boolean };
const when = (iso: string) => (iso ? new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" }) : "");
const Stars = ({ n }: { n: number }) => <span className="inline-flex" aria-label={`${n} of 5`}>{[1, 2, 3, 4, 5].map((i) => <Star key={i} size={15} className={i <= n ? "text-amber-400" : "text-line"} fill="currentColor" strokeWidth={0} />)}</span>;

// Admin → Client feedback: answers from clients, approving good ones for the website, and the automatic requests.
export default function FeedbackManager() {
  const [data, setData] = useState<Data | null>(null);
  const [tab, setTab] = useState<"answers" | "ask">("answers");
  const [quotes, setQuotes] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [s, setS] = useState<FeedbackSettings | null>(null);
  const [saved, setSaved] = useState("");
  const [f, setF] = useState({ name: "", email: "", phone: "", project: "" });
  const load = useCallback(async () => {
    try {
      const d = await api<Data>("/api/admin/feedback");
      setData(d);
      setS((x) => x ?? d.settings);
      setSaved((x) => x || JSON.stringify(d.settings));
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : "Couldn't load." });
    }
  }, []);
  useEffect(() => { load(); }, [load]);
  useLive("feedback", load);
  if (!data || !s) return <div className="grid place-items-center py-16 text-muted"><Loader2 className="animate-spin" /></div>;
  const ro = !data.canEdit;
  const act = async (fb: Feedback, action: string) => {
    setBusy(`${action}:${fb.id}`);
    setMsg(null);
    try {
      await api(`/api/admin/feedback/${fb.id}`, { method: "POST", body: JSON.stringify({ action, quote: quotes[fb.id] ?? fb.quote }) });
      setMsg({ ok: true, text: action === "approve" ? "Added to Testimonials on the home page." : action === "unpublish" ? "Taken off the website." : action === "hide" ? "Kept private." : "Done." });
      load();
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : "Couldn't do that." });
    } finally {
      setBusy("");
    }
  };
  const ask = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy("ask");
    setMsg(null);
    try {
      await api("/api/admin/feedback/requests", { method: "POST", body: JSON.stringify(f) });
      setF({ name: "", email: "", phone: "", project: "" });
      setMsg({ ok: true, text: "Feedback request emailed." });
      load();
    } catch (err) {
      setMsg({ ok: false, text: err instanceof Error ? err.message : "Couldn't send." });
    } finally {
      setBusy("");
    }
  };
  const saveSettings = async () => {
    setBusy("settings");
    try {
      const out = await api<FeedbackSettings>("/api/admin/feedback", { method: "PUT", body: JSON.stringify(s) });
      setS(out);
      setSaved(JSON.stringify(out));
      setMsg({ ok: true, text: "Saved" });
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : "Couldn't save." });
    } finally {
      setBusy("");
    }
  };
  const answers = data.list.filter((x) => x.response);
  const origin = typeof window !== "undefined" ? window.location.origin : "";

  return (
    <div className="space-y-5">
      <div>
        <p className="max-w-2xl text-[13px] text-muted">When a project is done, the client gets a short form: a star rating and a few words. Good feedback goes to Testimonials on the home page after you approve it. Low ratings alert you at once.</p>
      </div>
      <StatCards items={[
        { label: "Asked", value: data.stats.asked, sub: "clients asked for feedback" },
        { label: "Answered", value: data.stats.answered, sub: data.stats.asked ? `${Math.round((data.stats.answered / data.stats.asked) * 100)}% replied` : undefined },
        { label: "Average rating", value: data.stats.avg ? `${data.stats.avg.toFixed(1)} ★` : "—", tone: "up" },
        { label: "Waiting for approval", value: data.stats.waitingApproval, sub: "to show on the website", tone: data.stats.waitingApproval ? "warn" : undefined },
      ]} />
      <div className="flex w-fit max-w-full gap-0.5 overflow-x-auto rounded-[14px] bg-ink/[0.045] p-1">
        {([["answers", `Answers (${answers.length})`], ["ask", "Ask and settings"]] as const).map(([k, l]) => <button key={k} onClick={() => setTab(k)} className={`shrink-0 rounded-[10px] px-3.5 py-1.5 text-[13px] font-semibold ${tab === k ? "bg-white text-ink shadow-[0_1px_3px_rgba(20,16,40,0.1)]" : "text-ink/55 hover:text-ink"}`}>{l}</button>)}
      </div>
      <MsgToast msg={msg} />

      {tab === "answers" ? (
        answers.length === 0 ? (
          <div className="rounded-[22px] border border-dashed border-line bg-white p-10 text-center"><span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-lav-100 text-lav-700"><MessageSquareHeart size={22} /></span><p className="mt-3 font-semibold">No feedback yet</p><p className="mt-1 text-sm text-muted">Mark a project Completed in Client portal, or ask a client from “Ask and settings”.</p></div>
        ) : (
          <ul className={listCard}>
            {answers.map((fb) => {
              const r = fb.response!;
              const canShow = r.publish && !!r.liked;
              return (
                <li key={fb.id} className={`${listRow} px-5 py-4 first:border-t-0 ${r.rating <= 3 ? "bg-red-50/40" : ""}`}>
                  <div className="flex flex-wrap items-start gap-3">
                    <Avatar name={r.displayName || fb.name} />
                    <div className="min-w-0 flex-1">
                      <p className="flex flex-wrap items-center gap-2 text-[13.5px] font-semibold"><Stars n={r.rating} /> {r.displayName || fb.name}{r.company && <span className="font-normal text-muted">· {[r.role, r.company].filter(Boolean).join(", ")}</span>}</p>
                      <p className="text-xs text-muted">{fb.project || "Project"} · answered {when(r.at)} · {fb.email}</p>
                    </div>
                    <span className={`rounded-full px-2.5 py-1 text-[11.5px] font-semibold ${fb.approval === "approved" ? "bg-emerald-50 text-emerald-800" : fb.approval === "hidden" ? "bg-mist text-muted" : r.rating <= 3 ? "bg-red-50 text-red-700" : canShow ? "bg-amber-50 text-amber-800" : "bg-mist text-muted"}`}>{fb.approval === "approved" ? "On the website" : fb.approval === "hidden" ? "Private" : r.rating <= 3 ? "Needs a call" : canShow ? "Waiting for approval" : "Private (not allowed on website)"}</span>
                  </div>
                  {r.liked && <p className="mt-2 text-[13px] sm:pl-[46px]"><b className="text-muted">Liked:</b> {r.liked}</p>}
                  {r.better && <p className="mt-1 text-[13px] sm:pl-[46px]"><b className="text-muted">Could be better (private):</b> {r.better}</p>}
                  {!ro && canShow && fb.approval !== "approved" && (
                    <div className="mt-3 space-y-2 sm:pl-[46px]">
                      <textarea className="input min-h-[70px] text-sm" value={quotes[fb.id] ?? fb.quote ?? r.liked} onChange={(e) => setQuotes({ ...quotes, [fb.id]: e.target.value })} aria-label="Text for the website" />
                      <p className="text-xs text-muted">You can fix spelling, but keep the client&apos;s meaning.</p>
                      <div className="flex flex-wrap gap-2">
                        <button onClick={() => act(fb, "approve")} disabled={!!busy} className="inline-flex h-9 items-center gap-1.5 rounded-full bg-emerald-600 px-4 text-[13px] font-semibold text-white hover:bg-emerald-700">{busy === `approve:${fb.id}` ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />} Approve for website</button>
                        {fb.approval !== "hidden" && <button onClick={() => act(fb, "hide")} disabled={!!busy} className="btn-ghost px-4 py-2 text-sm"><EyeOff size={14} /> Keep private</button>}
                      </div>
                    </div>
                  )}
                  {!ro && fb.approval === "approved" && <button onClick={() => act(fb, "unpublish")} disabled={!!busy} className="mt-3 inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold text-muted hover:bg-mist"><Undo2 size={13} /> Take off the website</button>}
                  {fb.phone && r.rating <= 3 && <a href={`tel:${fb.phone}`} className="btn-ghost mt-3 px-4 py-2 text-sm">Call {fb.name.split(" ")[0]}</a>}
                </li>
              );
            })}
          </ul>
        )
      ) : (
        <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
          <div className="space-y-5">
          {!ro && (
            <Panel title="Ask a client now" note="Emails the short feedback form right away.">
              <form onSubmit={ask}>
              <div className="grid gap-3 sm:grid-cols-2">
                <input className="input" required placeholder="Client name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
                <input className="input" required type="email" placeholder="Email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} />
                <input className="input" placeholder="Phone (optional)" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} />
                <input className="input" placeholder="Project, e.g. your website" value={f.project} onChange={(e) => setF({ ...f, project: e.target.value })} />
              </div>
              <button disabled={!!busy} className="btn-dark mt-4">{busy === "ask" ? <Loader2 size={15} className="animate-spin" /> : <Send size={15} />} Email the feedback form</button>
              </form>
            </Panel>
          )}
          <Panel title="Requests" note="Everyone who was asked, and where each one stands." bodyClass="">
            {data.list.length === 0 ? <p className="px-6 py-10 text-center text-[13.5px] text-muted">None yet.</p> : (
              <ul>
                {data.list.map((fb) => (
                  <li key={fb.id} className={`${listRow} flex flex-wrap items-center gap-3 px-5 py-3 first:border-t-0`}>
                    <Avatar name={fb.name} size={32} />
                    <span className="min-w-0 flex-1"><span className="block truncate text-[13.5px] font-semibold">{fb.name} <span className="font-normal text-muted">· {fb.project || "—"}</span></span><span className="block truncate text-[12px] text-muted">{[fb.email, fb.source === "project" ? "Project completed" : fb.source === "lead" ? "Lead won" : `Asked by ${fb.by || "team"}`, fb.status === "scheduled" ? `sends ${when(fb.sendAt)}` : fb.sentAt && `sent ${when(fb.sentAt)}`, fb.reminded && "reminder sent", fb.error].filter(Boolean).join(" · ")}</span></span>
                    <span className={`rounded-full px-2.5 py-1 text-[11.5px] font-semibold ${fb.response ? "bg-emerald-50 text-emerald-700" : fb.status === "failed" ? "bg-red-50 text-red-700" : "bg-ink/[0.05] text-muted"}`}>{fb.response ? `${fb.response.rating} ★` : feedbackStatusLabel[fb.status]}</span>
                    {fb.phone && !fb.response && fb.status !== "cancelled" && <a href={`https://wa.me/${fb.phone.replace(/\D/g, "").replace(/^(\d{10})$/, "91$1")}?text=${encodeURIComponent(`Hi ${fb.name.split(" ")[0]}, could you tell us how we did? It takes a minute: ${origin}/f/${fb.token}`)}`} target="_blank" rel="noreferrer" className={softBtn}>WhatsApp</a>}
                    {!ro && (fb.status === "scheduled" || fb.status === "failed") && <button onClick={() => act(fb, "send")} disabled={!!busy} className={softBtn}><Send size={12} /> Send now</button>}
                    {!ro && fb.status === "scheduled" && <button onClick={() => act(fb, "cancel")} disabled={!!busy} className="rounded-full px-2.5 py-1.5 text-[12px] font-semibold text-red-600 hover:bg-red-50"><X size={12} className="inline" /> Cancel</button>}
                  </li>
                ))}
              </ul>
            )}
          </Panel>
          </div>
          <Panel title="Ask automatically" note="When the form goes out by itself, and what the email says." action={!ro ? <button type="button" onClick={saveSettings} disabled={!!busy || JSON.stringify(s) === saved} className="btn-dark disabled:bg-line disabled:text-muted"><Save size={15} /> Save</button> : undefined} bodyClass="p-3 sm:p-4">
            <fieldset disabled={ro} className="space-y-1 text-sm">
              <ToggleRow on={s.autoOnProjectDone} onChange={(v) => setS({ ...s, autoOnProjectDone: v })} title="When a project is marked Completed" note="In Client portal. This replaces the direct Google review email; the thank-you page links to Google." />
              <ToggleRow on={s.autoOnLeadWon} onChange={(v) => setS({ ...s, autoOnLeadWon: v })} title="When a lead is marked Won" note="Only if the lead has an email." />
              <ToggleRow on={s.showGoogleAfter} onChange={(v) => setS({ ...s, showGoogleAfter: v })} title="Invite them to write a Google review after the form" note="Shown to everyone, as Google asks." />
              <div className="grid gap-3 border-t border-ink/[0.06] px-3.5 pb-2 pt-4 sm:grid-cols-2">
                <label className="block"><span className="mb-1.5 block text-[13px] font-semibold">Send after</span><select className="input" value={s.delayDays} onChange={(e) => setS({ ...s, delayDays: Number(e.target.value) })}>{[0, 1, 2, 3, 7].map((d) => <option key={d} value={d}>{d ? `${d} day${d > 1 ? "s" : ""}` : "Right away"}</option>)}</select></label>
                <label className="block"><span className="mb-1.5 block text-[13px] font-semibold">Reminder if no answer, after</span><select className="input" value={s.reminderDays} onChange={(e) => setS({ ...s, reminderDays: Number(e.target.value) })}>{[0, 3, 5, 7].map((d) => <option key={d} value={d}>{d ? `${d} days` : "No reminder"}</option>)}</select></label>
                <label className="block sm:col-span-2"><span className="mb-1.5 block text-[13px] font-semibold">Email subject</span><input className="input" value={s.subject} onChange={(e) => setS({ ...s, subject: e.target.value })} /></label>
                <label className="block sm:col-span-2"><span className="mb-1.5 block text-[13px] font-semibold">Email text</span><textarea className="input min-h-[110px]" value={s.message} onChange={(e) => setS({ ...s, message: e.target.value })} /><span className="mt-1 block text-[12px] text-muted">Use {"{name}"}, {"{project}"}, {"{brand}"}. Ends with a “Rate our work” button.</span></label>
              </div>
            </fieldset>
          </Panel>
        </div>
      )}
    </div>
  );
}
