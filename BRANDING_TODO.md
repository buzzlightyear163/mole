# Branding att byta per coin

Allt nedan är placeholders. Inget av det hindrar sidan från att fungera.

## I `src/config.ts`
- [ ] `ticker`, `name`, `tagline`, `footerLine`, `title`, `description`
- [ ] `ca` (vid launch) och `links.x`, `links.community`
- [ ] `colors` (accent-färgerna styr knappar, glöd och kanter)
- [ ] `intro` – egna textslag (just nu exempeltexter)
- [ ] `pfp.title`, `pfp.sub`, `pfp.roomName`, `pfp.fileName`
- [ ] `memes.title`, `community.title`

## Bilder i `public/assets/`
- [ ] `fits/01.png …` – maskoten i outfits (1024×1024 PNG, transparent, fötter vid y≈850). Uppdatera `fitCount`.
- [ ] `room.jpg` – rummet bakom maskoten
- [ ] `memes/*.jpg` – memes till karusellen
- [ ] `favicon.png`
- [ ] (valfritt) egna PFP-bakgrunder: lägg bild + `{ key, name, img }` i `pfp.backgrounds`

## Ljud
- [ ] (valfritt) `music.mp3` + `music.src`, `bpm`, `firstBeat`, `introBeats`

## Backend (valfritt)
- [ ] `TODO(backend)` community-memes: `community.listUrl` och `community.submitUrl`
