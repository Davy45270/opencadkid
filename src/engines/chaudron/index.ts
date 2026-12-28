import { makeRng, shuffle } from '../rng';
import { base, dishes, recipes, unlocks } from './recipes';
export { base, dishes, nameOf, recipes, unlocks, type Recipe } from './recipes';

export const COLS = 5, ROWS = 6, HELP_AFTER = 3;
export const reactions = ['bulles', 'atchoum', 'nuage', 'bond', 'louche', 'fuite'] as const;
export type Reaction = typeof reactions[number];
export const friends = ['panda', 'pandaroux', 'dragon', 'singe', 'licorne'] as const;
export const works = [
    { id: 'table', cost: 3 }, { id: 'auvent', cost: 3 }, { id: 'lanternes', cost: 4 },
    { id: 'fleurs', cost: 4 }, { id: 'enseigne', cost: 5 }, { id: 'balancoire', cost: 5 },
] as const;
type Friend = typeof friends[number];
type Order = { friend: Friend; dish: string };
export interface Records { found: string[] }
export interface State extends Records {
    cells: (string | null)[];
    shut: number[];
    born: number[];
    basket: Record<string, number>;
    orders: Order[];
    guest: number;
    seed: number;
    coins: number;
    served: number;
    works: { id: string; style: number }[];
    misses: number;
    cycle: Reaction[];
    turn: number;
}
export type Step = { kind: 'merge'; from: number; to: number }
    | { kind: 'take'; item: string } | { kind: 'fetch'; item: string }
    | { kind: 'serve'; order: number; cell: number };
export type Event = { kind: 'refused' } | { kind: 'moved'; from: number; to: number }
    | { kind: 'miss'; from: number; to: number; reaction: Reaction }
    | { kind: 'merged'; dish: string; at: number; fresh: boolean; arrived: string[]; opened: number[] }
    | { kind: 'placed'; item: string; at: number; tidied: string[] }
    | { kind: 'stored'; item: string } | { kind: 'tidied' }
    | { kind: 'absent'; dish: string } | ({ kind: 'served' | 'gifted'; cell: number } & Order)
    | { kind: 'built' | 'restyled'; work: string; style: number };
type Result = { state: State; event: Event };
const refused = (state: State): Result => ({ state, event: { kind: 'refused' } });

const corners = [0, 4, 25, 29];
const opening = [
    'farine', 'farine', null, 'oeuf', 'farine',
    null, 'lait', null, 'tomate', 'tomate',
    'pomme', null, 'chocolat', null, 'fromage',
    null, null, 'eau', null, null,
    null, null, null, null, null,
    'oeuf', null, null, null, 'lait',
];
export function start(found: readonly string[], seed: number): State {
    return {
        found: [...found], cells: [...opening], shut: [...corners], born: opening.map(() => 0), basket: {},
        orders: [{ friend: 'panda', dish: 'sauce-tomate' }], guest: 1, seed: seed >>> 0,
        coins: 0, served: 0, works: [], misses: 0, cycle: shuffle(reactions, makeRng(seed)), turn: 0,
    };
}
export const complete = (found: readonly string[]): boolean => found.length === dishes.length;
export function available(found: readonly string[]): string[] {
    return [...base, ...unlocks.filter(u => found.length >= u.at).map(u => u.item)];
}
export function sackOf(item: string): 'verger' | 'garde-manger' {
    return ['tomate', 'pomme', 'fraise', 'carotte', 'banane'].includes(item) ? 'verger' : 'garde-manger';
}

const open = (s: State, i: number): boolean => Number.isInteger(i) && i >= 0 && i < COLS * ROWS && !s.shut.includes(i);
const locate = (s: State, item: string | null): number => s.cells.findIndex((c, i) => c === item && open(s, i));

export function move(state: State, from: number, to: number): Result {
    const first = state.cells[from], second = state.cells[to];
    if (!first || from === to || !open(state, from) || !open(state, to)) return refused(state);
    const cells = [...state.cells], born = [...state.born];
    cells[from] = null;
    born[from] = 0;
    if (!second) {
        cells[to] = first;
        born[to] = state.born[from]!;
        return { state: { ...state, cells, born }, event: { kind: 'moved', from, to } };
    }
    const recipe = recipes.find(({ a, b }) => (a === first && b === second) || (a === second && b === first));
    if (!recipe) {
        const reaction = state.cycle[state.turn]!;
        return { state: { ...state, misses: state.misses + 1, turn: (state.turn + 1) % reactions.length },
            event: { kind: 'miss', from, to, reaction } };
    }
    const { dish } = recipe, fresh = !state.found.includes(dish);
    const found = fresh ? [...state.found, dish] : state.found;
    const arrived = fresh ? unlocks.filter(u => u.at === found.length).map(u => u.item) : [];
    const opened = state.shut.filter(i => Math.abs(i - to) === COLS
        || (Math.abs(i - to) === 1 && Math.floor(i / COLS) === Math.floor(to / COLS)));
    const shut = state.shut.filter(i => !opened.includes(i));
    cells[to] = dish;
    born[to] = Math.max(...born) + 1;
    return { state: { ...state, cells, born, found, shut, misses: 0 },
        event: { kind: 'merged', dish, at: to, fresh, arrived, opened } };
}

