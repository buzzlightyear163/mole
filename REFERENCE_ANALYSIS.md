# Referensanalys – inuwrld.fun

Inspekterad 2026-11-11. Sidan är en enda statisk HTML-fil med inline-CSS/JS (≈158 kB), WebGL2 och Web Audio.

## Routes
- `/` (en sida). Interna ankare: `#top`, `#pfp`, `#memes`.
- Publika API:er som sidan använder: `/api/state` (CA/länkar, pollas var 6:e s), `/api/memes`, `/api/meme?id=`, `/api/submit` (community-uppladdning med godkännande).
- Externt: `api.dexscreener.com/latest/dex/tokens/{ca}`.

## Layout (uppifrån)
1. Fast canvas bakom allt (edit-motorn) + `#calm`-dämpning som tonar in vid scroll.
2. ENTER-gate (helskärm) → intro med "skip intro" + mute nere till höger.
3. Fast toppbar: krom-logga vänster; mute, x, community, chart, **buy** (orange) höger. Mörk gradient efter halva skärmhöjden.
4. Hero 100svh: innehåll i botten – CA-pill (56 px hög, glas), rad med live mcap · tagline · länkar.
5. PFP MAKER: rubrik 46–104 px krom, två paneler (bild sticky + kontroller), max 1240 px.
6. MEMES: karusell (kort ~4,35 per vy), COMMUNITY-karusell med drop-ruta först.
7. Footer: stor ticker-canvas fylld med fits, länkar, liten rad.

## Designsystem
- Färger: bg `#050507`, accent `#FF7A1A`, accent 2 `#FFB25C`, text `#F4F1EC`, glas `rgba(14,14,20,.52)`, linje `rgba(255,255,255,.14)`.
- Typsnitt: Dela Gothic One (rubriker/krom), Chakra Petch 500–700 (UI), Montserrat 900 italic / Instrument Serif / JetBrains Mono (alternativa intro-stilar).
- Krom-text: vertikal metallgradient + mörk kontur + orange glöd.
- Pills: 42 px, radie 999, blur 14 px. Paneler: radie 22, blur 22, stor skugga.
- Easing `cubic-bezier(.2,.8,.2,1)`. Gutter `clamp(14px, 2.6vw, 36px)`.

## Breakpoints
- ≤1330: karusellpilar inuti.
- ≤900: PFP maker en kolumn, fits 5 per rad.
- ≤700: memes-kort 66 % bredd.
- ≤600: bara mute + buy i toppbaren, länkpills under CA, fits 4 per rad.

## Edit-motorn
- Låt: 93 BPM, intro 34 beats → drop → loop 64 beats.
- Intro: 16 textslag med effekter (rum, solid, halftone+glitch, punch, strålar, grid-mosaik, dip, sink, rug, up, launch-chart med candles + MC-pill + flygande fits, krasch till $0, "one stayed", big).
- Loop: 11 sektioner (punch/push/grid/slow/swing/break/strobe) med bakgrunder och ticker-vägg/slam.
- Post: bloom (6 nivåer), RGB-split/zoom-blur, glitch-band, invert, blixt, ljusläcka, vinjett, brus.
- Overlay-canvas för texter (5 stilar: chrome, caption, serif, terminal, punch) med pop/rise/type/solo-animationer.

## Interaktioner
- Mute (båda knapparna synkade), skip intro, Esc.
- PFP: fit/bakgrund/glow/närbild, random med beat-synkade klipp och WebGL-glitch, nedladdning PNG.
- Memes: pilar, scroll-snap, lightbox med svep/tangenter/spara, drag-och-släpp-uppladdning med validering.
- Footer: tilt + ljusstrimma efter muspekaren.
- Högerklick/drag på bilder blockeras.

## Externa integrationer
- DexScreener (mcap/24h). pump.fun- och dexscreener-länkar från CA. Gemini-nyckel fanns i config men var tom/avstängd.
