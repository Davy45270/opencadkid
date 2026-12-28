import { describe, expect, it } from 'vitest';
import { available, base, build, COLS, complete, dishes, fetch, friends, give, help, move, nameOf, nextStep, parseRecords, parseSave, reactions, recipes, restyle, ROWS,
    sackOf, serialise, serve, start, store, take, tidy, unlocks, works, type State, type Step } from '../src/engines/chaudron';
import { makeRng } from '../src/engines/rng';

/** The oracle: the recipe book as it was agreed, written before the engine and never read from it.
 * [first, second, dish, silly dish, French name] */
const BOOK: readonly (readonly [string, string, string, boolean, string])[] = [
    ['farine', 'eau', 'pate', false, "pâte"],
    ['farine', 'oeuf', 'nouilles', false, "nouilles"],
    ['farine', 'lait', 'crepe', false, "crêpe"],
    ['farine', 'chocolat', 'cookie', false, "cookie"],
    ['farine', 'fromage', 'petits-choux-au-fromage', false, "petits choux au fromage"],
    ['oeuf', 'eau', 'oeuf-a-la-coque', false, "œuf à la coque"],
    ['oeuf', 'fromage', 'omelette', false, "omelette"],
    ['oeuf', 'lait', 'flan', false, "flan"],
    ['oeuf', 'chocolat', 'mousse-au-chocolat', false, "mousse au chocolat"],
    ['lait', 'chocolat', 'chocolat-chaud', false, "chocolat chaud"],
    ['lait', 'fromage', 'fondue', false, "fondue"],
    ['tomate', 'tomate', 'sauce-tomate', false, "sauce tomate"],
    ['tomate', 'eau', 'soupe', false, "soupe"],
    ['tomate', 'fromage', 'salade-de-tomates', false, "salade de tomates"],
    ['tomate', 'chocolat', 'tomate-en-chocolat', true, "tomate en chocolat"],
    ['pomme', 'eau', 'compote', false, "compote"],
    ['pomme', 'chocolat', 'pomme-au-chocolat', false, "pomme au chocolat"],
    ['pate', 'pate', 'pain', false, "pain"],
    ['pate', 'sauce-tomate', 'pizza', false, "pizza"],
    ['pate', 'pomme', 'tarte-aux-pommes', false, "tarte aux pommes"],
    ['pate', 'chocolat', 'pain-au-chocolat', false, "pain au chocolat"],
    ['nouilles', 'sauce-tomate', 'spaghettis', false, "spaghettis"],
    ['nouilles', 'fromage', 'gratin', false, "gratin"],
    ['nouilles', 'soupe', 'soupe-aux-nouilles', false, "soupe aux nouilles"],
    ['nouilles', 'chocolat', 'nouilles-au-chocolat', true, "nouilles au chocolat"],
    ['pain', 'fromage', 'croque-monsieur', false, "croque-monsieur"],
    ['pain', 'oeuf', 'pain-perdu', false, "pain perdu"],
    ['crepe', 'chocolat', 'crepe-au-chocolat', false, "crêpe au chocolat"],
    ['glacon', 'lait', 'glace', false, "glace"],
    ['glacon', 'pomme', 'sorbet', false, "sorbet"],
    ['glacon', 'fromage', 'glace-au-fromage', true, "glace au fromage"],
    ['glace', 'chocolat', 'glace-au-chocolat', false, "glace au chocolat"],
    ['fraise', 'pate', 'tarte-aux-fraises', false, "tarte aux fraises"],
    ['fraise', 'lait', 'lait-a-la-fraise', false, "lait à la fraise"],
    ['fraise', 'glace', 'glace-a-la-fraise', false, "glace à la fraise"],
    ['fraise', 'crepe', 'crepe-aux-fraises', false, "crêpe aux fraises"],
    ['carotte', 'carotte', 'carottes-rapees', false, "carottes râpées"],
    ['carotte', 'farine', 'gateau-aux-carottes', false, "gâteau aux carottes"],
    ['carotte', 'glacon', 'bonhomme-de-neige', true, "bonhomme de neige"],
    ['carotte', 'soupe', 'soupe-de-legumes', false, "soupe de légumes"],
    ['banane', 'glace', 'banane-split', false, "banane split"],
    ['banane', 'fraise', 'salade-de-fruits', false, "salade de fruits"],
    ['banane', 'chocolat', 'banane-au-chocolat', false, "banane au chocolat"],
    ['banane', 'sauce-tomate', 'banane-au-ketchup', true, "banane au ketchup"],
];
const BASE = ['farine', 'oeuf', 'lait', 'tomate', 'fromage', 'pomme', 'chocolat', 'eau'];
const UNLOCKS = [[5, 'glacon'], [11, 'fraise'], [18, 'carotte'], [25, 'banane']] as const;
const ORCHARD = ['tomate', 'pomme', 'fraise', 'carotte', 'banane'];
const CORNERS = [0, 4, 25, 29];
const ALL = BOOK.map(r => r[2]);
const key = (a: string, b: string): string => [a, b].sort().join('+');
const TABLE = new Map(BOOK.map(([a, b, dish]) => [key(a, b), dish]));
const parts = new Map(BOOK.map(([a, b, dish]) => [dish, [a, b] as const]));
const basesFor = (found: readonly string[]): string[] => [...BASE, ...UNLOCKS.filter(([n]) => found.length >= n).map(([, i]) => i)];
const leaves = (id: string): string[] => parts.get(id)?.flatMap(leaves) ?? [id];
const steps = (id: string): number => { const p = parts.get(id); return p ? 1 + steps(p[0]) + steps(p[1]) : 0; };
const feasible = (found: readonly string[]): string[] => { const b = new Set(basesFor(found)); return ALL.filter(d => leaves(d).every(l => b.has(l))); };
const near = (c: number): number[] => [c - 5, c + 5, ...(c % 5 ? [c - 1] : []), ...(c % 5 < 4 ? [c + 1] : [])].filter(n => n >= 0 && n < 30);
/** A board with exactly these items, no shutter, an empty basket. */
const board = (items: Record<number, string>, found: readonly string[] = [], seed = 1): State => {
    const s = start(found, seed);
    return { ...s, shut: [], basket: {}, cells: Array.from({ length: 30 }, (_, i) => items[i] ?? null) };
};
const full = (item: string, found: readonly string[] = []): State => board(Object.fromEntries(Array.from({ length: 30 }, (_, i) => [i, item])), found);
/** Everything the child owns, on the board and in the basket, sorted. The item behind a closed shutter is already in `cells`, but nothing may use it. */
const owned = (s: State): string[] => [...s.cells.filter((c): c is string => !!c), ...Object.entries(s.basket).flatMap(([id, n]) => Array<string>(n).fill(id))].sort();
const free = (s: State): number => s.cells.filter((c, i) => !c && !s.shut.includes(i)).length;
const without = (list: string[], ...gone: string[]): string[] => { const l = [...list]; for (const g of gone) { const i = l.indexOf(g); if (i < 0) throw new Error(`no ${g}`); l.splice(i, 1); } return l; };
function follow(s: State, step: Step): State {
    if (step.kind === 'merge') return move(s, step.from, step.to).state;
    if (step.kind === 'take') return take(s, step.item).state;
    if (step.kind === 'fetch') return fetch(s, step.item).state;
    return serve(s, step.order, step.cell).state;
}
/** Everything wrong with a state, in one comparison: this runs after each of 15,000 random gestures. */
function invariants(s: State): void {
    const can = feasible(s.found), wrong: string[] = [], check = (ok: boolean, what: string) => { if (!ok) wrong.push(what); };
    check(s.cells.length === 30, 'cells');
    check(owned(s).every(id => nameOf(id, 'fr') !== ''), 'unknown item');
    check(Object.values(s.basket).every(n => Number.isInteger(n) && n > 0), 'basket');
    check(s.coins >= 0, 'coins');
    check(new Set(s.found).size === s.found.length, 'book');
    check(s.orders.length === (s.served ? 2 : 1), 'orders');
    check(new Set(s.orders.map(o => o.dish)).size === s.orders.length, 'same dish twice');
    check(new Set(s.orders.map(o => o.friend)).size === s.orders.length, 'same friend twice');
    check(s.orders.every(o => can.includes(o.dish) && friends.includes(o.friend)), 'impossible order');
    expect(wrong).toEqual([]);
}

