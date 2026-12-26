import { ids } from '../../characters/model';
import { characterSvg } from '../../characters/svg';
import { complete, dishes, hint, nameOf, recipes, shelf, type Event, type State } from '../../engines/chaudron';
import type { Locale } from '../../shell/i18n';
import { icon, svg } from '../../ui/svg';
import { book, cauldron, food } from './art';

export const labels = {
    fr: {
        title: 'Le chaudron de Boubou', back: 'Retour', listen: 'Réécouter', book: 'Livre de recettes',
        instruction: 'Touche ou glisse deux ingrédients dans le chaudron de Boubou !',
        dream: 'Changer le rêve de Boubou', take: 'Retirer', twice: 'deux fois', unknown: 'Plat mystère', pot: 'Chaudron',
        help: 'Essaie les ingrédients qui brillent !', done: 'Toutes les recettes !',
        bulles: 'Bloup !', atchoum: 'Atchoum !', nuage: 'Pouf !', bond: 'Boïng !', louche: 'Oh là là !', fuite: 'Zou !',
    },
    en: {
        title: 'Boubou’s cauldron', back: 'Back', listen: 'Listen again', book: 'Recipe book',
        instruction: 'Tap or drag two ingredients into Boubou’s cauldron!',
        dream: 'Change Boubou’s dream', take: 'Remove', twice: 'twice', unknown: 'Mystery dish', pot: 'Cauldron',
        help: 'Try the glowing ingredients!', done: 'All the recipes!',
        bulles: 'Glug!', atchoum: 'Achoo!', nuage: 'Poof!', bond: 'Boing!', louche: 'Oops!', fuite: 'Whoosh!',
    },
};
export const pictogram = cauldron;
export type Mix = Extract<Event, { kind: 'miss' | 'known' | 'new' }>;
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

const vapour = svg('<path d="M17 60C-9 37 37 31 16 6M44 59C26 40 61 38 47 16" stroke="#fff" stroke-width="8" opacity=".8" fill="none" stroke-linecap="round"/>');
const crossed = svg([88, 150].map(x => `<ellipse cx="${x}" cy="101" rx="23" ry="30" fill="white" stroke="#583746" stroke-width="3"/><ellipse cx="${x < 120 ? 98 : 140}" cy="102" rx="11" ry="17" fill="#432939"/>`).join(''), '0 0 240 240');
const spark = svg('<path fill="#ffe260" stroke="#ea9730" stroke-width="3" d="M32 2Q35 28 62 32Q35 35 32 62Q29 36 2 32Q28 29 32 2Z"/>');
function reveal(mix: Mix, party: boolean, locale: Locale): string {
    const t = labels[locale];
    if (mix.kind === 'miss') return `<strong class="chaudron-word" role="status">${t[mix.reaction]}</strong>`;
    return `<div class="chaudron-reveal" role="status">
        ${party ? `<div data-friends aria-label="${t.done}">${ids.map(id => characterSvg(id, 'celebration', 'celebration', 'reduce')).join('')}</div>` : ''}
        <div data-result="${mix.dish}">${food(mix.dish)}<strong>${nameOf(mix.dish, locale)}</strong></div>
        <div class="chaudron-sparks">${spark.repeat(6)}</div>
    </div>`;
}

export function gameView(state: State, locale: Locale, mix?: Mix, pair: string[] = []): string {
    const t = labels[locale], items = shelf(state.found), lit = mix ? null : hint(state);
    const party = mix?.kind === 'new' && complete(state.found);
    const reaction = mix?.kind === 'miss' ? mix.reaction : null;
    const expression = reaction ? 'surprise' : mix ? 'celebration' : state.pot.length ? 'concentre' : 'joie';
    const slots = [0, 1].map(i => {
        const id = mix ? pair[i] : state.pot[i];
        if (id && !mix) return `<button data-take aria-label="${t.take} ${nameOf(id, locale)}">${food(id)}</button>`;
        return `<span aria-hidden="true">${id ? food(id) : '+'}</span>`;
    });
    const columns = items.length <= 8 ? 4 : items.length <= 10 ? 5 : items.length <= 12 ? 4 : 5;
    return `<section class="chaudron" aria-label="${t.title}">
        <header>${back(locale)}
            <button data-book aria-label="${t.book} ${state.found.length} / ${dishes.length}">${counter(state.found)}</button>
            ${state.dream ? `<button data-dream="${state.dream}" aria-label="${t.dream}, ${nameOf(state.dream, locale)}">${food(state.dream)}</button>` : ''}
            <button class="round" id="listen" aria-label="${t.listen}">${icon('ear')}</button>
        </header>
        <div class="chaudron-stage"${reaction ? ` data-reaction="${reaction}"` : ''}>
            <div class="chaudron-scene">
                ${party ? '' : `<div class="chaudron-panda">${characterSvg('panda', expression, 'repos', 'reduce')}${reaction === 'louche' ? crossed : ''}</div>`}
                <div data-pot role="group" aria-label="${t.pot}">
                    <div class="chaudron-steam">${vapour}</div>${cauldron}
                    <div class="chaudron-slots">${slots.join('')}</div>
                </div>
                ${reaction ? '<div class="chaudron-fx"><i></i><i></i><i></i></div>' : ''}
            </div>
            ${mix ? reveal(mix, party, locale) : ''}
        </div>
        <div class="chaudron-shelf" style="--cols:${columns};--rows:${Math.ceil(items.length / columns)}">
            ${items.map(id => {
                const twice = lit && lit[0] === id && lit[1] === id && state.pot[0] !== id;
                const shine = lit?.includes(id) ? ' data-shine' : '';
                const arrival = mix?.kind === 'new' && mix.arrived.includes(id) ? ' data-arrived' : '';
                return `<button data-item="${id}" aria-label="${nameOf(id, locale)}${twice ? ', ' + t.twice : ''}"${shine}${arrival}${twice ? ' data-twice' : ''}>${food(id)}${twice ? food(id) : ''}</button>`;
            }).join('')}
        </div>
    </section>`;
}
