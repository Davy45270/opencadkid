import type { CDPSession, Page } from '@playwright/test';
import { dictionary, generate, type Grid, type Placement, type State } from '../../src/engines/motsmeles';
import { test, expect, touchFrame } from './helpers';

const card = (page: Page) => page.locator('[data-game="motsmeles"]');
const levelButton = (page: Page, level: number) => page.locator(`[data-motsmeles-level="${level}"]`);
const cells = (page: Page) => page.locator('[data-motsmeles-cell]');
const marked = (page: Page, attribute: 'found' | 'selected') => page.locator(`[data-motsmeles-cell][data-${attribute}]`);
const round = (page: Page): Promise<{ state: State; grid: Grid }> =>
    page.evaluate(() => (window as unknown as { __kid: { state: () => { motsmeles: { state: State; grid: Grid } } } }).__kid.state().motsmeles);

async function openLevel(page: Page, level = 1, seed?: number): Promise<void> {
    if (seed !== undefined) {
        await page.addInitScript(seed => {
            const original = crypto.getRandomValues.bind(crypto);
            crypto.getRandomValues = array => {
                if (array instanceof Uint32Array && array.length === 1) { array[0] = seed; return array; }
                return original(array);
            };
        }, seed);
    }
    await page.addInitScript(() => {
        localStorage.setItem('opencadkid.v1', JSON.stringify({ version: 1, locale: 'fr', voice: false, sound: false }));
        localStorage.setItem('opencadkid-son-2026-11-17', '1');
    });
    await page.goto('/');
    await card(page).click();
    await levelButton(page, level).click();
    await expect(cells(page).first()).toBeVisible();
}

function wordCells(grid: Grid, word: Placement): number[] {
    const from = word.row * grid.size + word.col;
    const step = word.dir === 'E' ? 1 : grid.size;
    return Array.from(word.word, (_, i) => from + i * step);
}

async function point(page: Page, index: number): Promise<{ x: number; y: number }> {
    const box = (await cells(page).nth(index).boundingBox())!;
    return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}
type ScreenPoint = { x: number; y: number };
async function touch(cdp: CDPSession, page: Page, type: 'touchStart' | 'touchMove' | 'touchEnd' | 'touchCancel', target?: number | ScreenPoint): Promise<void> {
    const location = typeof target === 'number' ? await point(page, target) : target;
    await cdp.send('Input.dispatchTouchEvent', { type, touchPoints: location ? [location] : [] });
    await touchFrame(page);
}
async function expectFound(page: Page, word: Placement, path: number[]): Promise<void> {
    await expect(marked(page, 'found')).toHaveCount(path.length);
    for (const index of path) await expect(cells(page).nth(index)).toHaveAttribute('data-found', '');
    const found = page.locator(`[data-motsmeles-word="${word.word}"][data-found]`);
    await expect(found.getByText('✓')).toBeVisible();
}

test('Word mystery opens a four by four grid with its owl', async ({ page }) => {
    await page.goto('/');
    await expect(card(page).getByText('Mystère des mots', { exact: true })).toBeVisible();
    await card(page).click();
    await levelButton(page, 1).click();
    await expect(cells(page)).toHaveCount(16);
    await expect(page.getByRole('heading', { name: 'Découverte' })).toBeVisible();
    await expect(page.getByRole('img', { name: 'La chouette' })).toBeVisible();
    expect(await page.getByRole('img', { name: 'La chouette' }).evaluate((img: HTMLImageElement) => img.decode().then(() => img.naturalWidth))).toBeGreaterThan(0);
});

test('a finger drag finds the word and checks its card', async ({ page, context }, info) => {
    test.skip(info.project.name !== 'mobile', 'Real mobile touch input only.');
    await openLevel(page);
    const { grid } = await round(page);
    const word = grid.placements[0]!, path = wordCells(grid, word);
    const cdp = await context.newCDPSession(page);
    await touch(cdp, page, 'touchStart', path[0]);
    for (const cell of path.slice(1)) await touch(cdp, page, 'touchMove', cell);
    await expect(marked(page, 'selected')).toHaveCount(path.length);
    await touch(cdp, page, 'touchEnd');
    await expectFound(page, word, path);
    await cdp.detach();
});

