# NOVA — Intelligence, given form

A one-page particle universe: a single cloud of ~90,000 GPU particles becomes an orb, a DNA
strand, a landscape, a black hole and a galaxy as you scroll. Built with Next.js (App Router),
TypeScript, Tailwind CSS v4, three.js, GSAP ScrollTrigger and Lenis.

Rebuilt as a source project from the compiled demo in `www/` (see "Provenance" below).

## Run it

```bash
npm install
npm run dev      # http://localhost:3000
```

Open the dev server as `localhost`, not `127.0.0.1`: Next.js only trusts `localhost` by
default, and from another host the page stays on its loading curtain (the terminal shows
"Blocked cross-origin request to Next.js dev resource"). To allow another host, add
`allowedDevOrigins: ["127.0.0.1"]` to `next.config.ts`.

```bash
npm run build    # static prerender, no server-side work at request time
npm start
npm run lint
```

Node 20+ and npm. Nothing is fetched from the network at build time — the fonts are in the repo.

## Where things live

| Path | What it is |
| --- | --- |
| `src/config.ts` | All copy and brand tokens. Edit the words here. |
| `src/app/page.tsx` | The page: loader, smooth scroll, nav, particle engine, chapters, finale. |
| `src/app/layout.tsx` | Metadata, font preloads. |
| `src/app/globals.css` | Tailwind entry, self-hosted fonts, theme tokens, the two base rules. |
| `src/components/nova/engine.tsx` | The particle universe: formations, camera path, shaders, scroll → morph. |
| `src/components/nova/chapters.tsx` | The five chapters: headline word-splitting, rise/fade animations. |
| `src/components/nova/chrome.tsx` | Loader curtain, Lenis smooth scroll, nav, finale + footer. |
| `public/fonts/` | Inter and Instrument Serif (both SIL Open Font License), every subset. |

### Editing the copy

Headline accents are marked with asterisks — `"Proof, written into our *DNA*"` — and render as
the serif-italic gradient word. Chapters are tied to particle formations by their order in
`page.tsx` markup: hero = orb, results = DNA helix, growth = terrain, gravity = vortex,
ecosystem = galaxy. The engine reads `[data-chapter]` sections in DOM order, so keep the order.

### Fonts

`globals.css` declares the same `@font-face` set the original build produced with
`next/font/google`, served from `public/fonts`. Each subset carries its `unicode-range`, so a
browser only downloads what the page actually uses (the English copy pulls two files). To swap
in another font, replace the files and the `--font-inter` / `--font-instrument` variables.

### Branding

`src/app/icon.svg` and `src/app/icon.png` are the favicon (the NOVA star from the nav). Replace
them with your own. The footer credits the template's studio; keep or change it as your licence
allows.

## Provenance

`www/` is the scraped production build of the original demo, kept untouched as the reference.
It does not run on its own: its Turbopack runtime has the original `/demo/nova/_next/` base
path compiled in, while the copied `index.html` points at relative `js/`, `css/`, `fonts/` —
so nothing hydrates and the loading curtain never lifts. `DESIGN.md` is the studio's write-up
with the source of the engine and page chrome.

This project was reconstructed from both: the SSR markup of `www/index.html` is reproduced
element for element, the stylesheet rule for rule (apart from a few Tailwind internals that
changed with the newer Tailwind version), and `chapters.tsx` — absent from `DESIGN.md` — was
recovered from the compiled chunk.

Two defects of the original are fixed here:

- With `prefers-reduced-motion`, the engine's single still frame was drawn with the camera
  left at the origin — inside the sphere — instead of on the first keyframe.
- `THREE.Clock`, which three.js now flags as deprecated on every load, is replaced by
  `THREE.Timer`; the motion is the same.
