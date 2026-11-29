// Every picture is cut from the asset sheet drawn for this game (see ASSETS.md): nothing here is drawn by code.
const owlUrl = new URL('./motscroises-chouette.webp', import.meta.url).href;
const logoUrl = new URL('./motscroises-logo.webp', import.meta.url).href;
const hintUrl = new URL('./motscroises-indice.webp', import.meta.url).href;
const eraseUrl = new URL('./motscroises-gomme.webp', import.meta.url).href;

export const pictogram = `<img class="motscroises-logo" src="${logoUrl}" alt="" width="96" height="96">`;
export const owl = (alt: string): string => `<img class="motscroises-owl" src="${owlUrl}" alt="${alt}">`;
export const hintPicture = `<img class="motscroises-button-picture" src="${hintUrl}" alt="" width="40" height="40">`;
export const erasePicture = `<img class="motscroises-button-picture" src="${eraseUrl}" alt="" width="40" height="40">`;

import { shortWordImages } from '../motscourts/art';

// Literal URLs, one per picture: Vite resolves them, and Node (Playwright listing the specs) can still load this module.
const wordImages: Readonly<Record<string, string>> = {
    'motscroises-mot-arbre.webp': new URL('./motscroises-mot-arbre.webp', import.meta.url).href,
    'motscroises-mot-avion.webp': new URL('./motscroises-mot-avion.webp', import.meta.url).href,
    'motscroises-mot-ballon.webp': new URL('./motscroises-mot-ballon.webp', import.meta.url).href,
    'motscroises-mot-bateau.webp': new URL('./motscroises-mot-bateau.webp', import.meta.url).href,
    'motscroises-mot-casque.webp': new URL('./motscroises-mot-casque.webp', import.meta.url).href,
    'motscroises-mot-chat.webp': new URL('./motscroises-mot-chat.webp', import.meta.url).href,
    'motscroises-mot-cheval.webp': new URL('./motscroises-mot-cheval.webp', import.meta.url).href,
    'motscroises-mot-chien.webp': new URL('./motscroises-mot-chien.webp', import.meta.url).href,
    'motscroises-mot-coffre.webp': new URL('./motscroises-mot-coffre.webp', import.meta.url).href,
    'motscroises-mot-fleur.webp': new URL('./motscroises-mot-fleur.webp', import.meta.url).href,
    'motscroises-mot-flocon.webp': new URL('./motscroises-mot-flocon.webp', import.meta.url).href,
    'motscroises-mot-fusee.webp': new URL('./motscroises-mot-fusee.webp', import.meta.url).href,
    'motscroises-mot-livre.webp': new URL('./motscroises-mot-livre.webp', import.meta.url).href,
    'motscroises-mot-loupe.webp': new URL('./motscroises-mot-loupe.webp', import.meta.url).href,
    'motscroises-mot-maison.webp': new URL('./motscroises-mot-maison.webp', import.meta.url).href,
    'motscroises-mot-note.webp': new URL('./motscroises-mot-note.webp', import.meta.url).href,
    'motscroises-mot-pomme.webp': new URL('./motscroises-mot-pomme.webp', import.meta.url).href,
    'motscroises-mot-potion.webp': new URL('./motscroises-mot-potion.webp', import.meta.url).href,
    'motscroises-mot-sapin.webp': new URL('./motscroises-mot-sapin.webp', import.meta.url).href,
    'motscroises-mot-vague.webp': new URL('./motscroises-mot-vague.webp', import.meta.url).href,
    'motscroises-mot-volcan.webp': new URL('./motscroises-mot-volcan.webp', import.meta.url).href,
};
export const wordPictureUrl = (image: string | null): string | null => (image && (wordImages[image] ?? shortWordImages[image])) ?? null;