test('an L-shaped finger drag finds no word', async ({ page, context }, info) => {
    test.skip(info.project.name !== 'mobile', 'Real mobile touch input only.');
    await openLevel(page);
    const { grid } = await round(page);
    const word = grid.placements[0]!, path = wordCells(grid, word);
    const start = path[0]!, end = path.at(-1)!;
    const from = await point(page, start), to = await point(page, end);
    const box = (await page.locator('.motsmeles-grid').boundingBox())!;
    const offset = (word.row < grid.size / 2 ? 1 : -1) * 1.3 * box.height / grid.size;
    const cdp = await context.newCDPSession(page);
    await touch(cdp, page, 'touchStart', start);
    await touch(cdp, page, 'touchMove', { x: from.x, y: from.y + offset });
    await touch(cdp, page, 'touchMove', { x: to.x, y: to.y + offset });
    await touch(cdp, page, 'touchEnd');
    await expect(marked(page, 'found')).toHaveCount(0);
    // Returning to the real last letter still cannot make a bent trace valid.
    await touch(cdp, page, 'touchStart', start);
    await touch(cdp, page, 'touchMove', { x: from.x, y: from.y + offset });
    await touch(cdp, page, 'touchMove', { x: to.x, y: to.y + offset });
    await touch(cdp, page, 'touchMove', end);
    await touch(cdp, page, 'touchEnd');
    expect((await round(page)).state.found).toEqual([]);
    await expect(marked(page, 'found')).toHaveCount(0);
    await expect(marked(page, 'selected')).toHaveCount(0);
    await cdp.detach();
});

for (const drift of [0.9, 1.3]) {
    test(`a finger drag drifts ${drift} cells from a level three word`, async ({ page, context }, info) => {
        test.skip(info.project.name !== 'mobile', 'Real mobile touch input only.');
        const seed = seedWith(3, grid => grid.placements.some(word => word.dir === 'E'));
        await openLevel(page, 3, seed);
        const before = await round(page);
        const word = before.grid.placements.find(word => word.dir === 'E')!;
        const path = wordCells(before.grid, word);
        const start = await point(page, path[0]!), end = await point(page, path.at(-1)!);
        const box = (await page.locator('.motsmeles-grid').boundingBox())!;
        const offset = (word.row < before.grid.size / 2 ? 1 : -1) * drift * box.height / before.grid.size;
        const cdp = await context.newCDPSession(page);
        await touch(cdp, page, 'touchStart', start);
        for (const fraction of [0.25, 0.5, 0.75]) {
            await touch(cdp, page, 'touchMove', { x: start.x + (end.x - start.x) * fraction, y: start.y + offset });
        }
        await touch(cdp, page, 'touchMove', end);
        await expect(marked(page, 'selected')).toHaveCount(drift < 1 ? path.length : 0);
        await touch(cdp, page, 'touchEnd');
        if (drift < 1) {
            await expectFound(page, word, path);
        } else {
            expect((await round(page)).state).toEqual(before.state);
            await expect(page.locator('[data-motsmeles-word][data-found]')).toHaveCount(0);
            await expect(marked(page, 'found')).toHaveCount(0);
        }
        await cdp.detach();
    });
}

function seedWith(level: number, condition: (grid: Grid) => boolean): number {
    for (let seed = 0; seed < 100; seed++) if (condition(generate(level, seed))) return seed;
    throw new Error(`No matching grid for level ${level}`);
}

test('the hint highlights the first cell and card of an unfound word', async ({ page }, info) => {
    test.skip(info.project.name !== 'mobile', 'Real mobile touch input only.');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await openLevel(page, 2);
    const { grid } = await round(page);
    const path = wordCells(grid, grid.placements[0]!);
    await cells(page).nth(path[0]!).tap();
    await cells(page).nth(path.at(-1)!).tap();
    const before = await round(page);
    expect(before.state.found).toEqual([grid.placements[0]!.word]);
    const word = grid.placements[1]!;
    const button = page.getByRole('button', { name: 'Indice' });
    const bounds = (await button.boundingBox())!;
    expect(Math.min(bounds.width, bounds.height)).toBeGreaterThanOrEqual(44);
    await button.tap();
    const markedCell = page.locator('[data-motsmeles-cell][data-hint]');
    const markedCard = page.locator('[data-motsmeles-word][data-hint]');
    await expect(markedCell).toHaveAttribute('data-motsmeles-cell', String(word.row * before.grid.size + word.col));
    await expect(markedCell).toHaveText(Array.from(word.word)[0]!);
    await expect(markedCell).toHaveCSS('animation-name', 'none');
    await expect(markedCard).toHaveAttribute('data-motsmeles-word', word.word);
    expect((await round(page)).state).toEqual(before.state);
    await expect(markedCell).toHaveCount(0);
    await expect(markedCard).toHaveCount(0);
});

