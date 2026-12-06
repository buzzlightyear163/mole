/* ===================================================================
   MEME-MALL — ALLA INSTÄLLNINGAR FÖR EN NY COIN FINNS HÄR
   -------------------------------------------------------------------
   Byt ticker, namn, CA, länkar, bilder och texter nedan.
   Allt annat på sidan (intro, PFP maker, memes, footer) läser härifrån.
   =================================================================== */

export type IntroFx =
  | 'open' // varmt rum, ljusläcka
  | 'warm' // rum, varmare ton
  | 'solid' // färgad bakgrund
  | 'halftone' // blå prickar + glitch
  | 'punch' // speedlines, rött, skak + blixt
  | 'rays' // gyllene strålar
  | 'grid' // mosaik med alla fits
  | 'dip' // grön prick-bakgrund, figuren dyker
  | 'sink' // figuren sjunker, färgen försvinner
  | 'rug' // röd, figuren faller ur bild
  | 'rug2' // samma men hårdare
  | 'up' // grön speed, figuren skjuts upp
  | 'launch' // chart + flygande fits (pump)
  | 'one' // mörk rök, en ensam figur
  | 'big'; // sista slaget innan droppet

export type TextFx = 'dip' | 'sink' | 'fall' | 'rise' | 'big';

export interface IntroCue {
  /** Takt (beat) i låten när texten slår in */
  beat: number;
  /** Text. {name} och {ticker} byts ut automatiskt */
  text: string;
  /** Vilken fit (0 = första bilden i fits-listan) */
  fit?: number;
  fx: IntroFx;
  tfx?: TextFx;
  pos?: 'lo' | 'mid' | 'hi';
  size?: number;
  /** 'stack' = behåll föregående rad på skärmen */
  mode?: 'replace' | 'stack';
  /** Manuell timing per ord (i beats från cue-beat) */
  words?: number[];
}

