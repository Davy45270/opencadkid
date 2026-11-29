import type { Page } from '@playwright/test';
import { getEntryCells, type State } from '../../src/engines/motscroises';
import { test, expect } from './helpers';

const card = (page: Page) => page.locator('[data-game="motscroises"]');
const levelButton = (page: Page, level: number) => page.locator(`[data-motscroises-level="${level}"]`);
const cells = (page: Page) => page.locator('[data-motscroises-cell]');
const cell = (page: Page, row: number, col: number) => page.locator(`[data-motscroises-cell="${row},${col}"]`);
const letterIn = (page: Page, row: number, col: number) => cell(page, row, col).locator('.motscroises-letter');
const key = (page: Page, letter: string) => page.locator(`[data-motscroises-key="${letter}"]`);
const round = async (page: Page): Promise<State> =>
    (await page.evaluate(() => (window as unknown as { __kid: { state: () => { motscroises: { state: State } } } }).__kid.state().motscroises)).state;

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
/** Types the active word with the on-screen keys, letter by letter. */
async function typeActive(page: Page, wrongLast = false): Promise<void> {
    const state = await round(page);
    const entry = state.puzzle.entries.find(e => e.id === state.activeEntryId)!;
    const free = getEntryCells(entry).filter(c => !state.cells[c.row]![c.col]!.locked);
    for (const [i, c] of free.entries()) {
        const right = state.puzzle.solution[c.row]![c.col]!;
        let letter = right;
        if (wrongLast && i === free.length - 1) {
            const keys = await page.locator('[data-motscroises-key]').evaluateAll(list => list.map(b => (b as HTMLElement).dataset.motscroisesKey!));
            letter = keys.find(k => k !== right)!;
        }
        await key(page, letter).click();
    }
}

test('the crossword opens its first word with its picture', async ({ page }) => {
    await page.goto('/');
    await expect(card(page).getByText('Les mots croisés de la chouette', { exact: true })).toBeVisible();
    await card(page).click();
    await levelButton(page, 1).click();
    await expect(page.getByRole('heading', { name: /Découverte/ })).toBeVisible();
    const picture = page.locator('.motscroises-picture');
    await expect(picture).toBeVisible();
    expect(await picture.evaluate((img: HTMLImageElement) => img.decode().then(() => img.naturalWidth))).toBeGreaterThan(0);
    // One word alone first: one numbered cell, as many cells as letters.
    const state = await round(page);
    expect(state.puzzle.entries).toHaveLength(1);
    await expect(cells(page)).toHaveCount(state.puzzle.entries[0]!.length);
    await expect(page.locator('.motscroises-count i')).toHaveCount(state.puzzle.entries[0]!.length);
});

test('a finger writes the word with the offered letters, then the two crossing words come', async ({ page }) => {
    await openLevel(page, 1, 7);
    await typeActive(page);
    await expect(page.locator('[data-motscroises-end]')).toBeVisible();
    await expect(page.locator('[data-motscroises-cell][data-done]')).toHaveCount((await round(page)).puzzle.entries[0]!.length);
    await page.getByRole('button', { name: 'Continuer' }).click();
    const state = await round(page);
    expect(state.puzzle.entries).toHaveLength(2);
    // The common letter is given and cannot change.
    const given = page.locator('[data-motscroises-cell][data-given]');
    await expect(given).toHaveCount(1);
    // A second touch on the crossing switches across and down.
    const [row, col] = (await given.getAttribute('data-motscroises-cell'))!.split(',').map(Number) as [number, number];
    await cell(page, row, col).click();
    const first = (await round(page)).activeEntryId;
    await page.waitForTimeout(400);
    await cell(page, row, col).click();
    expect((await round(page)).activeEntryId).not.toBe(first);
    // Both words, and the level is finished.
    await typeActive(page);
    await typeActive(page);
    await expect(page.locator('[data-motscroises-end]')).toBeVisible();
    expect((await round(page)).status).toBe('completed');
    expect(await page.evaluate(() => localStorage.getItem('opencadkid.motscroises.v1'))).toBe('{"1":1}');
});

test('a wrong word gets a gentle help: the letter shows its error and stays free', async ({ page }) => {
    await openLevel(page, 2, 21);
    await typeActive(page, true);
    const state = await round(page);
    expect(state.errorCells).toHaveLength(1);
    const wrong = state.errorCells[0]!;
    await expect(cell(page, wrong.row, wrong.col)).toHaveAttribute('data-error', '');
    expect(state.cells[wrong.row]![wrong.col]!.locked).toBe(false);
    await expect(page.locator('[data-motscroises-end]')).toBeHidden();
    // The hint fixes it and finds the word.
    await page.getByRole('button', { name: 'Indice' }).click();
    const after = await round(page);
    expect(after.cells[wrong.row]![wrong.col]!.revealed).toBe(true);
    expect(after.completedEntryIds.length).toBeGreaterThanOrEqual(1);
});

