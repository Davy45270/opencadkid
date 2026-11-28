const owlUrl = new URL('./motsmeles-chouette.webp', import.meta.url).href;
const logoUrl = new URL('./motsmeles-logo.webp', import.meta.url).href;

export const pictogram = `<img class="motsmeles-logo" src="${logoUrl}" alt="" width="96" height="96">`;
export const owl = (alt: string): string => `<img class="motsmeles-owl" src="${owlUrl}" alt="${alt}">`;

const wordImages = import.meta.glob<string>('./motsmeles-mot-*.webp', { eager: true, query: '?url', import: 'default' });
export function wordPicture(image: string | null): string {
    const url = image && wordImages[`./${image}`];
    return url ? `<img class="motsmeles-word-image" src="${url}" alt="" decoding="async" width="32" height="32">` : '';
}
