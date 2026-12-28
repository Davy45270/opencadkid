import { characters } from '../../characters/model';
import { available, complete, dishes, friends, HELP_AFTER, help, isDish, nameOf, nextStep, recipes, sackOf, welcomes, works, type Event, type State, type Step } from '../../engines/chaudron';
import type { Locale } from '../../shell/i18n';
import { icon, svg } from '../../ui/svg';
import { book, food, image, url } from './art';
import positions from './img/positions.json' with { type: 'json' };
export { pictogram } from './art';

export const labels = {
    fr: {
        title: 'Le chaudron de Boubou', back: 'Retour', listen: 'Réécouter', book: 'Livre de recettes',
        instruction: 'Glisse une tomate sur l’autre pour préparer la sauce de Boubou !',
        unknown: 'Plat mystère', empty: 'Case vide', shut: 'Volet fermé', done: 'Toutes les recettes !',
        verger: 'Sac du verger', 'garde-manger': 'Sac du garde-manger', panier: 'Panier', tidy: 'Tout ranger',
        more: 'Page suivante', coins: 'Pièces', wants: 'voudrait goûter ce plat', mix: 'Mélange', and: 'et', give: 'Sers le plat à',
        take: 'Prends', in: 'dans le', arrived: 'Nouvel ingrédient', thanks: 'Merci !',
        restaurant: 'Restaurant', build: 'Construire', kitchen: 'Retour à la cuisine', change: 'Changer de modèle',
        table: 'Table', auvent: 'Auvent', lanternes: 'Lanternes', fleurs: 'Fleurs', enseigne: 'Enseigne', balancoire: 'Balançoire',
        finished: 'Le restaurant est prêt !', missing: 'Pièces manquantes',
        bulles: 'Bloup !', atchoum: 'Atchoum !', nuage: 'Pouf !', bond: 'Boïng !', louche: 'Oh là là !', fuite: 'Zou !',
    },
    en: {
        title: 'Boubou’s cauldron', back: 'Back', listen: 'Listen again', book: 'Recipe book',
        instruction: 'Drag one tomato onto the other to make tomato sauce for Boubou!',
        unknown: 'Mystery dish', empty: 'Empty square', shut: 'Closed shutter', done: 'All the recipes!',
        verger: 'Orchard bag', 'garde-manger': 'Pantry bag', panier: 'Basket', tidy: 'Put everything away',
        more: 'Next page', coins: 'Coins', wants: 'wants', mix: 'Mix', and: 'and', give: 'Serve the dish to',
        take: 'Take', in: 'from the', arrived: 'New ingredient', thanks: 'Thank you!',
        restaurant: 'Restaurant', build: 'Build', kitchen: 'Back to the kitchen', change: 'Change style',
        table: 'Table', auvent: 'Awning', lanternes: 'Lanterns', fleurs: 'Flowers', enseigne: 'Sign', balancoire: 'Swing',
        finished: 'The restaurant is ready!', missing: 'Missing coins',
        bulles: 'Glug!', atchoum: 'Achoo!', nuage: 'Poof!', bond: 'Boing!', louche: 'Oops!', fuite: 'Whoosh!',
    },
};
export type Drawer = ReturnType<typeof sackOf> | 'panier';
export interface Controls {
    cell?: number;
    drawer?: Drawer;
    page?: number;
    guide?: number;
}
export const counter = (found: readonly string[]) => `<span class="chaudron-count">${book}${found.length} / ${dishes.length}</span>`;
const back = (locale: Locale) => `<button id="back" class="round" aria-label="${labels[locale].back}">${icon('arrow')}</button>`;

export function bookView(state: State, locale: Locale, selected: string | null): string {
    const t = labels[locale], recipe = recipes.find(r => r.dish === selected && state.found.includes(r.dish));
    const part = (id: string) => `<span data-part="${id}" role="img" aria-label="${nameOf(id, locale)}">${food(id)}</span>`;
    return `<section class="chaudron chaudron-book" aria-label="${t.book}">
        <header>${back(locale)}${counter(state.found)}</header>
        <div class="chaudron-pair" aria-live="polite">${recipe ? `${part(recipe.a)} + ${part(recipe.b)} = ${part(recipe.dish)}` : t.book}</div>
        <div class="chaudron-pages">${dishes.map(id => {
            const known = state.found.includes(id);
            return `<button data-dish="${id}" aria-label="${known ? nameOf(id, locale) : t.unknown}" ${known ? `aria-pressed="${id === selected}"` : 'disabled'}>${food(id)}</button>`;
        }).join('')}</div>
    </section>`;
}

