import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { activationEvents, resetActivations } from '../src/shell/activation';
import { chime } from '../src/shell/sound';
import type { StoragePort } from '../src/shell/storage';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { base, dishes, nameOf, possible, put, reactions, recipes, start, unlocks } from '../src/engines/chaudron';
import { food } from '../src/games/chaudron/art';
import { mount, newSession, readRecords, RECORDS_KEY, writeRecords } from '../src/games/chaudron/interaction';
import { bookView, gameView, labels } from '../src/games/chaudron/view';

vi.mock('../src/shell/sound', () => ({ chime: vi.fn() }));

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

it('pairs each food with its English name and its original SVG fingerprint', () => {
    const foods = [
        ['farine', 'flour', '542365d2bbf2'],
        ['oeuf', 'egg', '83423926c871'],
        ['lait', 'milk', '59d08928b57f'],
        ['tomate', 'tomato', 'df37c72a491a'],
        ['fromage', 'cheese', '945418503576'],
        ['pomme', 'apple', '683c4c014e43'],
        ['chocolat', 'chocolate', 'a02aba7c432b'],
        ['eau', 'water', 'afefd7557d29'],
        ['glacon', 'ice cube', '00d2d421bb3c'],
        ['fraise', 'strawberry', '28a941580630'],
        ['carotte', 'carrot', '4024ec032e11'],
        ['banane', 'banana', '92b5b15bd076'],
        ['pate', 'dough', '0c52caba5b2b'],
        ['nouilles', 'noodles', 'ea3b3f2ca566'],
        ['crepe', 'pancake', 'b0b9a0823846'],
        ['cookie', 'cookie', '8bd61c7d3f14'],
        ['petits-choux-au-fromage', 'cheese puffs', '5aa11ff0310b'],
        ['oeuf-a-la-coque', 'soft-boiled egg', 'a817f4ec903b'],
        ['omelette', 'omelette', 'f361b9ab8188'],
        ['flan', 'caramel custard', 'f8265667183c'],
        ['mousse-au-chocolat', 'chocolate mousse', '17ef52c5ad4e'],
        ['chocolat-chaud', 'hot chocolate', '3a383244c5d2'],
        ['fondue', 'cheese fondue', '319b013fea7a'],
        ['sauce-tomate', 'tomato sauce', 'a088719929a1'],
        ['soupe', 'soup', '8456642df778'],
        ['salade-de-tomates', 'tomato salad', '9b887052dff3'],
        ['tomate-en-chocolat', 'chocolate tomato', '508624eefb4d'],
        ['compote', 'apple sauce', '7d8b65f04885'],
        ['pomme-au-chocolat', 'chocolate apple', '7841db5cdd96'],
        ['pain', 'bread', 'ca21393f6b73'],
        ['pizza', 'pizza', 'a9287e3affd1'],
        ['tarte-aux-pommes', 'apple tart', 'a14747695640'],
        ['pain-au-chocolat', 'chocolate pastry', '6e323dd2fe4f'],
        ['spaghettis', 'spaghetti', 'f75c8bed2020'],
        ['gratin', 'pasta bake', '464c3ce77ed1'],
        ['soupe-aux-nouilles', 'noodle soup', 'b8b1aaaefe75'],
        ['nouilles-au-chocolat', 'chocolate noodles', '1a22b56afc54'],
        ['croque-monsieur', 'toasted cheese sandwich', 'd92618ff3623'],
        ['pain-perdu', 'French toast', '070b04211c62'],
        ['crepe-au-chocolat', 'chocolate pancake', '7948117aef51'],
        ['glace', 'ice cream', '8bdf01af9c1b'],
        ['sorbet', 'apple sorbet', '69ae08fcad71'],
        ['glace-au-fromage', 'cheese ice cream', '7c3f50391737'],
        ['glace-au-chocolat', 'chocolate ice cream', '6390ab37702c'],
        ['tarte-aux-fraises', 'strawberry tart', 'fc6aea0943ac'],
        ['lait-a-la-fraise', 'strawberry milk', '6f1ad17b496c'],
        ['glace-a-la-fraise', 'strawberry ice cream', 'bbc8821cc081'],
        ['crepe-aux-fraises', 'strawberry pancake', 'ec5c37b1fb04'],
        ['carottes-rapees', 'grated carrots', 'fbf2d4e8a54f'],
        ['gateau-aux-carottes', 'carrot cake', '720651271ff3'],
        ['bonhomme-de-neige', 'snowman', 'bc9e3fd2722e'],
        ['soupe-de-legumes', 'vegetable soup', 'fa870f18c808'],
        ['banane-split', 'banana split', '243cd982aa76'],
        ['salade-de-fruits', 'fruit salad', 'e889d8d1daaf'],
        ['banane-au-chocolat', 'chocolate banana', 'abed0f96948e'],
        ['banane-au-ketchup', 'banana with ketchup', '553b78975e67'],
    ] as const;
    expect(foods.map(([id]) => id).sort()).toEqual([...base, ...unlocks.map(u => u.item), ...dishes].sort());
    for (const [id, english, fingerprint] of foods) {
        expect(nameOf(id, 'en'), id).toBe(english);
        expect(createHash('sha256').update(food(id)).digest('hex').slice(0, 12), id).toBe(fingerprint);
    }
});

