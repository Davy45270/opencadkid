import type { Page } from '@playwright/test';
import { dishes, move, reactions, serialise, serve, start, works, type State } from '../../src/engines/chaudron';
import { clearSpeech, expect, media, passGate, prepare, test } from './helpers';

test.use({ hasTouch: true });
const shortPhones = [[480, 320], [568, 320], [667, 375], [844, 390]] as const;
const sizes = [[320, 568], [360, 740], [390, 844], [1280, 800], ...shortPhones] as const;
const card = '[data-game="chaudron"]';
const cell = (i: number) => `[data-cell="${i}"]`;
const order = (i = 0) => `[data-order="${i}"]`;
const item = (id: string) => `[data-item="${id}"]`;
const pantry = '[data-bag="garde-manger"]', basket = '[data-bag="panier"]';
const probe = (page: Page) => page.evaluate(() => (window as unknown as {
    __kid: { state(): { chaudron: { state: State; busy: boolean } } }
}).__kid.state().chaudron);
const ready = async (page: Page) => expect.poll(async () => (await probe(page)).busy).toBe(false);
const tap = (page: Page, selector: string) => page.locator(selector).tap();
async function open(page: Page, found: string[] = [], en = false, board?: State) {
    await prepare(page, 1, { sound: false });
    await tap(page, '#back');
    await page.evaluate(({ found, en, raw }) => {
        localStorage.setItem('opencadkid.chaudron.v1', JSON.stringify({ found }));
        if (raw) localStorage.setItem('opencadkid.chaudron.v2', raw);
        if (en) localStorage.setItem('opencadkid.v1', JSON.stringify({ version: 1, locale: 'en', voice: true, sound: false, records: {} }));
    }, { found, en, raw: board && serialise(board) });
    if (en) await page.reload();
    await clearSpeech(page);
    await tap(page, card);
}
async function mix(page: Page, a: number, b: number) {
    await tap(page, cell(a));
    await tap(page, cell(b));
}
async function centre(page: Page, selector: string) {
    const box = (await page.locator(selector).boundingBox())!;
    return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}
// Chromium sends captured pointer events and the compatibility click as on the phone.
async function drag(page: Page, id: string, target: string) {
    const from = await centre(page, id), to = await centre(page, target);
    const client = await page.context().newCDPSession(page);
    try {
        await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [from] });
        if (id === target) await client.send('Input.dispatchTouchEvent', { type:'touchMove', touchPoints:[{ x:from.x-40, y:from.y }] });
        for (let i = 1; i <= 5; i++) await client.send('Input.dispatchTouchEvent', { type: 'touchMove',
            touchPoints: [{ x: from.x + (to.x - from.x) * i / 5, y: from.y + (to.y - from.y) * i / 5 }] });
        await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    } finally { await client.detach(); }
}

test('E01 drag the tomatoes together and serve the sauce', async ({ page }) => {
    await open(page);
    expect((await media(page)).speech.join(' ')).toContain('tomate');
    await expect(page.locator('[data-cell][data-shine]')).toHaveCount(2);
    await drag(page, cell(8), cell(9));
    await expect(page.locator('[data-result="sauce-tomate"]')).toBeVisible();
    await expect(page.locator(cell(4))).toBeEnabled();
    await expect(page.locator(cell(4) + ' > img')).toHaveAttribute('src', /aliment-farine/);
    await expect(page.locator('[data-book]')).toHaveText('1 / 44');
    await drag(page, cell(9), '.ch-bubble');
    const { state } = await probe(page);
    expect(state.cells[9]).toBeNull();
    expect(state).toMatchObject({ served: 1, coins: 1, found: ['sauce-tomate'] });
    await expect(page.locator('[data-order]')).toHaveCount(2);
    await expect(page.locator('[data-coins]')).toHaveText('1');
});