const wallet = (n: number, locale: Locale) => `<span data-coins aria-label="${labels[locale].coins} ${n}">${image('piece')}${n}</span>`;
const price = (cost: number, coins: number) => `<span class="ch-price">${Array.from({ length: cost }, (_, i) =>
    `<i${i >= coins ? ' class="missing"' : ''}>${image('piece')}</i>`).join('')}</span>`;
const glow = (on: boolean) => on ? ' data-shine' : '';
// Thin sprigs sit in the rim, clear of the touch targets.
const sprig = svg(`<path d="M7 3Q27 70 11 124" fill="none" stroke="#743916" stroke-width="4"/>
    <path d="M13 25Q-2 18 2 6Q16 10 13 25M17 49Q30 42 27 30Q13 35 17 49M17 88Q1 84 1 71Q14 71 17 88M13 114Q29 107 27 96Q14 96 13 114" fill="#97be19" stroke="#45670c"/>
    <g transform="translate(14 62)">${[0,72,144,216,288].map(a => `<ellipse cy="-6" rx="5" ry="7" transform="rotate(${a})" fill="#ffb5ab" stroke="#fff1cd"/>`).join('')}<circle r="4" fill="#ffd532"/></g>`, '0 0 30 128');
const trim = `<span class="ch-trim">${sprig.repeat(2)}</span>`;
const pot = `<span data-pot>${image('chaudron')}</span>`;
const friend = (id: string) => image('ami-' + id);
const bag = (id: Drawer) => image(id === 'panier' ? id : 'sac-' + id);
export function guidance(s: State, guide?: number) {
    return guide === undefined ? help(s) : nextStep(s, s.orders[guide]!.dish);
}
export function request(s: State, locale: Locale, index: number) {
    const { friend, dish } = s.orders[index]!;
    return `${characters[friend][locale]} ${labels[locale].wants}${locale === 'fr' ? '… ' : ' '}${nameOf(dish, locale)}.`;
}
export function welcome(s: State, locale: Locale) {
    if (!s.served && s.cells[8] === 'tomate' && s.cells[9] === 'tomate') return labels[locale].instruction;
    return request(s, locale, 0);
}
export function clue(s: State, locale: Locale, step: Step) {
    const t = labels[locale];
    if (step.kind === 'merge') {
        const a = s.cells[step.from]!, b = s.cells[step.to]!;
        return { pictures: food(a) + '<b>+</b>' + food(b), words: `${t.mix} ${nameOf(a, locale)} ${t.and} ${nameOf(b, locale)}.` };
    }
    if (step.kind === 'serve') {
        const { friend: id, dish } = s.orders[step.order]!;
        return { pictures: food(dish), words: `${t.give} ${characters[id][locale]}.` };
    }
    const source = step.kind === 'fetch' ? 'panier' : sackOf(step.item);
    return { pictures: bag(source) + icon('arrow') + food(step.item), source, item: step.item,
        words: `${t.take} ${nameOf(step.item, locale)} ${t.in} ${t[source].toLowerCase()}.` };
}

function drawer(s: State, locale: Locale, id: Drawer, page: number, wanted?: string) {
    const t = labels[locale], basket = id === 'panier';
    const items = basket ? Object.keys(s.basket) : available(s.found).filter(item => sackOf(item) === id);
    const size = 4, pages = basket ? Math.ceil(items.length / size) : 1;
    const start = page < pages ? page * size : 0;
    const batch = basket ? items.slice(start, start + size) : items;
    return `<div class="ch-drawer" data-open="${id}">
        ${batch.map(item => `<button data-item="${item}" aria-label="${nameOf(item, locale)}${basket ? ` × ${s.basket[item]}` : ''}"${glow(item === wanted)}>
            ${food(item)}${basket ? `<small>${s.basket[item]}</small>` : ''}</button>`).join('')}
        ${basket ? `<button data-tidy aria-label="${t.tidy}">${icon('arrow')}${bag(id)}</button>` : ''}
        ${pages > 1 ? `<button data-page="${(start / size + 1) % pages}" aria-label="${t.more}"${glow(!!wanted && items.includes(wanted) && !batch.includes(wanted))}>${icon('arrow')}</button>` : ''}
    </div>`;
}