function pack(state: State, indices: number[]): State {
    const cells = [...state.cells], basket = { ...state.basket }, born = [...state.born];
    for (const i of indices) {
        const item = cells[i]!;
        basket[item] = (basket[item] ?? 0) + 1;
        cells[i] = null;
        born[i] = 0;
    }
    return { ...state, cells, basket, born };
}
const occupied = (s: State): number[] => s.cells.flatMap((c, i) => c && open(s, i) ? [i] : []);

export function store(state: State, cell: number): Result {
    const item = state.cells[cell];
    if (!item || !open(state, cell)) return refused(state);
    return { state: pack(state, [cell]), event: { kind: 'stored', item } };
}
export function tidy(state: State): Result {
    const indices = occupied(state);
    return indices.length ? { state: pack(state, indices), event: { kind: 'tidied' } } : refused(state);
}
function place(state: State, item: string): Result {
    const oldest = locate(state, null) < 0
        ? occupied(state).sort((a, b) => state.born[a]! - state.born[b]!).slice(0, 5) : [];
    const next = pack(state, oldest), at = locate(next, null);
    next.cells[at] = item;
    next.born[at] = Math.max(...next.born) + 1;
    return { state: next, event: { kind: 'placed', item, at, tidied: oldest.map(i => state.cells[i]!) } };
}
export function take(state: State, item: string): Result {
    return available(state.found).includes(item) ? place(state, item) : refused(state);
}
export function fetch(state: State, item: string): Result {
    const { [item]: count, ...others } = state.basket;
    if (typeof count !== 'number' || count <= 0) return refused(state);
    // Keep the order of the basket: the next quick tap must find the same food in the same place.
    const basket = count > 1 ? { ...state.basket, [item]: count - 1 } : others;
    return place({ ...state, basket }, item);
}

const byDish = new Map(recipes.map(r => [r.dish, r]));
function feasible(item: string, ingredients: string[]): boolean {
    const r = byDish.get(item);
    return r ? feasible(r.a, ingredients) && feasible(r.b, ingredients) : ingredients.includes(item);
}
function menu(found: string[], slot: number): string[] {
    const ingredients = available(found);
    return recipes.filter(({ a, b, dish }) => {
        const simple = !byDish.has(a) && !byDish.has(b);
        return simple === (slot === 0) && feasible(dish, ingredients);
    }).map(r => r.dish);
}
function choose(state: State, slot: number): string {
    const choices = menu(state.found, slot).filter(d => d !== state.orders[slot]?.dish);
    const fresh = choices.filter(d => !state.found.includes(d));
    const pool = fresh.length ? fresh : choices;
    return pool[Math.floor(makeRng(state.seed + state.served * 2 + slot)() * pool.length)]!;
}

export const isDish = (item?: string | null): boolean => !!item && byDish.has(item);

/** Who to point at with this dish in hand: the friend who asked for it, or else everyone. */
export const welcomes = (state: State, order: number, item?: string | null): boolean =>
    isDish(item) && (state.orders[order]!.dish === item || !state.orders.some(o => o.dish === item));

/** Any finished dish pleases any friend. Only the dish they asked for pays a coin and changes the order. */
export function give(state: State, order: number, cell: number): Result {
    const request = state.orders[order], dish = state.cells[cell];
    if (!request || !dish || !isDish(dish) || !open(state, cell)) return refused(state);
    if (dish === request.dish) return serve(state, order, cell);
    const cells = [...state.cells], born = [...state.born];
    cells[cell] = null;
    born[cell] = 0;
    return { state: { ...state, cells, born, misses: 0 }, event: { kind: 'gifted', dish, friend: request.friend, cell } };
}

export function serve(state: State, order: number, cell?: number): Result {
    const request = state.orders[order];
    if (!request) return refused(state);
    const { dish, friend } = request;
    if (cell === undefined) {
        cell = locate(state, dish);
        if (cell < 0) return { state, event: { kind: 'absent', dish } };
    } else if (!open(state, cell) || state.cells[cell] !== dish) return refused(state);

    const cells = [...state.cells], born = [...state.born], orders = [...state.orders];
    cells[cell] = null;
    born[cell] = 0;
    let guest = state.guest;
    for (const slot of state.served ? [order] : [0, 1]) {
        while (orders.some(o => o.friend === friends[guest])) guest = (guest + 1) % friends.length;
        orders[slot] = { friend: friends[guest]!, dish: choose(state, slot) };
        guest = (guest + 1) % friends.length;
    }
    return { state: { ...state, cells, born, orders, guest, served: state.served + 1, coins: state.coins + 1, misses: 0 },
        event: { kind: 'served', dish, friend, cell } };
}

