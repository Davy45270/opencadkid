import type { Page } from '@playwright/test';
import { levels, type LessonState } from '../../src/engines/go';
import { test, expect } from './helpers';

const card = (page: Page) => page.locator('[data-game="go"]');
const levelButton = (page: Page, level: number) => page.locator(`[data-go-level="${level}"]`);
const points = (page: Page) => page.locator('[data-go-point]');
const point = (page: Page, x: number, y: number) => page.locator(`[data-go-point="${x},${y}"]`);
const stoneAt = (page: Page, x: number, y: number) => point(page, x, y).locator('.go-mark');
const lesson = async (page: Page): Promise<LessonState> =>
    (await page.evaluate(() => (window as unknown as { __kid: { state: () => { go: { state: LessonState } } } }).__kid.state().go)).state;

async function openLevel(page: Page, level = 1, seed = 7): Promise<void> {
    await page.addInitScript(seed => {
        const original = crypto.getRandomValues.bind(crypto);
        crypto.getRandomValues = array => {
            if (array instanceof Uint32Array && array.length === 1) { array[0] = seed; return array; }
            return original(array);
        };
        localStorage.setItem('opencadkid.v1', JSON.stringify({ version: 1, locale: 'fr', voice: false, sound: false }));
        localStorage.setItem('opencadkid-son-2026-11-17', '1');
    }, seed);
    await page.goto('/');
    await card(page).click();
    await levelButton(page, level).click();
    await expect(points(page).first()).toBeVisible();
}
/** Goes to an exercise of the open level through the end panel, as a child would. */
async function nextExercise(page: Page): Promise<void> {
    await page.locator('[data-go-next]').click();
}

test('the Go teacher opens its first lesson on a small board with a star to touch', async ({ page }) => {
    await page.goto('/');
    await expect(card(page).getByText('Petit Maître Go', { exact: true })).toBeVisible();
    await card(page).click();
    await levelButton(page, 1).click();
    await expect(page.getByRole('heading', { name: /Le goban/ })).toBeVisible();
    // A 3 × 3 board: nine intersections, the star in the middle.
    await expect(points(page)).toHaveCount(9);
    await expect(point(page, 1, 1)).toHaveAttribute('data-marks', /star/);
    await point(page, 0, 0).click();
    await expect(page.locator('#go-message')).toHaveText('Cherche l’étoile.');
    await expect(stoneAt(page, 0, 0)).not.toHaveAttribute('data-stone');
    await point(page, 1, 1).click();
    await expect(stoneAt(page, 1, 1)).toHaveAttribute('data-stone', 'black');
    await expect(page.locator('[data-go-end]')).toBeVisible();
    await nextExercise(page);
    await expect(points(page)).toHaveCount(25);
});

test('a finger counts the liberties of a stone: each one marked once, a diagonal is not one', async ({ page }) => {
    await openLevel(page, 2);
    await point(page, 1, 1).click();
    await expect(page.locator('#go-message')).toHaveText('Ce croisement ne touche pas la pierre.');
    for (const [x, y] of [[2, 1], [1, 2], [3, 2], [2, 3]] as const) {
        await point(page, x, y).click();
        await expect(point(page, x, y)).toHaveAttribute('data-marks', /found/);
    }
    await expect(page.locator('[data-go-end]')).toBeVisible();
    expect((await lesson(page)).found).toHaveLength(4);
});

test('a capture: a miss is taken back gently, the last liberty takes the stone', async ({ page }) => {
    await openLevel(page, 3);
    await point(page, 0, 0).click();
    await expect(page.locator('#go-message')).toHaveText('Presque ! Il leur reste une liberté.');
    await expect(stoneAt(page, 0, 0)).not.toHaveAttribute('data-stone');
    await point(page, 2, 3).click();
    await expect(stoneAt(page, 2, 2)).not.toHaveAttribute('data-stone');
    await expect(page.locator('[data-go-end]')).toBeVisible();
    // The hint shows the stones, then the intersection.
    await nextExercise(page);
    await page.getByRole('button', { name: 'Indice' }).click();
    await page.getByRole('button', { name: 'Indice' }).click();
    await expect(point(page, 2, 0)).toHaveAttribute('data-marks', /hint-stone/);
    await page.getByRole('button', { name: 'Indice' }).click();
    await expect(point(page, 2, 1)).toHaveAttribute('data-marks', /hint-point/);
});

test('Atari Go: the panda answers after the child, undo takes both stones back, a reload resumes', async ({ page }) => {
    await openLevel(page, 5, 11);
    await point(page, 2, 2).click();
    await expect(stoneAt(page, 2, 2)).toHaveAttribute('data-stone', 'black');
    await expect(page.locator('.go-mark[data-stone="white"]')).toHaveCount(1);
    await expect(page.locator('#go-message')).toHaveText('À toi !');
    const before = await lesson(page);
    await page.reload();
    await card(page).click();
    await page.locator('[data-go-resume]').click();
    expect((await lesson(page)).game).toEqual(before.game);
    await page.getByRole('button', { name: 'Annuler' }).click();
    await expect(page.locator('.go-mark[data-stone]')).toHaveCount(0);
});