export const config = {
  /* ---------- COIN ---------- */
  ticker: '$mole',
  /** Namnet utan $ – används i intro-texterna */
  name: 'mole',
  /** Rad under CA i hero */
  tagline: 'he lives at the bottom.',
  /** Liten rad längst ner i footern */
  footerLine: 'see you underground.',
  /** Sidans titel + beskrivning (Google / delning) */
  title: '$mole · he lives at the bottom.',
  description: 'everyone is looking for the bottom. mole lives there.',
  /** Sajtens adress (för delningsbilden på X). Fylls i efter deploy. */
  siteUrl: 'https://mole-three-umber.vercel.app',

  /** Kontraktsadress. Lämna tom ('') före launch → visar "coming soon" */
  ca: 'HpUQNzNxo7vv7kYzwvNJqisnydvipV48e3Bp3LGBpump',
  /** Länkar. pump.fun- och dexscreener-länkar skapas automatiskt från CA */
  links: {
    x: 'https://x.com/Molewrld',
    community: '',
  },

  /* ---------- FÄRGER ---------- */
  colors: {
    bg: '#04061a',
    accent: '#5AA9FF',
    accent2: '#FF9AD5',
    paper: '#F4F1EC',
  },

  /* ---------- BILDER ---------- */
  /**
   * Fits = maskoten i olika outfits. PNG med genomskinlig bakgrund, 1024x1024.
   * Figuren centrerad, fötterna ungefär 83 % ner (y ≈ 850 px).
   * Lägg filerna i public/assets/fits/ och lista dem här (eller ändra fitCount).
   */
  fitCount: 7,
  fitPath: (i: number) => `/assets/fits/${String(i + 1).padStart(2, '0')}.png`,
  /** Rummet bakom maskoten (1024x1024 JPG/PNG) */
  room: '/assets/room.jpg',

  /* ---------- MUSIK + INTRO ---------- */
  music: {
    /** true = ENTER-skärm + intro-edit med ljud. false = ingen intro */
    enabled: true,
    /**
     * Din låt (mp3) i public/assets/. Lämna tom ('') för inbyggd synt-beat.
     * Med egen låt: ställ in bpm, firstBeat, introBeats nedan.
     */
    src: '',
    bpm: 93,
    /** Sekunder in i låten där beat 0 ligger */
    firstBeat: 0,
    /** Antal beats intro innan droppet (då sidan visas) */
    introBeats: 34,
    /** Längd på loopen efter droppet (beats) */
    loopBeats: 64,
    volume: 1,
  },

  /** Typsnitt för intro-texterna: chrome | caption | serif | terminal | punch */
  introStyle: 'chrome' as 'chrome' | 'caption' | 'serif' | 'terminal' | 'punch',

  /** Intro-edit: en rad per textslag. Beats räknas från låtens början. */
  intro: [
    { beat: 2, text: 'meet {name}.', fit: 0, fx: 'open' },
    { beat: 4, text: '{name} lives underground.', fit: 1, fx: 'warm' },
    { beat: 6, text: "{name} doesn't check charts.", fit: 4, fx: 'solid' },
    { beat: 8, text: 'btc dumped.', fit: 6, fx: 'halftone' },
    { beat: 10, text: 'sol dumped.', fit: 5, fx: 'punch' },
    { beat: 12, text: 'everyone is looking for the bottom.', fit: 2, fx: 'rays', size: 0.82 },
    { beat: 14, text: '{name} lives there.', fx: 'grid' },
    { beat: 16, text: 'market down.', fit: 3, fx: 'dip', tfx: 'dip' },
    { beat: 18, text: '{name} home.', fit: 2, fx: 'sink', tfx: 'sink' },
    { beat: 20, text: 'lower?', fit: 1, fx: 'rug', tfx: 'fall' },
    { beat: 21, text: 'finally,', fit: 5, fx: 'up', tfx: 'rise' },
    { beat: 22, text: 'some company.', fit: 6, fx: 'rug2', tfx: 'fall' },
    { beat: 24, text: 'a thousand coins launched.', fx: 'launch', pos: 'mid', size: 0.82 },
    {
      beat: 28,
      text: 'a thousand coins found the bottom.',
      fx: 'launch',
      mode: 'stack',
      size: 0.82,
      words: [0, 0.5, 1, 1.5, 2, 2.5],
    },
    { beat: 31.5, text: '{name} was already there.', fit: 3, fx: 'one', pos: 'lo' },
    { beat: 33, text: '{name}.', fit: 0, fx: 'big', tfx: 'big', pos: 'mid' },
  ] as IntroCue[],

  /** Chart-sekvensen i intron (beats) + mcap-siffrorna den räknar upp till */
  chart: { start: 24, crash: 30, end: 31.5, fromMcap: 4200, toMcap: 69_000_000 },

  /* ---------- PFP MAKER ---------- */
  pfp: {
    title: 'PFP MAKER',
    sub: 'pick a fit, pick a background, download.',
    roomName: 'the hill',
    /** Filnamn vid nedladdning */
    fileName: 'mole-pfp.png',
    /**
     * Utsnitt ur 1024-bilden (x, y, storlek). body = hela figuren, close = närbild.
     * Justera close så att huvudet hamnar mitt i bild för din maskot.
     */
    crops: {
      body: { x: 92, y: 40, s: 840 },
      close: { x: 222, y: 170, s: 580 },
    },
    /**
     * Bakgrunder. key = inbyggd (ritas i koden) ELLER lägg till img: '/assets/bg/x.jpg'.
     * Inbyggda: blur, sunset, ocean, stars, hearts, halftone, rays, synth,
     *           checker, aurora, blackhole, rainbow, mint, prism
     */
    backgrounds: [
      { key: 'blur', name: 'soft room' },
      { key: 'sunset', name: 'sunset' },
      { key: 'ocean', name: 'ocean' },
      { key: 'stars', name: 'stars & hearts' },
      { key: 'hearts', name: 'blue hearts' },
      { key: 'halftone', name: 'halftone' },
      { key: 'rays', name: 'light burst' },
      { key: 'synth', name: 'synth' },
      { key: 'checker', name: 'checker' },
      { key: 'aurora', name: 'aurora' },
      { key: 'blackhole', name: 'black hole' },
      { key: 'rainbow', name: 'rainbow' },
      { key: 'mint', name: 'mint' },
      { key: 'prism', name: 'prism' },
    ] as { key: string; name: string; img?: string; glow?: string }[],
  },

  /* ---------- MEMES ---------- */
  memes: {
    title: 'MEMES',
    items: [
      { src: '/assets/memes/01.jpg', alt: "everyone is looking for the bottom. mole lives there." },
      { src: '/assets/memes/02.jpg', alt: "everyone: we're so back. mole:" },
      { src: '/assets/memes/03.jpg', alt: "btc breaks support. mole:" },
      { src: '/assets/memes/04.jpg', alt: "lower? finally, some company." },
      { src: '/assets/memes/05.jpg', alt: "market down. mole home." },
      { src: '/assets/memes/06.jpg', alt: "you: is this the bottom? mole:" },
      { src: '/assets/memes/07.jpg', alt: "another day underground." },
    ] as { src: string; alt: string }[],
  },

  /* ---------- COMMUNITY MEMES (uppladdning) ---------- */
  community: {
    enabled: true,
    title: 'THE UNDERGROUND',
    /** TODO(backend): GET → { open: boolean, items: [{ id, url }] } */
    listUrl: '',
    /** TODO(backend): POST bild (image/jpeg) → { ok, dup? } */
    submitUrl: '',
  },
};

export type Config = typeof config;

/** Byter {name}/{ticker} i en text */
export const fill = (s: string) =>
  s.replace(/\{name\}/g, config.name).replace(/\{ticker\}/g, config.ticker);