it('varies the cycle of actual reactions with the seed', () => {
    const cycles = [1, 2, 3, 4].map(seed => {
        let state = start([], seed);
        return reactions.map(() => {
            const result = put(put(state, 'oeuf').state, 'oeuf');
            state = result.state;
            if (result.event.kind !== 'miss') throw new Error('Expected a reaction');
            return result.event.reaction;
        }).join(',');
    });
    expect(new Set(cycles).size).toBeGreaterThan(1);
});

it('reads back the entire completed book from storage', () => {
    const storage = sharedBook();
    writeRecords(storage, { found: dishes });
    expect(newSession(storage, 3).state.found).toEqual(dishes);
});

it('renders every mystery drawing as a faint silhouette', () => {
    const css = readFileSync('src/style.css', 'utf8');
    const rule = css.match(/\.chaudron-pages button:disabled svg\{([^}]*)\}/)![1]!;
    expect(rule).toContain('filter:brightness(0)');
    const opacity = Number(rule.match(/opacity:([.0-9]+)/)![1]);
    expect(opacity).toBeGreaterThan(0);
    expect(opacity).toBeLessThan(.5);
});

it('fits the book columns in the space beside the recipe on a short phone', () => {
    const css = readFileSync('src/style.css', 'utf8');
    const landscape = css.split('@media(max-height:520px) and (orientation:landscape)').at(-1)!;
    const columns = landscape.match(/\.chaudron-pages\{[^}]*repeat\((\d+|auto-fill),minmax\(44px,1fr\)/)![1];
    const available = (480 - 12) * .7 - 6;
    const count = columns === 'auto-fill' ? Math.floor((available + 4) / 48) : Number(columns);
    expect(count * 44 + (count - 1) * 4).toBeLessThanOrEqual(available);
    expect(landscape).toMatch(/\.chaudron-pages\{[^}]*overflow-y:auto/);
});

// Exercise the actual controller, including replacement buttons and the shared touch binding.
class Button extends EventTarget {
    dataset: { item?: string; dish?: string };
    scrollTop = 0;
    style = { transform: '' };
    classList = { add: vi.fn(), remove: vi.fn() };
    constructor(item?: string, private x = 0) { super(); this.dataset = { item }; }
    getBoundingClientRect() { return { x: this.x, y: 0, left: this.x, top: 0, right: this.x + 60, bottom: 60, width: 60, height: 60 }; }
    setPointerCapture() {}
    hasPointerCapture() { return false; }
    focus() {}
    send(type: string, dx = 0, pointerId = 1, detail = 0) {
        const event = Object.assign(new Event(type), { pointerId, isPrimary: pointerId === 1,
            button: 0, pointerType: 'touch', clientX: 30 + dx, clientY: 30, detail });
        this.dispatchEvent(event);
        const handler = Reflect.get(this, 'on' + type) as ((e: Event) => void) | undefined;
        handler?.(event);
    }
    tap(dx = 0) { this.send('pointerdown'); this.send('pointermove', dx); this.send('pointerup', dx); }
}

class Kitchen extends EventTarget {
    ownerDocument = new EventTarget();
    buttons = new Map<string, Button>();
    html = '';
    set innerHTML(html: string) {
        this.html = html;
        this.buttons.clear();
        for (const selector of ['#back', '#listen', '[data-book]', '[data-dream]']) this.buttons.set(selector, new Button());
        if (html.includes('chaudron-pages')) this.buttons.set('.chaudron-pages', new Button());
        for (const [, id] of html.matchAll(/data-dish="([^"]+)"[^>]+aria-pressed/g)) {
            const dish = new Button();
            dish.dataset.dish = id;
            this.buttons.set(`[data-dish="${id}"]`, dish);
        }
        if (html.includes('data-take')) this.buttons.set('[data-take]', new Button());
        this.buttons.set('[data-pot]', new Button(undefined, 100));
        for (const [, id] of html.matchAll(/data-item="([^"]+)"/g)) this.buttons.set(id!, new Button(id));
    }
    querySelector(selector: string) { return this.buttons.get(selector); }
    querySelectorAll(selector: string) {
        if (selector === '[data-dish]:enabled') return [...this.buttons.values()].filter(b => b.dataset.dish);
        return selector === '[data-item]' ? [...this.buttons.values()].filter(b => b.dataset.item) : [];
    }
}

