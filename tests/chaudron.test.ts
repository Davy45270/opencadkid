import { describe, expect, it } from 'vitest';
import { base, complete, dishes, HELP_AFTER, hint, nameOf, nextDream, parseRecords, possible, put, reactions, recipes, shelf, start, take, unlocks, type State } from '../src/engines/chaudron';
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
const key = (a: string, b: string): string => [a, b].sort().join('+');
const TABLE = new Map(BOOK.map(([a, b, dish]) => [key(a, b), dish]));
const USED = new Set(BOOK.flatMap(([a, b]) => [a, b]));
/** The shelf, recomputed here from the agreed rules only. */
const shelfOf = (found: readonly string[]): string[] => [...BASE, ...UNLOCKS.filter(([n]) => found.length >= n).map(([, i]) => i), ...found.filter(d => USED.has(d))];
const feasible = (found: readonly string[]): string[] => { const s = new Set(shelfOf(found)); return BOOK.filter(([a, b, d]) => !found.includes(d) && s.has(a) && s.has(b)).map(r => r[2]); };
const mix = (s: State, a: string, b: string) => put(put(s, a).state, b);
const miss = (s: State) => mix(s, 'oeuf', 'oeuf');

describe('the recipe book', () => {
    it('T01 holds exactly the 44 agreed recipes, their names and the five silly ones', () => {
        expect(BOOK).toHaveLength(44);
        expect(recipes.map(r => [key(r.a, r.b), r.dish, r.funny]).sort()).toEqual(BOOK.map(([a, b, d, f]) => [key(a, b), d, f]).sort());
        for (const [, , dish, , name] of BOOK) expect(nameOf(dish, 'fr')).toBe(name);
        expect(recipes.filter(r => r.funny)).toHaveLength(5);
    });
    it('T02 names every ingredient and dish in French and English, no two alike', () => {
        const all = [...base, ...unlocks.map(u => u.item), ...dishes];
        expect(all).toHaveLength(56);
        for (const locale of ['fr', 'en'] as const) {
            expect(all.every(i => nameOf(i, locale).trim().length > 0)).toBe(true);
            expect(new Set(all.map(i => nameOf(i, locale))).size).toBe(56);
        }
    });
});

describe('the shelf', () => {
    it('T03 starts with the eight ingredients and an empty pot', () => {
        const s = start([], 1);
        expect(shelf(s.found)).toEqual(BASE);
        expect(s.pot).toEqual([]);
    });
    it('T04 brings each new ingredient exactly at 5, 11, 18 and 25 dishes', () => {
        expect(unlocks.map(u => [u.at, u.item])).toEqual(UNLOCKS.map(u => [...u]));
        const plain = BOOK.map(r => r[2]).filter(d => !USED.has(d));
        for (const [at, item] of UNLOCKS) {
            expect(shelf(plain.slice(0, at - 1))).not.toContain(item);
            expect(shelf(plain.slice(0, at))).toContain(item);
        }
    });
    it('T05 only takes in the dishes that serve in another recipe, nineteen places at most', () => {
        expect([...shelf(BOOK.map(r => r[2]))].sort()).toEqual([...shelfOf(BOOK.map(r => r[2]))].sort());
        expect(shelf(BOOK.map(r => r[2]))).toHaveLength(19);
        expect(shelf(['flan'])).not.toContain('flan');
    });
});

describe('mixing', () => {
    it('T06 every pair of the full shelf gives the agreed answer, in both orders', () => {
        const all = BOOK.map(r => r[2]), items = shelfOf(all);
        for (const a of items) for (const b of items) {
            const { event } = mix(start(all, 1), a, b), dish = TABLE.get(key(a, b));
            expect(event, `${a} + ${b}`).toMatchObject(dish ? { kind: 'known', dish } : { kind: 'miss' });
        }
    });
    it('T07 a first ingredient waits in the pot, and touching it gives it back', () => {
        const one = put(start([], 1), 'lait');
        expect(one.event).toEqual({ kind: 'posed', item: 'lait' });
        expect(one.state.pot).toEqual(['lait']);
        expect(take(one.state).pot).toEqual([]);
        expect(take(one.state).misses).toBe(0);
    });
    it('T08 a new dish enters the book once, tells what it brings, and a known one changes nothing', () => {
        const first = mix(start([], 1), 'eau', 'farine');
        expect(first.event).toEqual({ kind: 'new', dish: 'pate', arrived: ['pate'] });
        expect(first.state.found).toEqual(['pate']);
        expect(first.state.pot).toEqual([]);
        const again = mix(first.state, 'farine', 'eau');
        expect(again.event).toEqual({ kind: 'known', dish: 'pate' });
        expect(again.state.found).toEqual(['pate']);
        const four = ['flan', 'omelette', 'cookie', 'fondue'];
        expect(mix(start(four, 1), 'pomme', 'eau').event).toEqual({ kind: 'new', dish: 'compote', arrived: ['glacon'] });
    });
    it('T09 refuses an ingredient that is not on the shelf yet, and anything unknown', () => {
        const s = start([], 1);
        for (const item of ['banane', 'pain', 'flan', 'xyz', 'constructor', '']) {
            expect(put(s, item).event).toEqual({ kind: 'refused' });
            expect(put(s, item).state).toEqual(s);
        }
    });
    it('T10 never changes the state it receives', () => {
        const s = start(['pate'], 3), copy = structuredClone(s);
        put(s, 'pate'); mix(s, 'pate', 'pate'); miss(s); nextDream(s); take(s); hint(s);
        expect(s).toEqual(copy);
    });
});