test('E02 two taps mix and a tap on the friend serves, even during the reveal', async ({ page }) => {
    await open(page);
    await mix(page, 8, 9);
    expect((await media(page)).speech.slice(-4)).toEqual(['tomate', 'tomate', 'sauce tomate', 'Sers le plat à Boubou.']);
    await tap(page, cell(9));
    await tap(page, '.ch-guest');
    expect((await probe(page)).state).toMatchObject({ coins: 1, served: 1, shut: [0,25,29] });
});

test('a dish nobody asked for can be dragged or tapped to any friend, who thanks for it', async ({ page }) => {
    const s = start([], 5);
    s.cells[2] = 'pain';
    s.cells[5] = 'flan';
    await open(page, [], false, s);
    await drag(page, cell(2), '.ch-guest');
    await expect(page.locator('[data-thanks]')).toBeVisible();
    expect((await media(page)).speech).toContain('Merci !');
    await tap(page, cell(5));
    await expect(page.locator(order())).toHaveAttribute('data-shine');
    await tap(page, '.ch-bubble');
    const { state } = await probe(page);
    expect([state.cells[2], state.cells[5], state.coins, state.orders]).toEqual([null, null, 0, s.orders]);
    await expect(page.locator('[data-offer]')).toHaveCount(0);
});

test('the friend who asked stands out, and the help lights one thing at a time', async ({ page }) => {
    const s = serve(move(start([], 5), 8, 9).state, 0).state;
    s.cells[2] = s.orders[0]!.dish;
    s.cells[5] = 'pizza';
    await open(page, s.found, false, s);
    await expect(page.locator(cell(2))).toHaveAttribute('data-shine');
    await tap(page, cell(2));
    await expect(page.locator('[data-order][data-shine]')).toHaveCount(1);
    await tap(page, cell(2));
    await tap(page, cell(5));
    await expect(page.locator('[data-order][data-shine]')).toHaveCount(2);
    await tap(page, cell(5));
    await tap(page, order(1));
    await expect(page.locator(cell(2))).not.toHaveAttribute('data-shine');
});

test('E03 outside, shutter, self and a repeated selection all leave the board intact', async ({ page }) => {
    await open(page);
    const before = (await probe(page)).state;
    for (const to of ['[data-book]', cell(4), cell(8)]) {
        await drag(page, cell(8), to);

        expect((await probe(page)).state).toEqual(before);
        await expect(page.locator('.dragging,[aria-pressed=true]')).toHaveCount(0);
    }
    await mix(page,8,8);
    await expect(page.locator('[aria-pressed=true]')).toHaveCount(0);
    await mix(page,1,2);
    expect((await probe(page)).state.cells.slice(1,3)).toEqual([null,'farine']);
});

test('E04 two eggs show six distinct reactions without losing either egg', async ({ page }) => {
    const s = serve(move(start([], 1),8,9).state,0).state;
    s.cells[2] = 'oeuf';
    await open(page, s.found, false, s);
    const seen = new Set<string>(), animations = new Set<string>();
    for (const [i] of reactions.entries()) {
        await mix(page, 2, 3);
        const reaction = page.locator('[data-reaction]');
        await expect(reaction).toBeVisible();
        seen.add((await reaction.getAttribute('data-reaction'))!);
        animations.add(await reaction.evaluate(el => el.getAnimations({ subtree: true })
            .filter(a => a instanceof CSSAnimation).map(a => a.animationName).sort().join(',')));
        expect((await probe(page)).state.cells).toEqual(s.cells);
        if (i === 2) await expect(page.locator('[data-step]')).toBeVisible();
    }
    expect(seen).toEqual(new Set(reactions));
    expect(animations.size).toBe(reactions.length);
    await ready(page);
});

test('E05 two quick portions of flour, two doughs and bread', async ({ page }) => {
    await open(page);
    await tap(page, pantry);
    for (const id of ['farine','farine','eau','eau']) await tap(page, item(id));
    expect((await probe(page)).state.cells.slice(2,12)).toEqual(['farine','oeuf','farine','farine','lait','eau','tomate','tomate','pomme','eau']);
    await mix(page,2,7);
    await mix(page,5,11);
    await mix(page,7,11);
    expect((await probe(page)).state.cells[11]).toBe('pain');
    await expect(page.locator('[data-book]')).toHaveText('2 / 44');
});

