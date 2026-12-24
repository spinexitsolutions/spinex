"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowLeft, Bold, CalendarClock, Columns2, ExternalLink, Eye, FilePlus2, Heading2, Heading3, ImagePlus, Italic, LayoutGrid, Link2, List, ListOrdered, Loader2, Minus, Newspaper, Pencil, Quote, RefreshCw, Search, Trash2,
} from "lucide-react";
import { blankPost, readingMinutes, renderMarkdown, slugify, type Post } from "@/lib/posts";
import { formatDate } from "@/lib/interns";

// A published post with a future date stays hidden on the website until that day (same date check as lib/post-db.ts).
// Dates are India time, so a post set for a day goes live at midnight in India.
const todayIst = () => new Date(Date.now() + 5.5 * 3600 * 1000).toISOString().slice(0, 10);
const isScheduled = (p: Post) => p.status === "published" && !!p.publishedAt && p.publishedAt > todayIst();
import ImageField from "./ImageField";
import { TagInput } from "./fields";
import MediaLibrary from "./MediaLibrary";
import Modal from "./Modal";
import { SITE_URL } from "@/lib/site";
import { ask } from "./toast";
import { FilterChips, StatCards, iconBtn, listCard, listHead, listRow, searchBox, softBtn } from "./ui";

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

