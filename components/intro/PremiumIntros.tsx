"use client";

// Six premium intro styles: particle logo, hyperspace, agency loader, ripple grid, spotlight text and pen-tool logo draw.
// Each runs on its own clock (requestAnimationFrame) and draws straight to the DOM and a canvas, so they stay smooth.
// Sizes use container units of the intro box (cqmax/cqw), so they look the same full screen and in the admin preview.
import { useEffect, useRef } from "react";
import type { IntroSettings } from "@/lib/content";

// The Spinex mark (the "S" without the word), drawn as a vector so particles and the pen tool can trace it.
export const MARK_D = "M621.2 318.2 L614.0 301.0 L608.4 290.5 L599.4 277.0 L592.5 268.0 L580.7 255.1 L520.1 193.2 L504.3 176.5 L483.4 155.3 L480.8 153.3 L478.8 152.6 L475.5 152.2 L407.2 152.2 L398.0 153.0 L322.8 153.0 L317.5 153.5 L315.8 154.8 L315.7 156.8 L316.8 158.8 L320.8 163.2 L441.2 284.5 L489.2 333.2 L496.8 342.0 L501.5 349.0 L506.0 357.8 L510.1 372.0 L510.4 380.8 L509.8 388.2 L506.6 397.8 L502.1 405.8 L497.7 411.5 L493.0 416.4 L480.8 425.4 L472.5 429.3 L460.8 432.8 L454.8 433.7 L87.3 434.0 L85.8 434.7 L84.7 435.9 L84.0 439.2 L84.0 510.5 L84.4 513.0 L86.3 515.1 L90.0 515.8 L486.5 515.8 L502.5 514.1 L516.2 511.0 L531.8 506.2 L546.8 499.6 L558.2 493.4 L569.2 486.3 L578.8 478.9 L590.0 468.5 L600.4 456.8 L609.2 444.0 L616.3 430.5 L621.4 418.0 L625.6 403.8 L628.1 392.0 L629.7 372.5 L629.7 364.8 L628.0 344.5 L624.6 329.2Z M85.9 171.8 L89.1 186.8 L96.2 207.0 L100.2 216.0 L105.8 226.0 L116.4 241.8 L122.0 248.8 L133.5 261.2 L218.8 349.0 L232.2 362.0 L235.0 363.1 L239.0 363.5 L305.5 363.5 L317.2 362.5 L393.8 362.5 L396.2 362.2 L397.7 361.1 L398.0 359.5 L397.0 357.5 L394.4 354.5 L224.2 182.2 L216.7 173.5 L212.2 166.8 L207.9 158.5 L203.6 143.8 L203.2 136.0 L203.9 128.0 L207.1 118.2 L210.9 111.2 L214.1 106.8 L218.5 101.8 L224.8 96.0 L230.0 92.2 L243.0 85.9 L259.5 82.0 L621.2 82.0 L626.5 81.6 L628.9 80.0 L629.8 76.5 L629.6 1.9 L628.7 0.6 L626.8 0.0 L217.2 0.0 L210.2 2.4 L201.2 4.0 L187.8 7.8 L177.5 11.6 L160.0 19.8 L141.0 32.1 L123.3 47.8 L115.6 56.5 L105.9 70.0 L99.5 81.0 L95.6 89.5 L89.3 107.5 L85.9 122.2 L84.0 144.5 L84.8 163.2Z";
const MARK_VIEW = { x: 70, y: 0, w: 580, h: 520 };

export const PREMIUM_LEN: Record<string, number> = { particles: 3600, warp: 3500, agency: 3600, ripple: 3300, spotlight: 3500, pendraw: 3500 };
const OUT = 900;

const ease = (t: number) => 1 - Math.pow(1 - t, 3);
const eio = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const cl = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const seg = (t: number, a: number, b: number) => cl((t - a) / (b - a));
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] as string);

// Turn any CSS colour (hex or rgb(var(...))) into r,g,b numbers for canvas use.
function rgbOf(css: string, fallback: [number, number, number]): [number, number, number] {
  try {
    const d = document.createElement("i");
    d.style.color = css;
    d.style.display = "none";
    document.body.appendChild(d);
    const m = getComputedStyle(d).color.match(/\d+(\.\d+)?/g);
    d.remove();
    if (m && m.length >= 3) return [+m[0], +m[1], +m[2]];
  } catch {}
  return fallback;
}

type Ctx = {
  name: string; tag: string; logo: string; mark: boolean; showLogo: boolean; fg: string; bg: string; corners: [string, string];
  A: (a: number) => string; L: (a: number) => string; uid: string; words: string[];
};
type Run = { fn: (t: number, out?: number) => void; exit: string };

const canvasOf = (el: HTMLElement) => {
  const c = document.createElement("canvas");
  c.style.cssText = "position:absolute;inset:0;width:100%;height:100%";
  el.prepend(c);
  const r = el.getBoundingClientRect();
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  c.width = Math.max(1, r.width * dpr);
  c.height = Math.max(1, r.height * dpr);
  const x = c.getContext("2d") as CanvasRenderingContext2D;
  x.scale(dpr, dpr);
  return { c, x, w: r.width, h: r.height, dpr };
};

const markSvg = (k: Ctx, size: number, style = "") =>
  k.mark
    ? `<svg viewBox="70 0 580 520" style="width:${size}cqmax;height:${(size * 520) / 580}cqmax;${style}"><defs><linearGradient id="g${k.uid}" x1="70" y1="0" x2="650" y2="520" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#E3CEFF"/><stop offset="1" stop-color="#BD86FF"/></linearGradient></defs><path fill="url(#g${k.uid})" fill-rule="evenodd" d="${MARK_D}"/></svg>`
    : `<img src="${esc(k.logo)}" alt="" style="width:${size}cqmax;height:${size}cqmax;object-fit:contain;${style}"/>`;