describe('the recipe book', () => {
    it('T01 holds exactly the 44 agreed recipes, their names and the five silly ones', () => {
        expect(BOOK).toHaveLength(44);
        expect(recipes.map(r => [key(r.a, r.b), r.dish, r.funny]).sort()).toEqual(BOOK.map(([a, b, d, f]) => [key(a, b), d, f]).sort());
        for (const [, , dish, , name] of BOOK) expect(nameOf(dish, 'fr')).toBe(name);
    });
    it('T02 names every ingredient and dish in French and English, no two alike', () => {
        const all = [...base, ...unlocks.map(u => u.item), ...dishes];
        expect(all).toHaveLength(56);
        for (const locale of ['fr', 'en'] as const) expect(new Set(all.map(i => nameOf(i, locale)).filter(Boolean)).size).toBe(56);
    });
});

describe('the two sacks', () => {
    it('T03 give the eight ingredients, then the others exactly at 5, 11, 18 and 25 dishes', () => {
        expect([...available([])].sort()).toEqual([...BASE].sort());
        for (const [at, item] of UNLOCKS) {
            expect(available(ALL.slice(0, at - 1))).not.toContain(item);
            expect(available(ALL.slice(0, at))).toContain(item);
        }
        for (const id of available(ALL)) expect(sackOf(id)).toBe(ORCHARD.includes(id) ? 'verger' : 'garde-manger');
    });
    it('T04 put the ingredient on the first free open cell, as often as asked, and refuse the rest', () => {
        const one = take(board({ 0: 'lait', 1: 'eau' }), 'farine');
        expect(one.event).toEqual({ kind: 'placed', item: 'farine', at: 2, tidied: [] });
        expect(one.state.cells[2]).toBe('farine');
        expect(take(one.state, 'farine').event).toMatchObject({ kind: 'placed', at: 3 });
        expect(take({ ...board({}), shut: [0] }, 'eau').event).toMatchObject({ at: 1 });
        for (const id of ['banane', 'pate', 'xyz', 'constructor', '']) {
            const s = board({}); expect(take(s, id)).toEqual({ state: s, event: { kind: 'refused' } });
        }
    });
});

