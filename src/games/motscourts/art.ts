// Short words shared by the word games (crossword, word search): every picture is cut from the sheet drawn for them
// (see ASSETS.md), nothing here is drawn by code. Literal URLs, one per picture: Vite resolves them, and Node can still
// load this module.
export const shortWordImages: Readonly<Record<string, string>> = {
    'motscourts-ane.webp': new URL('./motscourts-ane.webp', import.meta.url).href,
    'motscourts-bol.webp': new URL('./motscourts-bol.webp', import.meta.url).href,
    'motscourts-bus.webp': new URL('./motscourts-bus.webp', import.meta.url).href,
    'motscourts-cle.webp': new URL('./motscourts-cle.webp', import.meta.url).href,
    'motscourts-lion.webp': new URL('./motscourts-lion.webp', import.meta.url).href,
    'motscourts-lit.webp': new URL('./motscourts-lit.webp', import.meta.url).href,
    'motscourts-loup.webp': new URL('./motscourts-loup.webp', import.meta.url).href,
    'motscourts-lune.webp': new URL('./motscourts-lune.webp', import.meta.url).href,
    'motscourts-nid.webp': new URL('./motscourts-nid.webp', import.meta.url).href,
    'motscourts-oie.webp': new URL('./motscourts-oie.webp', import.meta.url).href,
    'motscourts-ours.webp': new URL('./motscourts-ours.webp', import.meta.url).href,
    'motscourts-pied.webp': new URL('./motscourts-pied.webp', import.meta.url).href,
    'motscourts-rat.webp': new URL('./motscourts-rat.webp', import.meta.url).href,
    'motscourts-roi.webp': new URL('./motscourts-roi.webp', import.meta.url).href,
    'motscourts-sac.webp': new URL('./motscourts-sac.webp', import.meta.url).href,
    'motscourts-velo.webp': new URL('./motscourts-velo.webp', import.meta.url).href,
};