// Draw the logo (or, with the logo off, the name) into a box on a canvas; returns the drawing function.
function logoDrawer(k: Ctx, img: HTMLImageElement | null) {
  return (g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) => {
    if (!k.showLogo) {
      g.font = `700 ${h * 0.62}px ${getComputedStyle(document.body).fontFamily}`;
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText(k.name, x + w / 2, y + h / 2);
      return;
    }
    if (k.mark) {
      const sc = w / MARK_VIEW.w;
      g.save();
      g.translate(x - MARK_VIEW.x * sc, y);
      g.scale(sc, sc);
      g.fill(new Path2D(MARK_D), "evenodd");
      g.restore();
    } else if (img && img.complete && img.naturalWidth) {
      const r = Math.min(w / img.naturalWidth, h / img.naturalHeight);
      const iw = img.naturalWidth * r, ih = img.naturalHeight * r;
      g.drawImage(img, x + (w - iw) / 2, y + (h - ih) / 2, iw, ih);
    }
  };
}

const MAKERS: Record<string, (el: HTMLElement, k: Ctx) => Run> = {
  particles(el, k) {
    el.innerHTML = `<div data-tx style="position:absolute;left:0;right:0;text-align:center"><div class="pi-nm pi-shine" data-n style="font-size:5.2cqmax;opacity:0">${esc(k.name)}</div><div class="pi-tg" data-g style="margin-top:1.4cqmax;opacity:0">${esc(k.tag)}</div></div>`;
    const { x, w, h, dpr } = canvasOf(el);
    const M = Math.max(w, h);
    const wide = !k.showLogo;
    const bw = wide ? Math.min(w * 0.8, M * 0.42) : M * 0.13;
    const bh = wide ? bw * 0.32 : k.mark ? (bw * 520) / 580 : bw;
    const cy = h * (wide ? 0.44 : 0.4);
    const ox = w / 2 - bw / 2, oy = cy - bh / 2;
    (el.querySelector("[data-tx]") as HTMLElement).style.top = cy + bh / 2 + M * 0.03 + "px";
    let img: HTMLImageElement | null = null;
    const draw = logoDrawer(k, null);
    let P: any[] = [];
    const build = (im: HTMLImageElement | null) => {
      const o = document.createElement("canvas");
      o.width = Math.round(w); o.height = Math.round(h);
      const og = o.getContext("2d") as CanvasRenderingContext2D;
      logoDrawer(k, im)(og, ox, oy, bw, bh);
      const id = og.getImageData(0, 0, o.width, o.height).data;
      const step = Math.max(2, Math.round(M / 300));
      const pts: number[][] = [];
      for (let y = 0; y < o.height; y += step) for (let xx = 0; xx < o.width; xx += step) if (id[(y * o.width + xx) * 4 + 3] > 128) pts.push([xx, y]);
      P = pts.map(([tx, ty]) => { const a = Math.random() * 6.28, r = M * (0.35 + Math.random() * 0.65); return { tx, ty, sx: w / 2 + Math.cos(a) * r, sy: cy + Math.sin(a) * r, dl: Math.random() * 0.4, s: Math.random() * 1.2 + 0.6, ph: Math.random() * 6.28, cx: (Math.random() - 0.5) * w * 0.25 }; });
    };
    if (k.showLogo && !k.mark) { img = new Image(); img.onload = () => build(img); img.src = k.logo; } else build(null);
    const grad = x.createLinearGradient(ox, oy, ox + bw, oy + bh);
    grad.addColorStop(0, k.mark ? "#E3CEFF" : k.fg); grad.addColorStop(1, k.mark ? "#BD86FF" : k.fg);
    const N = el.querySelector("[data-n]") as HTMLElement, G = el.querySelector("[data-g]") as HTMLElement;
    if (wide) N.style.display = "none";
    return {
      exit: "blinds",
      fn: (t) => {
        x.clearRect(0, 0, w, h);
        const glow = seg(t, 1100, 2000);
        if (glow > 0) { const rg = x.createRadialGradient(w / 2, cy, 0, w / 2, cy, bw * 1.6); rg.addColorStop(0, k.A(0.32 * glow)); rg.addColorStop(1, k.A(0)); x.fillStyle = rg; x.fillRect(0, 0, w, h); }
        const fill = eio(seg(t, 1500, 2300));
        if (fill > 0) {
          x.save(); x.globalAlpha = fill; x.shadowColor = k.A(0.7); x.shadowBlur = 40 * fill; x.fillStyle = grad;
          if (k.showLogo && !k.mark) logoDrawer(k, img)(x, ox, oy, bw, bh); else draw(x, ox, oy, bw, bh);
          x.restore();
          void dpr;
        }
        const pa = 1 - eio(seg(t, 1700, 2500));
        if (pa > 0) {
          const kk = seg(t, 0, 1800);
          for (const p of P) {
            const q = eio(seg(kk, p.dl, p.dl + 0.6));
            const bend = Math.sin(q * Math.PI) * p.cx;
            const jit = q >= 1 ? Math.sin(t / 180 + p.ph) * 0.6 : 0;
            x.fillStyle = k.L((0.2 + q * 0.8) * pa);
            x.fillRect(p.sx + (p.tx - p.sx) * q + bend * (1 - q) + jit, p.sy + (p.ty - p.sy) * q + jit, p.s, p.s);
          }
        }
        const n = ease(seg(t, 2100, 2700));
        N.style.opacity = String(n); N.style.transform = `translateY(${(1 - n) * 1.6}cqmax)`; N.style.filter = `blur(${(1 - n) * 6}px)`; N.style.backgroundPosition = `${100 - seg(t, 2400, 3300) * 100}% 0`;
        G.style.opacity = String(seg(t, 2500, 2900) * 0.9);
      },
    };
  },

  warp(el, k) {
    el.innerHTML = `<div class="pi-c" style="padding-top:2cqmax"><div data-l style="opacity:0;position:relative">${k.showLogo ? markSvg(k, 9) : ""}</div><div class="pi-nm" data-n style="font-size:4.8cqmax;margin-top:2.2cqmax;opacity:0">${esc(k.name)}</div><div class="pi-tg" data-g style="margin-top:1.4cqmax;opacity:0">${esc(k.tag)}</div></div>`;
    const { x, w, h } = canvasOf(el);
    const S = Array.from({ length: 520 }, () => ({ a: Math.random() * 6.28, z: Math.random(), r: Math.random() * 0.9 + 0.1, hue: Math.random() }));
    const Lg = el.querySelector("[data-l]") as HTMLElement, N = el.querySelector("[data-n]") as HTMLElement, G = el.querySelector("[data-g]") as HTMLElement;
    let last = 0;
    const R = Math.hypot(w, h) * 0.62, M = Math.max(w, h);
    const bgc = rgbOf(k.bg, [7, 6, 11]);
    return {
      exit: "iris",
      fn: (t) => {
        const dt = Math.min(40, Math.max(0, t - last)); last = t;
        const acc = ease(seg(t, 0, 1300)), dec = eio(seg(t, 1300, 2200));
        const sp = 0.00025 + acc * 0.0032 * (1 - dec) + dec * 0.00006;
        x.fillStyle = `rgba(${bgc[0]},${bgc[1]},${bgc[2]},${0.28 + dec * 0.6})`; x.fillRect(0, 0, w, h);
        const cx = w / 2, cy = h * 0.42;
        for (const s of S) {
          const pz = s.z; s.z -= sp * dt * (0.6 + s.r);
          if (s.z <= 0.02) { s.z = 1; continue; }
          const p1 = (1 - pz) ** 2, p2 = (1 - s.z) ** 2;
          x.strokeStyle = s.hue < 0.5 ? k.L(cl((1 - s.z) * 1.3)) : `rgba(235,230,255,${cl((1 - s.z) * 1.3)})`;
          x.lineWidth = s.r * 1.8 * (1 - s.z) + 0.3;
          x.beginPath(); x.moveTo(cx + Math.cos(s.a) * R * p1, cy + Math.sin(s.a) * R * p1); x.lineTo(cx + Math.cos(s.a) * R * p2, cy + Math.sin(s.a) * R * p2); x.stroke();
        }
        const b = seg(t, 1100, 1700), bf = 1 - seg(t, 1700, 2600) * 0.7;
        if (b > 0) { const rr = M * (0.04 + eio(b) * 0.28); const rg = x.createRadialGradient(cx, cy, 0, cx, cy, rr); rg.addColorStop(0, `rgba(245,240,255,${0.9 * b * bf})`); rg.addColorStop(0.25, k.A(0.55 * b * bf)); rg.addColorStop(1, k.A(0)); x.fillStyle = rg; x.fillRect(0, 0, w, h); }
        const ring = seg(t, 1500, 2300);
        if (ring > 0 && ring < 1) { x.strokeStyle = k.L((1 - ring) * 0.7); x.lineWidth = 2 * (1 - ring) + 0.5; x.beginPath(); x.arc(cx, cy, M * 0.05 + ring * M * 0.45, 0, 6.28); x.stroke(); }
        const l = eio(seg(t, 1450, 2200));
        Lg.style.opacity = String(l); Lg.style.transform = `scale(${0.35 + l * 0.65})`; Lg.style.filter = `drop-shadow(0 0 ${1.5 + 2 * (1 - l)}cqmax ${k.A(0.9)})`;
        const n = ease(seg(t, 1900, 2700));
        N.style.opacity = String(n); N.style.letterSpacing = `${(0.35 * (1 - n) - 0.045).toFixed(3)}em`; N.style.filter = `blur(${(1 - n) * 5}px)`;
        G.style.opacity = String(seg(t, 2400, 2900) * 0.9);
      },
    };
  },

  agency(el, k) {
    const W = [...k.words, k.name];
    const n = W.length - 1;
    el.innerHTML = `<div style="position:absolute;left:3cqw;top:2.6cqmax;display:flex;align-items:center;gap:1cqmax;font-size:1.4cqmax;font-weight:600">${k.showLogo ? markSvg(k, 2.4) : ""}${esc(k.corners[0])}</div><div style="position:absolute;right:3cqw;top:2.8cqmax;opacity:.45;font-size:1.2cqmax;letter-spacing:.2em;text-transform:uppercase">${esc(k.corners[1])}</div>
    <div class="pi-c"><div style="height:7.4cqmax;overflow:hidden"><div data-w style="display:flex;flex-direction:column">${W.map((v, i) => `<div class="pi-nm" style="font-size:6.2cqmax;line-height:7.4cqmax;height:7.4cqmax;${i == n ? `background:linear-gradient(90deg,${k.L(1)},${k.A(1)});-webkit-background-clip:text;background-clip:text;color:transparent` : ""}">${esc(v)}</div>`).join("")}</div></div><div class="pi-tg" data-g style="margin-top:1.6cqmax;opacity:0">${esc(k.tag)}</div></div>
    <div data-k style="position:absolute;right:2.6cqw;bottom:.2cqmax;font-size:15cqmax;font-weight:200;letter-spacing:-.06em;line-height:1;font-variant-numeric:tabular-nums">0</div>
    <div style="position:absolute;left:3cqw;right:3cqw;bottom:2.4cqmax;height:1px;background:rgba(255,255,255,.12)"><i data-p style="display:block;height:100%;width:0;background:${k.A(1)};box-shadow:0 0 1cqmax ${k.A(1)}"></i></div>`;
    const Wd = el.querySelector("[data-w]") as HTMLElement, K = el.querySelector("[data-k]") as HTMLElement, Pp = el.querySelector("[data-p]") as HTMLElement, G = el.querySelector("[data-g]") as HTMLElement;
    return {
      exit: "panels",
      fn: (t) => {
        const p = eio(seg(t, 100, 2700));
        K.textContent = String(Math.round(p * 100)); Pp.style.width = p * 100 + "%";
        const step = seg(t, 200, 2500) * n; const i = Math.floor(step), f = eio(seg(step - i, 0.55, 1));
        Wd.style.transform = `translateY(${-Math.min(n, i + f) * 7.4}cqmax)`;
        G.style.opacity = String(seg(t, 2500, 2900) * 0.9);
      },
    };
  },

  ripple(el, k) {
    el.innerHTML = `<div class="pi-c"><div data-l style="opacity:0;transform:scale(.6)">${k.showLogo ? markSvg(k, 9) : ""}</div><div class="pi-nm pi-shine" data-n style="font-size:5cqmax;margin-top:2cqmax;opacity:0">${esc(k.name)}</div><div class="pi-tg" data-g style="margin-top:1.4cqmax;opacity:0">${esc(k.tag)}</div></div>`;
    const { x, w, h } = canvasOf(el);
    const n = Math.max(12, Math.round(w / 34)), cs = w / n, m = Math.ceil(h / cs);
    const Lg = el.querySelector("[data-l]") as HTMLElement, N = el.querySelector("[data-n]") as HTMLElement, G = el.querySelector("[data-g]") as HTMLElement;
    const maxd = Math.hypot(n / 2, m / 2);
    let first = true;
    return {
      exit: "canvas",
      fn: (t, out) => {
        x.clearRect(0, 0, w, h);
        for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) {
          const d = Math.hypot(i + 0.5 - n / 2, j + 0.5 - m / 2);
          if (out !== undefined && out > (d / maxd) * 1.15 - 0.15 + ((i * 7 + j * 13) % 10) / 60) continue;
          const wave = Math.max(0, 1 - Math.abs((t / 1000) * 9 - d) / 1.6) * (t < 2200 ? 1 : 0) + Math.max(0, 1 - Math.abs(((t - 900) / 1000) * 9 - d) / 1.6) * 0.5;
          x.fillStyle = k.bg; x.fillRect(i * cs, j * cs, cs + 0.5, cs + 0.5);
          x.strokeStyle = k.A(0.07 + wave * 0.55); x.lineWidth = 1; x.strokeRect(i * cs + 0.5, j * cs + 0.5, cs - 1, cs - 1);
          if (wave > 0.05) { x.fillStyle = k.A(wave * 0.22); x.fillRect(i * cs + 1, j * cs + 1, cs - 2, cs - 2); }
        }
        if (first) { first = false; el.style.background = "transparent"; }
        const l = ease(seg(t, 150, 900));
        Lg.style.opacity = String(l); Lg.style.transform = `scale(${0.6 + l * 0.4})`; Lg.style.filter = `drop-shadow(0 0 ${2.4 * Math.sin(seg(t, 150, 1400) * Math.PI)}cqmax ${k.A(1)})`;
        const kk = ease(seg(t, 900, 1500));
        N.style.opacity = String(kk); N.style.transform = `translateY(${(1 - kk) * 2}cqmax)`; N.style.backgroundPosition = `${100 - seg(t, 1500, 2500) * 100}% 0`;
        G.style.opacity = String(seg(t, 1500, 1900) * 0.9);
        if (out !== undefined) { const o = cl(1 - out * 2); for (const e of [Lg, N, G]) e.style.opacity = String(Math.min(+e.style.opacity, o)); }
      },
    };
  },

  spotlight(el, k) {
    const word = esc(k.name.toUpperCase());
    el.innerHTML = `<div class="pi-c"><div style="position:relative;font-size:min(17cqmax,26cqw);font-weight:800;letter-spacing:-.06em;line-height:1;white-space:nowrap"><div style="color:transparent;-webkit-text-stroke:.12cqmax rgba(255,255,255,.28)">${word}</div><div data-f style="position:absolute;inset:0;background:linear-gradient(120deg,${k.fg},${k.L(1)} 45%,${k.A(1)});-webkit-background-clip:text;background-clip:text;color:transparent">${word}</div></div><div class="pi-tg" data-g style="margin-top:2.2cqmax;opacity:0">${esc(k.tag)}</div></div><div data-s style="position:absolute;width:60cqmax;height:60cqmax;border-radius:50%;background:radial-gradient(circle,${k.A(0.22)},transparent 60%);pointer-events:none;mix-blend-mode:screen"></div>`;
    const F = el.querySelector("[data-f]") as HTMLElement, S = el.querySelector("[data-s]") as HTMLElement, G = el.querySelector("[data-g]") as HTMLElement;
    return {
      exit: "textup",
      fn: (t) => {
        const p = eio(seg(t, 100, 1900)); const px = -10 + p * 120; const full = ease(seg(t, 1800, 2400)); const r = 18 + full * 130;
        const mk = `radial-gradient(circle ${r}cqmax at ${px}% 55%,#000 40%,transparent 70%)`;
        F.style.webkitMaskImage = mk; F.style.maskImage = mk;
        S.style.left = `calc(${px}% - 30cqmax)`; S.style.top = "calc(50% - 30cqmax)"; S.style.opacity = String(1 - full * 0.6);
        G.style.opacity = String(seg(t, 2200, 2600) * 0.9);
      },
    };
  },

  pendraw(el, k) {
    const u = k.uid;
    const subs = k.mark ? MARK_D.trim().split(/(?=M)/).filter(Boolean).map((sp) => (sp.match(/-?[\d.]+ -?[\d.]+/g) || []).map((q) => q.split(" ").map(Number))) : [];
    const info = subs.filter((p) => p.length > 2).map((pts) => {
      const n = pts.length; const cum = [0];
      for (let i = 1; i <= n; i++) { const p = pts[i - 1], q = pts[i % n]; cum.push(cum[i - 1] + Math.hypot(q[0] - p[0], q[1] - p[1])); }
      const anchors: any[] = []; let acc = 0;
      for (let i = 0; i < n; i++) {
        const A = pts[(i - 1 + n) % n], B = pts[i], C = pts[(i + 1) % n];
        const a1 = Math.atan2(B[1] - A[1], B[0] - A[0]), a2 = Math.atan2(C[1] - B[1], C[0] - B[0]);
        const da = Math.abs(((((a2 - a1 + Math.PI) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) - Math.PI);
        acc += da;
        if (da > 0.5) { anchors.push({ x: B[0], y: B[1], l: cum[i], h: 0 }); acc = 0; } else if (acc > 1.05) { anchors.push({ x: B[0], y: B[1], l: cum[i], h: 1, ang: (a1 + a2) / 2 }); acc = 0; }
      }
      if (!anchors.length || anchors[0].l > 0) anchors.unshift({ x: pts[0][0], y: pts[0][1], l: 0, h: 0 });
      return { pts, cum, len: cum[n], anchors, d: "M" + pts.map((p) => p.join(" ")).join(" L") + "Z" };
    });
    const at = (sp: any, l: number): [number, number] => { const { pts, cum } = sp; const n = pts.length; l = cl(l, 0, cum[n]); let i = 1; while (i < n && cum[i] < l) i++; const p = pts[i - 1], q = pts[i % n], f = (l - cum[i - 1]) / (cum[i] - cum[i - 1] || 1); return [p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f]; };
    const ui = "rgba(255,255,255,.55)";
    const tools = ['<path d="M4 2 4 20 9 15 12.5 22 15 21 11.5 14 18 14Z"/>', '<path d="M15.7 21.3a1 1 0 0 1-1.4 0l-1.6-1.6a1 1 0 0 1 0-1.4l5.6-5.6a1 1 0 0 1 1.4 0l1.6 1.6a1 1 0 0 1 0 1.4z"/><path d="m18 13-1.4-6.9a1 1 0 0 0-.7-.8L3.2 2a1 1 0 0 0-1.2 1.2l3.3 12.7a1 1 0 0 0 .8.7L13 18"/><circle cx="11" cy="11" r="2"/>', '<rect x="3" y="3" width="18" height="18" rx="2"/>', '<circle cx="12" cy="12" r="9"/>', '<path d="M4 7V4h16v3"/><path d="M9 20h6"/><path d="M12 4v16"/>'];
    const fillArt = k.mark ? `<path fill="url(#f${u})" fill-rule="evenodd" d="${MARK_D}" mask="url(#m${u})"/>` : `<image href="${esc(k.logo)}" x="70" y="0" width="580" height="520" preserveAspectRatio="xMidYMid meet" mask="url(#m${u})"/>`;
    const glowArt = k.mark ? `<path data-glow fill="url(#f${u})" fill-rule="evenodd" d="${MARK_D}" filter="url(#b${u})" opacity="0"/>` : `<g data-glow opacity="0"></g>`;
    el.innerHTML = `<div style="position:absolute;inset:0;background-image:radial-gradient(rgba(255,255,255,.09) 1px,transparent 1.2px);background-size:2.2cqmax 2.2cqmax;-webkit-mask-image:radial-gradient(ellipse at 50% 42%,#000 25%,transparent 75%);mask-image:radial-gradient(ellipse at 50% 42%,#000 25%,transparent 75%)"></div>
    <div data-ui style="opacity:0"><div style="position:absolute;left:50%;top:2.4cqmax;transform:translateX(-50%);display:flex;gap:.5cqmax;padding:.5cqmax;border-radius:1.4cqmax;background:rgba(255,255,255,.06);box-shadow:inset 0 0 0 1px rgba(255,255,255,.08)">
     ${tools.map((p, i) => `<span style="width:3cqmax;height:3cqmax;border-radius:.9cqmax;display:grid;place-items:center;color:${i == 1 ? "#fff" : ui};${i == 1 ? `background:${k.A(0.22)}` : ""}"><svg viewBox="0 0 24 24" style="width:1.5cqmax;height:1.5cqmax;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round">${p}</svg></span>`).join("")}
     <span style="width:1px;background:rgba(255,255,255,.1);margin:.4cqmax .2cqmax"></span><span data-sw style="width:3cqmax;height:3cqmax;border-radius:.9cqmax;display:grid;place-items:center"><i style="width:1.7cqmax;height:1.7cqmax;border-radius:50%;background:linear-gradient(135deg,#E3CEFF,#BD86FF);box-shadow:0 0 0 .2cqmax rgba(255,255,255,.15)"></i></span></div>
     <div data-fl style="position:absolute;font-size:1.1cqmax;opacity:.5;font-weight:500;display:flex;gap:.6cqmax;align-items:center;white-space:nowrap"><svg viewBox="0 0 24 24" style="width:1.1cqmax;height:1.1cqmax;fill:none;stroke:currentColor;stroke-width:2"><path d="M8 3v18M16 3v18M3 8h18M3 16h18"/></svg>${esc(k.name)} logo</div></div>
    <svg data-s viewBox="70 0 580 520" style="position:absolute;left:50%;top:40%;width:20cqmax;height:${(20 * 520) / 580}cqmax;transform:translate(-50%,-50%);overflow:visible">
     <defs><linearGradient id="f${u}" x1="70" y1="0" x2="650" y2="520" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#E3CEFF"/><stop offset="1" stop-color="#BD86FF"/></linearGradient><filter id="b${u}" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="7"/></filter><mask id="m${u}" maskUnits="userSpaceOnUse" x="0" y="-100" width="800" height="800"><circle data-mc cx="360" cy="260" r="0" fill="#fff"/></mask></defs>
     ${glowArt}${fillArt}
     ${info.map((sp, i) => `<path data-sp="${i}" d="${sp.d}" fill="none" stroke="${k.A(1)}" stroke-width="2.6" stroke-linejoin="round" stroke-dasharray="${sp.len}" stroke-dashoffset="${sp.len}"/><path data-tr="${i}" d="${sp.d}" fill="none" stroke="#efeaff" stroke-width="7" stroke-linecap="round" filter="url(#b${u})" stroke-dasharray="0 ${sp.len * 2}"/><path data-tr2="${i}" d="${sp.d}" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-dasharray="0 ${sp.len * 2}"/>`).join("")}
     <rect data-box fill="none" stroke="${k.A(1)}" stroke-width="1.6" opacity="0"/><g data-hd opacity="0"></g><g data-an></g></svg>
    <div data-dim style="position:absolute;left:50%;transform:translateX(-50%);font-size:1cqmax;font-weight:600;color:#fff;background:${k.A(1)};border-radius:.4cqmax;padding:.15cqmax .5cqmax;opacity:0">580 × 520</div>
    <div data-rip style="position:absolute;width:4cqmax;height:4cqmax;margin:-2cqmax;border-radius:50%;border:.15cqmax solid ${k.L(1)};opacity:0"></div>
    <div data-cur style="position:absolute;left:0;top:0;width:2.8cqmax;height:2.8cqmax;filter:drop-shadow(0 .2cqmax .4cqmax rgba(0,0,0,.6));opacity:0;will-change:transform">
     <svg data-pen viewBox="0 0 24 24" style="position:absolute;inset:0;width:100%;height:100%;fill:#fff;stroke:#14121b;stroke-width:1.4;stroke-linejoin:round"><path d="M15.7 21.3a1 1 0 0 1-1.4 0l-1.6-1.6a1 1 0 0 1 0-1.4l5.6-5.6a1 1 0 0 1 1.4 0l1.6 1.6a1 1 0 0 1 0 1.4z"/><path d="m18 13-1.4-6.9a1 1 0 0 0-.7-.8L3.2 2a1 1 0 0 0-1.2 1.2l3.3 12.7a1 1 0 0 0 .8.7L13 18"/><circle cx="11" cy="11" r="2" fill="#14121b"/></svg>
     <svg data-arr viewBox="0 0 24 24" style="position:absolute;inset:0;width:100%;height:100%;fill:#fff;stroke:#14121b;stroke-width:1.4;stroke-linejoin:round;opacity:0"><path d="M4 2 4 20 9 15 12.5 22 15 21 11.5 14 18 14Z"/></svg></div>
    <div class="pi-c" style="justify-content:flex-start;padding-top:min(35cqmax,calc(40% + 11cqmax));pointer-events:none"><div class="pi-nm" data-n style="font-size:4.4cqmax">${[...k.name].map((ch) => `<span style="display:inline-block;opacity:0;white-space:pre">${esc(ch)}</span>`).join("")}</div><div class="pi-tg" data-g style="margin-top:1.3cqmax;opacity:0">${esc(k.tag)}</div></div>`;
    const Q = (q: string) => el.querySelector(q) as any;
    const svg = Q("[data-s]"), cur = Q("[data-cur]"), pen = Q("[data-pen]"), arr = Q("[data-arr]"), UI = Q("[data-ui]"), FL = Q("[data-fl]"), SW = Q("[data-sw]"), RIP = Q("[data-rip]"), DIM = Q("[data-dim]"), BOX = Q("[data-box]"), HD = Q("[data-hd]"), AN = Q("[data-an]"), MC = Q("[data-mc]"), GL = Q("[data-glow]"), G = Q("[data-g]");
    const Ls = [...el.querySelectorAll("[data-n] span")] as HTMLElement[];
    const SP = [...el.querySelectorAll("[data-sp]")], TR = [...el.querySelectorAll("[data-tr]")], TR2 = [...el.querySelectorAll("[data-tr2]")];
    const NS = "http://www.w3.org/2000/svg";
    const mk = (tag: string, at: Record<string, any>, par: Element) => { const e = document.createElementNS(NS, tag); for (const a in at) e.setAttribute(a, String(at[a])); par.appendChild(e); return e; };
    const accent = k.A(1);
    const AE = info.map((sp) => sp.anchors.map((a: any) => {
      const g = mk("g", { opacity: 0 }, AN); let h1: any, h2: any, d1: any, d2: any;
      if (a.h) { const st = { stroke: accent, "stroke-width": 1.4 }; h1 = mk("line", { x1: a.x, y1: a.y, x2: a.x, y2: a.y, ...st }, g); h2 = mk("line", { x1: a.x, y1: a.y, x2: a.x, y2: a.y, ...st }, g); d1 = mk("circle", { r: 5, fill: accent, cx: a.x, cy: a.y }, g); d2 = mk("circle", { r: 5, fill: accent, cx: a.x, cy: a.y }, g); }
      mk("rect", { x: a.x - 7, y: a.y - 7, width: 14, height: 14, fill: "#fff", stroke: accent, "stroke-width": 2.4 }, g);
      return { a, g, h1, h2, d1, d2 };
    }));
    const bb = { x: 88, y: 20, w: 544, h: 478 };
    BOX.setAttribute("x", bb.x); BOX.setAttribute("y", bb.y); BOX.setAttribute("width", bb.w); BOX.setAttribute("height", bb.h);
    [[0, 0], [0.5, 0], [1, 0], [0, 0.5], [1, 0.5], [0, 1], [0.5, 1], [1, 1]].forEach(([a, b]) => mk("rect", { x: bb.x + a * bb.w - 8, y: bb.y + b * bb.h - 8, width: 16, height: 16, fill: "#fff", stroke: accent, "stroke-width": 2.4 }, HD));
    const er = el.getBoundingClientRect(); const M = Math.max(er.width, er.height);
    const toPx = (x: number, y: number): [number, number] => { const r = svg.getBoundingClientRect(), kk = r.width / 580; return [r.left - er.left + (x - 70) * kk, r.top - er.top + y * kk]; };
    { const [fx, fy] = toPx(bb.x, bb.y); FL.style.left = fx + "px"; FL.style.top = fy - M * 0.022 + "px"; const [, by] = toPx(0, bb.y + bb.h); DIM.style.top = by + M * 0.012 + "px"; }
    const swr = (): [number, number] => { const r = SW.getBoundingClientRect(); return [r.left - er.left + r.width * 0.55, r.top - er.top + r.height * 0.55]; };
    const T1 = [250, 1050], T2 = [1180, 1900];
    const start = info.length ? toPx(...at(info[0], 0)) : toPx(360, 260);
    const end = info.length ? toPx(...at(info[info.length - 1], 0)) : toPx(360, 260);
    return {
      exit: "zoom",
      fn: (t) => {
        UI.style.opacity = String(seg(t, 0, 250) * (1 - seg(t, 2650, 2900)));
        let cx = start[0], cy = start[1], mode = "pen", vis = seg(t, 0, 200);
        info.forEach((sp, i) => {
          const [a, b] = i ? T2 : T1; const f = seg(t, a, b); const L = sp.len * eio(f);
          SP[i].setAttribute("stroke-dashoffset", String(sp.len - L));
          const tl = sp.len * 0.16 * (1 - seg(f, 0.85, 1)) * (f > 0 ? 1 : 0), st = Math.max(0, L - tl);
          for (const q of [TR[i], TR2[i]]) { q.setAttribute("stroke-dasharray", `${L - st} ${sp.len * 2}`); q.setAttribute("stroke-dashoffset", String(-st)); }
          AE[i].forEach((o: any) => {
            const p = seg(L, o.a.l - 1, o.a.l + sp.len * 0.04); const kk = p <= 0 || t < a ? 0 : p;
            o.g.setAttribute("opacity", String((kk > 0 ? 1 : 0) * (1 - seg(t, 2550, 2850))));
            if (kk > 0) { const s = 1 + Math.sin(Math.min(1, kk) * Math.PI) * 0.6; o.g.setAttribute("transform", `translate(${o.a.x} ${o.a.y}) scale(${s}) translate(${-o.a.x} ${-o.a.y})`); }
            if (o.a.h && kk > 0) {
              const hl = 48 * ease(seg(L, o.a.l, o.a.l + sp.len * 0.08)); const dx = Math.cos(o.a.ang) * hl, dy = Math.sin(o.a.ang) * hl;
              o.h1.setAttribute("x2", o.a.x + dx); o.h1.setAttribute("y2", o.a.y + dy); o.h2.setAttribute("x2", o.a.x - dx); o.h2.setAttribute("y2", o.a.y - dy);
              o.d1.setAttribute("cx", o.a.x + dx); o.d1.setAttribute("cy", o.a.y + dy); o.d2.setAttribute("cx", o.a.x - dx); o.d2.setAttribute("cy", o.a.y - dy);
              const fade = 1 - seg(L, o.a.l + sp.len * 0.12, o.a.l + sp.len * 0.2); for (const z of [o.h1, o.h2, o.d1, o.d2]) z.setAttribute("opacity", String(fade));
            }
          });
          if (t >= a && t <= b) [cx, cy] = toPx(...at(sp, L));
        });
        if (info.length > 1) {
          const p1 = toPx(...at(info[0], 0)), p2 = toPx(...at(info[1], 0));
          if (t < T1[0]) { const kk = eio(seg(t, -100, T1[0])); cx = p1[0] + (1 - kk) * M * 0.25; cy = p1[1] + (1 - kk) * M * 0.12; }
          else if (t > T1[1] && t < T2[0]) { const kk = eio(seg(t, T1[1], T2[0])); cx = p1[0] + (p2[0] - p1[0]) * kk; cy = p1[1] + (p2[1] - p1[1]) * kk - Math.sin(kk * Math.PI) * M * 0.05; }
        }
        if (t > (info.length ? T2[1] : 400)) {
          mode = "arrow"; const s0 = end, sw = swr(); const kk = eio(seg(t, 1950, 2300));
          const mid = [(s0[0] + sw[0]) / 2 + M * 0.08, (s0[1] + sw[1]) / 2]; const uu = 1 - kk;
          cx = uu * uu * s0[0] + 2 * uu * kk * mid[0] + kk * kk * sw[0]; cy = uu * uu * s0[1] + 2 * uu * kk * mid[1] + kk * kk * sw[1];
          if (t > 2300) cy += Math.sin(seg(t, 2300, 2420) * Math.PI) * 2;
          vis = 1 - seg(t, 2600, 2800);
        }
        cur.style.opacity = String(vis);
        cur.style.transform = `translate(${cx - M * (mode === "pen" ? 0.0048 : 0.004)}px,${cy - M * (mode === "pen" ? 0.0048 : 0.002)}px)`;
        pen.style.opacity = mode === "pen" ? "1" : "0"; arr.style.opacity = mode === "arrow" ? "1" : "0";
        const bx = ease(seg(t, 1900, 2100)) * (1 - seg(t, 2600, 2850));
        BOX.setAttribute("opacity", String(bx)); HD.setAttribute("opacity", String(bx)); DIM.style.opacity = String(bx);
        const ck = seg(t, 2330, 2750);
        if (ck > 0 && ck < 1) { const [sx, sy] = swr(); RIP.style.left = sx + "px"; RIP.style.top = sy + "px"; RIP.style.opacity = String(1 - ck); RIP.style.transform = `scale(${0.3 + ck * 1.4})`; } else RIP.style.opacity = "0";
        MC.setAttribute("r", String(eio(seg(t, 2350, 2800)) * 520));
        SP.forEach((p) => p.setAttribute("opacity", String(1 - seg(t, 2600, 2900))));
        GL.setAttribute("opacity", String(0.55 * seg(t, 2650, 3050)));
        Ls.forEach((s, i) => { const kk = ease(seg(t, 2600 + i * 20, 2950 + i * 20)); s.style.opacity = String(kk); s.style.transform = `translateY(${(1 - kk) * 1.2}cqmax)`; s.style.filter = `blur(${(1 - kk) * 4}px)`; });
        G.style.opacity = String(seg(t, 2950, 3250) * 0.9);
      },
    };
  },
};

const EXITS: Record<string, (el: HTMLElement, p: number) => void> = {
  blinds(el, p) { const kk = eio(p); const m = `repeating-linear-gradient(90deg,#000 0 ${(1 - kk) * 10}%,transparent ${(1 - kk) * 10}% 10%)`; el.style.webkitMaskImage = m; el.style.maskImage = m; },
  iris(el, p) { const kk = eio(p) * 75; const m = `radial-gradient(circle at 50% 50%,transparent ${kk}%,#000 ${kk + 0.1}%)`; el.style.webkitMaskImage = m; el.style.maskImage = m; },
  panels(el, p) {
    const anyEl = el as any;
    if (!anyEl._bars) {
      const bg = document.createElement("div");
      bg.style.cssText = "position:absolute;inset:0;display:flex;z-index:-1";
      bg.innerHTML = Array(5).fill(`<i style="flex:1;background:${el.style.background || "#07060b"};border-right:1px solid rgba(255,255,255,.06)"></i>`).join("");
      el.style.background = "transparent";
      el.prepend(bg);
      anyEl._bars = [...bg.children];
    }
    anyEl._bars.forEach((b: HTMLElement, i: number) => { b.style.transform = `translateY(${-eio(seg(p, i * 0.1, i * 0.1 + 0.6)) * 101}%)`; });
    [...el.children].forEach((c) => { if (c !== anyEl._bars[0].parentNode) (c as HTMLElement).style.opacity = String(1 - seg(p, 0, 0.25)); });
  },
  textup(el, p) { const kk = eio(p); [...el.children].forEach((c) => ((c as HTMLElement).style.transform = `translateY(${-kk * 30}cqmax)`)); el.style.clipPath = `inset(0 0 ${eio(seg(p, 0.2, 1)) * 100}% 0)`; },
  zoom(el, p) {
    const z = el.querySelector("[data-s]") as HTMLElement | null; const kk = p * p;
    [...el.children].forEach((c) => { if (c !== z && !(z && c.contains(z))) (c as HTMLElement).style.opacity = String(1 - seg(p, 0, 0.35)); });
    if (z) z.style.transform = `translate(-50%,-50%) scale(${1 + kk * 14})`;
    el.style.opacity = String(1 - seg(p, 0.45, 1));
  },
};

type Props = { cfg: IntroSettings; logo: string; s: number; bg: string; accent: string; fg: string; box: string; contained: boolean };

export function PremiumIntro({ cfg, logo, s, bg, accent, fg, box }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ac = rgbOf(accent, [165, 149, 251]);
    const lt = ac.map((v) => Math.round(v + (255 - v) * 0.55));
    const parts = (cfg.tagline || "").split(/[·,|•]/).map((x) => x.trim()).filter(Boolean);
    const isDefaultLogo = !logo || /\/brand\/logo\.(png|svg)(\?|$)/.test(logo);
    const k: Ctx = {
      name: cfg.title || "Spinex",
      tag: cfg.tagline || "",
      logo,
      mark: isDefaultLogo,
      showLogo: cfg.showLogo,
      fg,
      bg,
      corners: [cfg.cornerLeft || cfg.title || "", cfg.cornerRight || ""],
      A: (a) => `rgba(${ac[0]},${ac[1]},${ac[2]},${a})`,
      L: (a) => `rgba(${lt[0]},${lt[1]},${lt[2]},${a})`,
      uid: Math.random().toString(36).slice(2, 8),
      words: parts.length >= 2 ? parts.slice(0, 4) : ["Websites", "Software", "Marketing", "Branding"],
    };
    const make = MAKERS[cfg.style];
    if (!make) return;
    let run: Run;
    try { run = make(el, k); } catch { return; }
    el.querySelectorAll<HTMLElement>(".pi-nm").forEach((n: HTMLElement) => { if (n.style.fontSize && !n.style.fontSize.startsWith("min")) n.style.fontSize = `min(${n.style.fontSize}, 8.6cqw)`; });
    const len = PREMIUM_LEN[cfg.style];
    const t0 = performance.now();
    let raf = 0;
    const loop = (now: number) => {
      const t = (now - t0) / s;
      try {
        if (t < len) run.fn(t);
        else if (t < len + OUT) { const p = (t - len) / OUT; if (run.exit === "canvas") run.fn(9e9, p * 1.15); else { run.fn(len); EXITS[run.exit]?.(el, p); } }
        else { el.style.opacity = "0"; return; }
      } catch { return; }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cfg.style, cfg.speed]);
  return (
    <>
      <style>{`.pi-root .pi-c{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center}
.pi-root .pi-nm{font-weight:700;letter-spacing:-.045em;white-space:nowrap}
.pi-root .pi-tg{text-transform:uppercase;letter-spacing:.28em;font-size:max(1.25cqmax,10px);font-weight:500;opacity:.55}
.pi-root .pi-shine{background:linear-gradient(100deg,${fg} 0%,${fg} 40%,#d9d1ff 48%,${fg} 56%,${fg} 100%);background-size:250% 100%;-webkit-background-clip:text;background-clip:text;color:transparent}`}</style>
      <div ref={ref} className={`${box} pi-root font-display`} style={{ background: bg, color: fg, containerType: "size" }} />
    </>
  );
}