describe('the board', () => {
    it('T05 opens on thirty cells, four shutters, two tomatoes side by side under one of them, and a sauce to make', () => {
        const s = start([], 1);
        expect([COLS, ROWS]).toEqual([5, 6]);
        expect([...s.shut].sort((a, b) => a - b)).toEqual(CORNERS);
        expect(s.cells[8]).toBe('tomate'); expect(s.cells[9]).toBe('tomate');
        const visible = s.cells.filter((c, i) => c && !CORNERS.includes(i));
        expect(new Set(visible)).toEqual(new Set(BASE)); expect(visible).toHaveLength(9);
        expect(s.orders).toEqual([{ friend: 'panda', dish: 'sauce-tomate' }]);
        expect([s.coins, s.served, s.works]).toEqual([0, 0, []]);
        expect(start([], 1)).toEqual(s);
    });
    it('T06 every pair gives the agreed answer where the child drops it, in both directions', () => {
        const items = [...new Set([...basesFor(ALL), ...ALL])];
        for (const a of items) for (const b of items) {
            const s = board({ 7: a, 20: b }, ALL), { state, event } = move(s, 7, 20), dish = TABLE.get(key(a, b));
            if (dish) {
                expect(event, `${a} + ${b}`).toMatchObject({ kind: 'merged', dish, at: 20, fresh: false });
                expect([state.cells[7], state.cells[20]]).toEqual([null, dish]);
            } else {
                expect(event, `${a} + ${b}`).toMatchObject({ kind: 'miss', from: 7, to: 20 });
                expect(state.cells).toEqual(s.cells);
            }
        }
    });
    it('T07 a drop on a free cell moves, anywhere else changes nothing', () => {
        const s = { ...board({ 7: 'lait' }), shut: [0] };
        const moved = move(s, 7, 29);
        expect(moved.event).toEqual({ kind: 'moved', from: 7, to: 29 });
        expect([moved.state.cells[7], moved.state.cells[29]]).toEqual([null, 'lait']);
        for (const [a, b] of [[7, 7], [7, 0], [8, 9], [7, 30], [7, -1], [0, 7], [7, 1.5], [NaN, 7]] as const) expect(move(s, a, b)).toEqual({ state: s, event: { kind: 'refused' } });
    });
    it('T08 a merge opens the shutters that touch it by a side, for good, and shows the ingredient behind', () => {
        const s = start([], 1), { state, event } = move(s, 8, 9);
        expect(event).toEqual({ kind: 'merged', dish: 'sauce-tomate', at: 9, fresh: true, arrived: [], opened: [4] });
        expect(state.shut).not.toContain(4);
        expect(BASE).toContain(state.cells[4]);
        for (const c of CORNERS) for (let at = 0; at < 30; at++) {
            if (CORNERS.includes(at)) continue;
            const from = at === 12 ? 13 : 12, r = move({ ...board({ [from]: 'eau', [at]: 'farine', [c]: 'lait' }), shut: [c] }, from, at);
            expect(r.state.shut.includes(c), `${at} next to ${c}`).toBe(!near(c).includes(at));
        }
        const quiet = { ...board({ 1: 'eau', 7: 'lait', 0: 'oeuf' }), shut: [0] };
        expect(move(quiet, 7, 1).state.shut).toEqual([0]);
        expect(move(quiet, 7, 5).state.shut).toEqual([0]);
    });
    it('T09 a new dish enters the book once and announces a new ingredient', () => {
        const r = move(board({ 6: 'eau', 7: 'pomme' }, ['flan', 'omelette', 'cookie', 'fondue']), 6, 7);
        expect(r.event).toMatchObject({ kind: 'merged', dish: 'compote', fresh: true, arrived: ['glacon'] });
        expect(r.state.found).toEqual(['flan', 'omelette', 'cookie', 'fondue', 'compote']);
        expect(move(board({ 6: 'eau', 7: 'pomme' }, r.state.found), 6, 7).state.found).toEqual(r.state.found);
    });
    it('T10 never changes the state it receives', () => {
        const s = { ...full('tomate', ALL), basket: { pain: 2 }, coins: 9 }, copy = structuredClone(s);
        move(s, 1, 2); take(s, 'eau'); store(s, 3); fetch(s, 'pain'); tidy(s); serve(s, 0); build(s, 1); nextStep(s, 'pizza'); help(s); serialise(s);
        expect(s).toEqual(copy);
    });
});