export default function PostsManager({ onDirtyChange, readOnly = false }: { onDirtyChange?: (dirty: boolean) => void; readOnly?: boolean } = {}) {
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState<"all" | "published" | "draft">("all");
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState<Post | null>(null);
  const [opening, setOpening] = useState("");
  const [view, setView] = useState<"list" | "grid">("list");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setPosts(await api<Post[]>("/api/admin/posts"));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't load posts.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const open = async (p: Post) => {
    setOpening(p.id);
    try {
      setEditing(await api<Post>(`/api/admin/posts/${p.id}`));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't open the post.");
    } finally {
      setOpening("");
    }
  };

  if (editing) {
    return (
      <PostEditor
        readOnly={readOnly}
        initial={editing}
        onDirtyChange={onDirtyChange}
        onBack={() => {
          setEditing(null);
          load();
        }}
      />
    );
  }

  const list = posts.filter((p) => (filter === "all" || p.status === filter) && (!query.trim() || `${p.title} ${p.category} ${p.tags.join(" ")}`.toLowerCase().includes(query.toLowerCase())));
  const count = (s: "published" | "draft") => posts.filter((p) => p.status === s).length;

  return (
    <div className="space-y-5">
      <StatCards items={[
        { label: "Posts live", value: count("published") - posts.filter((p) => p.status === "published" && isScheduled(p)).length, sub: "people can read them", onClick: () => setFilter("published") },
        { label: "Scheduled", value: posts.filter(isScheduled).length, sub: "go live by themselves" },
        { label: "Drafts", value: count("draft"), sub: "not live yet", onClick: () => setFilter("draft") },
        { label: "All posts", value: posts.length, onClick: () => setFilter("all") },
      ]} />
      {error && <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">{error}</p>}

      <div className={listCard}>
        <div className="flex flex-wrap items-center gap-2 px-4 py-3">
          <div className="min-w-0 flex-1"><FilterChips label="Show" value={filter} onChange={setFilter} items={[
            { id: "all" as const, label: "All", count: posts.length },
            { id: "published" as const, label: "Published", count: count("published") },
            { id: "draft" as const, label: "Drafts", count: count("draft") },
          ]} /></div>
          <label className={searchBox}>
            <Search size={15} className="text-muted" />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search posts" className="min-w-0 flex-1 bg-transparent text-[13px] outline-none placeholder:text-muted" aria-label="Search posts" />
          </label>
          <div className="flex gap-0.5 rounded-full bg-ink/[0.045] p-0.5" role="tablist" aria-label="View">
            {(["list", "grid"] as const).map((v) => (
              <button key={v} type="button" role="tab" aria-selected={view === v} onClick={() => setView(v)} title={v === "list" ? "List" : "Cards"} className={`grid h-8 w-8 place-items-center rounded-full ${view === v ? "bg-white text-ink shadow-[0_1px_3px_rgba(20,16,40,0.12)]" : "text-ink/50 hover:text-ink"}`}>{v === "list" ? <List size={15} /> : <LayoutGrid size={15} />}</button>
            ))}
          </div>
          <button onClick={load} aria-label="Refresh" title="Refresh" className={iconBtn}><RefreshCw size={15} /></button>
          {!readOnly && <button onClick={() => setEditing(blankPost())} className="inline-flex h-9 items-center gap-1.5 rounded-full bg-ink px-4 text-[13px] font-semibold text-white hover:bg-lav-700"><FilePlus2 size={15} /> New post</button>}
        </div>

        {loading ? (
          <div className="grid place-items-center border-t border-ink/[0.06] p-16 text-muted"><Loader2 className="animate-spin" /></div>
        ) : posts.length === 0 ? (
          <div className="border-t border-ink/[0.06] p-12 text-center">
            <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-lav-100 text-lav-700"><Newspaper size={22} /></span>
            <p className="mt-3 font-semibold">No posts yet</p>
            <p className="mt-1 text-sm text-muted">Articles help people find you on Google. Write your first one.</p>
            {!readOnly && <button onClick={() => setEditing(blankPost())} className="btn-dark mt-5"><FilePlus2 size={16} /> Write a post</button>}
          </div>
        ) : list.length === 0 ? (
          <p className="border-t border-ink/[0.06] p-10 text-center text-[13.5px] text-muted">No posts match.</p>
        ) : view === "grid" ? (
          <div className="grid gap-4 border-t border-ink/[0.06] bg-ink/[0.012] p-4 sm:grid-cols-2 xl:grid-cols-3">
            {list.map((p) => (
              <button key={p.id} type="button" onClick={() => open(p)} className="group overflow-hidden rounded-2xl bg-white text-left shadow-[0_0_0_1px_rgba(20,16,40,0.06),0_12px_28px_-22px_rgba(30,20,70,0.4)] transition hover:-translate-y-0.5 hover:shadow-[0_0_0_1px_rgb(var(--c-lav-300)),0_18px_34px_-22px_rgba(30,20,70,0.45)]">
                <span className="relative block aspect-[16/9] overflow-hidden bg-gradient-to-br from-lav-100 to-white">
                  {p.cover ? <img src={p.cover} alt="" loading="lazy" className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]" /> : <Newspaper className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-lav-300" size={34} />}
                  <span className={`absolute left-3 top-3 rounded-full px-2.5 py-1 text-[11px] font-semibold backdrop-blur ${isScheduled(p) ? "bg-amber-50/95 text-amber-800" : p.status === "published" ? "bg-emerald-50/95 text-emerald-800" : "bg-white/95 text-muted"}`}>{isScheduled(p) ? "Scheduled" : p.status === "published" ? "Published" : "Draft"}</span>
                </span>
                <span className="block p-4">
                  <span className="line-clamp-2 block text-[14.5px] font-semibold leading-snug">{p.title}</span>
                  <span className="mt-1.5 block truncate text-[12px] text-muted">{[p.category, isScheduled(p) ? `Goes live ${formatDate(p.publishedAt)}` : p.status === "published" ? formatDate(p.publishedAt) : `Edited ${formatDate(p.updatedAt.slice(0, 10))}`].filter(Boolean).join(" · ")}</span>
                </span>
              </button>
            ))}
          </div>
        ) : (
          <>
          <div className={`${listHead} gap-4 px-5 py-2.5 sm:grid sm:grid-cols-[minmax(0,1fr)_150px_auto]`}><span>Post</span><span>Status</span><span className="w-[84px]" /></div>
          {list.map((p) => (
            <div key={p.id} className={`${listRow} grid items-center gap-x-4 gap-y-2 px-4 py-3 sm:grid-cols-[minmax(0,1fr)_150px_auto] sm:px-5`}>
              <button onClick={() => open(p)} className="flex min-w-0 items-center gap-3.5 text-left">
                <span className="h-12 w-[72px] shrink-0 overflow-hidden rounded-[10px] bg-gradient-to-br from-lav-100 to-white ring-1 ring-ink/[0.06]">{p.cover && <img src={p.cover} alt="" loading="lazy" className="h-full w-full object-cover" />}</span>
                <span className="min-w-0">
                  <span className="block truncate text-[14px] font-semibold">{p.title}</span>
                  <span className="block truncate text-[12px] text-muted">{[p.category, p.status === "published" && !isScheduled(p) ? `Published ${formatDate(p.publishedAt)}` : `Edited ${formatDate(p.updatedAt.slice(0, 10))}`].filter(Boolean).join(" · ")}</span>
                </span>
              </button>
              <span className={`w-fit rounded-full px-2.5 py-1 text-[11.5px] font-semibold ${isScheduled(p) ? "bg-amber-50 text-amber-800" : p.status === "published" ? "bg-emerald-50 text-emerald-800" : "bg-ink/[0.05] text-muted"}`}>{isScheduled(p) ? `Scheduled · ${formatDate(p.publishedAt)}` : p.status === "published" ? "Published" : "Draft"}</span>
              <span className="flex justify-end gap-1">
                {p.status === "published" && !isScheduled(p) && <a href={`/blog/${p.slug}`} target="_blank" rel="noreferrer" aria-label="View on website" title="View on website" className={iconBtn}><ExternalLink size={15} /></a>}
                <button onClick={() => open(p)} aria-label={`Edit ${p.title}`} title="Edit" className={iconBtn}>{opening === p.id ? <Loader2 size={15} className="animate-spin" /> : <Pencil size={15} />}</button>
              </span>
            </div>
          ))}
          </>
        )}
      </div>
    </div>
  );
}