test('E06 basket stores, retrieves, clears and automatically makes room', async ({ page }) => {
    const s = start([], 5);
    s.shut = [];
    s.cells.fill('flan');
    await open(page, [], false, s);
    await drag(page,cell(0),basket);
    await tap(page,basket);
    await expect(page.locator(item('flan'))).toHaveText('1');
    await tap(page,item('flan'));
    expect((await probe(page)).state.cells).toEqual(s.cells);
    await tap(page,pantry);
    await tap(page,item('farine'));
    const { state } = await probe(page);
    expect(state.cells.filter(v => !v)).toHaveLength(4);
    expect(state.basket).toEqual({ flan:5 });
    await tap(page,basket);
    await tap(page,'[data-tidy]');
    expect((await probe(page)).state.basket).toEqual({ flan:30, farine:1 });
});

// Use only the pictures and highlighted controls, including pagination.
async function follow(page: Page, index: number) {
    const before = (await probe(page)).state.served;
    await tap(page, order(index));
    for (let n=0; n<40; n++) {
        if ((await probe(page)).state.served !== before) return;
        const bubble = page.locator(order(index) + ' [data-step]');
        await expect(bubble.locator('img').first()).toBeVisible();
        const step = await bubble.getAttribute('data-step');
        if (step === 'serve') await tap(page, order(index));
        else if (step === 'merge') {
            const cells = page.locator('[data-cell][data-shine]');
            await expect(cells).toHaveCount(2);
            await cells.first().tap();
            await cells.last().tap();
        } else {
            expect(['fetch','take']).toContain(step);
            if (!await page.locator('[data-bag][data-shine][aria-expanded=true]').count()) await tap(page,'[data-bag][data-shine]');
            await tap(page,'.ch-drawer [data-shine]');
        }
    }
    throw new Error('The illustrated steps did not lead to service');
}
test('E07 the illustrated hint leads from an empty board to service', async ({ page }) => {
    await open(page);
    await tap(page,basket);
    await tap(page,'[data-tidy]');
    await follow(page,0);
    await follow(page,1);
    expect((await probe(page)).state.coins).toBe(2);
});

test('E08 three services buy a table, free changes survive a reload', async ({ page }) => {
    await open(page);
    await tap(page,'[data-restaurant]');
    await expect(page.locator('[data-style="1"] .missing')).toHaveCount(3);
    await tap(page,'[data-kitchen]');
    for (let i=0;i<3;i++) await follow(page,0);
    await expect(page.locator('[data-restaurant]')).toHaveAttribute('data-shine','');
    await tap(page,'[data-restaurant]');
    await tap(page,'[data-style="2"]');
    await tap(page,'[data-build]');
    await expect(page.locator('[data-seat]')).toHaveCount(1);
    await expect(page.locator('[data-work="table"] img')).toHaveAttribute('src',/table-2-/);
    await tap(page,'[data-work="table"]');
    await page.reload();
    await tap(page,card);
    await tap(page,'[data-restaurant]');
    await expect(page.locator('[data-work="table"] img')).toHaveAttribute('src',/table-1-/);
    expect((await probe(page)).state.coins).toBe(0);
});

test('E09 immediate reload keeps the dish, book and board', async ({ page }) => {
    await open(page);
    await mix(page,1,17);
    const { state, busy } = await probe(page);
    expect(busy).toBe(true);
    await page.reload();
    await tap(page,card);
    expect((await probe(page)).state).toEqual(state);
    await tap(page,'[data-book]');
    await expect(page.locator('[data-dish="pate"]')).toBeEnabled();
});