describe('the basket', () => {
    it('T11 keeps what is stored and gives it back, one at a time', () => {
        const s = store(board({ 3: 'pate' }), 3);
        expect(s.event).toEqual({ kind: 'stored', item: 'pate' });
        expect([s.state.cells[3], s.state.basket]).toEqual([null, { pate: 1 }]);
        const back = fetch(s.state, 'pate');
        expect(back.event).toEqual({ kind: 'placed', item: 'pate', at: 0, tidied: [] });
        expect(back.state.basket).toEqual({});
        for (const r of [fetch(back.state, 'pate'), fetch(back.state, 'constructor'), store(back.state, 3), store({ ...back.state, shut: [0] }, 0)]) expect(r.event).toEqual({ kind: 'refused' });
    });
    it('T11b keeps its order while a pile goes down', () => {
        const s = { ...board({}), basket: { tomate: 2, pain: 1 } };
        expect(Object.keys(fetch(s, 'tomate').state.basket)).toEqual(['tomate', 'pain']);
    });
    it('T12 a full board tidies its oldest items by itself, five cells free before the new one lands', () => {
        for (const act of [(s: State) => take(s, 'eau'), (s: State) => fetch(s, 'pain')]) {
            const s = { ...full('flan', ALL), basket: { pain: 1 } }, r = act(s);
            expect(r.event).toMatchObject({ kind: 'placed', tidied: Array(5).fill('flan') });
            expect(free(r.state)).toBe(4);
            expect(owned(r.state)).toEqual(r.event.kind === 'placed' && r.event.item === 'eau' ? [...owned(s), 'eau'].sort() : owned(s));
        }
        let s = board({}, ALL);
        for (let i = 0; i < 30; i++) s = take(s, i < 5 ? 'lait' : 'eau').state;
        const r = take(s, 'farine');
        expect(r.event).toMatchObject({ tidied: Array(5).fill('lait') });
    });
    it('T13 tidying everything empties the open cells and loses nothing', () => {
        const s = start([], 3), r = tidy(s);
        expect(r.event.kind).toBe('tidied');
        expect(free(r.state)).toBe(26);
        expect(owned(r.state)).toEqual(owned(s));
        expect(tidy(r.state).event).toEqual({ kind: 'refused' });
    });
});