test('the keyboard moves between intersections and presses one', async ({ page }) => {
    await openLevel(page, 1);
    await point(page, 0, 0).focus();
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowDown');
    await expect(point(page, 1, 1)).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.locator('[data-go-end]')).toBeVisible();
});

for (const [width, height] of [[360, 569], [390, 844], [405, 720], [1280, 800]] as const) {
    test(`the Go lessons fill ${width} × ${height} with a large board and no empty band`, async ({ page }, info) => {
        test.skip(info.project.name !== (width > height ? 'desktop' : 'mobile'), 'Use the matching viewport project.');
        await page.setViewportSize({ width, height });
        await openLevel(page, 1);
        // Every lesson of the course, in its order, opened from the lesson list.
        for (const level of levels.map(l => l.id)) {
            if (level !== 1) {
                await page.getByRole('button', { name: 'Retour' }).click();
                await levelButton(page, level).click();
            }
            const layout = await page.locator('.go-play').evaluate(play => {
                const box = (selector: string) => play.querySelector(selector)!.getBoundingClientRect();
                const top = Math.min(box('.go-header').top, box('.go-guide').top, box('.go-board').top);
                const bottom = Math.max(box('.go-actions').bottom, box('.go-board').bottom);
                const targets = [...play.querySelectorAll('.go-point, .go-action, .go-hint, #back')];
                return {
                    usefulArea: play.getBoundingClientRect().width * (bottom - top) / (innerWidth * innerHeight),
                    boardWidth: box('.go-board').width / innerWidth,
                    boardHeight: box('.go-board').height / innerHeight,
                    // The widest empty band: a sampled screen where nothing visible sits.
                    band: (() => {
                        const step = 8, seen = [...play.querySelectorAll('.go-header > *, .go-guide, .go-board, .go-actions > *')]
                            .map(el => el.getBoundingClientRect()).filter(b => b.width > 2 && b.height > 2);
                        const cols = Math.floor(innerWidth / step), rows = Math.floor(innerHeight / step), heights = new Array<number>(cols).fill(0);
                        const minRows = Math.ceil(innerHeight * .08 / step), minCols = Math.ceil(innerWidth * .25 / step);
                        let worst = 0;
                        for (let r = 0; r < rows; r++) {
                            const y = r * step + step / 2;
                            for (let c = 0; c < cols; c++) {
                                const x = c * step + step / 2;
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
                    // Inside the guide card: the characters (drawn as large as their box allows, square) and the lines of
                    // the instruction together span most of the card, so the card has no empty band of its own.
                    card: (() => {
                        const guide = play.querySelector('.go-guide')!, style = getComputedStyle(guide), outer = guide.getBoundingClientRect();
                        const inner = { left: outer.left + parseFloat(style.paddingLeft), right: outer.right - parseFloat(style.paddingRight), top: outer.top + parseFloat(style.paddingTop), bottom: outer.bottom - parseFloat(style.paddingBottom) };
                        const boxes = [...guide.querySelectorAll('.go-character')].map(el => {
                            const b = el.getBoundingClientRect(), side = Math.min(b.width, b.height);
                            return { left: b.left + (b.width - side) / 2, right: b.right - (b.width - side) / 2, top: b.top + (b.height - side) / 2, bottom: b.bottom - (b.height - side) / 2 };
                        });
                        const range = document.createRange();
                        range.selectNodeContents(guide.querySelector('.go-message')!);
                        boxes.push(range.getBoundingClientRect());
                        const left = Math.min(...boxes.map(b => b.left)), right = Math.max(...boxes.map(b => b.right));
                        const top = Math.min(...boxes.map(b => b.top)), bottom = Math.max(...boxes.map(b => b.bottom));
                        const characters = [...guide.querySelectorAll('.go-character')].map(el => {
                            const svg = el.querySelector('svg')!.getBoundingClientRect();
                            return Math.min(svg.width, svg.height, svg.bottom - inner.top, inner.bottom - svg.top) / (inner.bottom - inner.top);
                        });
                        const pixels = Math.min(...[...guide.querySelectorAll('.go-character svg')].map(el => Math.min(el.getBoundingClientRect().width, el.getBoundingClientRect().height)));
                        return { width: (right - left) / (inner.right - inner.left), height: (bottom - top) / (inner.bottom - inner.top), smallest: Math.min(...characters), pixels };
                    })(),
                    // The buttons of the bottom row keep a margin from the screen edges and their words fit inside them.
                    edges: [...play.querySelectorAll('.go-actions button')].filter(el => {
                        const b = el.getBoundingClientRect();
                        return b.left < 8 || b.right > innerWidth - 8 || el.scrollWidth > el.clientWidth + 1;
                    }).map(el => el.className),
                };
            });
            await page.screenshot({ path: info.outputPath(`go-${width}x${height}-lecon${level}.png`) });
            expect(layout.fits).toBe(true);
            expect(layout.small).toEqual([]);
            expect(layout.usefulArea).toBeGreaterThanOrEqual(.95);
            // The board is as large as the screen allows: the whole width in portrait, nearly the whole height in landscape.
            if (width < height) expect(layout.boardWidth).toBeGreaterThanOrEqual(.95);
            else expect(layout.boardHeight).toBeGreaterThanOrEqual(.9);
            // No empty band at least a quarter of the width wide and 8 % of the height tall.
            expect(layout.band).toBe(0);
            expect(layout.edges).toEqual([]);
            expect(layout.card.width, `lesson ${level}`).toBeGreaterThanOrEqual(.8);
            expect(layout.card.height, `lesson ${level}`).toBeGreaterThanOrEqual(.75);
            expect(layout.card.smallest, `lesson ${level}`).toBeGreaterThanOrEqual(.3);
            // Pestouille alone in its card is drawn at least as large at 405 × 720 as at 390 × 844 (146 px measured there, 75 px here on 29/11).
            if (levels.find(l => l.id === level)!.kind !== 'atari' && (height === 844 || height === 720)) expect(layout.card.pixels, `lesson ${level}`).toBeGreaterThanOrEqual(140);
        }
    });
}

for (const [width, height] of [[360, 569], [390, 844], [405, 720], [1280, 800]] as const) {
    test(`the twenty Go lessons are on the list at ${width} × ${height}, each reachable, readable and large enough to touch`, async ({ page }, info) => {
        test.skip(info.project.name !== (width > height ? 'desktop' : 'mobile'), 'Use the matching viewport project.');
        await page.setViewportSize({ width, height });
        await openLevel(page, 1);
        await page.getByRole('button', { name: 'Retour' }).click();
        await expect(page.locator('[data-go-level]')).toHaveCount(20);
        await page.screenshot({ path: info.outputPath(`go-${width}x${height}-liste.png`) });
        const list = await page.locator('.go-levels').evaluate(screen => {
            const buttons = [...screen.querySelectorAll<HTMLElement>('[data-go-level]')];
            const holder = screen.querySelector<HTMLElement>('.go-level-list')!, box = holder.getBoundingClientRect();
            const reached = buttons.map(b => { b.scrollIntoView({ block: 'nearest' }); const r = b.getBoundingClientRect(); return r.top >= box.top - 1 && r.bottom <= box.bottom + 1; });
            holder.scrollTop = 0;
            return {
                // The screen itself never scrolls; a long list scrolls inside its own frame.
                scroll: document.documentElement.scrollHeight - innerHeight,
                unreachable: reached.filter(r => !r).length,
                small: buttons.map(b => b.getBoundingClientRect()).filter(b => b.width < 44 || b.height < 44).length,
                clipped: buttons.filter(b => b.scrollWidth > b.clientWidth + 1 || b.scrollHeight > b.clientHeight + 1).map(b => `${b.textContent.trim()} (${b.scrollWidth}/${b.clientWidth} × ${b.scrollHeight}/${b.clientHeight})`),
                // The list frame reaches the bottom and the sides of the screen: no empty band around it.
                below: innerHeight - box.bottom,
                width: box.width / innerWidth,
                // Read by children of 5 to 7: the computed sizes of the lesson name and of the board size, the row height.
                name: Math.min(...buttons.map(b => parseFloat(getComputedStyle(b.querySelector('strong')!).fontSize))),
                size: Math.min(...buttons.map(b => parseFloat(getComputedStyle(b.querySelector('.go-level-size')!).fontSize))),
                row: Math.min(...buttons.map(b => b.getBoundingClientRect().height)),
                guide: (() => { const g = screen.querySelector('.go-level-guide svg')!.getBoundingClientRect(); return Math.min(g.width, g.height); })(),
            };
        });
        expect(list.scroll).toBeLessThanOrEqual(0);
        expect(list.unreachable).toBe(0);
        expect(list.small).toBe(0);
        expect(list.clipped).toEqual([]);
        expect(list.below).toBeLessThanOrEqual(32);
        if (width < height) {
            expect(list.width).toBeGreaterThanOrEqual(.9);
            expect(list.name).toBeGreaterThanOrEqual(18);
            expect(list.size).toBeGreaterThanOrEqual(13);
            expect(list.row).toBeGreaterThanOrEqual(56);
            expect(list.guide).toBeGreaterThanOrEqual(110);
        }
    });
}

test('a goal lesson by touch: put the white stone in atari, a miss is a gentle try', async ({ page }) => {
    await openLevel(page, 11);
    await expect(page.locator('#go-message')).toContainText('atari');
    await point(page, 0, 0).click();
    await expect(page.locator('[data-go-end]')).toBeHidden();
    await expect(stoneAt(page, 0, 0)).not.toHaveAttribute('data-stone');
    await point(page, 3, 2).click();
    await expect(page.locator('[data-go-end]')).toBeVisible();
});

test('cutting: Pestouille cuts the two white stones apart on the crossing between them', async ({ page }) => {
    await openLevel(page, 17);
    await expect(page.locator('#go-message')).toContainText('Coupe');
    await point(page, 2, 2).click();
    await expect(page.locator('[data-go-end]')).toBeVisible();
});

test('capture Go in three stones says so', async ({ page }) => {
    await openLevel(page, 19);
    await expect(page.locator('#go-message')).toContainText('trois pierres');
});
