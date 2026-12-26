import { makeRng, shuffle } from '../rng';
import { base, dishes, recipes, unlocks, type Recipe } from './recipes';
export { base, dishes, nameOf, recipes, unlocks, type Recipe } from './recipes';

export const HELP_AFTER = 3;
export const reactions = ['bulles', 'atchoum', 'nuage', 'bond', 'louche', 'fuite'] as const;
export type Reaction = typeof reactions[number];
export interface Records { found: string[] }
export interface State extends Records {
    pot: string[];
    misses: number;
    dream: string | null;
    order: Reaction[];
    turn: number;
}
export type Event = { kind: 'posed'; item: string } | { kind: 'refused' }
    | { kind: 'new'; dish: string; arrived: string[] } | { kind: 'known'; dish: string }
    | { kind: 'miss'; reaction: Reaction };

const reusable = new Set(recipes.flatMap(r => [r.a, r.b]));
export function shelf(found: readonly string[]): string[] {
    return [...base, ...unlocks.filter(u => found.length >= u.at).map(u => u.item), ...found.filter(d => reusable.has(d))];
}
export function possible(found: readonly string[]): Recipe[] {
    const items = new Set(shelf(found));
    return recipes.filter(r => items.has(r.a) && items.has(r.b) && !found.includes(r.dish));
}
export const complete = (found: readonly string[]): boolean => found.length === dishes.length;

export function start(found: readonly string[], seed: number): State {
    const rng = makeRng(seed), choices = possible(found);
    return { found: [...found], pot: [], misses: 0, dream: choices[Math.floor(rng() * choices.length)]?.dish ?? null,
        order: shuffle(reactions, rng), turn: 0 };
}
export function nextDream(state: State): State {
    const choices = possible(state.found), i = choices.findIndex(r => r.dish === state.dream);
    return { ...state, dream: (choices[i + 1] ?? choices[0])?.dish ?? null };
}
export function hint(state: State): [string, string] | null {
    if (state.misses < HELP_AFTER) return null;
    const r = recipes.find(r => r.dish === state.dream);
    return r ? [r.a, r.b] : null;
}
export const take = (state: State): State => ({ ...state, pot: [] });

export function put(state: State, item: string): { state: State; event: Event } {
    const items = shelf(state.found);
    if (!items.includes(item)) return { state, event: { kind: 'refused' } };
    const first = state.pot[0];
    if (!first) return { state: { ...state, pot: [item] }, event: { kind: 'posed', item } };

    const empty = take(state);
    const recipe = recipes.find(({ a, b }) => (a === first && b === item) || (b === first && a === item));
    if (!recipe) {
        const reaction = state.order[state.turn]!;
        return { state: { ...empty, misses: state.misses + 1, turn: (state.turn + 1) % state.order.length },
            event: { kind: 'miss', reaction } };
    }
    const { dish } = recipe;
    if (state.found.includes(dish)) return { state: empty, event: { kind: 'known', dish } };
    const found = [...state.found, dish], arrived = shelf(found).filter(id => !items.includes(id));
    // The shelf only grows. Keep a child's chosen dream until it comes true.
    const updated = { ...empty, found, misses: 0 };
    return { state: dish === state.dream ? nextDream(updated) : updated, event: { kind: 'new', dish, arrived } };
}

export function parseRecords(raw: string | null): Records {
    try {
        const found: unknown = raw && (JSON.parse(raw) as { found?: unknown } | null)?.found;
        if (Array.isArray(found)) return { found: [...new Set(found.filter((id: unknown): id is string => typeof id === 'string' && dishes.includes(id)))] };
    } catch { /* Start with an empty book. */ }
    return { found: [] };
}