describe('misses and help', () => {
    it('T14 has six funny reactions, all seen, never the same twice in a row', () => {
        expect(new Set(reactions).size).toBeGreaterThanOrEqual(6);
        for (const seed of [1, 2, 3]) {
            let s = board({ 1: 'oeuf', 2: 'oeuf' }, [], seed); const seen: string[] = [];
            for (let i = 0; i < reactions.length * 3; i++) { const r = move(s, 1, 2); s = r.state; if (r.event.kind === 'miss') seen.push(r.event.reaction); }
            expect(new Set(seen)).toEqual(new Set(reactions));
            expect(seen.some((r, i) => i > 0 && r === seen[i - 1])).toBe(false);
        }
    });
    it('T15 shows the very first gesture, then stays quiet until three misses in a row', () => {
        let s = start([], 1);
        expect(help(s)).toMatchObject({ kind: 'merge' });
        const h = help(s) as Extract<Step, { kind: 'merge' }>;
        expect([h.from, h.to].sort((a, b) => a - b)).toEqual([8, 9]);
        s = move(s, 8, 9).state;
        expect(help(s)).toMatchObject({ kind: 'serve', order: 0 });
        s = serve(s, 0).state;
        expect(help(s)).toBeNull();
        s = { ...s, cells: s.cells.map((c, i) => i === 12 || i === 13 ? 'oeuf' : c) };
        s = move(s, 12, 13).state; s = move(s, 12, 13).state;
        expect(help(s)).toBeNull();
        s = move(s, 12, 13).state;
        expect(help(s)).not.toBeNull();
        const eau = s.cells.findIndex(c => !c);
        s = { ...s, cells: s.cells.map((c, i) => i === eau ? 'eau' : i === 12 ? 'farine' : c) };
        expect(help(move(s, eau, 12).state)).toBeNull();
    });
});