function celebration(s: State, locale: Locale, event?: Event) {
    const dish = event?.kind === 'merged' && event.fresh ? event.dish : '';
    const party = dish ? complete(s.found) : event?.kind === 'built' && s.works.length === works.length;
    if (!dish && !party) return '';
    const t = labels[locale];
    return `<aside class="ch-party" role="status">
        ${party ? `<div data-friends>${friends.map(friend).join('')}</div>` : ''}
        ${dish ? `<div data-result="${dish}">${food(dish)}<strong>${nameOf(dish, locale)}</strong></div>` : ''}
        ${party ? `<strong>${dish ? t.done : t.finished}</strong>` : ''}
    </aside>`;
}
function reaction(s: State, locale: Locale, event?: Event) {
    if (event?.kind !== 'miss') return '';
    const r = event.reaction;
    return `<div class="chaudron-fx" data-reaction="${r}" role="status">
        ${pot}<i></i><i></i><i></i>
        ${r === 'louche' ? '<span class="ch-eyes">◕◔</span>' : ''}
        ${r === 'fuite' ? `<span class="ch-run">${food(s.cells[event.from]!)}${food(s.cells[event.to]!)}</span>` : ''}
        <strong>${labels[locale][r]}</strong></div>`;
}

export function gameView(s: State, locale: Locale, ui: Controls = {}, event?: Event): string {
    const t = labels[locale], step = guidance(s, ui.guide), hint = step && clue(s, locale, step);
    const next = works[s.works.length], arrived = event?.kind === 'merged' && event.arrived[0];
    const lit = step?.kind === 'merge' ? [step.from, step.to] : step?.kind === 'serve' ? [step.cell] : [];
    // With another food in hand, a glowing target would lead to a different mix.
    const quiet = ui.cell !== undefined && !lit.includes(ui.cell);
    const held = ui.cell === undefined ? null : s.cells[ui.cell];
    // The help shows one thing at a time: a dish waiting for its friend keeps quiet meanwhile.
    const asked = (id: string | null) => (!step || step.kind === 'serve') && s.orders.some(o => o.dish === id);
    const orders = s.orders.map(({ friend: id, dish }, i) => {
        const ready = isDish(held) ? welcomes(s, i, held) : s.cells.some((c, at) => c === dish && !s.shut.includes(at));
        const show = hint && (ui.guide === i || (ui.guide === undefined && i === 0 && s.misses >= HELP_AFTER));
        return `<button data-order="${i}" aria-label="${request(s, locale, i)}"${glow(ready)}>
            <span class="ch-guest">${friend(id)}${i === 0 ? pot : ''}</span>
            <span class="ch-bubble"${show ? ` data-step="${step.kind}"` : ''}>${show ? hint.pictures : food(dish)}</span>
        </button>`;
    }).join('');
    return `<section class="chaudron ch-play" style="background-image:url('${url('fond-cuisine')}')" aria-label="${t.title}">
        <header>${back(locale)}${wallet(s.coins, locale)}
            <button data-book aria-label="${t.book} ${s.found.length} / ${dishes.length}">${counter(s.found)}</button>
            <button id="listen" class="round" aria-label="${t.listen}">${icon('ear')}</button>
        </header>
        <div class="ch-orders">${orders}${s.served ? '' : `<span class="ch-visitor">${friend('pandaroux')}</span>`}
            ${reaction(s, locale, event)}
            ${event?.kind === 'served' || event?.kind === 'gifted' ? `<span data-thanks>${friend(event.friend === 'panda' ? 'panda-fete' : event.friend)}♥</span>` : ''}
        </div>
        <div class="ch-board">${trim}${s.cells.map((id, i) => {
            const shut = s.shut.includes(i), merged = event?.kind === 'merged';
            return `<button data-cell="${i}" aria-label="${shut ? t.shut : id ? nameOf(id, locale) : t.empty}"
                ${shut ? 'disabled' : `aria-pressed="${ui.cell === i}"`}${glow(!quiet && (lit.includes(i) || (!shut && asked(id))))}${merged && event.at === i ? ' data-merged' : ''}>
                ${shut ? image('volet') : id ? food(id) : ''}
                ${merged && event.opened.includes(i) ? `<span data-opening>${image('volet')}</span>` : ''}</button>`;
        }).join('')}</div>
        ${ui.drawer ? drawer(s, locale, ui.drawer, ui.page ?? 0, hint?.item) : ''}
        <div class="ch-dock">
            ${(['verger', 'garde-manger', 'panier'] as const).map(id => `<button data-bag="${id}" aria-label="${t[id]}" aria-expanded="${id === ui.drawer}"${glow(!quiet && id === hint?.source)}>
                ${bag(id)}${arrived && sackOf(arrived) === id ? `<span data-arrived="${arrived}">${food(arrived)}</span>` : ''}
                ${id === 'panier' && Object.keys(s.basket).length ? `<small>${Object.values(s.basket).reduce((a,b) => a+b)}</small>` : ''}</button>`).join('')}
            <button data-restaurant aria-label="${t.restaurant}"${glow(!!next && s.coins >= next.cost)}>${image('restaurant')}${next ? price(next.cost, s.coins) : ''}</button>
        </div>${celebration(s, locale, event)}
    </section>`;
}

