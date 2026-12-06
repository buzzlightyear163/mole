# mole ($mole) · he lives at the bottom.

Byggd på meme-mallen (layout från inuwrld.fun).

## Meme-mall (layout från inuwrld.fun)

En mall för meme-launches, återuppbyggd efter **https://inuwrld.fun/**.
Allt som är coin-specifikt (ticker, CA, länkar, bilder, intro-texter, färger) styrs från **en fil: `src/config.ts`**.
All grafik i mallen är egna neutrala placeholders – byt till din coins bilder.

## Starta

Dubbelklicka på **`start.bat`**. Första gången installeras allt (kräver [Node.js](https://nodejs.org) LTS), sedan öppnas sidan i webbläsaren.

## Ny coin på 5 steg

1. **Kopiera mappen** och döp om den (t.ex. `C:\Clonade hemsidor\minnycoin\`).
2. **Öppna `src/config.ts`** och byt `ticker`, `name`, `tagline`, `footerLine`, `title`, `description`, `links` och färger.
   Lämna `ca: ''` tills du launchat – då står det "coming soon". Klistra in CA:n vid launch.
3. **Byt fits** (maskoten i olika outfits) i `public/assets/fits/` → `01.png`, `02.png` … och sätt `fitCount` till antalet.
   - PNG, **1024×1024**, genomskinlig bakgrund.
   - Figuren centrerad, fötterna ungefär **83 % ner** (y ≈ 850 px). Då hamnar skuggor, utsnitt och närbild rätt.
   - Justera `pfp.crops.close` om huvudet inte hamnar mitt i närbilden.
4. **Byt rummet** `public/assets/room.jpg` (bakgrunden bakom maskoten, 1024×1024) och **memes** i `public/assets/memes/` (lista dem i `memes.items`).
5. **Musik (valfritt):** lägg din låt som `public/assets/music.mp3`, sätt `music.src: '/assets/music.mp3'` och fyll i `bpm`, `firstBeat` (sekunder in där beat 0 ligger) och `introBeats` (antal beats innan droppet). Utan mp3 spelas en inbyggd synt-beat som redan är synkad med intron.

Skriv om intro-texterna i `intro` – `{name}` och `{ticker}` byts ut automatiskt. Varje rad har en `beat` (när den slår in), en `fit` (vilken bild) och en `fx` (vilken effekt).

## Vad sidan innehåller

| Del | Beskrivning |
| --- | --- |
| **ENTER-gate** | Krom-"ENTER" med laddningsstreck, "sound on". Klick startar ljud + intro. |
| **Intro-edit** | ~22 s beat-synkad edit i WebGL: maskoten i olika fits, textslag, bakgrunder (rum, halftone, strålar, speedlines, synth, rök, schack), mosaik med alla fits, pump-chart med mcap som rasar till $0, "one stayed", drop. "skip intro" + Esc. |
| **Loop** | Efter droppet loopar en 64-beats edit bakom sidan (text-vägg, slam, swing, strobe, grid). Dämpas och sänker volymen när man scrollar. |
| **Hero** | CA-pill med copy, live mcap + 24h från DexScreener, länkar. |
| **PFP maker** | Välj fit + bakgrund (rum + 14 inbyggda), glow, närbild, "random" (8 klipp i takt med musiken + glitch), ladda ner PNG 1024. |
| **Memes** | Karusell + lightbox (pilar, tangenter, svep, spara). Community-drop med bildkontroll + förhandsvisning. |
| **Footer** | Stor ticker fylld med rullande mosaik av alla fits, glöd, lutar med musen. |

### Routes
- `/` – hela sidan (en sida, som referensen). Ankare: `#top`, `#pfp`, `#memes`.
- Alla andra adresser skickas till `/`.

## Projektstruktur

```
src/
  config.ts            ← ALLT coin-specifikt
  main.tsx, App.tsx    ← start + router
  routes/AppRoutes.tsx
  pages/Home.tsx
  components/          ← Header, Hero, PfpMaker, Memes, Footer, EditStage, Toast, Links, Icons
  lib/
    audio.ts           ← låt-klocka, synt-beat, kick-detektering
    plan.ts            ← hur loopen klipps
    coin.ts            ← CA/länkar + DexScreener
    fits.ts            ← fit-lista + atlas
    pfp.ts             ← PFP-komposit, bakgrunder, roll-effekt
    footerMark.ts      ← footerns ticker
    edit/              ← WebGL-motorn (shaders, renderer, director, overlay, engine)
  styles/global.css    ← designsystemet
public/assets/         ← fits, room, memes, favicon
```

## Dependencies
- React 18, react-router-dom, Vite, TypeScript (strict)
- @fontsource-typsnitt (Dela Gothic One, Chakra Petch, Montserrat, Instrument Serif, JetBrains Mono) – ligger lokalt, inga Google Fonts-anrop.

## Responsivt
Testat på 390 px (mobil), 768 px och 1280 px. Under 600 px visas bara mute + buy i toppen och länkarna flyttas under CA:n. PFP maker blir en kolumn under 900 px. Memes-karusellen visar ~1,5 kort på mobil.

## Data, API och mock
- **Live mcap**: DexScreener (publikt, read-only) – aktiveras automatiskt när `ca` är ifylld.
- **pump.fun- och chart-länkar** skapas från CA:n.
- **Community-memes**: UI:t fungerar fullt ut. Utan backend visar "send it" bara "pending approval" (demo).
  `TODO(backend)`: sätt `community.listUrl` (GET → `{ open, items: [{ id, url }] }`) och `community.submitUrl` (POST bild) när du har ett API.
- **Auth / wallet**: används inte på referensen.

## Ersatt jämfört med referensen
- Alla maskot-bilder, rum, memes, bakgrundsbilder och låt → egna placeholders / kod-ritade bakgrunder / synt-beat.
- Intro-texterna är omskrivna som exempel.
- Referensens AI-fit-generator (Gemini) var avstängd där och är inte med.

## Lägga ut sidan
Pusha mappen till GitHub och importera repot i Vercel (Framework: Vite). `vercel.json` finns redan.
