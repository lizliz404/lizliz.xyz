---
version: alpha
name: Liz Personal Compact
description: Compact personal-site design system for a small, high-impact portfolio; combines editorial warmth, precise typography, and a lightweight systems feel.
source:
  - https://vercel.com/design.md
  - https://haoqi.design/
  - https://maximeheckel.com/
scanDate: "2026-06-23"
colors:
  theme: "dark-only (no light variant, no OS preference switch)"
  background: "#1c1a16"
  foreground: "#e8e4dd"
  muted: "#b2a99b"
  border: "#3a3530"
  hover: "#302b23"
  accent: "#efa478"
  selection: "rgba(239, 164, 120, 0.2)"
typography:
  h1:
    fontFamily: "Instrument Serif, Georgia, serif"
    fontSize: "clamp(3rem, 8vw, 4.5rem)"
    fontWeight: 400
    lineHeight: 0.96
    letterSpacing: "-0.04em"
  h2:
    fontFamily: "Instrument Serif, Georgia, serif"
    fontSize: "clamp(1.8rem, 4vw, 2.75rem)"
    fontWeight: 400
    lineHeight: 1
    letterSpacing: "-0.03em"
  h3:
    fontFamily: "Instrument Serif, Georgia, serif"
    fontSize: "1.375rem"
    fontWeight: 400
    lineHeight: 1.08
  body:
    fontFamily: "Lora, Noto Sans CJK SC, system-ui, sans-serif"
    fontSize: "1rem"
    lineHeight: 1.7
    fontWeight: 400
  ui:
    fontFamily: "Poppins, Noto Sans CJK SC, system-ui, sans-serif"
    fontSize: "0.875rem"
    lineHeight: 1.4
    fontWeight: 500
  mono:
    fontFamily: "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace"
    fontSize: "0.875rem"
    lineHeight: 1.55
rounded:
  sm: "10px"
  md: "18px"
  lg: "28px"
  pill: "999px"
spacing:
  container: "min(760px, calc(100vw - 2rem))"
  sectionY: "clamp(4rem, 9vw, 7rem)"
  gap: "clamp(1rem, 2vw, 1.5rem)"
  cardPad: "1.25rem"
  heroPadY: "clamp(5rem, 12vw, 8rem)"
layout:
  maxWidth: "760px"
  grid: "single-column editorial measure; breakout media may be modestly wider"
  hero:
    align: left
    structure: "single LizLiz masthead with Connect and outbound links; full-viewport interactive koi pond swims across the open page"
  sections:
    order:
      - masthead-and-connect
      - selected-projects
      - writing-proof
components:
  nav:
    behavior: "non-sticky editorial masthead, transparent background, sparse text navigation plus Iconoir language toggle"
    grammar: "short labels only"
  heroTitle:
    treatment: "large display headline; Chinese falls back to the restrained CJK sans because the Latin serif has no CJK glyphs"
  projectCard:
    surface: "soft border + paper fill + quiet shadow"
    structure: "favicon + compact title + outbound affordance inside the single-row unique project river"
  topicCluster:
    surface: "inline pills or compact cards"
    rule: "group by capability/theme, not by chronology only"
  writingCard:
    treatment: "clear sans title + muted excerpt + tabular YY-MM-DD date metadata"
  ctaBlock:
    treatment: "left-aligned, calm row of real contact links in the top masthead"
motion:
  philosophy: "micro-motion for UI; the full-page koi pond (click background to hide/show) and project river are the two deliberate signature loops and must pause when hidden / respect reduced motion"
  allowed:
    - "hover transition"
    - "subtle fade/slide"
    - "light progress or cursor feedback"
  avoid:
    - "heavy 3D"
    - "full-page WebGL"
    - "long-running parallax stacks"
    - "motion that delays first content"
do:
  - "Prefer strong typography over extra decoration."
  - "Keep the homepage centered on one thesis."
  - "Use the dark warm paper palette plus one accent; do not add a light variant by default."
  - "Make projects explain what capability they prove."
  - "Use visual system language, but keep it lightweight."
  - "Let writing and projects do the credibility work."
dont:
  - "Do not build a heavy motion playground."
  - "Do not use generic SaaS purple gradients."
  - "Do not scatter too many colors or icons."
  - "Do not present long lists without thematic grouping."
  - "Do not let the header become a control panel fetish."
  - "Do not sacrifice load time for ornamental interactivity."
