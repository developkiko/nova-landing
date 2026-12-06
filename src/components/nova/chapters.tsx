"use client";

import { useEffect, useRef, type ReactNode } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { HERO, RESULTS, GROWTH, GRAVITY, ECOSYSTEM } from "@/config";

gsap.registerPlugin(ScrollTrigger);

const HEADLINE =
  "font-nova text-balance text-[clamp(2.1rem,4.6vw,3.9rem)] font-medium leading-[1.06] tracking-[-0.02em] text-white";
const BODY = "text-pretty text-[15px] leading-relaxed text-white/60";
const BUTTON =
  "inline-flex items-center justify-center gap-2 rounded-full px-7 py-3.5 text-[13.5px] font-medium transition-transform duration-300 hover:scale-[1.03]";

/**
 * "Proof, written into our *DNA*" → plain words, then the accent in serif
 * italic. Every word is its own inline-block so GSAP can rise it one by one.
 */
function Headline({ text, as: Tag = "h2", className = "" }: { text: string; as?: "h1" | "h2"; className?: string }) {
  const parts = text.split(/(\*[^*]+\*)/).filter(Boolean);
  return (
    <Tag className={className} data-headline>
      {parts.map((part, i) =>
        part.startsWith("*") ? (
          <em key={i} className="font-nova-serif italic font-normal">
            {words(part.slice(1, -1), true)}
          </em>
        ) : (
          <span key={i}>{words(part)}</span>
        ),
      )}
    </Tag>
  );
}

function words(text: string, accent = false) {
  const cls = accent ? " bg-gradient-to-r from-[#ff8a6b] to-[#7f9dff] bg-clip-text text-transparent" : "";
  return text.split(/(\s+)/).map((w, i) =>
    /\s/.test(w) ? (
      <span key={i}> </span>
    ) : w === "" ? null : (
      <span key={i} data-word className={`inline-block will-change-[filter,transform,opacity]${cls}`}>
        {w}
      </span>
    ),
  );
}

function Badge({ children }: { children: ReactNode }) {
  return (
    <span
      data-rise
      className="inline-flex items-center gap-2 rounded-full border border-white/12 bg-white/[0.04] px-4 py-2 text-[11px] tracking-[0.08em] text-white/75 backdrop-blur-md"
    >
      <svg width="11" height="11" viewBox="0 0 12 12" fill="none" aria-hidden>
        <path d="M6 0l1.6 4.4L12 6 7.6 7.6 6 12 4.4 7.6 0 6l4.4-1.6L6 0z" fill="currentColor" opacity="0.9" />
      </svg>
      {children}
    </span>
  );
}

function Button({ label, href, primary }: { label: string; href: string; primary?: boolean }) {
  return (
    <a
      href={href}
      data-rise
      className={
        primary
          ? `${BUTTON} bg-white text-black shadow-[0_0_28px_rgba(255,255,255,0.18)]`
          : `${BUTTON} border border-white/15 bg-white/[0.04] text-white/85 backdrop-blur-md hover:border-white/35`
      }
    >
      {label}
      {primary && (
        <span className="flex h-5 w-5 items-center justify-center rounded-full bg-black/85 text-[10px] text-white" aria-hidden>
          ↗
        </span>
      )}
    </a>
  );
}

/**
 * The five chapters. Each is a tall section with a sticky panel: the panel
 * sits still over the particles while its copy rises in, then fades as the
 * section's end scrolls up and the next chapter takes over.
 */