export function nextStep(state: State, dish: string): Step | null {
    if (!byDish.has(dish) || !feasible(dish, available(state.found))) return null;
    const order = state.orders.findIndex(o => o.dish === dish);
    const cell = locate(state, dish);
    if (cell >= 0) return order < 0 ? null : { kind: 'serve', order, cell };

    // Reserve each visible copy once. Explore both branches before asking for a missing ingredient.
    const cells = state.cells.map((c, i) => open(state, i) ? c : null), basket = { ...state.basket };
    let merge: Step | undefined, retrieve: Step | undefined, ingredient: Step | undefined;
    function plan(item: string): number {
        const i = cells.indexOf(item);
        if (i >= 0) {
            cells[i] = null;
            return i;
        }
        const r = byDish.get(item);
        if (basket[item]) {
            basket[item]--;
            retrieve ??= { kind: 'fetch', item };
        } else if (!r) ingredient ??= { kind: 'take', item };
        else {
            const from = plan(r.a), to = plan(r.b);
            if (from >= 0 && to >= 0) merge ??= { kind: 'merge', from, to };
        }
        return -1;
    }
    plan(dish);
    return merge ?? retrieve ?? ingredient ?? null;
}
export function help(state: State): Step | null {
    return !state.served || state.misses >= HELP_AFTER ? nextStep(state, state.orders[0]!.dish) : null;
}

const validStyle = (style: number): boolean => style === 1 || style === 2;
export function build(state: State, style: number): Result {
    const work = works[state.works.length];
    if (!work || state.coins < work.cost || !validStyle(style)) return refused(state);
    return { state: { ...state, coins: state.coins - work.cost, works: [...state.works, { id: work.id, style }] },
        event: { kind: 'built', work: work.id, style } };
}
export function restyle(state: State, work: string, style: number): Result {
    if (!validStyle(style) || !state.works.some(w => w.id === work)) return refused(state);
    return { state: { ...state, works: state.works.map(w => w.id === work ? { ...w, style } : w) },
        event: { kind: 'restyled', work, style } };
}

export function parseRecords(raw: string | null): Records {
    try {
        const found: unknown = raw && (JSON.parse(raw) as { found?: unknown } | null)?.found;
        if (Array.isArray(found)) return { found: [...new Set(found.filter((id: unknown): id is string => typeof id === 'string' && dishes.includes(id)))] };
    } catch { /* Start with an empty book. */ }
    return { found: [] };
}

export function serialise(state: State): string {
    const { found: _, ...board } = state;
    return JSON.stringify(board);
}

const items = new Set([...available(dishes), ...dishes]);
const natural = (n: number): boolean => Number.isSafeInteger(n) && n >= 0;
export function parseSave(raw: string | null, found: readonly string[], seed: number): State {
    const initial = start(found, seed);
    if (!raw) return initial;
    try {
        const s = JSON.parse(raw) as State;
        if (!Array.isArray(s.cells) || s.cells.length !== opening.length || !s.cells.every(c => c === null || items.has(c))
            || !Array.isArray(s.shut) || new Set(s.shut).size !== s.shut.length
            || !s.shut.every(i => corners.includes(i) && s.cells[i] === opening[i])
            || !Array.isArray(s.born) || s.born.length !== opening.length || !s.born.every(natural)
            || typeof s.basket !== 'object' || Array.isArray(s.basket)
            || !Object.entries(s.basket).every(([id, n]) => items.has(id) && natural(n) && n > 0)) return initial;
        if (![s.seed, s.served, s.coins, s.guest, s.misses, s.turn].every(natural)
            || s.guest >= friends.length || s.turn >= reactions.length
            || !Array.isArray(s.cycle) || s.cycle.length !== reactions.length || !reactions.every(r => s.cycle.includes(r))
            || !Array.isArray(s.works) || s.works.length > works.length
            || !s.works.every((w, i) => w.id === works[i]?.id && validStyle(w.style))
            || !Array.isArray(s.orders) || s.orders.length !== (s.served ? 2 : 1)
            || !s.orders.every(o => friends.includes(o.friend)) || new Set(s.orders.map(o => o.friend)).size !== s.orders.length
        ) return initial;

        s.found = [...found];
        if (!s.served) s.orders = initial.orders;
        else s.orders = s.orders.map((o, slot) => menu(s.found, slot).includes(o.dish) ? o : { ...o, dish: choose(s, slot) });
        return s;
    } catch { return initial; }
}