test('a level two card loads its illustration when the word has one', async ({ page }, info) => {
    test.skip(info.project.name !== 'mobile', 'Use the mobile viewport project.');
    const illustrated = new Set(dictionary.filter(entry => entry.image !== null).map(entry => entry.word));
    const seed = seedWith(2, grid => grid.placements.some(p => illustrated.has(p.word)) && grid.placements.some(p => !illustrated.has(p.word)));
    await openLevel(page, 2, seed);
    const { grid } = await round(page);
    const withPicture = grid.placements.find(p => illustrated.has(p.word))!;
    const withoutPicture = grid.placements.find(p => !illustrated.has(p.word))!;
    const image = page.locator(`[data-motsmeles-word="${withPicture.word}"] img`);
    await expect(image).toHaveAttribute('alt', '');
    expect(await image.evaluate(async (img: HTMLImageElement) => { await img.decode(); return img.naturalWidth; })).toBeGreaterThan(0);
    await expect(page.locator(`[data-motsmeles-word="${withoutPicture.word}"] img`)).toHaveCount(0);
});

test('the instruction names the directions for the selected level', async ({ page }, info) => {
    test.skip(info.project.name !== 'mobile', 'Real mobile touch input only.');
    await openLevel(page);
    await expect(page.getByRole('status')).toContainText('de gauche à droite');
    await page.getByRole('button', { name: 'Retour' }).tap();
    await levelButton(page, 2).tap();
    await expect(page.getByRole('status')).toContainText('vers la droite ou vers le bas');
    await expect(page.getByRole('status')).not.toContainText('gauche à droite');
});

// These seeds exercise the longest words and full card lists.
const readingCases = [
    { level: 4, seed: 16, target: 'COURONNE' },
    { level: 6, seed: 3, target: 'DIPLODOCUS' },
    { level: 7, seed: 354, target: 'DIPLODOCUS' },
] as const;

for (const [width, height] of [[360, 740], [390, 844], [844, 390], [1280, 800]] as const) {
    for (const { level, seed, target } of readingCases) {
        if (level === 6 && width !== 844) continue;
        const desktop = width === 1280;
        test(`level ${level} shows every word in full at ${width} × ${height}`, async ({ page }, info) => {
            test.skip(info.project.name !== (desktop ? 'desktop' : 'mobile'), 'Use the matching viewport project.');
            await page.setViewportSize({ width, height });
            await openLevel(page, level, seed);

            const { size, placements } = generate(level, seed);
            const words = placements.map(({ word }) => word);
            expect(words).toContain(target);
            await expect(cells(page)).toHaveCount(size ** 2);
            const cards = page.locator('[data-motsmeles-word]');
            await expect(cards.locator('strong')).toHaveText(words);
            if (level === 7 && width === 360) {
                await expect(cards).toHaveCount(15);
                // DIPLODOCUS has no illustration in the dictionary. Give it the
                // same image footprint as COURONNE to exercise the tightest layout.
                await cards.filter({ hasText: 'DIPLODOCUS' }).evaluate(card => {
                    const picture = document.querySelector('[data-motsmeles-word="COURONNE"] img')!;
                    card.prepend(picture.cloneNode());
                });
            }

            const layout = await page.locator('.motsmeles-play').evaluate(play => {
                const grid = play.querySelector('.motsmeles-grid')!.getBoundingClientRect();
                const panel = play.querySelector('.motsmeles-words')!.getBoundingClientRect();
                const hint = play.querySelector('.motsmeles-hint')!.getBoundingClientRect();
                const instruction = play.querySelector('#motsmeles-message')!;
                return {
                    scrolls: [document.documentElement, play.parentElement!].some(el =>
                        el.scrollHeight > el.clientHeight || el.scrollWidth > el.clientWidth),
                    // Cards may sit in a strip that scrolls sideways (decided 28/11): their reach is tested on its own.
                    visible: [...play.querySelectorAll('.motsmeles-cell, .motsmeles-bubble')].every(el => {
                        const { left, top, right, bottom, width, height } = el.getBoundingClientRect();
                        return left >= 0 && top >= 0 && right <= innerWidth && bottom <= innerHeight && width > 0 && height > 0;
                    }),
                    gridWidth: grid.width,
                    panelGap: panel.left - grid.right,
                    sideGaps: [grid.left, innerWidth - panel.right],
                    hintWidth: hint.width,
                    hintHeight: hint.height,
                    instructionSize: parseFloat(getComputedStyle(instruction).fontSize),
                    labels: [...play.querySelectorAll('.motsmeles-word strong')].map(label => {
                        const { height, left, right, top, bottom } = label.getBoundingClientRect();
                        const card = label.parentElement!;
                        const bounds = card.getBoundingClientRect();
                        const picture = card.querySelector('img')?.getBoundingClientRect();
                        const { lineHeight, fontSize } = getComputedStyle(label);
                        return {
                            word: label.textContent,
                            height,
                            contained: left >= bounds.left && right <= bounds.right && top >= bounds.top && bottom <= bounds.bottom,
                            pictureAbove: !picture || picture.bottom <= top,
                            lineHeight: parseFloat(lineHeight),
                            fontSize: parseFloat(fontSize),
                            scrollWidth: label.scrollWidth,
                            clientWidth: label.clientWidth,
                        };
                    }),
                };
            });

            expect(layout.scrolls).toBe(false);
            expect(layout.visible).toBe(true);
            if (level === 7 && width === 360) expect(layout.gridWidth).toBeGreaterThanOrEqual(width * 0.94);
            for (const label of layout.labels) {
                expect(label.contained, label.word).toBe(true);
                expect(label.pictureAbove, label.word).toBe(true);
                expect(label.height, label.word).toBeLessThanOrEqual(1.3 * label.lineHeight);
                expect(label.scrollWidth, label.word).toBeLessThanOrEqual(label.clientWidth);
                expect(label.fontSize, label.word).toBeGreaterThanOrEqual(desktop ? 18 : 15);
            }
            if (desktop) {
                expect(layout.hintWidth).toBeGreaterThanOrEqual(44);
                expect(layout.hintHeight).toBeGreaterThanOrEqual(44);
                expect(layout.instructionSize).toBeGreaterThanOrEqual(16);
                for (const gap of [layout.panelGap, ...layout.sideGaps]) {
                    expect(gap).toBeGreaterThanOrEqual(0);
                    expect(gap).toBeLessThanOrEqual(24);
                }
            }
        });
    }
}

