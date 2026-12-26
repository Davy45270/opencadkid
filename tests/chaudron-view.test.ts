import { expect, it } from 'vitest';
import { base, dishes, nameOf, put, reactions, recipes, start, unlocks } from '../src/engines/chaudron';
import { food } from '../src/games/chaudron/art';
import { newSession, readRecords, RECORDS_KEY, writeRecords } from '../src/games/chaudron/interaction';
import { bookView, gameView, labels } from '../src/games/chaudron/view';

it('gives all 56 foods distinct drawings even with their colours removed', () => {
    const ids = [...base, ...unlocks.map(u => u.item), ...dishes];
    const drawings = ids.map(food);
    for (const drawing of drawings) {
        expect(drawing).toMatch(/^<svg .*viewBox="0 0 100 100"/);
        expect(drawing).toMatch(/<\/svg>$/);
        expect(drawing).not.toMatch(/undefined|NaN|Infinity|<text|<image/);
    }
    expect(new Set(drawings.map(d => d.replace(/(?:fill|stroke)="[^"]*"/g, ''))).size).toBe(56);
});

it('shows only what is in the book and gives both ingredients in either language', () => {
    for (const locale of ['fr', 'en'] as const) {
        const empty = bookView(start([], 2), locale, 'pizza');
        expect(empty.match(/ disabled/g)).toHaveLength(44);
        expect(empty).not.toContain('data-part=');
        for (const { dish, a, b } of recipes) {
            const page = bookView(start([dish], 2), locale, dish);
            expect(page).toContain(`data-dish="${dish}" aria-label="${nameOf(dish, locale)}" aria-pressed="true"`);
            expect([...page.matchAll(/data-part="([^"]+)"/g)].map(m => m[1])).toEqual([a, b, dish]);
            for (const id of [a, b]) expect(page).toContain(`aria-label="${nameOf(id, locale)}"`);
        }
    }
});

it('shows the full shelf, announces the result and invites the five friends only for a new last dish', () => {
    const state = start(dishes, 4);
    const party = gameView(state, 'en', { kind: 'new', dish: 'banane-au-ketchup', arrived: [] });
    expect(party.match(/data-item=/g)).toHaveLength(19);
    expect(party.match(/role="img"/g)).toHaveLength(5);
    expect(party).toContain('banana with ketchup');
    expect(party).not.toContain('data-dream');
    expect(gameView(state, 'en', { kind: 'known', dish: 'pate' })).not.toContain('data-friends');
});

it('marks both arrivals on a threshold, and the known dish leaves the help available', () => {
    const state = start(['flan', 'cookie', 'compote', 'fondue'], 2);
    const result = put(put(state, 'farine').state, 'eau');
    if (result.event.kind !== 'new') throw new Error('Expected a new dish');
    const page = gameView(result.state, 'fr', result.event);
    for (const id of ['pate', 'glacon']) expect(page).toMatch(new RegExp(`data-item="${id}"[^>]+data-arrived`));
    const lit = { ...result.state, misses: 3, dream: 'pain' };
    const again = put(put(lit, 'farine').state, 'eau').state;
    expect(gameView(again, 'fr')).toContain('aria-label="pâte, deux fois" data-shine data-twice');
    expect(gameView(put(again, 'pate').state, 'en')).not.toContain('data-twice');
});

it('gives every reaction a localized word and keeps its two ingredients visible', () => {
    for (const locale of ['fr', 'en'] as const) for (const reaction of reactions) {
        const page = gameView(start([], 9), locale, { kind: 'miss', reaction }, ['oeuf', 'oeuf']);
        expect(page).toContain(`data-reaction="${reaction}"`);
        expect(page).toContain(labels[locale][reaction]);
        expect(page.split(food('oeuf')).length).toBeGreaterThanOrEqual(4);
        expect(page).not.toContain('data-take');
    }
});

it('saves only discoveries and tolerates blocked storage', () => {
    const data = new Map<string, string>();
    const storage = { getItem: (key: string) => data.get(key) ?? null, setItem: (key: string, value: string) => data.set(key, value) };
    writeRecords(storage, put(start(['flan'], 9), 'oeuf').state);
    expect(data.get(RECORDS_KEY)).toBe('{"found":["flan"]}');
    expect(newSession(storage, 3).state).toMatchObject({ found: ['flan'], pot: [], misses: 0 });
    const blocked = () => { throw new Error('Access denied'); };
    const unavailable = { getItem: blocked, setItem: blocked };
    expect(readRecords(unavailable)).toEqual({ found: [] });
    expect(() => writeRecords(unavailable, { found: ['flan'] })).not.toThrow();
});