test('the physical keyboard types, erases and moves to the next word; a reload resumes the grid', async ({ page }) => {
    await openLevel(page, 3, 5);
    const before = await round(page);
    const entry = before.puzzle.entries.find(e => e.id === before.activeEntryId)!;
    const [a, b] = getEntryCells(entry);
    await page.keyboard.press('q');
    // A French keyboard sends « é » from one key; Playwright has no such key, so the event is sent as the browser would.
    await page.evaluate(() => document.dispatchEvent(new KeyboardEvent('keydown', { key: 'é', bubbles: true })));
    await expect(letterIn(page, a!.row, a!.col)).toHaveText('Q');
    await expect(letterIn(page, b!.row, b!.col)).toHaveText('É');
    await page.keyboard.press('Backspace');
    await expect(letterIn(page, b!.row, b!.col)).toHaveText('');
    await page.keyboard.press('Tab');
    expect((await round(page)).activeEntryId).toBe(before.puzzle.entries[1]!.id);
    // Saved after every action: the level list offers to resume, and the grid comes back as it was.
    await page.reload();
    await card(page).click();
    await page.locator('[data-motscroises-resume]').click();
    await expect(letterIn(page, a!.row, a!.col)).toHaveText('Q');
    expect((await round(page)).puzzle).toEqual(before.puzzle);
});

for (const [width, height] of [[360, 569], [390, 844], [405, 720], [1280, 800]] as const) {
    test(`the three crossword levels fill ${width} × ${height} with large cells and keys`, async ({ page }, info) => {
        test.skip(info.project.name !== (width > height ? 'desktop' : 'mobile'), 'Use the matching viewport project.');
        await page.setViewportSize({ width, height });
        await openLevel(page, 1, 3);
        for (const level of [1, 2, 3]) {
            if (level > 1) {
                await page.getByRole('button', { name: 'Retour' }).click();
                await levelButton(page, level).click();
            }
            await page.evaluate(() => Promise.all([...document.images].map(img => img.decode().catch(() => undefined))));
            const layout = await page.locator('.motscroises-play').evaluate(play => {
                const box = (selector: string) => play.querySelector(selector)!.getBoundingClientRect();
                const top = Math.min(box('.motscroises-header .round').top, box('.motscroises-clue').top);
                const bottom = box('.motscroises-keys').bottom;
                const targets = [...play.querySelectorAll('.motscroises-cell, .motscroises-key, .motscroises-hint, .motscroises-listen, #back')];
                return {
                    usefulArea: play.getBoundingClientRect().width * (bottom - top) / (innerWidth * innerHeight),
                    boardWidth: box('.motscroises-board').width / innerWidth,
                    grid: box('.motscroises-grid'),
                    board: box('.motscroises-board'),
                    picture: box('.motscroises-picture').height,
                    // The letter dots of the clue stay on one line.
                    dotRows: new Set([...play.querySelectorAll('.motscroises-count i')].map(dot => Math.round(dot.getBoundingClientRect().top))).size,
                    // The widest empty band: a sampled screen where nothing visible sits (the board itself is only a frame).
                    band: (() => {
                        const step = 8, seen = [...play.querySelectorAll('.motscroises-header > *, .motscroises-hint, .motscroises-clue-card, .motscroises-listen, .motscroises-grid, .motscroises-key')]
                            .map(el => el.getBoundingClientRect()).filter(b => b.width > 2 && b.height > 2);
                        const cols = Math.floor(innerWidth / step), rows = Math.floor(innerHeight / step), heights = new Array<number>(cols).fill(0);
                        const minRows = Math.ceil(innerHeight * .08 / step), minCols = Math.ceil(innerWidth * .25 / step);
                        let worst = 0;
                        for (let r = 0; r < rows; r++) {
                            const y = r * step + step / 2;
                            for (let c = 0; c < cols; c++) {
                                const x = c * step + step / 2;
                                // A gap of a few pixels between two boxes is not empty: each box counts with a 6 px margin.
                                heights[c] = seen.some(b => x >= b.left - 6 && x <= b.right + 6 && y >= b.top - 6 && y <= b.bottom + 6) ? 0 : heights[c]! + 1;
                            }
                            let run = 0;
                            for (let c = 0; c < cols; c++) {
                                run = heights[c]! >= minRows ? run + 1 : 0;
                                if (run >= minCols) worst = Math.max(worst, run * step);
                            }
                        }
                        return worst;
                    })(),
                    fits: document.documentElement.scrollHeight <= innerHeight && document.documentElement.scrollWidth <= innerWidth &&
                        targets.every(el => {
                            const b = el.getBoundingClientRect();
                            return b.left >= 0 && b.top >= 0 && b.right <= innerWidth + 0.5 && b.bottom <= innerHeight + 0.5;
                        }),
                    small: targets.filter(el => {
                        const { width, height } = el.getBoundingClientRect();
                        return width < 44 || height < 44;
                    }).map(el => el.className),
                };
            });
            await page.screenshot({ path: info.outputPath(`motscroises-${width}x${height}-niveau${level}.png`) });
            expect(layout.fits).toBe(true);
            expect(layout.small).toEqual([]);
            expect(layout.usefulArea).toBeGreaterThanOrEqual(.95);
            // The grid fills its board: full width, or full height when the height is what limits it.
            const fill = Math.max(layout.grid.width / layout.board.width, layout.grid.height / layout.board.height);
            expect(fill).toBeGreaterThanOrEqual(.9);
            if (width < height) expect(layout.boardWidth).toBeGreaterThanOrEqual(.95);
            // A picture large enough for a child who does not read yet.
            expect(layout.picture).toBeGreaterThanOrEqual(52);
            expect(layout.dotRows).toBe(1);
            // No empty band at least a quarter of the width wide and 8 % of the height tall.
            expect(layout.band).toBe(0);
        }
    });
}