describe('missed mixes and help', () => {
    it('T11 has at least six funny reactions, all seen, never the same twice in a row', () => {
        expect(new Set(reactions).size).toBeGreaterThanOrEqual(6);
        for (const seed of [1, 2, 3]) {
            let s = start([], seed); const seen: string[] = [];
            for (let i = 0; i < reactions.length * 3; i++) { const r = miss(s); s = r.state; if (r.event.kind === 'miss') seen.push(r.event.reaction); }
            expect(seen).toHaveLength(reactions.length * 3);
            expect(new Set(seen)).toEqual(new Set(reactions));
            expect(seen.some((r, i) => i > 0 && r === seen[i - 1])).toBe(false);
        }
    });
    it('T12 three misses in a row light up the two ingredients of the dreamt dish; a new dish puts the light out', () => {
        expect(HELP_AFTER).toBe(3);
        let s = start([], 7);
        s = miss(s).state; s = miss(s).state;
        expect(hint(s)).toBeNull();
        s = miss(s).state;
        const lit = hint(s)!;
        expect(TABLE.get(key(...lit))).toBe(s.dream);
        const won = mix(s, ...lit);
        expect(won.event.kind).toBe('new');
        expect(won.state.misses).toBe(0);
        expect(hint(won.state)).toBeNull();
    });
});

describe('the dream', () => {
    it('T13 is always a dish that can be made right now and is not found yet, and another one on demand', () => {
        let s = start([], 5);
        while (!complete(s.found)) {
            const can = feasible(s.found);
            expect(possible(s.found).map(r => r.dish).sort()).toEqual([...can].sort());
            expect(can).toContain(s.dream);
            const other = nextDream(s);
            expect(can).toContain(other.dream);
            if (can.length > 1) expect(other.dream).not.toBe(s.dream); else expect(other.dream).toBe(s.dream);
            const [a, b] = BOOK.find(r => r[2] === s.dream)!;
            s = mix(s, a, b).state;
        }
        expect(s.found).toHaveLength(44);
        expect(s.dream).toBeNull();
        expect(nextDream(s).dream).toBeNull();
    });
    it('T14 every dream comes round before one comes back', () => {
        let s = start([], 5); const n = feasible([]).length, seen = new Set([s.dream]);
        for (let i = 1; i < n; i++) { s = nextDream(s); seen.add(s.dream); }
        expect(seen.size).toBe(n);
    });
});

describe('a whole game', () => {
    it('T15 a child who mixes at random always finds the 44 dishes, never stuck, in a bounded number of mixes', () => {
        const totals: number[] = [];
        for (let seed = 1; seed <= 300; seed++) {
            const random = makeRng(seed); let s = start([], seed), mixes = 0;
            while (!complete(s.found)) {
                expect(possible(s.found).length).toBeGreaterThan(0);
                const items = shelf(s.found), pick = () => items[Math.floor(random() * items.length)]!, lit = hint(s);
                s = (lit ? mix(s, ...lit) : mix(s, pick(), pick())).state;
                if (++mixes > 1000) throw new Error(`seed ${seed} never ends`);
            }
            totals.push(mixes);
        }
        totals.sort((x, y) => x - y);
        expect(totals.at(-1)).toBeLessThanOrEqual(400);
        expect(totals[150]).toBeLessThanOrEqual(250);
    });
    it('T16 the same seed and the same gestures give the same game', () => {
        const play = (): State => { let s = start([], 9); for (const [a, b] of [['eau', 'farine'], ['oeuf', 'oeuf'], ['pate', 'pate'], ['lait', 'pomme']] as const) s = mix(s, a, b).state; return s; };
        expect(play()).toEqual(play());
    });
    it('T17 mixing goes on after the last dish', () => {
        const all = BOOK.map(r => r[2]);
        expect(complete(all)).toBe(true);
        expect(complete(all.slice(1))).toBe(false);
        expect(mix(start(all, 1), 'eau', 'farine').event).toEqual({ kind: 'known', dish: 'pate' });
        let s = start(all, 1); for (let i = 0; i < 5; i++) s = miss(s).state;
        expect(hint(s)).toBeNull();
    });
});

describe('the saved book', () => {
    it('T18 reads back what was saved and drops anything damaged', () => {
        expect(parseRecords(JSON.stringify({ found: ['pate', 'flan'] }))).toEqual({ found: ['pate', 'flan'] });
        for (const raw of [null, '', '{', 'null', '[]', '3', '{"found":3}', '{"found":{}}']) expect(parseRecords(raw)).toEqual({ found: [] });
        expect(parseRecords(JSON.stringify({ found: ['pate', 'pate', 'farine', 'xyz', 4, null, 'constructor', 'flan'] }))).toEqual({ found: ['pate', 'flan'] });
    });
    it('T19 a saved book with a missing step can still be completed', () => {
        let s = start(['pizza', 'croque-monsieur'], 2);
        for (let i = 0; i < 44 && !complete(s.found); i++) { const [a, b] = BOOK.find(r => r[2] === s.dream)!; s = mix(s, a, b).state; }
        expect(complete(s.found)).toBe(true);
    });
});