test('touch cancellation clears the active selection', async ({ page, context }, info) => {
    test.skip(info.project.name !== 'mobile', 'Real mobile touch input only.');
    await openLevel(page);
    const { grid } = await round(page);
    const path = wordCells(grid, grid.placements[0]!);
    const cdp = await context.newCDPSession(page);
    await touch(cdp, page, 'touchStart', path[0]);
    await touch(cdp, page, 'touchMove', path[1]);
    await expect(marked(page, 'selected')).toHaveCount(2);
    await touch(cdp, page, 'touchCancel');
    await expect(marked(page, 'selected')).toHaveCount(0);
    await expect(marked(page, 'found')).toHaveCount(0);
    expect((await round(page)).state.found).toEqual([]);
    await cdp.detach();
});

test('two taps select the first and last letters', async ({ page }, info) => {
    test.skip(info.project.name !== 'mobile', 'Real mobile touch input only.');
    await openLevel(page);
    const { grid } = await round(page);
    const word = grid.placements[0]!, path = wordCells(grid, word);
    await cells(page).nth(path[0]!).tap();
    await expect(marked(page, 'selected')).toHaveCount(1);
    await cells(page).nth(path.at(-1)!).tap();
    await expectFound(page, word, path);
});

test('completing the grid keeps the level record after reload', async ({ page }) => {
    await openLevel(page);
    const { grid } = await round(page);
    for (const word of grid.placements) {
        const path = wordCells(grid, word);
        await cells(page).nth(path[0]!).focus();
        await page.keyboard.press('Enter');
        for (const _ of path.slice(1)) await page.keyboard.press('ArrowRight');
        await expect(cells(page).nth(path.at(-1)!)).toBeFocused();
        await page.keyboard.press('Space');
    }
    await expect(page.getByRole('status')).toHaveText('Bravo !');
    await expect(page.getByRole('button', { name: 'Rejouer' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Niveau suivant' })).toBeVisible();
    await page.reload();
    await card(page).click();
    await expect(levelButton(page, 1).getByLabel('Terminé')).toBeVisible();
    expect(await page.evaluate(() => localStorage.getItem('opencadkid.motsmeles.v1'))).toBe('{"1":1}');
});

async function paintedOwlRect(img: HTMLImageElement) {
    await img.decode();
    const box = img.getBoundingClientRect();
    const { objectFit, objectPosition } = getComputedStyle(img);
    if (objectFit !== 'contain') throw new Error(`Unexpected owl object-fit: ${objectFit}`);
    const scale = Math.min(box.width / img.naturalWidth, box.height / img.naturalHeight);
    const width = img.naturalWidth * scale;
    const height = img.naturalHeight * scale;
    const [horizontal, vertical] = objectPosition.split(' ');
    function offset(position: string | undefined, space: number): number {
        if (position === 'left' || position === 'top') return 0;
        if (position === 'right' || position === 'bottom') return space;
        if (position === 'center') return space / 2;
        if (position?.endsWith('%')) return space * parseFloat(position) / 100;
        if (position?.endsWith('px')) return parseFloat(position);
        throw new Error(`Unexpected owl object-position: ${objectPosition}`);
    }

    const imageLeft = box.left + offset(horizontal, box.width - width);
    const imageTop = box.top + offset(vertical, box.height - height);
    const frame = img.closest('.motsmeles-owl-frame');
    const clip = frame && getComputedStyle(frame).overflow === 'hidden' ? frame.getBoundingClientRect() : box;
    // The first 45 of the WebP's 256 rows are fully transparent.
    const top = Math.max(clip.top, imageTop + height * 45 / 256);
    const bottom = Math.min(clip.bottom, imageTop + height);
    return { left: Math.max(clip.left, imageLeft), right: Math.min(clip.right, imageLeft + width), top, bottom, height: bottom - top };
}

// Since word pictures dominate their cards (decided 28/11), the owl gives them room: it stays a painted owl, not a
// thumbnail, at 80 px at least on the smaller phones.
for (const [width, height, minOwlHeight] of [[390, 844, 110], [360, 740, 80], [405, 720, 80]] as const) {
    for (const level of [1, 3]) {
        test(`portrait level ${level} fills ${width} × ${height} with a painted owl and compact cards`, async ({ page }, info) => {
            test.skip(info.project.name !== 'mobile', 'Use the mobile viewport project.');
            await page.setViewportSize({ width, height });
            await openLevel(page, level);

            const owl = await page.locator('.motsmeles-play .motsmeles-owl').evaluate(paintedOwlRect);
            expect(owl.height).toBeGreaterThanOrEqual(minOwlHeight);
            expect(owl.left).toBeGreaterThanOrEqual(0);
            expect(owl.right).toBeLessThanOrEqual(width);

            const layout = await page.locator('.motsmeles-play').evaluate(play => {
                const rect = (selector: string) => play.querySelector(selector)!.getBoundingClientRect().toJSON() as DOMRect;
                const message = play.querySelector('#motsmeles-message')!;
                const lineHeight = parseFloat(getComputedStyle(message).lineHeight);
                const cards = [...play.querySelectorAll('.motsmeles-word')].map(word => {
                    const { top, bottom, height } = word.getBoundingClientRect();
                    return { top, bottom, height, pictured: word.querySelector('img') !== null, fontSize: parseFloat(getComputedStyle(word.querySelector('strong')!).fontSize) };
                });
                return {
                    header: rect('.motsmeles-header'),
                    guide: rect('.motsmeles-guide'),
                    bubble: rect('.motsmeles-bubble'),
                    grid: rect('.motsmeles-grid'),
                    lines: Math.round(message.getBoundingClientRect().height / lineHeight),
                    cards,
                    scrolls: [document.documentElement, play.parentElement!].some(el =>
                        el.scrollHeight > el.clientHeight || el.scrollWidth > el.clientWidth),
                };
            });

            expect(layout.scrolls).toBe(false);
            expect(layout.bubble.width / layout.guide.width).toBeGreaterThanOrEqual(.55);
            expect(layout.lines).toBeLessThanOrEqual(4);
            expect(layout.grid.width / width).toBeGreaterThanOrEqual(.94);
            expect(layout.cards.length).toBeGreaterThan(0);
            for (const card of layout.cards) {
                expect(card.top).toBeGreaterThanOrEqual(layout.grid.bottom);
                expect(card.height).toBeLessThanOrEqual(card.pictured ? 112 : 64); // a 48 px picture and its word, or the word alone
                expect(card.fontSize).toBeGreaterThanOrEqual(24);
            }

            const guideTop = Math.min(owl.top, layout.bubble.top);
            const guideBottom = Math.max(owl.bottom, layout.bubble.bottom);
            expect(guideTop).toBeGreaterThanOrEqual(layout.header.bottom);
            expect(guideBottom).toBeLessThanOrEqual(layout.grid.top);
            const blocks = [owl, layout.bubble, layout.grid, ...layout.cards].sort((a, b) => a.top - b.top);
            let paintedBottom = layout.header.bottom;
            for (const block of blocks) {
                expect(block.top - paintedBottom).toBeLessThanOrEqual(16);
                paintedBottom = Math.max(paintedBottom, block.bottom);
            }
            expect(height - paintedBottom).toBeGreaterThanOrEqual(0);
            expect(height - paintedBottom).toBeLessThanOrEqual(16);
        });
    }
}

for (const [width, height] of [[390, 844], [360, 740], [405, 720], [1280, 800]] as const) {
    test(`the first three word search levels fit at ${width} × ${height}`, async ({ page }, info) => {
        test.skip(info.project.name !== (width > height ? 'desktop' : 'mobile'), 'Use the matching viewport project.');
        await page.setViewportSize({ width, height });
        await openLevel(page);
        for (const level of [1, 2, 3]) {
            if (level > 1) {
                await page.getByRole('button', { name: 'Retour' }).click();
                await levelButton(page, level).click();
            }
            const layout = await page.locator('.motsmeles-play').evaluate(play => {
                const header = play.querySelector('.motsmeles-header')!.getBoundingClientRect();
                const words = play.querySelector('.motsmeles-words')!.getBoundingClientRect();
                const targets = [...play.querySelectorAll('.motsmeles-cell, .motsmeles-word, .motsmeles-bubble')];
                return {
                    usefulArea: header.width * (words.bottom - header.top) / (innerWidth * innerHeight),
                    fits: document.documentElement.scrollHeight <= innerHeight && document.documentElement.scrollWidth <= innerWidth &&
                        targets.every(el => {
                            const b = el.getBoundingClientRect();
                            return b.left >= 0 && b.top >= 0 && b.right <= innerWidth && b.bottom <= innerHeight;
                        }),
                    largeCells: targets.filter(el => el.matches('.motsmeles-cell')).every(el => {
                        const { width, height } = el.getBoundingClientRect();
                        return width >= 44 && height >= 44;
                    }),
                };
            });
            expect(layout.usefulArea).toBeGreaterThanOrEqual(.95);
            expect(layout.fits).toBe(true);
            expect(layout.largeCells).toBe(true);
        }
    });
}

for (const [width, height] of [[390, 844], [360, 740], [405, 720], [844, 390], [1280, 800]] as const) {
    test(`the word search level picker fills ${width} × ${height} without scrolling`, async ({ page }, info) => {
        test.skip(info.project.name !== (width === 1280 ? 'desktop' : 'mobile'), 'Use the matching viewport project.');
        await page.setViewportSize({ width, height });
        await page.addInitScript(() => {
            localStorage.setItem('opencadkid.v1', JSON.stringify({ version: 1, locale: 'fr', voice: false, sound: false }));
            localStorage.setItem('opencadkid-son-2026-11-17', '1');
            localStorage.setItem('opencadkid.motsmeles.v1', '{"1":1}');
        });
        await page.goto('/');
        await card(page).click();

        const picker = page.locator('.motsmeles-levels');
        const buttons = picker.locator('[data-motsmeles-level]');
        await expect(buttons).toHaveCount(7);
        await expect(levelButton(page, 7).getByText('15 × 15')).toBeVisible();
        await expect(levelButton(page, 1).getByText('4 × 4')).toBeVisible();
        await expect(levelButton(page, 1).getByLabel('Terminé')).toHaveText('★');
        await expect(picker.getByText('Choisis un niveau.')).toBeVisible();

        const layout = await picker.evaluate(async section => {
            const owl = section.querySelector<HTMLImageElement>('.motsmeles-owl')!;
            await owl.decode();
            const boxes = [...section.querySelectorAll('[data-motsmeles-level]')].map(button => {
                const { left, top, bottom, height } = button.getBoundingClientRect();
                const fontSize = parseFloat(getComputedStyle(button.querySelector('strong')!).fontSize);
                return { left, top, bottom, height, fontSize };
            });
            const owlRect = owl.getBoundingClientRect();
            const bubble = section.querySelector('.motsmeles-level-guide p')!.getBoundingClientRect();
            const header = section.querySelector('header')!.getBoundingClientRect();
            const safeBottom = parseFloat(getComputedStyle(section).paddingBottom);
            const owlHeight = Math.min(owlRect.height, owlRect.width * owl.naturalHeight / owl.naturalWidth);
            return {
                boxes, owlHeight,
                viewport: { width: innerWidth, height: innerHeight },
                scrollWidth: document.documentElement.scrollWidth,
                scrollHeight: document.documentElement.scrollHeight,
                portraitGaps: [
                    owlRect.bottom - owlHeight - header.bottom,
                    bubble.top - owlRect.bottom,
                    boxes[0]!.top - bubble.bottom,
                    boxes[2]!.top - boxes[0]!.bottom,
                    boxes[4]!.top - boxes[2]!.bottom,
                    boxes[6]!.top - boxes[4]!.bottom,
                    innerHeight - safeBottom - boxes[6]!.bottom,
                ],
                owlRight: owlRect.right,
            };
        });
        expect(layout.scrollWidth).toBeLessThanOrEqual(layout.viewport.width);
        expect(layout.scrollHeight).toBeLessThanOrEqual(layout.viewport.height);
        for (const { top, bottom, height: cardHeight, fontSize } of layout.boxes) {
            expect(cardHeight).toBeGreaterThanOrEqual(72);
            expect(fontSize).toBeGreaterThanOrEqual(24);
            expect(top).toBeGreaterThanOrEqual(0);
            expect(bottom).toBeLessThanOrEqual(layout.viewport.height);
        }
        if (width < height) {
            for (const gap of layout.portraitGaps) {
                expect(gap).toBeGreaterThanOrEqual(0);
                expect(gap).toBeLessThan(24);
            }
        } else {
            expect(layout.boxes[0]!.left).toBeGreaterThan(layout.owlRight);
        }
        if (width === 390) expect(layout.owlHeight).toBeGreaterThanOrEqual(160);
    });
}

// Written before the fix (red first). In portrait the grid spans the width at every level, and a word's picture
// dominates its card, above the word: a child who cannot read yet finds the word by its picture.
for (const [width, height] of [[360, 740], [390, 844], [405, 720]] as const) {
    for (const level of [1, 2, 3, 4, 5, 6, 7]) {
        test(`level ${level} at ${width} × ${height}: the grid spans at least 95 % of the width, without scrolling`, async ({ page }, info) => {
            test.skip(info.project.name !== 'mobile', 'Use the mobile viewport project.');
            await page.setViewportSize({ width, height });
            await openLevel(page, level);
            const m = await page.evaluate(() => ({
                vw: innerWidth, vh: innerHeight, scrollH: document.documentElement.scrollHeight, scrollW: document.documentElement.scrollWidth,
                grid: document.querySelector('.motsmeles-grid')!.getBoundingClientRect().width,
            }));
            expect(m.grid / m.vw, `grid ${m.grid} px of ${m.vw}`).toBeGreaterThanOrEqual(0.95);
            expect(m.scrollH).toBeLessThanOrEqual(m.vh);
            expect(m.scrollW).toBeLessThanOrEqual(m.vw);
        });
    }
    for (const level of [2, 4, 7]) {
        test(`level ${level} at ${width} × ${height}: each picture is at least 48 px, above its word, twice its height`, async ({ page }, info) => {
            test.skip(info.project.name !== 'mobile', 'Use the mobile viewport project.');
            await page.setViewportSize({ width, height });
            const pictured = new Set(dictionary.filter(entry => entry.image !== null).map(entry => entry.word));
            await openLevel(page, level, seedWith(level, grid => grid.placements.some(p => pictured.has(p.word))));
            const pictures = await page.evaluate(async () => Promise.all([...document.querySelectorAll<HTMLImageElement>('[data-motsmeles-word] img')].map(async img => {
                await img.decode().catch(() => undefined);
                const card = img.closest('[data-motsmeles-word]')!, word = card.querySelector('strong')!.getBoundingClientRect(), box = img.getBoundingClientRect();
                return { word: card.getAttribute('data-motsmeles-word'), width: box.width, height: box.height, bottom: box.bottom, wordTop: word.top, wordHeight: word.height, natural: img.naturalWidth };
            })));
            expect(pictures.length).toBeGreaterThan(0);
            for (const p of pictures) {
                expect(p.natural, `${p.word} loaded`).toBeGreaterThan(0);
                expect(Math.min(p.width, p.height), `${p.word} picture size`).toBeGreaterThanOrEqual(48);
                expect(p.bottom, `${p.word}: picture above the word`).toBeLessThanOrEqual(p.wordTop + 1);
                expect(p.height, `${p.word}: picture dominates the word`).toBeGreaterThanOrEqual(2 * p.wordHeight);
            }
        });
    }
}

test('the hint is about the card the child touched last, then back to the first unfound word', async ({ page }, info) => {
    test.skip(info.project.name !== 'mobile', 'Real mobile touch input only.');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await openLevel(page, 3, seedWith(3, grid => grid.placements.length >= 3));
    const { grid } = await round(page);
    const target = grid.placements.at(-1)!, first = grid.placements[0]!;
    await page.locator(`[data-motsmeles-listen="${target.word}"]`).tap();
    await page.getByRole('button', { name: 'Indice' }).tap();
    const markedCell = page.locator('[data-motsmeles-cell][data-hint]');
    await expect(markedCell).toHaveAttribute('data-motsmeles-cell', String(target.row * grid.size + target.col));
    await expect(page.locator('[data-motsmeles-word][data-hint]')).toHaveAttribute('data-motsmeles-word', target.word);
    // Once that word is found, the hint goes back to the first word not found.
    const path = wordCells(grid, target);
    await cells(page).nth(path[0]!).tap();
    await cells(page).nth(path.at(-1)!).tap();
    expect((await round(page)).state.found).toContain(target.word);
    await page.getByRole('button', { name: 'Indice' }).tap();
    await expect(page.locator('[data-motsmeles-cell][data-hint]')).toHaveAttribute('data-motsmeles-cell', String(first.row * grid.size + first.col));
});

test('all fifteen Champion cards can be reached inside the strip at 360 × 740', async ({ page }, info) => {
    test.skip(info.project.name !== 'mobile', 'Use the mobile viewport project.');
    await page.setViewportSize({ width: 360, height: 740 });
    await openLevel(page, 7, 354);
    const strip = page.locator('.motsmeles-words ul');
    const cards = strip.locator('[data-motsmeles-word]');
    await expect(cards).toHaveCount(15);
    await expect(strip).toHaveCSS('overflow-x', 'auto');
    await expect(strip).toHaveCSS('scroll-snap-type', 'x mandatory');
    await expect(cards.nth(2)).toBeInViewport({ ratio: 0.4 });
    expect(await cards.nth(2).evaluate(card => {
        const { left, width } = card.getBoundingClientRect();
        return (card.parentElement!.getBoundingClientRect().right - left) / width;
    })).toBeCloseTo(0.5, 1);
    for (const card of await cards.all()) {
        // scrollIntoViewIfNeeded leaves a half-visible card where it is: scroll the strip to it explicitly.
        await card.evaluate(element => element.scrollIntoView({ inline: 'start', block: 'nearest' }));
        await expect(card).toBeVisible();
        await expect(card).toBeInViewport({ ratio: 0.99 });
    }
    expect(await strip.evaluate(list => list.scrollLeft)).toBeGreaterThan(0);
    expect(await page.evaluate(() => {
        const app = document.querySelector('#app')!;
        return [scrollX, scrollY, app.scrollLeft, app.scrollTop,
            document.documentElement.scrollWidth - innerWidth, document.documentElement.scrollHeight - innerHeight];
    })).toEqual([0, 0, 0, 0, 0, 0]);
});

test('the Champion magnifier supports dragging and two taps across windows', async ({ page, context }, info) => {
    test.skip(info.project.name !== 'mobile', 'Real mobile touch input only.');
    await page.setViewportSize({ width: 360, height: 740 });
    await openLevel(page, 1, 5);
    const loupe = page.getByRole('button', { name: 'Loupe' });
    await expect(loupe).toBeHidden();
    await page.getByRole('button', { name: 'Retour' }).tap();
    await levelButton(page, 7).tap();
    await expect(loupe).toBeVisible();
    const gridBox = (await page.locator('.motsmeles-grid').boundingBox())!;
    const cdp = await context.newCDPSession(page);
    const tapAt = async (target: number | ScreenPoint): Promise<void> => {
        await touch(cdp, page, 'touchStart', target);
        await touch(cdp, page, 'touchEnd');
    };
    const tapButton = async (name: string): Promise<void> => {
        const box = (await page.getByRole('button', { name, exact: true }).boundingBox())!;
        expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44);
        await tapAt({ x: box.x + box.width / 2, y: box.y + box.height / 2 });
    };
    const before = await round(page);
    const visible = page.locator('[data-motsmeles-cell]:visible');
    await tapButton('Loupe');
    await tapAt(141);
    await expect(visible).toHaveCount(49);
    expect(await page.locator('.motsmeles-grid').boundingBox()).toEqual(gridBox);
    expect(await visible.evaluateAll(buttons => buttons.every(button => {
        const { width, height } = button.getBoundingClientRect();
        return Math.min(width, height) >= 44;
    }))).toBe(true);
    expect((await round(page)).state).toEqual(before.state);
    for (const arrow of ['Vers la gauche', 'Vers le haut', 'Vers le bas', 'Vers la droite']) {
        const box = (await page.getByRole('button', { name: arrow, exact: true }).boundingBox())!;
        expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44);
    }

    // With this seed, CAROTTE fits the window and COURONNE extends one cell past its right edge.
    await touch(cdp, page, 'touchStart', 138);
    for (let index = 139; index <= 144; index++) await touch(cdp, page, 'touchMove', index);
    await touch(cdp, page, 'touchEnd');
    const afterDrag = (await round(page)).state;
    expect(afterDrag.found).toEqual(['CAROTTE']);

    await expect(cells(page).nth(192)).toBeHidden();
    await tapAt(185);
    await tapButton('Vers la droite');
    await expect(cells(page).nth(185)).toBeHidden();
    await expect(cells(page).nth(185)).toHaveAttribute('data-selected', '');
    expect((await round(page)).state).toEqual(afterDrag);
    await tapAt(192);
    const afterTaps = (await round(page)).state;
    expect(afterTaps.found).toEqual(['CAROTTE', 'COURONNE']);

    await tapButton('Loupe');
    await expect(loupe).toHaveAttribute('aria-pressed', 'false');
    await expect(visible).toHaveCount(225);
    await expect(marked(page, 'found')).toHaveCount(15);
    for (const word of afterTaps.found) {
        const placement = before.grid.placements.find(p => p.word === word)!;
        for (const index of wordCells(before.grid, placement)) {
            await expect(cells(page).nth(index)).toHaveAttribute('data-found', '');
        }
        await expect(page.locator(`[data-motsmeles-word="${word}"]`)).toHaveAttribute('data-found', '');
    }
    expect((await round(page)).state).toEqual(afterTaps);
    await cdp.detach();
});
