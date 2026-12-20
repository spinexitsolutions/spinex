"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import { X } from "lucide-react";

// Rendered into <body> so it works even inside animated (transformed) containers.
// side: opens as a panel from the right on computers (details of a lead, client …), a sheet from the bottom on phones.
export default function Modal({ open, title, onClose, children, wide, side }: { open: boolean; title: string; onClose: () => void; children: React.ReactNode; wide?: boolean; side?: boolean }) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  if (!mounted) return null;
  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div className={`fixed inset-0 z-[70] flex items-end justify-center bg-ink/40 backdrop-blur-[2px] ${side ? "sm:items-stretch sm:justify-end sm:p-3" : "sm:items-center sm:p-6"}`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={title}
            onClick={(e) => e.stopPropagation()}
            initial={side && typeof window !== "undefined" && window.innerWidth >= 640 ? { x: 60, opacity: 0 } : { y: 40, opacity: 0 }}
            animate={{ x: 0, y: 0, opacity: 1 }}
            exit={side && typeof window !== "undefined" && window.innerWidth >= 640 ? { x: 60, opacity: 0 } : { y: 40, opacity: 0 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            className={`max-h-[92vh] w-full overflow-y-auto rounded-t-3xl bg-white p-6 shadow-[0_30px_80px_-30px_rgba(20,16,40,0.5)] ${side ? "sm:max-h-none sm:max-w-[600px] sm:rounded-[24px] sm:p-7" : `sm:rounded-3xl sm:p-8 ${wide ? "sm:max-w-3xl" : "sm:max-w-lg"}`}`}
          >
            <div className="mb-5 flex items-center justify-between gap-4">
              <h2 className="font-display text-xl font-semibold">{title}</h2>
              <button onClick={onClose} aria-label="Close" className="grid h-10 w-10 shrink-0 place-items-center rounded-full hover:bg-mist"><X size={18} /></button>
            </div>
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