export function Chapters() {
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const ctx = gsap.context(() => {
      document.querySelectorAll("[data-panel]").forEach((panel) => {
        const words = panel.querySelectorAll("[data-word]");
        const rises = panel.querySelectorAll("[data-rise]");
        if (!reduced) {
          gsap.timeline({ scrollTrigger: { trigger: panel, start: "top 62%", toggleActions: "play none none reverse" } })
            .fromTo(words, { opacity: 0, filter: "blur(14px)", y: 26 }, { opacity: 1, filter: "blur(0px)", y: 0, duration: 1.05, ease: "power3.out", stagger: 0.055 })
            .fromTo(rises, { opacity: 0, y: 22 }, { opacity: 1, y: 0, duration: 0.8, ease: "power3.out", stagger: 0.08 }, "-=0.6");
        }
        gsap.fromTo(panel, { opacity: 1 }, { opacity: 0, ease: "none", scrollTrigger: { trigger: panel.closest("[data-chapter]"), start: "bottom 100%", end: "bottom 45%", scrub: true } });
      });
    }, root);
    return () => ctx.revert();
  }, []);

  return (
    <div ref={root} className="relative z-10">
      <section data-chapter id="hero" className="h-[230vh]">
        <div data-panel className="sticky top-0 flex h-screen flex-col items-center justify-center px-6 text-center">
          <Badge>{HERO.badge}</Badge>
          <Headline
            as="h1"
            text={HERO.headline}
            className="font-nova text-balance text-[clamp(2.6rem,6.2vw,5.4rem)] font-medium leading-[1.04] tracking-[-0.025em] text-white mt-7 max-w-4xl"
          />
          <p data-rise className={`${BODY} mt-6 max-w-xl`}>{HERO.sub}</p>
          <div data-rise className="mt-10 flex flex-col items-center gap-3 sm:flex-row">
            <Button primary {...HERO.primary} />
            <Button {...HERO.secondary} />
          </div>
          <div data-rise className="pointer-events-none absolute bottom-9 left-1/2 -translate-x-1/2 text-[10px] uppercase tracking-[0.4em] text-white/35">
            {HERO.cue}
            <span className="mt-2 block animate-bounce text-white/50">↓</span>
          </div>
        </div>
      </section>

      <section data-chapter id="results" className="h-[220vh]">
        <div data-panel className="sticky top-0 flex h-screen flex-col justify-center px-6 md:px-16">
          <div className="mx-auto w-full max-w-6xl">
            <p data-rise className="text-[11px] uppercase tracking-[0.3em] text-white/40">{RESULTS.label}</p>
            <Headline text={RESULTS.headline} className={`${HEADLINE} mt-4 max-w-2xl`} />
            <div className="mt-8 grid gap-3 md:mt-14 md:grid-cols-3 md:gap-6 lg:mt-20">
              {RESULTS.stats.map((s, i) => (
                <div
                  key={s.label}
                  data-rise
                  className={`rounded-2xl border border-white/10 bg-[#0b0b12]/55 p-4 backdrop-blur-xl [transform-style:preserve-3d] md:p-6 ${i === 1 ? "md:mt-14" : ""}`}
                  style={{ transform: `perspective(1200px) rotateY(${-((i - 1) * 6)}deg)` }}
                >
                  <div className="text-[10px] uppercase tracking-[0.25em] text-white/40">{s.label}</div>
                  <div className="mt-2 bg-gradient-to-r from-[#ff8a6b] via-white to-[#7f9dff] bg-clip-text font-nova text-4xl font-medium text-transparent md:mt-3 md:text-5xl">
                    {s.value}
                  </div>
                  <p className="mt-2 text-[12px] leading-relaxed text-white/50 md:mt-3 md:text-[12.5px]">{s.note}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section data-chapter id="growth" className="h-[200vh]">
        <div data-panel className="sticky top-0 flex h-screen items-center px-6 md:px-16">
          <div className="mx-auto grid w-full max-w-6xl items-end gap-10 md:grid-cols-[1.2fr_1fr]">
            <div>
              <Badge>{GROWTH.label}</Badge>
              <Headline text={GROWTH.headline} className={`${HEADLINE} mt-6`} />
            </div>
            <div className="md:pb-2">
              <p data-rise className={BODY}>{GROWTH.body}</p>
              <div data-rise className="mt-7 flex flex-col gap-3 sm:flex-row">
                <Button primary {...GROWTH.primary} />
                <Button {...GROWTH.secondary} />
              </div>
            </div>
          </div>
        </div>
      </section>

      <section data-chapter id="gravity" className="h-[190vh]">
        <div data-panel className="sticky top-0 flex h-screen flex-col items-center justify-center px-6 text-center">
          <p data-rise className="text-[11px] uppercase tracking-[0.3em] text-white/40">{GRAVITY.label}</p>
          <Headline text={GRAVITY.headline} className={`${HEADLINE} mt-5 max-w-3xl`} />
          <p data-rise className={`${BODY} mt-6 max-w-lg`}>{GRAVITY.body}</p>
        </div>
      </section>

      <section data-chapter id="ecosystem" className="h-[210vh]">
        <div data-panel className="sticky top-0 flex h-screen flex-col items-center justify-center px-6 text-center">
          <Badge>{ECOSYSTEM.badge}</Badge>
          <Headline text={ECOSYSTEM.headline} className={`${HEADLINE} mt-6 max-w-3xl`} />
          <p data-rise className={`${BODY} mt-6 max-w-xl`}>{ECOSYSTEM.body}</p>
          <div data-rise className="mt-10 flex flex-col items-center gap-3 sm:flex-row">
            <Button primary {...ECOSYSTEM.primary} />
            <Button {...ECOSYSTEM.secondary} />
          </div>
        </div>
      </section>
    </div>
  );
}
