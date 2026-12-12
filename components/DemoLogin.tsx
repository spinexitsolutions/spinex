"use client";

import { useState } from "react";
import { Check, Copy, KeyRound } from "lucide-react";

// Demo account box on a product page (Admin → Products → Demo login). Only for demo accounts:
// anyone who opens the page can see these details.
export default function DemoLogin({ user, pass, note }: { user?: string; pass?: string; note?: string }) {
  const [copied, setCopied] = useState("");
  const rows = [
    { key: "user", label: "Login ID", value: (user || "").trim() },
    { key: "pass", label: "Password", value: (pass || "").trim() },
  ].filter((r) => r.value);
  if (!rows.length) return null;

  const copy = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(key);
      setTimeout(() => setCopied((c) => (c === key ? "" : c)), 1500);
    } catch {
      /* clipboard blocked: the value is still visible to copy by hand */
    }
  };

  return (
    <div className="mt-6 max-w-md rounded-2xl border border-white/15 bg-white/[0.06] p-4" data-demo-login>
      <p className="flex items-center gap-2 text-sm font-semibold text-white">
        <KeyRound size={16} className="text-lav-300" /> Demo login
      </p>
      <dl className="mt-3 space-y-2">
        {rows.map((r) => (
          <div key={r.key} className="flex items-center gap-3 rounded-xl bg-black/25 px-3 py-2">
            <dt className="w-20 shrink-0 text-xs text-white/55">{r.label}</dt>
            <dd className="min-w-0 flex-1 truncate font-mono text-sm text-white">{r.value}</dd>
            <button
              type="button"
              onClick={() => copy(r.key, r.value)}
              className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-white/15 px-2 py-1 text-xs text-white/80 transition hover:bg-white/10"
              aria-label={`Copy ${r.label}`}
            >
              {copied === r.key ? <><Check size={13} /> Copied</> : <><Copy size={13} /> Copy</>}
            </button>
          </div>
        ))}
      </dl>
      {note?.trim() && <p className="mt-3 text-xs leading-relaxed text-white/55">{note.trim()}</p>}
    </div>
  );
}
