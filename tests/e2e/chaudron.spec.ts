import type { Page } from '@playwright/test';
import { dishes, reactions, recipes, type State } from '../../src/engines/chaudron';
import { clearSpeech, expect, media, passGate, prepare, test } from './helpers';

test.use({ hasTouch: true });
const shortPhones = [[480, 320], [568, 320], [667, 375], [844, 390]] as const;
const card = '[data-game="chaudron"]';
const item = (id: string) => `[data-item="${id}"]`;
const probe = (page: Page) => page.evaluate(() => (window as unknown as {
    __kid: { state(): { chaudron: { state: State; busy: boolean } } }
}).__kid.state().chaudron);
const ready = async (page: Page) => expect.poll(async () => (await probe(page)).busy).toBe(false);
async function open(page: Page, found: string[] = [], en = false) {
    await prepare(page, 1, { sound: false });
    await page.locator('#back').click();
    await page.evaluate(({ found, en }) => {
        localStorage.setItem('opencadkid.chaudron.v1', JSON.stringify({ found }));
        if (en) localStorage.setItem('opencadkid.v1', JSON.stringify({ version: 1, locale: 'en', voice: true, sound: false, records: {} }));
    }, { found, en });
    if (en) await page.reload();
    await clearSpeech(page);
    await page.locator(card).tap();
}
async function mix(page: Page, a: string, b: string) {
    await page.locator(item(a)).tap();
    await page.locator(item(b)).tap();
}
async function centre(page: Page, selector: string) {
    const box = (await page.locator(selector).boundingBox())!;
    return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}
// Chromium sends captured pointer events and the compatibility click as on the phone.
async function drag(page: Page, id: string, target = '[data-pot]') {
    const from = await centre(page, item(id)), to = await centre(page, target);
    const client = await page.context().newCDPSession(page);
    try {
        await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [from] });
        for (let i = 1; i <= 5; i++) await client.send('Input.dispatchTouchEvent', { type: 'touchMove',
            touchPoints: [{ x: from.x + (to.x - from.x) * i / 5, y: from.y + (to.y - from.y) * i / 5 }] });
        await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    } finally { await client.detach(); }
}

test('flour and water make dough for the shelf and the book', async ({ page }) => {
    await open(page);
    expect((await media(page)).speech.join(' ')).toContain('deux ingrédients');
    await mix(page, 'farine', 'eau');
    await expect(page.locator('[data-result="pate"]')).toBeVisible();
    expect((await media(page)).speech.slice(-3)).toEqual(['farine', 'eau', 'pâte']);
    await expect(page.locator('[data-book]')).toHaveText('1 / 44');
    await expect(page.locator('[data-item="pate"][data-arrived]')).toBeVisible();
    await page.locator('[data-result]').tap();
    await ready(page);
});

test('both ingredients can be dragged with a finger', async ({ page }) => {
    await open(page);
    await drag(page, 'farine');
    expect((await probe(page)).state.pot).toEqual(['farine']);
    await drag(page, 'eau');
    await expect(page.locator('[data-result="pate"]')).toBeVisible();
});

test('dropping outside returns the ingredient and a tap takes it back from the pot', async ({ page }) => {
    await open(page);
    await drag(page, 'lait', '[data-book]');
    expect((await probe(page)).state.pot).toEqual([]);
    await expect(page.locator('.dragging')).toHaveCount(0);
    await page.locator(item('lait')).tap();
    await page.locator('[data-take]').tap();
    expect((await probe(page)).state.pot).toEqual([]);
});

test('two eggs produce all six animations and leave the shelf alone', async ({ page }) => {
    await open(page);
    const seen = new Set<string>(), animations = new Set<string>();
    for (const _ of reactions) {
        await mix(page, 'oeuf', 'oeuf');
        const reaction = page.locator('[data-reaction]');
        await expect(reaction).toBeVisible();
        seen.add((await reaction.getAttribute('data-reaction'))!);
        animations.add(await reaction.evaluate(el => el.getAnimations({ subtree: true })
            .filter(a => a instanceof CSSAnimation).map(a => a.animationName).sort().join(',')));
        await ready(page);
        await expect(page.locator('[data-item]')).toHaveCount(8);
        expect((await probe(page)).state.pot).toEqual([]);
    }
    expect(seen).toEqual(new Set(reactions));
    expect(animations.size).toBe(reactions.length);
});

test('another dream and the glowing ingredients after three surprises', async ({ page }) => {
    await open(page);
    const first = (await probe(page)).state.dream;
    await page.locator('[data-dream]').tap();
    const dream = (await probe(page)).state.dream;
    expect(dream).not.toBe(first);
    for (let i = 0; i < 3; i++) { await mix(page, 'oeuf', 'oeuf'); await ready(page); }
    const { a, b } = recipes.find(r => r.dish === dream)!;
    for (const id of [a, b]) await expect(page.locator(item(id))).toHaveAttribute('data-shine', '');
    await mix(page, a, b);
    await expect(page.locator(`[data-result="${dream}"]`)).toBeVisible();
    await expect(page.locator('[data-shine]')).toHaveCount(0);
});