describe('never stuck', () => {
    it('T16 following the shown steps makes and serves every dish, from an empty, a full and a messy board', () => {
        for (const dish of ALL) for (const s0 of [board({}, ALL), full('flan', ALL), full(dish === 'pate' ? 'flan' : 'pate', ALL), { ...full('cookie', ALL), basket: { pate: 1, 'sauce-tomate': 1, pain: 3, tomate: 1 } }]) {
            let s: State = { ...s0, served: 5, orders: [{ friend: 'singe', dish }, { friend: 'panda', dish: dish === 'flan' ? 'pate' : 'flan' }] }, n = 0;
            for (; s.served === 5; n++) { if (n > 40) throw new Error(`${dish} never comes`); s = follow(s, nextStep(s, dish)!); }
            expect(s.coins).toBe(1);
        }
    });
    it('T17 a child who plays at random loses nothing, always has feasible orders, and the help always gets through', () => {
        for (let seed = 1; seed <= 60; seed++) {
            const random = makeRng(seed), any = (n: number) => Math.floor(random() * n);
            let s = start([], seed);
            for (let i = 0; i < 250; i++) {
                const before = s, had = owned(s), r = any(12);
                const { state, event } = r < 6 ? move(s, any(30), any(30)) : r < 9 ? take(s, available(s.found)[any(available(s.found).length)]!)
                    : r === 9 ? store(s, any(30)) : r === 10 ? serve(s, any(2)) : any(6) ? fetch(s, Object.keys(s.basket)[0] ?? 'x') : tidy(s);
                s = state; invariants(s);
                const has = owned(s);
                if (event.kind === 'merged') expect(has).toEqual([...without(had, ...parts.get(event.dish)!), event.dish].sort());
                else if (event.kind === 'served') expect(has).toEqual(without(had, event.dish));
                else if (event.kind === 'placed' && r < 9) expect(has).toEqual([...had, event.item].sort());
                else expect(has).toEqual(had);
                if (event.kind === 'refused') expect(s).toEqual(before);
            }
            const wanted = s.orders[0]!.dish, done = s.served;
            for (let n = 0; s.served === done; n++) { if (n > 40) throw new Error(`seed ${seed}`); s = follow(s, nextStep(s, wanted)!); }
        }
    });
});

describe('orders', () => {
    it('T18 a served dish leaves the board, pays one coin and brings another order', () => {
        const s = move(start([], 1), 8, 9).state, r = serve(s, 0, 9);
        expect(r.event).toEqual({ kind: 'served', dish: 'sauce-tomate', friend: 'panda', cell: 9 });
        expect(r.state.cells[9]).toBeNull();
        expect([r.state.coins, r.state.served, r.state.orders.length]).toEqual([1, 1, 2]);
        expect(serve(s, 0).event).toMatchObject({ kind: 'served', cell: 9 });
        expect(serve(s, 0, 8).event).toEqual({ kind: 'refused' });
        expect(serve(s, 1).event).toEqual({ kind: 'refused' });
        expect(serve(start([], 1), 0).event).toEqual({ kind: 'absent', dish: 'sauce-tomate' });
        const inBasket = store(s, 9).state;
        expect(serve(inBasket, 0).event).toEqual({ kind: 'absent', dish: 'sauce-tomate' });
        expect(nextStep(inBasket, 'sauce-tomate')).toEqual({ kind: 'fetch', item: 'sauce-tomate' });
    });
    it('T18b any finished dish can be given to any friend, and only the one they asked for pays', () => {
        const s = { ...start([], 1), cells: start([], 1).cells.with(9, 'pain') }, r = give(s, 0, 9);
        expect(r.event).toEqual({ kind: 'gifted', dish: 'pain', friend: 'panda', cell: 9 });
        expect(r.state).toEqual({ ...s, cells: s.cells.with(9, null), born: s.born.with(9, 0) });
        const asked = move(start([], 1), 8, 9).state;
        expect(give(asked, 0, 9)).toEqual(serve(asked, 0, 9));
        for (const [order, cell] of [[0, 8], [0, 2], [0, 99], [1, 9]] as const)
            expect(give(s, order, cell)).toEqual({ state: s, event: { kind: 'refused' } });
        const closed = { ...s, cells: s.cells.with(s.shut[0]!, 'pain') };
        expect(give(closed, 0, s.shut[0]!).event).toEqual({ kind: 'refused' });
    });
    it('T19 after the first service one order is a single mix and the other takes several, all five friends come, and serving the orders alone fills the book', () => {
        for (let seed = 1; seed <= 20; seed++) {
            let s = start([], seed); const seen = new Set<string>();
            for (let n = 0; !complete(s.found); n++) {
                if (n > 400) throw new Error(`seed ${seed}: ${s.found.length} dishes only`);
                s.orders.forEach(o => seen.add(o.friend));
                if (s.served) expect(s.orders.map(o => steps(o.dish) === 1).sort()).toEqual([false, true]);
                const wanted = s.orders[n % s.orders.length]!.dish, done = s.served;
                while (s.served === done) s = follow(s, nextStep(s, wanted)!);
            }
            expect(seen).toEqual(new Set(['panda', 'pandaroux', 'dragon', 'singe', 'licorne']));
        }
    });
    it('T20 orders go on after the 44th dish', () => {
        let s = start(ALL, 4); expect(complete(s.found)).toBe(true);
        for (let n = 0; n < 60; n++) { const d = s.orders[n % s.orders.length]!.dish, done = s.served; while (s.served === done) s = follow(s, nextStep(s, d)!); invariants(s); }
        expect(s.coins).toBe(60);
    });
});