type Work = typeof works[number]['id'];
function furnishing(id: Work, style: number, locale: Locale, built: boolean) {
    const key = `deco-${id}-${style}`, pos = positions[key as keyof typeof positions], t = labels[locale];
    return [pos.x, ...('x2' in pos ? [pos.x2] : [])].map(x => {
        const place = `style="top:${pos.y}%;left:${x}%;width:${pos.largeur}%"`;
        return built ? `<span class="ch-piece" ${place}><button data-work="${id}" aria-label="${t.change}, ${t[id]}">${image(key)}</button></span>`
            : `<span data-site="${id}" ${place}>${image(key)}</span>`;
    }).join('');
}
export function restaurantView(s: State, locale: Locale, style: number, event?: Event) {
    const t = labels[locale], next = works[s.works.length], affordable = next && next.cost <= s.coins;
    const scene = `background-image:url('${url('fond-terrasse')}')`;
    const count = s.works.length;
    const guests = [
        ['pandaroux', 'left', 1], ['dragon', count >= 5 ? 'stool' : 'right', count >= 5 ? 5 : 2],
        ['singe', 'counter', 3], ['licorne', count === 6 ? 'swing' : 'floor', count === 6 ? 6 : 4],
    ] as const;
    return `<section class="chaudron ch-restaurant" style="${scene}" aria-label="${t.restaurant}">
        <header>${back(locale)}${wallet(s.coins, locale)}</header>
        <div class="ch-terrace" style="${scene}">
            ${s.works.map((w, i) => furnishing(works[i]!.id, w.style, locale, true)).join('')}
            ${next ? furnishing(next.id, style, locale, false) : ''}
            <span class="ch-cook">${friend('panda')}${pot}</span>
            ${guests.slice(0, count).map(([id, seat, arrival]) =>
                `<span data-seat="${seat}"${arrival === count && event?.kind === 'built' ? ' data-new-seat' : ''}>${friend(id)}</span>`).join('')}
        </div>
        <div class="ch-build">
            ${next ? [1,2].map(n => `<button data-style="${n}" aria-pressed="${n === style}" aria-label="${t[next.id]} ${n}, ${t.coins} ${next.cost}">
                ${image(`deco-${next.id}-${n}`)}${price(next.cost, s.coins)}</button>`).join('') : `<div class="ch-finale" role="img" aria-label="${t.finished}">
                <div>${friends.map(friend).join('')}</div><span>♥ ♥ ♥ ♥ ♥</span></div>`}
            ${affordable ? `<button data-build aria-label="${t.build}">${icon('check')}</button>` :
                `<button data-kitchen aria-label="${t.kitchen}${next ? `, ${t.missing} ${next.cost - s.coins}` : ''}">${image('chaudron')}</button>`}
        </div>${celebration(s, locale, event)}
    </section>`;
}