test('E10 all targets fit beside thirty foods and an open bag, even with wide type', async ({ page }) => {
    const s = serve(move(start(dishes,1),8,9).state,0).state;
    s.shut = [];
    s.cells.fill('flan');
    await open(page, dishes, false, s);
    await tap(page,pantry);
    await expect(page.locator('[data-cell] img')).toHaveCount(30);
    await expect(page.locator('[data-item]')).toHaveCount(7);
    await page.addStyleTag({ content: '*{font-family:"DejaVu Sans",Verdana,sans-serif !important}' });
    for (const [width, height] of sizes) {
        await page.setViewportSize({ width, height });
        await expect.poll(() => page.evaluate(() => {
            const problems: string[] = [], doc = document.documentElement;
            if (doc.scrollHeight > innerHeight || doc.scrollWidth > innerWidth) problems.push('scroll');
            for (const counter of document.querySelectorAll('.chaudron-count,[data-coins]')) {
                if (parseFloat(getComputedStyle(counter).fontSize) < 15) problems.push('small counter');
            }
            if (innerWidth > innerHeight) for (const order of document.querySelectorAll('[data-order]')) {
                const guest = order.querySelector('.ch-guest')!.getBoundingClientRect();
                const bubble = order.querySelector('.ch-bubble')!.getBoundingClientRect();
                if (guest.right > bubble.left || Math.abs(bubble.width - bubble.height) > 1 || bubble.width < 44) problems.push('order');
            }
            const targets = [...document.querySelectorAll('.chaudron button')];
            for (const [i, el] of targets.entries()) {
                const b = el.getBoundingClientRect(), name = el.getAttribute('aria-label') ?? 'pot';
                if (b.width < 44 || b.height < 44 || b.left < 0 || b.top < 0 || b.bottom > innerHeight || b.right > innerWidth) problems.push(name);
                if (!el.contains(document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2))) problems.push('covered ' + name);
                for (const other of targets.slice(i + 1)) {
                    const c = other.getBoundingClientRect();
                    if (c.left < b.right && c.right > b.left && c.top < b.bottom && c.bottom > b.top) problems.push('overlap ' + name);
                }
            }
            return problems;
        }), { message: `${width} × ${height}` }).toEqual([]);
    }
});

test('opening and closing either bag keeps every square in place', async ({ page }) => {
    await open(page, dishes);
    const positions = () => page.locator('[data-cell]').evaluateAll(cells => cells.map(el => {
        const { x, y, width, height } = el.getBoundingClientRect();
        return [x, y, width, height];
    }));
    for (const [width, height] of sizes) {
        await page.setViewportSize({ width, height });
        const before = await positions();
        expect(before).toHaveLength(30);
        for (const bag of [pantry, '[data-bag="verger"]']) {
            await tap(page, bag);
            await expect(page.locator('[data-item]')).toHaveCount(bag === pantry ? 7 : 5);
            expect(await positions()).toEqual(before);
            await tap(page, bag);
            await expect(page.locator('.ch-drawer')).toHaveCount(0);
            expect(await positions()).toEqual(before);
            await expect(page.locator(basket)).toBeVisible();
            await expect(page.locator('[data-restaurant]')).toBeVisible();
        }
    }
});

test('all seven pantry ingredients are visible together and can be taken', async ({ page }) => {
    await open(page, dishes);
    const ingredients = ['farine', 'oeuf', 'lait', 'fromage', 'chocolat', 'eau', 'glacon'];
    for (const [width, height] of sizes) {
        await page.setViewportSize({ width, height });
        await tap(page, basket);
        await tap(page, '[data-tidy]');
        await tap(page, pantry);
        await expect(page.locator('[data-page]')).toHaveCount(0);
        await expect(page.locator('[data-item]')).toHaveCount(7);
        for (const id of ingredients) {
            const target = page.locator(item(id));
            await expect(target).toBeInViewport({ ratio: 1 });
            const box = (await target.boundingBox())!;
            expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44);
        }
        for (const id of ingredients) await tap(page, item(id));
        const { cells, shut } = (await probe(page)).state;
        expect(cells.filter((id, i) => id && !shut.includes(i))).toEqual(ingredients);
    }
});