test('a burst of taps during the celebration cannot mix again', async ({ page }) => {
    await open(page);
    await mix(page, 'farine', 'eau');
    const { x, y } = await centre(page, item('tomate'));
    for (let i = 0; i < 5; i++) await page.touchscreen.tap(x, y);
    await ready(page);
    expect((await probe(page)).state).toMatchObject({ found: ['pate'], pot: [], misses: 0 });
});

test('a second finger cannot add an ingredient while the first is held', async ({ page }) => {
    await open(page);
    const flour = { ...await centre(page, item('farine')), id: 1 };
    const water = { ...await centre(page, item('eau')), id: 2 };
    const client = await page.context().newCDPSession(page);
    try {
        await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [flour] });
        await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [flour, water] });
        await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    } finally { await client.detach(); }
    expect((await probe(page)).state).toMatchObject({ pot: ['farine'], found: [], misses: 0 });
    await page.locator(item('eau')).tap();
    await expect(page.locator('[data-result="pate"]')).toBeVisible();
});

test('a reload during the reveal already finds the new dish', async ({ page }) => {
    await open(page);
    await mix(page, 'farine', 'eau');
    expect((await probe(page)).busy).toBe(true);
    await page.reload();
    await page.locator(card).tap();
    await page.locator('[data-book]').tap();
    await expect(page.locator('[data-dish="pate"]')).toBeEnabled();
});

test('the book shows silhouettes and reads a known dish with its pair', async ({ page }) => {
    await open(page, ['pate']);
    await page.locator('[data-book]').tap();
    await expect(page.locator('[data-dish][disabled]')).toHaveCount(43);
    const silhouettes = page.locator('[data-dish]:disabled svg');
    await expect(silhouettes).toHaveCount(43);
    expect(await silhouettes.evaluateAll(drawings => drawings.every(el => {
        const { filter, opacity } = getComputedStyle(el);
        return filter === 'brightness(0)' && Number(opacity) > 0 && Number(opacity) < .5;
    }))).toBe(true);
    await expect(page.locator('[data-dish="pate"] svg')).toHaveCSS('filter', 'none');
    await page.locator('[data-dish="pate"]').tap();
    expect((await media(page)).speech.at(-1)).toBe('pâte');
    for (const id of ['farine', 'eau']) await expect(page.locator(`[data-part="${id}"]`)).toBeVisible();
    await page.locator('#back').tap();
    await expect(page.locator('[data-pot]')).toBeVisible();
});

test('all nineteen targets fit without scrolling or overlap even with wide type', async ({ page }) => {
    await open(page, dishes.slice(0, -1));
    await page.addStyleTag({ content: '*{font-family:"DejaVu Sans",Verdana,sans-serif !important}' });
    await expect(page.locator('[data-item]')).toHaveCount(19);
    for (const [width, height] of [[320, 568], [360, 740], [390, 844], [1280, 800], ...shortPhones] as const) {
        await page.setViewportSize({ width, height });
        await expect.poll(() => page.evaluate(() => {
            const problems: string[] = [], doc = document.documentElement;
            if (doc.scrollHeight > innerHeight || doc.scrollWidth > innerWidth) problems.push('scroll');
            const targets = [...document.querySelectorAll('.chaudron button, [data-pot]')];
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

test('all five friends celebrate the last dish and play continues', async ({ page }) => {
    await open(page, dishes.slice(0, -1));
    await mix(page, 'banane', 'sauce-tomate');
    await expect(page.locator('[data-friends] > svg')).toHaveCount(5);
    await ready(page);
    await mix(page, 'farine', 'eau');
    await expect(page.locator('[data-result="pate"]')).toBeVisible();
});

test('the home card counts dishes and parents can clear the book', async ({ page }) => {
    await open(page, dishes.slice(0, 7));
    await page.locator('#back').tap();
    await expect(page.locator(card)).toContainText('7 / 44');
    await expect(page.locator(card + ' .small-stars')).toHaveCount(0);
    await page.locator('#parents').tap(); await passGate(page);
    await page.locator('#erase').tap(); await page.locator('#yes').tap();
    expect(await page.evaluate(() => localStorage.getItem('opencadkid.chaudron.v1'))).toBe('{"found":[]}');
    await page.locator('#close').tap();
    await expect(page.locator(card)).toContainText('0 / 44');
});

test('English keyboard play with reduced motion still reveals the dish', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await open(page, [], true);
    await page.getByRole('button', { name: 'flour', exact: true }).press('Enter');
    await page.getByRole('button', { name: 'water', exact: true }).press('Space');
    await expect(page.locator('[data-result]')).toHaveText('dough');
    expect((await media(page)).speech.slice(-3)).toEqual(['flour', 'water', 'dough']);
    expect(await page.locator('.chaudron').evaluate(el => el.getAnimations({ subtree: true }).length)).toBe(0);
    await ready(page);
    await page.locator('[data-book]').tap();
    await expect(page.locator('[data-dish="pate"]')).toHaveAccessibleName('dough');
    expect(await page.locator('.chaudron').innerHTML()).not.toMatch(/pâte|Recettes|chaudron de Boubou|Retour/);
});