describe('the restaurant', () => {
    it('T21 is built in six steps, in order, each in two styles, paid once', () => {
        expect(works.map(w => [w.id, w.cost])).toEqual([['table', 3], ['auvent', 3], ['lanternes', 4], ['fleurs', 4], ['enseigne', 5], ['balancoire', 5]]);
        let s = { ...start([], 1), coins: 2 };
        expect(build(s, 1)).toEqual({ state: s, event: { kind: 'refused' } });
        s = { ...s, coins: 24 };
        for (const w of works) { const r = build(s, 2); expect(r.event).toEqual({ kind: 'built', work: w.id, style: 2 }); s = r.state; }
        expect(s.coins).toBe(0);
        expect(s.works).toEqual(works.map(w => ({ id: w.id, style: 2 })));
        expect(build({ ...s, coins: 50 }, 1).event).toEqual({ kind: 'refused' });
        const r = restyle(s, 'auvent', 1);
        expect(r.event).toEqual({ kind: 'restyled', work: 'auvent', style: 1 });
        expect([r.state.works[1], r.state.coins]).toEqual([{ id: 'auvent', style: 1 }, 0]);
        expect(restyle(start([], 1), 'table', 1).event).toEqual({ kind: 'refused' });
    });
});

describe('what is saved', () => {
    it('T22 the book keeps its format and drops anything damaged', () => {
        expect(parseRecords(JSON.stringify({ found: ['pate', 'flan'] }))).toEqual({ found: ['pate', 'flan'] });
        for (const raw of [null, '', '{', 'null', '[]', '3', '{"found":3}', '{"found":{}}']) expect(parseRecords(raw)).toEqual({ found: [] });
        expect(parseRecords(JSON.stringify({ found: ['pate', 'pate', 'farine', 'xyz', 4, null, 'constructor', 'flan'] }))).toEqual({ found: ['pate', 'flan'] });
    });
    it('T23 a game comes back exactly as it was left, with the book it is given', () => {
        let s = start([], 6); const random = makeRng(6);
        for (let i = 0; i < 200; i++) { const n = nextStep(s, s.orders[i % s.orders.length]!.dish)!; s = follow(s, n); if (random() < .2) s = tidy(s).state; if (random() < .3) s = build(s, 1).state; }
        expect(parseSave(serialise(s), s.found, 99)).toEqual(s);
        expect(parseSave(serialise(s), ['flan'], 99).found).toEqual(['flan']);
    });
    it('T24 a damaged game never breaks: it is repaired or starts again, and stays playable', () => {
        const good = JSON.parse(serialise(serve(move(start([], 1), 8, 9).state, 0).state)) as Record<string, unknown>;
        const bad: unknown[] = [undefined, null, -1, 1.5, 1e308, 'x', [], {}, [null], [[]], { constructor: 1, xyz: 3, pate: -2, pain: 1.5 }, [{ friend: 'x', dish: 'y' }], [{ id: 'table', style: 7 }], Array(30).fill('xyz'), Array(29).fill(null)];
        const raws = [null, '', '{', 'null', '[]', '3', ...Object.keys(good).flatMap(k => bad.map(v => JSON.stringify({ ...good, [k]: v })))];
        for (const raw of raws) {
            let s = parseSave(raw, [], 5); invariants(s);
            const done = s.served, wanted = s.orders[0]!.dish;
            for (let n = 0; s.served === done; n++) { if (n > 40) throw new Error(String(raw)); s = follow(s, nextStep(s, wanted)!); }
            invariants(s);
        }
    });
});
