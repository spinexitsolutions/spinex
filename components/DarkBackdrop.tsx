"use client";

import { motion } from "framer-motion";

// Shared background for dark sections (services, industries, contact, footer, home blog):
// a faint grid, a soft purple glow and thin light beams falling from the top.
export const DARK_BG = "bg-[#07060b]";

export default function DarkBackdrop({ glow = "right", beams = [18, 52, 78] }: { glow?: "left" | "right" | "none"; beams?: number[] }) {
  return (
    <>
      <div aria-hidden className="pointer-events-none absolute inset-0 bg-[linear-gradient(rgba(255,255,255,.045)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,.045)_1px,transparent_1px)] bg-[size:60px_60px] [mask-image:radial-gradient(ellipse_65%_55%_at_50%_30%,#000_20%,transparent_75%)]" />
      {glow !== "none" && (
        <div aria-hidden className={`pointer-events-none absolute -top-64 h-[700px] w-[700px] rounded-full bg-[radial-gradient(circle,rgba(110,89,217,0.26),transparent_65%)] ${glow === "left" ? "-left-52" : "-right-52"}`} />
      )}
      {beams.map((left, i) => (
        <motion.span
          key={left}
          aria-hidden
          className="pointer-events-none absolute top-0 w-px bg-gradient-to-b from-transparent via-lav-400 to-transparent motion-reduce:hidden"
          style={{ left: `${left}%`, height: 260 }}
          initial={{ y: -260, opacity: 0 }}
          animate={{ y: [-260, 640], opacity: [0, 1, 0] }}
          transition={{ duration: 6.5, delay: i * 2.1, repeat: Infinity, repeatDelay: 1.5, ease: "easeInOut" }}
        />
      ))}
    </>
  );
}