function PostEditor({ initial, onBack, onDirtyChange, readOnly = false }: { initial: Post; onBack: () => void; onDirtyChange?: (dirty: boolean) => void; readOnly?: boolean }) {
  const [post, setPost] = useState<Post>(initial);
  const [slugTouched, setSlugTouched] = useState(!!initial.id);
  const [tab, setTab] = useState<"write" | "split" | "preview">("write");
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");
  const [library, setLibrary] = useState(false);
  const area = useRef<HTMLTextAreaElement>(null);
  const savedJson = useRef(JSON.stringify(initial));
  const dirty = JSON.stringify(post) !== savedJson.current;

  const set = <K extends keyof Post>(k: K, v: Post[K]) => setPost((p) => ({ ...p, [k]: v }));
  const preview = useMemo(() => renderMarkdown(post.body).html, [post.body]);

  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (dirty) e.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => {
      window.removeEventListener("beforeunload", warn);
    };
  }, [dirty]);

  // Lets the admin shell ask before switching sections with unsaved changes.
  const reportDirty = useRef(onDirtyChange);
  reportDirty.current = onDirtyChange;
  useEffect(() => {
    reportDirty.current?.(dirty);
  }, [dirty]);
  useEffect(() => () => reportDirty.current?.(false), []);

  // Wraps the selection (or inserts a template) in the body textarea.
  const insert = (before: string, after = "", placeholder = "text") => {
    const el = area.current;
    if (!el) return;
    const { selectionStart: s, selectionEnd: e, value } = el;
    const chosen = value.slice(s, e) || placeholder;
    const next = value.slice(0, s) + before + chosen + after + value.slice(e);
    set("body", next);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(s + before.length, s + before.length + chosen.length);
    });
  };
  const line = (prefix: string, placeholder: string) => {
    const el = area.current;
    if (!el) return;
    const atLineStart = el.selectionStart === 0 || el.value[el.selectionStart - 1] === "\n";
    insert(`${atLineStart ? "" : "\n\n"}${prefix}`, "", placeholder);
  };

  const [scheduling, setScheduling] = useState(false);
  const [when, setWhen] = useState(() => new Date(Date.now() + 5.5 * 3600 * 1000 + 86400000).toISOString().slice(0, 10));
  const save = async (status?: Post["status"], date?: string) => {
    if (!post.title.trim()) {
      setError("Add a title first.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const body = { ...post, status: status ?? post.status, ...(date ? { publishedAt: date } : {}) };
      const saved = post.id
        ? await api<Post>(`/api/admin/posts/${post.id}`, { method: "PATCH", body: JSON.stringify(body) })
        : await api<Post>("/api/admin/posts", { method: "POST", body: JSON.stringify(body) });
      // Keep fields edited while the save was in progress (they differ from what was sent).
      const sent = post as unknown as Record<string, unknown>;
      setPost((cur) => {
        const out = { ...saved } as unknown as Record<string, unknown>;
        const c = cur as unknown as Record<string, unknown>;
        for (const k of Object.keys(c)) if (k !== "status" && JSON.stringify(c[k]) !== JSON.stringify(sent[k])) out[k] = c[k];
        return out as unknown as Post;
      });
      savedJson.current = JSON.stringify(saved);
      setSlugTouched(true);
      setMsg(status === "published" && post.status !== "published" ? "Published. It's live on the website." : status === "draft" && post.status === "published" ? "Moved back to drafts." : "Saved");
      setTimeout(() => setMsg(""), 2500);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't save.");
    } finally {
      setSaving(false);
    }
  };

  // Opens the post in a new tab with the real website design, without publishing it.
  const [previewing, setPreviewing] = useState(false);
  const openPreview = async () => {
    if (!post.title.trim()) {
      setError("Add a title first.");
      return;
    }
    const tab = window.open("about:blank", "_blank");
    setPreviewing(true);
    setError("");
    try {
      const r = await api<{ url: string }>("/api/admin/posts/preview", { method: "POST", body: JSON.stringify(post) });
      if (tab) tab.location.href = r.url;
      else window.location.href = r.url;
    } catch (e) {
      tab?.close();
      setError(e instanceof Error ? e.message : "Couldn't open the preview.");
    } finally {
      setPreviewing(false);
    }
  };

  const remove = async () => {
    if (!post.id) return onBack();
    if (!(await ask("Delete this post? This can't be undone."))) return;
    setError("");
    try {
      await api(`/api/admin/posts/${post.id}`, { method: "DELETE" });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't delete the post.");
      return;
    }
    onBack();
  };

  // Puts an image line at the cursor, on its own paragraph.
  const insertImage = (url: string) => {
    const el = area.current;
    const v = post.body;
    const s = el?.selectionStart ?? v.length;
    const e = el?.selectionEnd ?? s;
    const alt = v.slice(s, e).trim() || "Image description";
    const before = v.slice(0, s);
    const gap = !before || before.endsWith("\n\n") ? "" : before.endsWith("\n") ? "\n" : "\n\n";
    set("body", `${before}${gap}![${alt}](${url})\n\n${v.slice(e)}`);
  };

  const tools = [
    { label: "Heading", Icon: Heading2, run: () => line("## ", "Section heading") },
    { label: "Sub-heading", Icon: Heading3, run: () => line("### ", "Sub-heading") },
    { label: "Bold", Icon: Bold, run: () => insert("**", "**", "bold text") },
    { label: "Italic", Icon: Italic, run: () => insert("*", "*", "italic text") },
    { label: "Link", Icon: Link2, run: () => insert("[", "](https://)", "link text") },
    { label: "Bullet list", Icon: List, run: () => line("- ", "List item") },
    { label: "Numbered list", Icon: ListOrdered, run: () => line("1. ", "First step") },
    { label: "Quote", Icon: Quote, run: () => line("> ", "Quote") },
    { label: "Divider", Icon: Minus, run: () => line("---\n\n", "") },
    { label: "Image", Icon: ImagePlus, run: () => setLibrary(true) },
  ];

  const seoTitle = post.seoTitle || post.title;
  const seoDesc = post.seoDescription || post.excerpt;

  return (
    <div className="space-y-5">
      <div className="sticky top-[84px] z-10 flex flex-wrap items-center gap-2 rounded-[18px] bg-white/90 px-3 py-2.5 shadow-[0_0_0_1px_rgba(20,16,40,0.06),0_16px_36px_-22px_rgba(30,20,70,0.4)] backdrop-blur-xl">
        <button onClick={async () => { if (!dirty || (await ask("Leave without saving your changes?", { ok: "Leave", danger: true }))) onBack(); }} className={softBtn}><ArrowLeft size={15} /> All posts</button>
        <span className={`rounded-full px-3 py-1 text-xs font-semibold ${isScheduled(post) ? "bg-amber-50 text-amber-800" : post.status === "published" ? "bg-emerald-50 text-emerald-800" : "bg-white text-muted"}`}>{isScheduled(post) ? `Scheduled for ${formatDate(post.publishedAt)}` : post.status === "published" ? "Published" : "Draft"}</span>
        {dirty && <span className="text-xs text-muted">Unsaved changes</span>}
        <AnimatePresence>{msg && <motion.span initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="text-sm font-medium text-emerald-700" role="status">{msg}</motion.span>}</AnimatePresence>
        <div className="ml-auto flex flex-wrap gap-2">
          {post.status === "published" && post.slug && <a href={`/blog/${post.slug}`} target="_blank" rel="noreferrer" className={softBtn}><ExternalLink size={15} /> View</a>}
          <button onClick={openPreview} disabled={previewing} className={`${softBtn} disabled:opacity-60`}>{previewing ? <Loader2 size={15} className="animate-spin" /> : <Eye size={15} />} Preview</button>
          {!readOnly && <button onClick={() => save()} disabled={saving} className={`${softBtn} disabled:opacity-60`}>{saving ? <Loader2 size={15} className="animate-spin" /> : "Save"}</button>}
          {readOnly ? null : post.status === "published" ? (
            <button onClick={() => save("draft")} disabled={saving} className={softBtn}>Unpublish</button>
          ) : (
            <>
              <div className="relative">
                <button onClick={() => setScheduling((v) => !v)} disabled={saving} className={softBtn} data-schedule><CalendarClock size={15} /> Schedule</button>
                {scheduling && (
                  <div className="absolute right-0 z-20 mt-2 w-64 rounded-2xl border border-line bg-white p-4 shadow-[0_20px_50px_-20px_rgba(18,15,27,0.4)]">
                    <p className="text-sm font-semibold">Publish on</p>
                    <input type="date" className="input mt-2" min={todayIst()} value={when} onChange={(e) => setWhen(e.target.value)} />
                    <p className="mt-2 text-xs text-muted">It goes live on its own at the start of that day (India time).</p>
                    <button onClick={() => { setScheduling(false); save("published", when); }} disabled={!when} className="btn-dark mt-3 w-full justify-center px-4 py-2 text-sm">Schedule post</button>
                  </div>
                )}
              </div>
              <button onClick={() => save("published", post.publishedAt && post.publishedAt > todayIst() ? undefined : todayIst())} disabled={saving} className="inline-flex h-9 items-center gap-1.5 rounded-full bg-ink px-4 text-[13px] font-semibold text-white hover:bg-lav-700">Publish now</button>
            </>
          )}
        </div>
      </div>

      {error && <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">{error}</p>}

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_330px]">
        <div className="space-y-5">
          <input
            value={post.title}
            onChange={(e) => {
              const title = e.target.value;
              setPost((p) => ({ ...p, title, slug: slugTouched ? p.slug : slugify(title) }));
            }}
            placeholder="Post title"
            aria-label="Post title"
            className="w-full rounded-[20px] bg-white px-5 py-4 text-[28px] font-semibold tracking-tight shadow-[0_0_0_1px_rgba(20,16,40,0.06)] outline-none placeholder:text-ink/25 focus:shadow-[0_0_0_1.5px_rgb(var(--c-lav-400)),0_0_0_5px_rgb(var(--c-lav-100))]"
          />
          <textarea value={post.excerpt} onChange={(e) => set("excerpt", e.target.value)} placeholder="Short summary (shown on cards and under the title)" aria-label="Summary" className="input min-h-[80px] resize-y" />

          <div className="overflow-hidden rounded-[20px] bg-white shadow-[0_0_0_1px_rgba(20,16,40,0.06),0_18px_40px_-32px_rgba(30,20,70,0.3)]">
            <div className="sticky top-0 flex flex-wrap items-center gap-0.5 border-b border-ink/[0.06] bg-white p-2">
              {tab !== "preview" && tools.map(({ label, Icon, run }) => (
                <button key={label} type="button" onClick={run} title={label} aria-label={label} className="grid h-9 w-9 place-items-center rounded-lg text-ink/55 hover:bg-lav-100/60 hover:text-lav-700"><Icon size={16} /></button>
              ))}
              <div className="ml-auto flex gap-0.5 rounded-full bg-ink/[0.045] p-0.5">
                {(["write", "split", "preview"] as const).map((t) => (
                  <button key={t} onClick={() => setTab(t)} className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[12.5px] font-semibold ${t === "split" ? "hidden lg:flex" : ""} ${tab === t ? "bg-white text-ink shadow-[0_1px_3px_rgba(20,16,40,0.12)]" : "text-ink/55 hover:text-ink"}`}>
                    {t === "write" ? <Pencil size={13} /> : t === "split" ? <Columns2 size={13} /> : <Eye size={13} />} {t === "write" ? "Write" : t === "split" ? "Side by side" : "Preview"}
                  </button>
                ))}
              </div>
            </div>
            {tab !== "preview" ? (
              <div className={tab === "split" ? "lg:grid lg:grid-cols-2 lg:divide-x lg:divide-ink/[0.06]" : ""}>
              <textarea
                ref={area}
                value={post.body}
                onChange={(e) => set("body", e.target.value)}
                placeholder={"Start writing…\n\n## Use headings to split the article\n\nWrite short paragraphs. Use **bold** for key points and add images with the image button."}
                aria-label="Article text"
                className="min-h-[560px] w-full resize-y p-5 font-mono text-[14.5px] leading-relaxed outline-none"
              />
              {tab === "split" && <div className="prose-spinex hidden max-h-[80vh] min-h-[560px] overflow-y-auto p-6 lg:block" dangerouslySetInnerHTML={{ __html: preview || "<p>Nothing to preview yet.</p>" }} />}
              </div>
            ) : (
              <div className="prose-spinex min-h-[520px] p-6" dangerouslySetInnerHTML={{ __html: preview || "<p>Nothing to preview yet.</p>" }} />
            )}
            <p className="border-t border-ink/[0.06] bg-ink/[0.015] px-4 py-2 text-[12px] text-muted">{post.body.split(/\s+/).filter(Boolean).length} words · {readingMinutes(post.body)} min read</p>
          </div>
        </div>

        <aside className="space-y-5">
          <Panel title="Cover image">
            <ImageField id="post-cover" value={post.cover} onChange={(v) => set("cover", v)} />
            <p className="text-xs text-muted">Shown on the blog page, at the top of the article and when the link is shared on WhatsApp or Facebook. Best size: 1600 × 900 (landscape). Big photos are made smaller automatically.</p>
            <Field label="Describe the photo" hint="for Google"><input className="input" value={post.coverAlt ?? ""} onChange={(e) => set("coverAlt", e.target.value)} placeholder="e.g. Shop owner checking orders on a laptop" /></Field>
          </Panel>
          <Panel title="Details">
            <Field label="Web address">
              <div className="flex items-center rounded-xl border border-line bg-white pl-3 text-sm focus-within:border-lav-500">
                <span className="text-muted">/blog/</span>
                <input value={post.slug} onChange={(e) => { setSlugTouched(true); set("slug", slugify(e.target.value)); }} className="h-11 w-full bg-transparent pr-3 outline-none" aria-label="Web address" />
              </div>
            </Field>
            <Field label="Category"><input className="input" value={post.category} onChange={(e) => set("category", e.target.value)} placeholder="e.g. Websites" /></Field>
            <Field label="Tags" hint="comma separated"><TagInput value={post.tags} onChange={(v) => set("tags", v)} /></Field>
            <Field label="Author"><input className="input" value={post.author} onChange={(e) => set("author", e.target.value)} /></Field>
            <Field label="Publish date" hint="future date = scheduled"><input className="input" type="date" value={post.publishedAt} onChange={(e) => set("publishedAt", e.target.value)} /></Field>
          </Panel>
          <Panel title="Google search">
            <div className="rounded-xl bg-ink/[0.02] p-3 shadow-[inset_0_0_0_1px_rgba(20,16,40,0.07)]">
              <p className="truncate text-xs text-muted">{SITE_URL.replace(/^https?:\/\//, "")}/blog/{post.slug}</p>
              <p className="mt-0.5 line-clamp-2 text-[15px] text-[#1a0dab]">{seoTitle || "Post title"}</p>
              <p className="mt-0.5 line-clamp-2 text-xs text-muted">{seoDesc || "Add a summary or SEO description."}</p>
            </div>
            <Field label="SEO title" hint={`${seoTitle.length}/60`}><input className="input" value={post.seoTitle} onChange={(e) => set("seoTitle", e.target.value)} placeholder="Uses the post title if empty" /></Field>
            <Field label="SEO description" hint={`${seoDesc.length}/160`}><textarea className="input min-h-[80px]" value={post.seoDescription} onChange={(e) => set("seoDescription", e.target.value)} placeholder="Uses the summary if empty" /></Field>
          </Panel>
          {!readOnly && <button onClick={remove} className="inline-flex min-h-11 items-center gap-2 rounded-full px-4 text-sm font-medium text-red-600 hover:bg-red-50"><Trash2 size={15} /> Delete post</button>}
        </aside>
      </div>

      <Modal open={library} title="Insert an image" onClose={() => setLibrary(false)} wide>
        <MediaLibrary
          onPick={(url) => {
            setLibrary(false);
            insertImage(url);
          }}
        />
      </Modal>
    </div>
  );
}

function Panel({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="overflow-clip rounded-[20px] bg-white shadow-[0_0_0_1px_rgba(20,16,40,0.05),0_18px_40px_-32px_rgba(30,20,70,0.3)]">
      <h3 className="flex items-center gap-2.5 border-b border-ink/[0.06] px-4 py-3 text-[14px] font-semibold"><span className="h-3.5 w-[3px] rounded-full bg-lav-500" aria-hidden />{title}</h3>
      <div className="space-y-3 p-4">{children}</div>
    </section>
  );
}

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 flex justify-between text-[13px] font-medium">{label}{hint && <span className="font-normal text-muted">{hint}</span>}</span>
      {children}
    </label>
  );
}
