import { shortWordImages } from '../motscourts/art';
const owlUrl = new URL('./motsmeles-chouette.webp', import.meta.url).href;
const logoUrl = new URL('./motsmeles-logo.webp', import.meta.url).href;

export const pictogram = `<img class="motsmeles-logo" src="${logoUrl}" alt="" width="96" height="96">`;
export const owl = (alt: string): string => `<img class="motsmeles-owl" src="${owlUrl}" alt="${alt}">`;

// Literal URLs, one per picture: Vite resolves them, and Node (Playwright listing the specs) can still load this module.
const wordImages: Readonly<Record<string, string>> = {
    './motsmeles-mot-ampoule.webp': new URL('./motsmeles-mot-ampoule.webp', import.meta.url).href,
    './motsmeles-mot-ballon.webp': new URL('./motsmeles-mot-ballon.webp', import.meta.url).href,
    './motsmeles-mot-chateau.webp': new URL('./motsmeles-mot-chateau.webp', import.meta.url).href,
    './motsmeles-mot-couronne.webp': new URL('./motsmeles-mot-couronne.webp', import.meta.url).href,
    './motsmeles-mot-crayon.webp': new URL('./motsmeles-mot-crayon.webp', import.meta.url).href,
    './motsmeles-mot-etoile.webp': new URL('./motsmeles-mot-etoile.webp', import.meta.url).href,
    './motsmeles-mot-foret.webp': new URL('./motsmeles-mot-foret.webp', import.meta.url).href,
    './motsmeles-mot-fusee.webp': new URL('./motsmeles-mot-fusee.webp', import.meta.url).href,
    './motsmeles-mot-livre.webp': new URL('./motsmeles-mot-livre.webp', import.meta.url).href,
    './motsmeles-mot-loupe.webp': new URL('./motsmeles-mot-loupe.webp', import.meta.url).href,
    './motsmeles-mot-maison.webp': new URL('./motsmeles-mot-maison.webp', import.meta.url).href,
    './motsmeles-mot-montagne.webp': new URL('./motsmeles-mot-montagne.webp', import.meta.url).href,
    './motsmeles-mot-piece.webp': new URL('./motsmeles-mot-piece.webp', import.meta.url).href,
    './motsmeles-mot-plage.webp': new URL('./motsmeles-mot-plage.webp', import.meta.url).href,
    './motsmeles-mot-pomme.webp': new URL('./motsmeles-mot-pomme.webp', import.meta.url).href,
    './motsmeles-mot-potion.webp': new URL('./motsmeles-mot-potion.webp', import.meta.url).href,
    './motsmeles-mot-soleil.webp': new URL('./motsmeles-mot-soleil.webp', import.meta.url).href,
    './motsmeles-mot-terre.webp': new URL('./motsmeles-mot-terre.webp', import.meta.url).href,
    './motsmeles-mot-tresor.webp': new URL('./motsmeles-mot-tresor.webp', import.meta.url).href,
    './motsmeles-mot-vague.webp': new URL('./motsmeles-mot-vague.webp', import.meta.url).href,
    './motsmeles-mot-voiture.webp': new URL('./motsmeles-mot-voiture.webp', import.meta.url).href,
};
export function wordPicture(image: string | null): string {
    const url = image && (wordImages[`./${image}`] ?? shortWordImages[image]);
    return url ? `<img class="motsmeles-word-image" src="${url}" alt="" decoding="async" width="48" height="48">` : '';
}
