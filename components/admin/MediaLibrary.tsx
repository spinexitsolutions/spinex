"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Check, Copy, ImagePlus, LayoutGrid, Loader2, RefreshCw, Search, Trash2, Upload, Zap } from "lucide-react";
import { uploadImagesEach, type Uploaded } from "@/lib/upload-client";
import { ask } from "./toast";

// Whether the signed-in user may delete uploads (needs the "content" permission). Set by AdminApp.
export const MediaDeleteContext = createContext(false);

// Grid of uploaded images. In "pick" mode, clicking an image chooses it.
export default function MediaLibrary({ onPick }: { onPick?: (url: string) => void }) {
  const canDelete = useContext(MediaDeleteContext);
  const [items, setItems] = useState<Uploaded[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState("");
  const [dragging, setDragging] = useState(false);
  const [optimizing, setOptimizing] = useState("");
  const [find, setFind] = useState("");
  const [sort, setSort] = useState<"new" | "name" | "big">("new");
  const [tile, setTile] = useState<"s" | "m" | "l">("m");
  const input = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/admin/uploads");
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Couldn't load images.");
      setItems(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't load images.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const upload = async (files: File[]) => {
    const images = files.filter((f) => f.type.startsWith("image/"));
    if (!images.length) return;
    setUploading(true);
    setError("");
    try {
      const { uploaded: added, failed } = await uploadImagesEach(images);
      setItems((all) => [...added, ...all]);
      if (failed.length) setError(`${failed.length} of ${images.length} didn't upload: ${failed.map((f) => `${f.name} (${f.error})`).join(", ")}`);
      else if (onPick && added.length === 1) onPick(added[0].url);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Upload failed.");
    } finally {
      setUploading(false);
    }
  };

  // Shrinks images uploaded before automatic optimisation existed. Runs in batches until done.
  const optimizeOld = async () => {
    setOptimizing("Working…");
    let savedKb = 0;
    try {
      for (let i = 0; i < 50; i++) {
        const res = await fetch("/api/admin/uploads/optimize", { method: "POST" });
        const d = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(d.error || "Couldn't optimise.");
        savedKb += d.savedKb || 0;
        setOptimizing(`Working… ${d.left} left`);
        if (!d.left || !d.done) break;
      }
      setOptimizing(savedKb ? `Done. Saved ${(savedKb / 1024).toFixed(1)} MB` : "Done. All images were already small.");
      load();
    } catch (e) {
      setOptimizing(e instanceof Error ? e.message : "Couldn't optimise.");
    }
  };

  const remove = async (item: Uploaded) => {
    if (!(await ask("Delete this image? Anywhere it's used on the website will show a blank space."))) return;
    const res = await fetch(`/api/admin/uploads/${item.id}`, { method: "DELETE" });
    if (res.ok) setItems((all) => all.filter((x) => x.id !== item.id));
    else setError("Couldn't delete the image.");
  };

  const copy = async (item: Uploaded) => {
    await navigator.clipboard.writeText(new URL(item.url, window.location.origin).href).catch(() => undefined);
    setCopied(item.id);
    setTimeout(() => setCopied(""), 1500);
  };

  const q = find.trim().toLowerCase();
  const shown = items
    .filter((it) => !q || it.name.toLowerCase().includes(q))
    .sort((a, b) => (sort === "name" ? a.name.localeCompare(b.name) : sort === "big" ? b.size - a.size : (b.uploadedAt || "").localeCompare(a.uploadedAt || "")));
  const total = items.reduce((n, it) => n + (it.size || 0), 0);
  const kb = (n: number) => (n >= 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);

  return (
    <div
      onDragOver={(e) => { if (onPick || canDelete) { e.preventDefault(); setDragging(true); } }}
      onDragLeave={(e) => { if (e.currentTarget === e.target) setDragging(false); }}
      onDrop={(e) => { if (!(onPick || canDelete)) return; e.preventDefault(); setDragging(false); upload(Array.from(e.dataTransfer.files)); }}
      className="relative"
      data-media-library
    >
      <input ref={input} type="file" accept="image/jpeg,image/png,image/webp,image/gif,image/avif" multiple className="hidden" onChange={(e) => { upload(Array.from(e.target.files ?? [])); e.target.value = ""; }} />
      {dragging && (
        <div className="pointer-events-none absolute inset-0 z-20 grid place-items-center rounded-[22px] border-2 border-dashed border-lav-500 bg-lav-100/80 backdrop-blur-sm">
          <p className="flex items-center gap-2 text-[15px] font-semibold text-lav-700"><ImagePlus size={20} /> Drop to upload</p>
        </div>
      )}

      {!onPick && (
        <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4" data-stat-cards>
          {[["Images", String(items.length)], ["Space used", kb(total)], ["Biggest", items.length ? kb(Math.max(...items.map((x) => x.size || 0))) : "—"], ["Last upload", items[0]?.uploadedAt ? new Date(items.reduce((m, x) => (x.uploadedAt > m ? x.uploadedAt : m), "")).toLocaleDateString("en-IN", { day: "numeric", month: "short" }) : "—"]].map(([l, v]) => (
            <div key={l} className="rounded-[18px] bg-white px-4 py-3.5 shadow-[0_0_0_1px_rgba(20,16,40,0.05),0_14px_34px_-30px_rgba(30,20,70,0.3)]">
              <span className="block text-[12.5px] text-muted">{l}</span>
              <span className="mt-1 block text-[24px] font-semibold tabular-nums tracking-tight">{v}</span>
            </div>
          ))}
        </div>
      )}

      <div className="overflow-clip rounded-[22px] bg-white shadow-[0_0_0_1px_rgba(20,16,40,0.05),0_1px_2px_rgba(20,16,40,0.03),0_18px_40px_-32px_rgba(30,20,70,0.3)]">
        <div className="flex flex-wrap items-center gap-2 px-4 py-3">
          <label className="flex h-9 min-w-[180px] flex-1 items-center gap-2 rounded-full bg-white px-3.5 shadow-[inset_0_0_0_1px_rgba(20,16,40,0.1)] focus-within:shadow-[inset_0_0_0_1px_rgb(var(--c-lav-400)),0_0_0_3px_rgb(var(--c-lav-100))] sm:max-w-[280px]">
            <Search size={15} className="text-muted" />
            <input value={find} onChange={(e) => setFind(e.target.value)} placeholder="Search images by name" className="min-w-0 flex-1 bg-transparent text-[13px] outline-none placeholder:text-muted" aria-label="Search images" />
          </label>
          <select value={sort} onChange={(e) => setSort(e.target.value as typeof sort)} className="h-9 rounded-full bg-white px-3 text-[12.5px] font-medium text-ink/75 shadow-[inset_0_0_0_1px_rgba(20,16,40,0.1)] outline-none" aria-label="Sort">
            <option value="new">Newest first</option>
            <option value="name">Name A–Z</option>
            <option value="big">Biggest first</option>
          </select>
          <div className="flex gap-0.5 rounded-full bg-ink/[0.045] p-0.5" role="tablist" aria-label="Tile size">
            {(["s", "m", "l"] as const).map((z) => (
              <button key={z} type="button" role="tab" aria-selected={tile === z} onClick={() => setTile(z)} className={`grid h-8 w-8 place-items-center rounded-full ${tile === z ? "bg-white text-ink shadow-[0_1px_3px_rgba(20,16,40,0.12)]" : "text-ink/50 hover:text-ink"}`} title={z === "s" ? "Small tiles" : z === "m" ? "Medium tiles" : "Large tiles"}>
                <LayoutGrid size={z === "s" ? 12 : z === "m" ? 14 : 16} />
              </button>
            ))}
          </div>
          <span className="ml-auto flex items-center gap-1.5">
            {!onPick && canDelete && (
              <>
                {optimizing && <span className="text-[12px] text-muted">{optimizing}</span>}
                <button type="button" onClick={optimizeOld} disabled={optimizing.startsWith("Working")} className="inline-flex h-9 items-center gap-1.5 rounded-full bg-white px-3.5 text-[12.5px] font-medium text-ink/75 shadow-[inset_0_0_0_1px_rgba(20,16,40,0.1)] hover:text-lav-700" title="Make images uploaded earlier smaller, so pages load faster"><Zap size={14} /> Make old images smaller</button>
              </>
            )}
            <button type="button" onClick={load} aria-label="Refresh" title="Refresh" className="grid h-9 w-9 place-items-center rounded-full text-muted hover:bg-ink/[0.05] hover:text-ink"><RefreshCw size={15} /></button>
            {(onPick || canDelete) && (
              <button type="button" onClick={() => input.current?.click()} disabled={uploading} className="inline-flex h-9 items-center gap-1.5 rounded-full bg-ink px-4 text-[13px] font-semibold text-white hover:bg-lav-700 disabled:opacity-60">
                {uploading ? <Loader2 size={15} className="animate-spin" /> : <Upload size={15} />} {uploading ? "Uploading…" : "Upload"}
              </button>
            )}
          </span>
        </div>

        {error && <p className="border-t border-ink/[0.06] bg-red-50 px-4 py-2.5 text-[13px] text-red-700" role="alert">{error}</p>}

        <div className="border-t border-ink/[0.06] bg-ink/[0.012] p-3 sm:p-4">
          <p className="mb-3 px-1 text-[12px] text-muted">{shown.length} of {items.length} image{items.length === 1 ? "" : "s"}{onPick ? " · click one to use it" : " · drag images anywhere here to upload"}</p>
          {loading ? (
            <div className="grid place-items-center p-10 text-muted"><Loader2 className="animate-spin" /></div>
          ) : shown.length === 0 ? (
            <div className="grid place-items-center gap-2 py-14 text-center">
              <span className="grid h-12 w-12 place-items-center rounded-2xl bg-lav-100 text-lav-700"><ImagePlus size={22} /></span>
              <p className="text-[14px] font-semibold">{items.length ? "No image matches your search" : "No images yet"}</p>
              <p className="text-[12.5px] text-muted">JPG, PNG, WebP or GIF. Large photos are resized automatically.</p>
            </div>
          ) : (
            <div className={`grid gap-3 ${tile === "s" ? "grid-cols-3 sm:grid-cols-4 lg:grid-cols-6" : tile === "m" ? "grid-cols-2 sm:grid-cols-3 lg:grid-cols-4" : "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3"}`}>
              <AnimatePresence initial={false}>
                {shown.map((it) => (
                  <motion.figure key={it.id} layout initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.9 }} className="group relative overflow-hidden rounded-2xl bg-white shadow-[0_0_0_1px_rgba(20,16,40,0.06),0_10px_24px_-20px_rgba(30,20,70,0.35)] transition hover:shadow-[0_0_0_1px_rgb(var(--c-lav-300)),0_16px_30px_-18px_rgba(30,20,70,0.4)]">
                    <button type="button" onClick={() => onPick?.(it.url)} className={`relative block w-full overflow-hidden bg-[repeating-conic-gradient(#f1eff6_0_25%,#fff_0_50%)] bg-[length:16px_16px] ${onPick ? "cursor-pointer" : "cursor-default"}`} aria-label={onPick ? `Use ${it.name}` : it.name}>
                      <img src={it.url} alt="" loading="lazy" className="aspect-[4/3] w-full object-cover transition-transform duration-500 group-hover:scale-[1.04]" />
                      {onPick && <span className="absolute inset-0 grid place-items-center bg-ink/0 text-[13px] font-semibold text-white opacity-0 transition group-hover:bg-ink/35 group-hover:opacity-100">Use this</span>}
                    </button>
                    <span className="absolute right-2 top-2 flex gap-1 opacity-0 transition group-hover:opacity-100">
                      <button type="button" onClick={() => copy(it)} aria-label="Copy link" title="Copy link" className="grid h-8 w-8 place-items-center rounded-full bg-white/95 text-ink/70 shadow hover:text-ink">
                        {copied === it.id ? <Check size={14} className="text-emerald-600" /> : <Copy size={14} />}
                      </button>
                      {canDelete && !onPick && <button type="button" onClick={() => remove(it)} aria-label="Delete image" title="Delete" className="grid h-8 w-8 place-items-center rounded-full bg-white/95 text-ink/70 shadow hover:text-red-600"><Trash2 size={14} /></button>}
                    </span>
                    {tile !== "s" && (
                      <figcaption className="px-3 py-2">
                        <span className="block truncate text-[12.5px] font-medium" title={it.name}>{it.name}</span>
                        <span className="block text-[11.5px] text-muted">{[it.size ? kb(it.size) : "", (it.contentType || "").replace("image/", "").toUpperCase()].filter(Boolean).join(" · ")}</span>
                      </figcaption>
                    )}
                  </motion.figure>
                ))}
              </AnimatePresence>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
