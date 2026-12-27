import { svg } from '../../ui/svg';

export const url = (id: string) => new URL(`./img/chaudron-${id}.webp`, import.meta.url).href;
export const image = (id: string) => `<img alt="" draggable="false" src="${url(id)}">`;
export const food = (id: string) => image('aliment-' + id);
export const pictogram = svg(`<image href="${url('chaudron')}" width="64" height="64"/>`);
export const book = svg('<path fill="#f69753" stroke="#743e39" stroke-width="4" d="M4 13H60V56H4Z"/><path fill="#fff5c7" stroke="#743e39" stroke-width="3" d="M32 17Q19 5 6 9V48Q18 44 32 53Q45 44 58 48V9Q45 5 32 17V53Z"/><path fill="#ee5155" d="M18 37Q3 21 18 24Q33 21 18 37Z"/><path stroke="#b87742" stroke-width="3" d="M39 22L52 19M39 30L52 27M39 38L52 35"/>');