for (const [width, height] of shortPhones) {
    test(`all dishes are reachable by vertical scrolling alone at ${width} × ${height}`, async ({ page }) => {
        await open(page, dishes);
        await page.locator('[data-book]').tap();
        await expect(page.locator('[data-dish]:enabled')).toHaveCount(44);
        await page.setViewportSize({ width, height });
        const problems = await page.locator('.chaudron-pages').evaluate(pages => {
            const issues: string[] = [];
            for (const el of [document.documentElement, document.querySelector('.chaudron-book')!, pages]) {
                if (el.scrollWidth > el.clientWidth) issues.push('horizontal overflow');
            }
            const bounds = pages.getBoundingClientRect();
            for (const dish of pages.querySelectorAll<HTMLButtonElement>('[data-dish]')) {
                pages.scrollTop += dish.getBoundingClientRect().top - bounds.top;
                const b = dish.getBoundingClientRect();
                if (b.width < 44 || b.height < 44 || b.left < 0 || b.right > innerWidth ||
                    b.top < 0 || b.bottom > innerHeight || b.top < bounds.top - 1 || b.bottom > bounds.bottom + 1 ||
                    !dish.contains(document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2))) {
                    issues.push(dish.dataset.dish!);
                }
            }
            return issues;
        });
        expect(problems, `${width} × ${height}`).toEqual([]);
        await page.locator('[data-dish="banane-au-ketchup"]').tap();
        await expect(page.locator('[data-part="banane"]')).toBeVisible();
        await expect(page.locator('[data-dish="banane-au-ketchup"]')).toBeInViewport();
        await page.locator('[data-dish="flan"]').tap();
        await expect(page.locator('[data-part="flan"]')).toBeVisible();
    });
}

test('E11 all five friends celebrate the last dish and play continues', async ({ page }) => {
    await open(page, dishes.filter(d => d !== 'sauce-tomate'));
    await mix(page,8,9);
    await expect(page.locator('[data-friends] > img')).toHaveCount(5);
    await ready(page);
    await mix(page,1,17);
    expect((await probe(page)).state.cells[17]).toBe('pate');
    await tap(page,order());
    expect((await probe(page)).state.coins).toBe(1);
});

test('the swing finishes the restaurant with a party and orders stay open', async ({ page }) => {
    const s = start(dishes,1);
    s.works = works.slice(0,-1).map(w => ({ id:w.id, style:1 }));
    s.coins = 5;
    await open(page,dishes,false,s);
    await tap(page,'[data-restaurant]');
    await tap(page,'[data-build]');
    await expect(page.locator('[data-friends] img')).toHaveCount(5);
    await expect(page.locator('[data-seat]')).toHaveCount(4);
    await expect(page.locator('[data-seat="swing"] img')).toHaveAttribute('src', /ami-licorne/);
    await expect(page.locator('.ch-finale img')).toHaveCount(5);
    for (const [width,height] of [[320,568],[480,320],[844,390],[1280,800]] as const) {
        await page.setViewportSize({ width, height });
        if (width > height) expect((await page.locator('.ch-terrace').boundingBox())!.width).toBeGreaterThanOrEqual(width / 2);
        for (const work of works) {
            const target = page.locator(`[data-work="${work.id}"]`).first();
            const box = (await target.boundingBox())!;
            expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44);
            const before = (await probe(page)).state.works.find(w => w.id === work.id)!;
            await target.tap();
            expect((await probe(page)).state.works).toContainEqual({ id:work.id, style:3-before.style });
        }
    }
    await tap(page,'[data-kitchen]');
    await follow(page,0);
});

