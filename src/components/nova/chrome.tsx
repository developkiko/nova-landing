"use client";

import { useEffect, useState } from "react";
import Lenis from "lenis";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { BRAND, NAV, FINALE, FOOTER } from "@/config";

gsap.registerPlugin(ScrollTrigger);

/** Lenis smooth scroll, driven by GSAP's ticker so ScrollTrigger stays in sync. */
export function Smooth() {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const lenis = new Lenis({ lerp: 0.1 });
    lenis.on("scroll", ScrollTrigger.update);
    const tick = (t: number) => lenis.raf(t * 1000);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);
    return () => {
      gsap.ticker.remove(tick);
      lenis.destroy();
    };
  }, []);
  return null;
}

/** A short curtain: the wordmark breathes once, then the universe is there. */
export function Loader() {
  const [gone, setGone] = useState(false);
  const [lift, setLift] = useState(false);
  useEffect(() => {
    const t1 = setTimeout(() => setLift(true), 1100);
    const t2 = setTimeout(() => setGone(true), 1750);
    return () => { clearTimeout(t1); clearTimeout(t2); };
  }, []);
  if (gone) return null;
  return (
    <div
      aria-hidden
      className={`fixed inset-0 z-[90] flex items-center justify-center bg-[#030306] transition-opacity duration-700 ${lift ? "opacity-0" : "opacity-100"}`}
    >
      <div className="text-center">
        <span className="font-nova text-[13px] font-medium uppercase tracking-[0.6em] text-white/90 [animation:pulse_1.4s_ease-in-out_infinite]">
          {BRAND.name}
        </span>
        <div className="mx-auto mt-4 h-px w-24 overflow-hidden bg-white/10">
          <div className="h-full w-full origin-left animate-[loadbar_1.2s_ease-in-out_forwards] bg-gradient-to-r from-[#3f6dff] to-[#6fe8ff]" />
        </div>
      </div>
    </div>
  );
}

export function Nav() {
  const [solid, setSolid] = useState(false);
  useEffect(() => {
    const on = () => setSolid(window.scrollY > 40);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  return (
    <header className={`fixed inset-x-0 top-0 z-50 transition-colors duration-500 ${solid ? "bg-[#030306]/70 backdrop-blur-xl" : ""}`}>
      <nav className="mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
        <a href="#hero" className="flex items-center gap-2 font-nova text-[15px] font-semibold tracking-[0.18em] text-white">
          <svg width="15" height="15" viewBox="0 0 12 12" fill="none" aria-hidden>
            <path d="M6 0l1.6 4.4L12 6 7.6 7.6 6 12 4.4 7.6 0 6l4.4-1.6L6 0z" fill="url(#nv)" />
            <defs>
              <linearGradient id="nv" x1="0" y1="0" x2="12" y2="12">
                <stop stopColor="#3f6dff" /><stop offset="1" stopColor="#6fe8ff" />
              </linearGradient>
            </defs>
          </svg>
          {BRAND.name}
        </a>
        <ul className="hidden items-center gap-8 text-[12.5px] text-white/60 md:flex">
          {NAV.links.map((l) => (
            <li key={l.label}>
              <a href={l.href} className="transition-colors hover:text-white">{l.label}</a>
            </li>
          ))}
        </ul>
        <a
          href={NAV.cta.href}
          className="rounded-full bg-white px-5 py-2.5 text-[12.5px] font-medium text-black transition-transform duration-300 hover:scale-[1.04]"
        >
          {NAV.cta.label}
        </a>
      </nav>
    </header>
  );
}

/** The end of the universe — a quiet CTA over the last of the galaxy, then links. */
export function Finale() {
  return (
    <footer id="begin" className="relative z-10 bg-gradient-to-b from-transparent via-[#030306]/80 to-[#030306]">
      <div className="mx-auto flex max-w-6xl flex-col items-center px-6 pb-16 pt-40 text-center">
        <p className="text-[11px] uppercase tracking-[0.5em] text-white/35">{FINALE.label}</p>
        <h2 className="font-nova mt-5 text-balance text-[clamp(2.2rem,5vw,4.2rem)] font-medium leading-[1.05] tracking-[-0.02em] text-white">
          {FINALE.headline.replace(/\*/g, "")}
        </h2>
        <p className="mt-5 max-w-md text-[14.5px] leading-relaxed text-white/55">{FINALE.body}</p>
        <a
          href={FINALE.cta.href}
          className="mt-9 rounded-full bg-white px-9 py-4 text-[13.5px] font-medium text-black shadow-[0_0_40px_rgba(255,255,255,0.2)] transition-transform duration-300 hover:scale-[1.04]"
        >
          {FINALE.cta.label}
        </a>

        <div className="mt-28 grid w-full gap-10 border-t border-white/10 pt-12 text-left sm:grid-cols-2 md:grid-cols-4">
          <div>
            <div className="font-nova text-[14px] font-semibold tracking-[0.18em] text-white">{BRAND.name}</div>
            <p className="mt-3 max-w-[26ch] text-[12.5px] leading-relaxed text-white/45">{FOOTER.line}</p>
          </div>
          {FOOTER.columns.map((c) => (
            <div key={c.title}>
              <div className="text-[10px] uppercase tracking-[0.3em] text-white/35">{c.title}</div>
              <ul className="mt-4 space-y-2.5 text-[13px] text-white/60">
                {c.links.map((l) => (
                  <li key={l}><a href="#" className="transition-colors hover:text-white">{l}</a></li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <div className="mt-12 w-full border-t border-white/8 pt-6 text-left text-[11.5px] text-white/35">
          {FOOTER.copyright}
        </div>
      </div>
    </footer>
  );
}
