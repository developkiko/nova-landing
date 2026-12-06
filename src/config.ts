/**
 * NOVA — all copy and brand tokens in one place.
 *
 * The page is one continuous particle universe: a single cloud of
 * ~90,000 GPU particles re-forms itself as you scroll — orb → collapse →
 * DNA helix → terrain → vortex → galaxy. Edit the copy here; the motion
 * lives in components/nova/engine.tsx.
 */

export const BRAND = {
  name: "NOVA",
  tagline: "Intelligence, given form",
  domain: "nova.example",
};

export const NAV = {
  links: [
    { label: "Platform", href: "#hero" },
    { label: "Results", href: "#results" },
    { label: "Growth", href: "#growth" },
    { label: "Ecosystem", href: "#ecosystem" },
  ],
  cta: { label: "Get started", href: "#begin" },
};

export const HERO = {
  badge: "Welcome to a new era",
  // the serif-italic accent word is marked with *asterisks*
  headline: "Intelligence, given *form*",
  sub: "We build systems at the meeting point of data, energy and intent — where raw information becomes something that feels alive.",
  primary: { label: "Get started", href: "#begin" },
  secondary: { label: "See how it works", href: "#results" },
  cue: "Scroll",
};

export const RESULTS = {
  label: "Results, encoded",
  headline: "Proof, written into our *DNA*",
  stats: [
    {
      label: "Average efficiency gain",
      value: "68%",
      note: "Measured across industries. Real numbers from real deployments.",
    },
    {
      label: "Faster decisions",
      value: "3.2×",
      note: "From signal to action — the loop that used to take a quarter now takes a week.",
    },
    {
      label: "Live deployments",
      value: "2,400+",
      note: "Systems running today, in production, from forty countries.",
    },
  ],
};

export const GROWTH = {
  label: "The pull of results",
  headline: "Everything points to one thing — your *growth*",
  body: "Thousands of data points. One centre of gravity. We turn the noise of information into a focused point of energy for your business.",
  primary: { label: "Start your free trial", href: "#begin" },
  secondary: { label: "Book a demo", href: "#begin" },
};

export const GRAVITY = {
  label: "Gravity",
  headline: "One centre of *gravity*",
  body: "Everything that matters bends toward it. Data, teams, decisions — drawn into a single point of focus, and released as momentum.",
};

export const ECOSYSTEM = {
  badge: "Our product ecosystem",
  headline: "A universe of *possibilities*",
  body: "The platform is not a single tool. It is a living system with your business at its core — services, partners and data in orbit around you.",
  primary: { label: "Explore the ecosystem", href: "#begin" },
  secondary: { label: "View integrations", href: "#begin" },
};

export const FINALE = {
  label: "NOVA",
  headline: "Begin your new *era*",
  body: "A conversation is enough to see it moving with your own data.",
  cta: { label: "Talk to us", href: "#" },
};

export const FOOTER = {
  line: "NOVA — intelligence, given form.",
  columns: [
    {
      title: "Platform",
      links: ["Overview", "Security", "Pricing", "Changelog"],
    },
    {
      title: "Company",
      links: ["About", "Careers", "Press", "Contact"],
    },
    {
      title: "Legal",
      links: ["Privacy", "Terms", "DPA"],
    },
  ],
  copyright: `© ${new Date().getFullYear()} NOVA Systems. A SmartDuke Studio template.`,
};