test('E12 home counts dishes and parental erasure clears both saves', async ({ page }) => {
    await open(page, dishes.slice(0,7));
    await mix(page,8,9);
    await tap(page,order());
    await tap(page,'#back');
    await expect(page.locator(card)).toContainText('8 / 44');
    await expect(page.locator(card + ' .small-stars')).toHaveCount(0);
    await tap(page,'#parents'); await passGate(page);
    await tap(page,'#erase'); await tap(page,'#yes');
    expect(await page.evaluate(() => [1,2].map(n => localStorage.getItem(`opencadkid.chaudron.v${n}`)))).toEqual(['{"found":[]}', 'null']);
    await tap(page,'#close');
    await expect(page.locator(card)).toContainText('0 / 44');
    await tap(page,card);
    expect((await probe(page)).state).toMatchObject({ coins:0, served:0, cells:start([],1).cells });
});

test('E13 English keyboard play with reduced motion still reveals the dish', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await open(page, [], true);
    await page.getByRole('button', { name: 'flour', exact: true }).press('Enter');
    await page.getByRole('button', { name: 'water', exact: true }).press('Space');
    await expect(page.locator('[data-result]')).toHaveText('dough');
    expect((await media(page)).speech.slice(-3)).toEqual(['flour', 'water', 'dough']);
    expect(await page.locator('.chaudron').evaluate(el => el.getAnimations({ subtree: true }).length)).toBe(0);
    for (const target of [pantry, '[data-restaurant]', '#back', '[data-book]']) {
        await tap(page,target);
        expect(await page.locator('.chaudron').innerHTML()).not.toMatch(/pâte|Recettes|chaudron de Boubou|Retour|Tout ranger|Écouter|Sac du/);
    }
    await expect(page.locator('[data-dish="pate"]')).toHaveAccessibleName('dough');
});

test('the keyboard focus survives every redraw of the basket', async ({ page }) => {
    await open(page);
    await page.locator(basket).focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('.ch-drawer button').first()).toBeFocused();
    await page.locator('[data-tidy]').focus();
    await page.keyboard.press('Enter');
    await page.locator('[data-page]').focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('[data-page="0"]')).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.locator('[data-page="1"]')).toBeFocused();
    await page.locator(item('oeuf')).focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('.ch-drawer button').first()).toBeFocused();
});

test('a food in hand puts out the hints that would mix it with something else', async ({ page }) => {
    await open(page);
    await tap(page, cell(12));
    await expect(page.locator('[data-cell][data-shine]')).toHaveCount(0);
    await tap(page, cell(12));
    await expect(page.locator('[data-cell][data-shine]')).toHaveCount(2);
    await tap(page, cell(8));
    await expect(page.locator('[data-cell][data-shine]')).toHaveCount(2);
});

test('two quick taps in the basket give the same food twice', async ({ page }) => {
    await open(page);
    await tap(page, basket);
    await tap(page, '[data-tidy]');
    const box = await centre(page, item('tomate'));
    await page.touchscreen.tap(box.x, box.y);
    await page.touchscreen.tap(box.x, box.y);
    expect((await probe(page)).state.cells.filter(Boolean).filter(id => id === 'tomate')).toHaveLength(2);
});

test('E14 secondary touch, cancellation and rotation cannot commit a stray drop', async ({ page }) => {
    await open(page);
    const before = (await probe(page)).state;
    const flour = { ...await centre(page,cell(1)), id:1 }, water = { ...await centre(page,cell(17)), id:2 };
    const client = await page.context().newCDPSession(page);
    try {
        await client.send('Input.dispatchTouchEvent', { type:'touchStart', touchPoints:[flour] });
        await client.send('Input.dispatchTouchEvent', { type:'touchStart', touchPoints:[flour,water] });
        await client.send('Input.dispatchTouchEvent', { type:'touchEnd', touchPoints:[] });
        await expect(page.locator(cell(1))).toHaveAttribute('aria-pressed','true');
        await tap(page,cell(1));
        for (const rotate of [false,true]) {
            await client.send('Input.dispatchTouchEvent', { type:'touchStart', touchPoints:[flour] });
            await client.send('Input.dispatchTouchEvent', { type:'touchMove', touchPoints:[{ ...water, id:1 }] });
            await expect(page.locator('.dragging')).toHaveCount(1);
            await expect(page.locator(cell(17))).toHaveClass(/ch-over/);
            if (rotate) {
                await page.setViewportSize({ width:844, height:390 });
                await expect(page.locator('.dragging')).toHaveCount(0);
            }
            await client.send('Input.dispatchTouchEvent', { type:rotate ? 'touchEnd' : 'touchCancel', touchPoints:[] });
            await expect(page.locator('.dragging')).toHaveCount(0);
            expect((await probe(page)).state).toEqual(before);
        }
    } finally { await client.detach(); }
});

