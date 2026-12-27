import { BOARD_KEY } from '../src/games/chaudron/storage';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { activationEvents, resetActivations } from '../src/shell/activation';
import { chime } from '../src/shell/sound';
import type { StoragePort } from '../src/shell/storage';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { base, dishes, nameOf, available, build, move, serve, serialise, works, reactions, recipes, start, unlocks } from '../src/engines/chaudron';
import { food } from '../src/games/chaudron/art';
import { mount, newSession, readRecords, RECORDS_KEY, writeRecords } from '../src/games/chaudron/interaction';
import { bookView, gameView, labels, restaurantView } from '../src/games/chaudron/view';

vi.mock('../src/shell/sound', () => ({ chime: vi.fn() }));

it('gives all 56 foods distinct painted images', () => {
    const ids = [...base, ...unlocks.map(u => u.item), ...dishes];
    const drawings = ids.map(food);
    for (const drawing of drawings) {
        expect(drawing).toMatch(/^<img .*src="[^"]+chaudron-aliment-/);
        expect(drawing).not.toMatch(/undefined|NaN|Infinity|<text|<image/);
    }
    expect(new Set(drawings).size).toBe(56);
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

it('saves only discoveries and tolerates blocked storage', () => {
    const data = new Map<string, string>();
    const storage = { getItem: (key: string) => data.get(key) ?? null, setItem: (key: string, value: string) => data.set(key, value) };
    writeRecords(storage, start(['flan'], 9));
    expect(data.get(RECORDS_KEY)).toBe('{"found":["flan"]}');
    expect(newSession(storage, 3).state).toMatchObject({ found: ['flan'], coins: 0, misses: 0 });
    const blocked = () => { throw new Error('Access denied'); };
    const unavailable = { getItem: blocked, setItem: blocked };
    expect(readRecords(unavailable)).toEqual({ found: [] });
    expect(() => writeRecords(unavailable, { found: ['flan'] })).not.toThrow();
});

it('pairs each food with its English name and its painted WebP fingerprint', () => {
    const foods = [
        ['farine', 'flour', '7547d67714d4'],
        ['oeuf', 'egg', '900287cc2033'],
        ['lait', 'milk', 'baaa9de3cca0'],
        ['tomate', 'tomato', '2aee26daf968'],
        ['fromage', 'cheese', 'f7d2d3e04da9'],
        ['pomme', 'apple', '14b8c96045e9'],
        ['chocolat', 'chocolate', '0fd694e01e6f'],
        ['eau', 'water', '9e288f098dd7'],
        ['glacon', 'ice cube', 'b9666d95cc5a'],
        ['fraise', 'strawberry', '88c0683dd885'],
        ['carotte', 'carrot', '08a754a8308e'],
        ['banane', 'banana', '1d4731d029da'],
        ['pate', 'dough', 'b34c4f25b0df'],
        ['nouilles', 'noodles', '3d7be937aef2'],
        ['crepe', 'pancake', '11a7248e4b45'],
        ['cookie', 'cookie', 'f8e14497c4bd'],
        ['petits-choux-au-fromage', 'cheese puffs', 'd99fd76eb40d'],
        ['oeuf-a-la-coque', 'soft-boiled egg', '1809a64465a6'],
        ['omelette', 'omelette', '2e70f863bc3c'],
        ['flan', 'caramel custard', 'e3a58ba91f11'],
        ['mousse-au-chocolat', 'chocolate mousse', 'eaab0de6928c'],
        ['chocolat-chaud', 'hot chocolate', '5e5e3ca76d6c'],
        ['fondue', 'cheese fondue', '5491f7f9dd24'],
        ['sauce-tomate', 'tomato sauce', '3e2889d264c8'],
        ['soupe', 'soup', '7715b8960a78'],
        ['salade-de-tomates', 'tomato salad', '9bd100965916'],
        ['tomate-en-chocolat', 'chocolate tomato', '53ed6d994940'],
        ['compote', 'apple sauce', '8512730ccb8f'],
        ['pomme-au-chocolat', 'chocolate apple', '8217d8280556'],
        ['pain', 'bread', '5784c82d4923'],
        ['pizza', 'pizza', '6db0d10a715e'],
        ['tarte-aux-pommes', 'apple tart', 'c1c3d953dd2c'],
        ['pain-au-chocolat', 'chocolate pastry', '5d19f216d521'],
        ['spaghettis', 'spaghetti', '1e26c4a8a6ed'],
        ['gratin', 'pasta bake', '85688b11ff72'],
        ['soupe-aux-nouilles', 'noodle soup', 'f2d20a6fb855'],
        ['nouilles-au-chocolat', 'chocolate noodles', '874b6cbe5d7b'],
        ['croque-monsieur', 'toasted cheese sandwich', '09885779058b'],
        ['pain-perdu', 'French toast', '7abf19758242'],
        ['crepe-au-chocolat', 'chocolate pancake', '50af2a77e763'],
        ['glace', 'ice cream', 'ca6d9e9370e1'],
        ['sorbet', 'apple sorbet', '4cbce95da50d'],
        ['glace-au-fromage', 'cheese ice cream', 'c0cd402f338c'],
        ['glace-au-chocolat', 'chocolate ice cream', 'e18d74b523b9'],
        ['tarte-aux-fraises', 'strawberry tart', '9a7c003b57cb'],
        ['lait-a-la-fraise', 'strawberry milk', 'bec236941e0e'],
        ['glace-a-la-fraise', 'strawberry ice cream', '941fc67ae02e'],
        ['crepe-aux-fraises', 'strawberry pancake', '61c052eb10c8'],
        ['carottes-rapees', 'grated carrots', '03fa6586fcca'],
        ['gateau-aux-carottes', 'carrot cake', 'd5c4c40362d6'],
        ['bonhomme-de-neige', 'snowman', '294d7d05cdd5'],
        ['soupe-de-legumes', 'vegetable soup', '15b205d5831c'],
        ['banane-split', 'banana split', '8c8428c682bd'],
        ['salade-de-fruits', 'fruit salad', '45f60bb18dd1'],
        ['banane-au-chocolat', 'chocolate banana', '1aca3b199810'],
        ['banane-au-ketchup', 'banana with ketchup', 'e5c58eff26d8'],
    ] as const;
    expect(foods.map(([id]) => id).sort()).toEqual([...base, ...unlocks.map(u => u.item), ...dishes].sort());
    for (const [id, english, fingerprint] of foods) {
        expect(food(id)).toContain(`chaudron-aliment-${id}.webp`);
        expect(nameOf(id, 'en'), id).toBe(english);
        expect(createHash('sha256').update(readFileSync(`src/games/chaudron/img/chaudron-aliment-${id}.webp`)).digest('hex').slice(0, 12), id).toBe(fingerprint);
    }
});

it('varies the cycle of actual reactions with the seed', () => {
    const cycles = [1, 2, 3, 4].map(seed => {
        let state = start([], seed);
        return reactions.map(() => {
            const result = move(state, 1, 10);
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
    const rule = css.match(/\.chaudron-pages button:disabled img\{([^}]*)\}/)![1]!;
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

it('offers all bases, paginates even a full basket and guides the first merge', () => {
    const s = start(dishes, 1);
    const html = gameView(s, 'fr');
    expect(html.match(/data-cell=/g)).toHaveLength(30);
    expect(html.match(/data-shine/g)).toHaveLength(2);
    expect(html.match(/chaudron-volet/g)).toHaveLength(4);
    const items = (page: string) => [...page.matchAll(/data-item="([^"]+)"/g)].map(m => m[1]);
    const orchard = gameView(s, 'fr', { drawer: 'verger' });
    const pantry = gameView(s, 'fr', { drawer: 'garde-manger' });
    expect(orchard + pantry).not.toContain('data-page');
    expect(items(orchard)).toHaveLength(5);
    expect(items(pantry)).toHaveLength(7);
    expect([...items(orchard), ...items(pantry)].sort()).toEqual(available(dishes).sort());
    expect(items(gameView(start([], 1), 'fr', { drawer: 'garde-manger' }))).toEqual(
        ['farine', 'oeuf', 'lait', 'fromage', 'chocolat', 'eau']);
    const all = [...available(dishes), ...dishes];
    s.basket = Object.fromEntries(all.map(id => [id, 3]));
    expect(Array.from({ length: 14 }, (_, page) => {
        const view = gameView(s, 'en', { drawer: 'panier', page });
        expect(view).toContain('Put everything away');
        expect(view.match(/<small>3</g)).toHaveLength(4);
        return items(view);
    }).flat()).toEqual(all);
});

it('celebrates only a fresh final recipe with five painted friends', () => {
    for (const known of [true, false]) {
        const r = move(start(dishes.filter(id => known || id !== 'pate'), 4), 1, 17);
        const html = gameView(r.state, 'en', {}, r.event);
        expect(html.includes('data-friends')).toBe(!known);
        expect(html.includes('data-result="pate"')).toBe(!known);
        if (!known) {
            expect(html.match(/data-friends>(.*?)<\/div>/)![1]!.match(/<img/g)).toHaveLength(5);
            expect(html).toContain('dough');
        }
    }
});

it('keeps both ingredients for every localized reaction and shows both restaurant models', () => {
    for (const locale of ['fr','en'] as const) {
        let s = start([], 9);
        for (const reaction of reactions) {
            const html = gameView(s, locale, {}, { kind: 'miss', reaction, from: 1, to: 10 });
            expect(html).toContain(`data-reaction="${reaction}"`);
            expect(html).toContain(labels[locale][reaction]);
            expect(html).toContain(food('farine'));
            expect(html).toContain(food('pomme'));
        }
        for (const [i,w] of works.entries()) {
            const view = restaurantView(s, locale, 1);
            expect(view).toContain(`data-site="${w.id}"`);
            expect(view.match(/class="missing"/g)).toHaveLength(w.cost * 2);
            expect(view).toContain('data-kitchen');
            expect(view.match(/data-style=/g)).toHaveLength(2);
            const paid = { ...s, coins: w.cost };
            expect(restaurantView(paid, locale, 2)).toContain('data-build');
            const r = build(paid, 2);
            s = r.state;
            const after = restaurantView(s, locale, 1, r.event);
            const seats = [...after.matchAll(/data-seat="(\w+)"[^>]*><img [^>]*chaudron-ami-(\w+)/g)];
            expect(seats.map(m => m[2])).toEqual(['pandaroux', 'dragon', 'singe', 'licorne'].slice(0, i+1));
            expect(after.match(/data-new-seat/g)).toHaveLength(1);
            if (i >= 4) expect(seats[1]![1]).toBe('stool');
            if (i === 5) expect(seats[3]![1]).toBe('swing');
            expect(after).toContain(`data-work="${w.id}"`);
            expect(after.includes('data-friends')).toBe(i === 5);
            expect(after).not.toContain('undefined');
        }
    }
});

// Minimal pointer capture host. Rebuild the buttons from the actual markup on every draw.
class Button extends EventTarget {
    style = { transform: '' };
    classList = { add: vi.fn(), remove: vi.fn() };
    dataset: Record<string, string> = {};
    id = '';
    scrollTop = 0;
    constructor(public key: string, private host: Kitchen) {
        super();
        if (key.startsWith('#')) this.id = key.slice(1);
        else {
            const [k,v] = key.split(':');
            this.dataset[k!] = v ?? '';
        }
    }
    getAttributeNames() { return Object.keys(this.dataset).map(k => 'data-' + k); }
    getAttribute(k: string) { return this.dataset[k.slice(5)]; }
    querySelector() { return this; }
    closest() { return this; }
    matches() { return true; }
    getBoundingClientRect() { return { left: 0, top: 0, width: 60, height: 60 }; }
    setPointerCapture() {}
    hasPointerCapture() { return false; }
    focus() {}
    insertAdjacentHTML() {}
    remove() { this.host.buttons.delete(this.key); }
    send(type: string, dx = 0, pointerId = 1, detail = 0, end: Button | null = this) {
        this.host.over = end;
        const event = Object.assign(new Event(type), { pointerId, isPrimary: pointerId === 1,
            button: 0, pointerType: 'touch', clientX: 30 + dx, clientY: 30, detail });
        const handler = Reflect.get(this, 'on' + type) as ((e: Event) => void) | undefined;
        handler?.(event);
    }
    tap(dx = 0) { this.send('pointerdown'); this.send('pointermove', dx); this.send('pointerup', dx); }
}
class Kitchen extends EventTarget {
    over: Button | null = null;
    ownerDocument = Object.assign(new EventTarget(), { elementFromPoint: () => this.over });
    buttons = new Map<string, Button>();
    html = '';
    set innerHTML(html: string) {
        this.html = html;
        this.buttons.clear();
        const add = (k: string) => this.buttons.set(k, new Button(k, this));
        for (const [,attr, value] of html.matchAll(/<button (id|data-[a-z-]+)(?:="([^"]*)")?/g)) {
            add(attr === 'id' ? '#' + value! : attr!.slice(5) + (value ? ':' + value : ''));
        }
        for (const k of ['chaudron-pages','ch-party','chaudron']) if (html.includes(k)) add('.'+k);
        add('[data-coins]');
    }
    querySelector(selector: string) {
        return this.buttons.get(selector.replace(/^\[data-(\w+)="(\w+)"\]$/, '$1:$2'));
    }
    querySelectorAll(selector: string) {
        return [...this.buttons.values()].filter(b => selector === 'button:enabled' ? !b.key.startsWith('.') : selector.includes(b.key));
    }
}
function sharedBook(found: string[] = []): StoragePort {
    const data = new Map([[RECORDS_KEY, JSON.stringify({ found })]]);
    return { getItem: key => data.get(key) ?? null, setItem: (key, value) => { data.set(key, value); } };
}
function play(storage: StoragePort | undefined) {
    const root = new Kitchen(), session = newSession(storage, 4), speak = vi.fn();
    const show = () => mount(root as unknown as HTMLElement, session, 'fr', storage, speak, () => true, vi.fn());
    let dispose = show();
    const button = (id: string) => {
        const at = session.state.cells.findIndex((c,i) => c === id && !session.state.shut.includes(i));
        return root.buttons.get(at >= 0 ? `cell:${at}` : id)!;
    };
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
        window.dispatchEvent(Object.assign(new Event('storage'), { key: BOARD_KEY }));
        b.mix('oeuf', 'lait');
        expect(readRecords(storage).found).toEqual(['pate', 'flan']);
        expect(b.session.state.found).toEqual(['pate', 'flan']);
    });

    it('does not restore dishes erased by a parent in another tab', () => {
        const storage = sharedBook(['pate']), b = play(storage);
        b.button('oeuf').tap();
        writeRecords(storage, { found: [] });
        b.button('lait').tap();
        expect(b.session.state.found).toEqual([]);
        b.mix('oeuf', 'lait');
        expect(readRecords(storage).found).toEqual(['flan']);
        expect(b.session.state.found).toEqual(['flan']);
    });

    it('shows the arrival unlocked by the combined discoveries', () => {
        const storage = sharedBook(), b = play(storage);
        b.button('oeuf').tap();
        writeRecords(storage, { found: ['pate', 'cookie', 'compote', 'fondue'] });
        b.button('lait').tap();
        expect(b.root.html).toMatch(/data-arrived="glacon"/);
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
        const { mix, session, resume } = play(storage);
        storage.setItem = () => { throw new Error('Full'); };
        mix('farine', 'eau');
        writeRecords(disk, { found: ['cookie', 'pate'] });
        window.dispatchEvent(Object.assign(new Event('storage'), { key: RECORDS_KEY }));
        writeRecords(disk, { found: [] });
        window.dispatchEvent(Object.assign(new Event('storage'), { key: RECORDS_KEY }));
        expect(session.state).toEqual(start([], 4));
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
        button('tomate').tap();
        const milk = button('lait');
        milk.send('pointerdown');
        milk.send('pointermove', 20);
        writeRecords(storage, { found: [] });
        window.dispatchEvent(Object.assign(new Event('storage'), { key: RECORDS_KEY, newValue: storage.getItem(RECORDS_KEY) }));
        expect(button('lait')).toBe(milk);
        if (ending === 'outside') milk.send('pointerup', 20);
        else if (ending === 'dispose') dispose();
        else root.ownerDocument.dispatchEvent(Object.assign(new Event(ending), { pointerId: 1 }));
        expect(session.state).toMatchObject({ found: [], coins: 0 });
        if (ending === 'dispose') return;
        expect(root.html).not.toContain('aria-pressed="true"');
        expect(session.state.cells).toEqual(start([], 4).cells);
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
        expect(read).not.toHaveBeenCalled();
        dispose();
        expect(read).toHaveBeenCalledWith(RECORDS_KEY);
        expect(read).toHaveBeenCalledWith(BOARD_KEY);
        read.mockClear();
        window.dispatchEvent(Object.assign(new Event('storage'), { key: RECORDS_KEY }));
        expect(read).not.toHaveBeenCalled();
    });

    it('rereads the book on opening, keeps scroll on selection and clears an erased recipe', () => {
        const storage = sharedBook(['cookie']), { button, session, root } = play(storage);
        writeRecords(storage, { found: ['cookie', 'flan'] });
        button('book').tap();
        expect(session.state.found).toEqual(['cookie', 'flan']);
        button('.chaudron-pages').scrollTop = 180;
        button('dish:flan').tap();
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
        expect(activationEvents().at(-1)).toMatchObject({ target: 'chaudron:[data-cell="6"]', type, accepted: false, reason: 'cancelled' });
    });

    it('records a refused compatibility click after an ingredient tap', () => {
        const { button } = play(sharedBook());
        button('lait').tap();
        button('lait').send('click', 0, 1, 1);
        expect(activationEvents().at(-1)).toMatchObject({ target: 'chaudron:[data-cell="6"]', type: 'click', accepted: false, reason: 'compatibility-click' });
    });

    it('commits only once across a stale service, a reload and a parent reset', () => {
        const disk = sharedBook(), a = play(disk);
        a.mix('tomate', 'cell:9');
        const b = play({ ...disk });
        expect(b.session.state).toEqual(a.session.state);
        a.button('order:0').tap();
        b.button('order:0').tap();
        expect(b.session.state).toEqual(a.session.state);
        expect(b.session.state.coins).toBe(1);
        expect(newSession(disk, 4).state).toEqual(serve(move(start([], 4),8,9).state,0).state);
        writeRecords(disk, { found: [] });
        window.dispatchEvent(Object.assign(new Event('storage'), { key: BOARD_KEY }));
        expect(b.session.state).toEqual(start([], 4));
    });

    it('never overwrites malformed JSON and merges pending dishes after repair', () => {
        const disk = sharedBook();
        disk.setItem(RECORDS_KEY, '{');
        const a = play(disk);
        a.mix('farine','eau');
        expect(disk.getItem(RECORDS_KEY)).toBe('{');
        disk.setItem(RECORDS_KEY, '{"found":["cookie"]}');
        a.mix('oeuf','lait');
        expect(readRecords(disk).found).toEqual(['cookie','pate','flan']);
    });

    it('tracks secondary fingers, outside releases, the twelve pixel threshold and a valid drag', () => {
        const { session, button } = play(sharedBook());
        button('lait').tap(11);
        button('lait').tap();
        const milk = button('lait');
        milk.send('pointerdown');
        milk.send('pointermove',12);
        expect(milk.style.transform).toBe('translate(12px,0px) scale(1.3)');
        button('oeuf').send('pointerdown',0,2);
        milk.send('pointerup',12,1,0,null);
        const flour = button('farine');
        flour.send('pointerdown');
        flour.send('pointermove',50);
        flour.send('pointerup',50,1,0,button('eau'));
        expect(session.state.found).toEqual(['pate']);
        expect(activationEvents().slice(-3)).toMatchObject([
            { accepted:false, reason:'secondary-pointer' }, { accepted:false, reason:'outside' },
            { accepted:true, reason:'primary-drag' },
        ]);
    });

    it('shortens a fresh reveal, never extends it and accepts the very next action', () => {
        const { root, button, mix, session } = play(sharedBook());
        mix('farine','eau');
        expect(chime).toHaveBeenCalledWith(true);
        vi.advanceTimersByTime(1100);
        expect(root.buttons.has('.ch-party')).toBe(true);
        root.dispatchEvent(Object.assign(new Event('pointerdown'), { isPrimary: true }));
        expect(root.buttons.has('.ch-party')).toBe(false);
        mix('oeuf','lait');
        vi.advanceTimersByTime(1199);
        expect(root.buttons.has('.ch-party')).toBe(true);
        vi.advanceTimersByTime(1);
        expect(root.buttons.has('.ch-party')).toBe(false);
        button('book').tap();
        expect(session.screen).toBe('book');
        expect(chime).toHaveBeenCalledTimes(2);
    });

    it('drops what it could not save when a parent erased everything while the game was closed', () => {
        const storage = sharedBook(['cookie']), disk = { ...storage };
        const b = play(storage);
        storage.setItem = () => { throw new Error('Full'); };
        b.mix('farine', 'eau');
        writeRecords(disk, { found: [] });
        storage.setItem = (key, value) => disk.setItem(key, value);
        expect(newSession(storage, 1).state.found).toEqual([]);
        expect(readRecords(storage).found).toEqual([]);
    });

    it('speaks the order and next step and accepts two immediate taps on the same bag item', () => {
        const { root, session, button, speak, mix } = play(sharedBook());
        button('#listen').send('click');
        expect(speak).toHaveBeenLastCalledWith(['Boubou voudrait goûter ce plat… sauce tomate.', 'Mélange tomate et tomate.']);
        button('bag:garde-manger').tap();
        button('item:farine').tap();
        button('item:farine').tap();
        expect(session.state.cells.slice(1,6)).toEqual(['farine','farine','oeuf','farine','farine']);
        mix('tomate','cell:9');
        button('order:0').tap();
        for (let i=0;i<3;i++) mix('farine','pomme');
        expect(root.html).toContain('data-shine');
        expect(root.html).toContain('data-step');
        button('#listen').send('click');
        expect(speak.mock.lastCall![0]).toHaveLength(2);
    });
    it('can play to the last building with just the highlighted buttons and no delays', () => {
        const disk = sharedBook(dishes);
        const { session, root, button } = play(disk);
        button('bag:panier').tap();
        button('tidy').tap();
        for (const [i,work] of works.entries()) {
            for (let j = 0; j < work.cost; j++) {
                const before = session.state.served, order = j % 2;
                button(`order:${order}`).tap();
                for (let n = 0; n < 40 && session.state.served === before; n++) {
                    const glowing = [...root.html.matchAll(/<button data-(\w+)="([^"]*)"[^>]*data-shine/g)]
                        .map(m => `${m[1]}:${m[2]}`);
                    if (root.html.includes('data-step="serve"')) button(`order:${order}`).tap();
                    else if (root.html.includes('data-step="merge"')) {
                        const pair = glowing.filter(k => k.startsWith('cell:'));
                        expect(pair).toHaveLength(2);
                        for (const k of pair) button(k).tap();
                    } else {
                        const action = glowing.find(k => /^(item|page):/.test(k)) ?? glowing.find(k => k.startsWith('bag:'));
                        expect(action).toBeDefined();
                        button(action!).tap();
                    }
                }
                expect(session.state.served).toBe(before+1);
                expect(session.state.coins).toBe(j+1);
            }
            button('restaurant').tap();
            button('style:2').tap();
            button('build').tap();
            expect(session.state.works[i]).toEqual({ id:work.id, style:2 });
            expect(session.state.coins).toBe(0);
            expect(root.html.includes('data-friends')).toBe(i===5);
            button('work:' + work.id).tap();
            expect(session.state.works[i]!.style).toBe(1);
            expect(newSession(disk, 7).state).toEqual(session.state);
            button('#back').tap();
        }
    });

    it('rejects a service whose order changed during capture and recovers after corrupt storage', () => {
        const disk = sharedBook();
        const a = play(disk);
        a.mix('tomate','cell:9');
        const sauce = a.button('cell:9');
        sauce.send('pointerdown');
        sauce.send('pointermove', 60);
        const next = serve(a.session.state, 0).state;
        disk.setItem(BOARD_KEY, serialise(next));
        window.dispatchEvent(Object.assign(new Event('storage'), { key: BOARD_KEY, newValue: disk.getItem(BOARD_KEY) }));
        sauce.send('pointerup', 60, 1, 0, a.button('order:0'));
        expect(a.session.state).toEqual(next);
        expect(newSession(disk, 1).state).toEqual(next);
        disk.setItem(BOARD_KEY, '{');
        window.dispatchEvent(Object.assign(new Event('storage'), { key: BOARD_KEY, newValue: '{' }));
        expect(a.session.state).toEqual(start(next.found, 4));
        a.mix('tomate','cell:9');
        a.button('order:0').tap();
        expect(a.session.state.coins).toBe(1);
        expect(chime).toHaveBeenCalledTimes(1);
    });
});