function sharedBook(found: string[] = []): StoragePort {
    let raw = JSON.stringify({ found });
    return { getItem: () => raw, setItem: (_, value) => { raw = value; } };
}
function play(storage: StoragePort | undefined) {
    const root = new Kitchen(), session = newSession(storage, 4), speak = vi.fn();
    const show = () => mount(root as unknown as HTMLElement, session, 'fr', storage, speak, () => true, vi.fn());
    let dispose = show();
    const button = (id: string) => root.buttons.get(id)!;
    const mix = (a: string, b: string) => { button(a).tap(); button(b).tap(); };
    return { root, session, button, mix, speak, dispose: () => dispose(), resume: () => { dispose(); dispose = show(); } };
}

describe('mounted cauldron', () => {
    beforeEach(() => {
        vi.useFakeTimers();
        vi.stubGlobal('HTMLButtonElement', Button);
        vi.stubGlobal('window', Object.assign(new EventTarget(), { setTimeout }));
        vi.clearAllMocks();
        resetActivations();
    });
    afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });

    it('adds to the latest book across two open tabs', () => {
        const storage = sharedBook(), a = play(storage), b = play(storage);
        a.mix('farine', 'eau');
        b.mix('oeuf', 'lait');
        expect(readRecords(storage).found).toEqual(['pate', 'flan']);
        expect(b.session.state.found).toEqual(['pate', 'flan']);
    });

    it('does not restore dishes erased by a parent in another tab', () => {
        const storage = sharedBook(['pate']), b = play(storage);
        b.button('oeuf').tap();
        writeRecords(storage, { found: [] });
        b.button('lait').tap();
        expect(readRecords(storage).found).toEqual(['flan']);
        expect(b.session.state.found).toEqual(['flan']);
    });

    it('shows the arrival unlocked by the combined discoveries', () => {
        const storage = sharedBook(), b = play(storage);
        b.button('oeuf').tap();
        writeRecords(storage, { found: ['pate', 'cookie', 'compote', 'fondue'] });
        b.button('lait').tap();
        expect(b.root.html).toMatch(/data-item="glacon"[^>]+data-arrived/);
    });

    it('preserves a valid pot and dream on return and replaces invalid ones', () => {
        const storage = sharedBook(['pate']), b = play(storage);
        b.session.state.dream = 'pain';
        b.button('pate').tap();
        writeRecords(storage, { found: ['pate', 'flan'] });
        b.resume();
        expect(b.session.state).toMatchObject({ found: ['pate', 'flan'], pot: ['pate'], dream: 'pain' });
        writeRecords(storage, { found: [] });
        b.resume();
        expect(b.session.state).toMatchObject({ found: [], pot: [] });
        expect(possible([]).map(r => r.dish)).toContain(b.session.state.dream);
    });

    it('keeps discoveries in memory when storage is absent, unreadable or full', () => {
        const blocked = () => { throw new Error('Access denied'); };
        for (const storage of [undefined, { getItem: blocked, setItem: blocked }, { ...sharedBook(), setItem: blocked }]) {
            const b = play(storage);
            b.mix('farine', 'eau');
            b.resume();
            b.mix('oeuf', 'lait');
            b.resume();
            expect(b.session.state.found).toEqual(['pate', 'flan']);
        }
    });

    it('never overwrites an unreadable book and retries with the next discovery', () => {
        const disk = sharedBook(['cookie']), storage = { ...disk };
        const b = play(storage);
        storage.getItem = () => { throw new Error('Unavailable'); };
        writeRecords(disk, { found: ['cookie', 'compote'] });
        b.mix('farine', 'eau');
        expect(b.session.state.found).toEqual(['cookie', 'pate']);
        expect(readRecords(disk).found).toEqual(['cookie', 'compote']);
        storage.getItem = key => disk.getItem(key);
        b.resume();
        b.mix('oeuf', 'lait');
        expect(readRecords(disk).found).toEqual(['cookie', 'compote', 'pate', 'flan']);
    });

    it('recovers unsaved discoveries without restoring previously saved dishes', () => {
        const storage = sharedBook(['cookie']), disk = { ...storage };
        const b = play(storage);
        storage.setItem = () => { throw new Error('Full'); };
        b.mix('farine', 'eau');
        expect(disk.getItem(RECORDS_KEY)).toBe('{"found":["cookie"]}');
        writeRecords(disk, { found: ['compote'] });
        storage.setItem = (key, value) => disk.setItem(key, value);
        b.resume();
        expect(b.session.state.found).toEqual(['compote', 'pate']);
        b.mix('oeuf', 'lait');
        expect(readRecords(disk).found).toEqual(['compote', 'pate', 'flan']);
    });

    it('forgets pending dough saved then erased in another tab during the reveal', () => {
        const disk = sharedBook(['cookie']), storage = { ...disk };
        const { mix, button, resume } = play(storage);
        storage.setItem = () => { throw new Error('Full'); };
        mix('farine', 'eau');
        const milk = button('lait');
        writeRecords(disk, { found: ['cookie', 'pate'] });
        window.dispatchEvent(Object.assign(new Event('storage'), { key: RECORDS_KEY }));
        writeRecords(disk, { found: [] });
        window.dispatchEvent(Object.assign(new Event('storage'), { key: RECORDS_KEY }));
        expect(button('lait')).toBe(milk);
        storage.setItem = (key, value) => disk.setItem(key, value);
        resume();
        mix('oeuf', 'lait');
        expect(readRecords(disk).found).toEqual(['flan']);
    });

    it('honours an erasure even when both storage events arrive after it', () => {
        const disk = sharedBook(), storage = { ...disk };
        const { mix } = play(storage);
        storage.setItem = () => { throw new Error('Full'); };
        mix('farine', 'eau');
        const changes = [['pate'], []].map(found => {
            writeRecords(disk, { found });
            return Object.assign(new Event('storage'), { key: RECORDS_KEY, newValue: disk.getItem(RECORDS_KEY) });
        });
        for (const event of changes) window.dispatchEvent(event);
        storage.setItem = (key, value) => disk.setItem(key, value);
        vi.advanceTimersByTime(1600);
        mix('oeuf', 'lait');
        expect(readRecords(disk).found).toEqual(['flan']);
    });

    it.each(['outside', 'pointercancel', 'lostpointercapture', 'dispose'])('applies a deferred erasure after %s', ending => {
        const storage = sharedBook(['pate']), { button, root, session, dispose } = play(storage);
        button('pate').tap();
        const milk = button('lait');
        milk.send('pointerdown');
        milk.send('pointermove', 20);
        writeRecords(storage, { found: [] });
        window.dispatchEvent(Object.assign(new Event('storage'), { key: RECORDS_KEY, newValue: storage.getItem(RECORDS_KEY) }));
        expect(button('lait')).toBe(milk);
        if (ending === 'outside') milk.send('pointerup', 20);
        else if (ending === 'dispose') dispose();
        else root.ownerDocument.dispatchEvent(Object.assign(new Event(ending), { pointerId: 1 }));
        expect(session.state).toMatchObject({ found: [], pot: [] });
        if (ending === 'dispose') return;
        expect(root.buttons.has('pate')).toBe(false);
        expect(root.buttons.has('[data-take]')).toBe(false);
    });

    it('reads only its own storage events while mounted without interrupting a drag', () => {
        const storage = sharedBook(), { button, dispose } = play(storage);
        const milk = button('lait');
        milk.send('pointerdown');
        milk.send('pointermove', 20);
        const read = vi.spyOn(storage, 'getItem');
        writeRecords(storage, { found: ['cookie'] });
        window.dispatchEvent(Object.assign(new Event('storage'), { key: 'other' }));
        expect(read).not.toHaveBeenCalled();
        window.dispatchEvent(Object.assign(new Event('storage'), { key: RECORDS_KEY }));
        expect(button('lait')).toBe(milk);
        expect(read).toHaveBeenCalledTimes(1);
        dispose();
        window.dispatchEvent(Object.assign(new Event('storage'), { key: RECORDS_KEY }));
        expect(read).toHaveBeenCalledTimes(1);
    });

    it('rereads the book on opening, keeps scroll on selection and clears an erased recipe', () => {
        const storage = sharedBook(['cookie']), { button, session, root } = play(storage);
        writeRecords(storage, { found: ['cookie', 'flan'] });
        button('[data-book]').tap();
        expect(session.state.found).toEqual(['cookie', 'flan']);
        button('.chaudron-pages').scrollTop = 180;
        button('[data-dish="flan"]').tap();
        expect(button('.chaudron-pages').scrollTop).toBe(180);
        expect(session.selected).toBe('flan');
        expect(root.html).toContain('data-part="flan"');
        writeRecords(storage, { found: ['cookie'] });
        window.dispatchEvent(Object.assign(new Event('storage'), { key: RECORDS_KEY }));
        expect(session.state.found).toEqual(['cookie']);
        expect(session.selected).toBeNull();
        expect(root.html).not.toContain('data-part=');
    });

    it.each(['pointercancel', 'lostpointercapture'])('records a drag refused on %s', type => {
        const { root, button } = play(sharedBook());
        button('lait').send('pointerdown');
        button('lait').send('pointermove', 20);
        root.ownerDocument.dispatchEvent(Object.assign(new Event(type), { pointerId: 1 }));
        expect(activationEvents().at(-1)).toMatchObject({ target: 'chaudron:item:lait', type, accepted: false, reason: 'cancelled' });
    });

    it('records a refused compatibility click after an ingredient tap', () => {
        const { button } = play(sharedBook());
        button('lait').tap();
        button('lait').send('click', 0, 1, 1);
        expect(activationEvents().at(-1)).toMatchObject({ target: 'chaudron:item:lait', type: 'click', accepted: false, reason: 'compatibility-click' });
    });

    it('refuses commands during a reveal without debouncing the next book tap', () => {
        const { button, session } = play(sharedBook());
        button('farine').tap();
        const take = button('[data-take]');
        take.send('pointerdown');
        button('eau').tap();
        vi.advanceTimersByTime(1450);
        take.send('pointerup');
        button('[data-dream]').tap();
        button('#listen').send('click');
        button('[data-book]').tap();
        expect(session.screen).toBe('play');
        expect.soft(activationEvents().slice(-4)).toMatchObject(['take:farine', '[data-dream]', '#listen', '[data-book]'].map(
            key => ({ target: `chaudron:play:${key}`, accepted: false, reason: 'busy' })));
        vi.advanceTimersByTime(200);
        button('[data-book]').tap();
        expect(session.screen).toBe('book');
    });

    it('does not extend the final 100 ms of a reveal', () => {
        const { root, mix } = play(sharedBook());
        mix('farine', 'eau');
        vi.advanceTimersByTime(1450);
        root.dispatchEvent(new Event('pointerdown'));
        vi.advanceTimersByTime(99);
        expect(root.html).toContain('data-result="pate"');
        vi.advanceTimersByTime(1);
        expect(root.html).not.toContain('data-result');
    });

    it('takes flour and milk back at the same instant', () => {
        const { session, button } = play(sharedBook());
        for (const id of ['farine', 'lait']) {
            button(id).tap();
            expect(session.state.pot).toEqual([id]);
            button('[data-take]').tap();
            expect(session.state.pot).toEqual([]);
        }
    });

    it('records placements and refusals without giving the second finger ownership', () => {
        const { button, session } = play(sharedBook());
        button('lait').tap(50);
        button('farine').send('pointerdown');
        button('oeuf').send('pointerdown', 0, 2);
        button('farine').send('pointerup');
        button('eau').tap(100);
        button('pomme').tap();
        expect(session.state).toMatchObject({ found: ['pate'], pot: [] });
        expect(activationEvents().slice(-5)).toMatchObject([
            { target: 'chaudron:item:lait', type: 'pointerup', accepted: false, reason: 'outside' },
            { target: 'chaudron:item:oeuf', type: 'pointerdown', accepted: false, reason: 'secondary-pointer' },
            { target: 'chaudron:item:farine', type: 'pointerup', accepted: true, reason: 'tap' },
            { target: 'chaudron:item:eau', type: 'pointerup', accepted: true, reason: 'primary-drag' },
            { target: 'chaudron:item:pomme', type: 'pointerdown', accepted: false, reason: 'busy' },
        ]);
    });

    it('starts dragging at exactly twelve pixels', () => {
        const { button, session } = play(sharedBook());
        button('oeuf').tap(11);
        expect(session.state.pot).toEqual(['oeuf']);
        const milk = button('lait');
        milk.send('pointerdown');
        milk.send('pointermove', 12);
        expect(milk.style.transform).toBe('translate(12px,0px)');
        milk.send('pointerup', 12);
        expect(session.state.pot).toEqual(['oeuf']);
    });

    it('requests a chime for a discovery and shortens the reveal on touch', () => {
        const { root, mix } = play(sharedBook());
        mix('farine', 'eau');
        expect(chime).toHaveBeenCalledWith(true);
        vi.advanceTimersByTime(100);
        root.dispatchEvent(new Event('pointerdown'));
        vi.advanceTimersByTime(399);
        expect(root.html).toContain('data-result="pate"');
        vi.advanceTimersByTime(1);
        expect(root.html).not.toContain('data-result');
        mix('farine', 'eau');
        expect(chime).toHaveBeenCalledTimes(1);
    });

    it('replays the hint while ingredients glow', () => {
        const { root, button, mix, speak } = play(sharedBook());
        button('#listen').send('click');
        expect(speak).toHaveBeenLastCalledWith([labels.fr.instruction]);
        for (let i = 0; i < 3; i++) { mix('oeuf', 'oeuf'); vi.advanceTimersByTime(1000); }
        expect(root.html).toContain('data-shine');
        button('#listen').send('click');
        expect(speak).toHaveBeenLastCalledWith([labels.fr.help]);
    });
});