test('E15 a legacy book alone starts a fresh board with all its recipes intact', async ({ page }) => {
    await open(page,['pate']);
    const { state } = await probe(page);
    expect(state).toEqual(start(['pate'],state.seed));
    await page.locator('[data-book]').tap();
    await expect(page.locator('[data-dish][disabled]')).toHaveCount(43);
    const silhouettes = page.locator('[data-dish]:disabled img');
    await expect(silhouettes).toHaveCount(43);
    expect(await silhouettes.evaluateAll(drawings => drawings.every(el => {
        const { filter, opacity } = getComputedStyle(el);
        return filter === 'brightness(0)' && Number(opacity) > 0 && Number(opacity) < .5;
    }))).toBe(true);
    await expect(page.locator('[data-dish="pate"] img')).toHaveCSS('filter', 'none');
    await page.locator('[data-dish="pate"]').tap();
    expect((await media(page)).speech.at(-1)).toBe('pâte');
    for (const id of ['farine', 'eau']) await expect(page.locator(`[data-part="${id}"]`)).toBeVisible();
    await page.locator('#back').tap();
    await expect(page.locator('[data-pot]')).toBeVisible();
});

test('E16 all paintings decode offline after installation before the first game', async ({ page, context }) => {
    await page.goto('/');
    await page.evaluate(async () => {
        await navigator.serviceWorker.ready;
        if (!navigator.serviceWorker.controller) await new Promise<void>(resolve => navigator.serviceWorker.addEventListener('controllerchange', () => resolve(), { once:true }));
    });
    await context.setOffline(true);
    try {
        await page.reload();
        await tap(page,card);
        const count = await page.evaluate(async () => {
            const urls = new Set<string>();
            for (const key of await caches.keys()) for (const req of await (await caches.open(key)).keys()) {
                if (/\/assets\/chaudron-.*\.webp/.test(req.url)) urls.add(req.url.split('?')[0]!);
            }
            await Promise.all([...urls].map(async url => {
                const img = new Image();
                img.src = url;
                await img.decode();
            }));
            return urls.size;
        });
        expect(count).toBe(83);
        for (const target of [pantry,'[data-restaurant]','#back','[data-book]']) {
            await tap(page,target);
            await page.locator('.chaudron img').evaluateAll(async images => {
                await Promise.all(images.map(img => (img as HTMLImageElement).decode()));
            });
        }
    } finally { await context.setOffline(false); }
});

test('two open kitchens share one payment and parental erasure reaches the other tab', async ({ page, context }) => {
    await open(page);
    await mix(page,8,9);
    const other = await context.newPage();
    try {
        await other.goto('/');
        await tap(other,card);
        await Promise.all([tap(page,order()),tap(other,order())]);
        for (const tab of [page,other]) {
            await expect.poll(async () => (await probe(tab)).state.coins).toBe(1);
            expect((await probe(tab)).state.served).toBe(1);
        }
        await tap(page,'#back');
        await tap(page,'#parents'); await passGate(page);
        await tap(page,'#erase'); await tap(page,'#yes');
        await expect.poll(async () => (await probe(other)).state).toMatchObject({
            coins:0, served:0, found:[], cells:start([],1).cells,
        });
    } finally { await other.close(); }
});
