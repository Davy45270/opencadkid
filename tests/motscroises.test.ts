import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { makeRng } from '../src/engines/rng';
import {
    applyLetter, complete, computeProgress, dictionary, dictionaryOf, eraseLetter, fallbackPuzzle, generatePuzzle,
    getEntryCells, graphemes, isUnlocked, keyboardLetters, layout, letterChoices, levelOf, levels, nextEntry,
    parseRecords, parseSaved, puzzlesForList, revealHint, selectCell, selectEntry, start, toPuzzle, validateEntry,
    validatePuzzle, wordsOfLevel, type Coord, type Entry, type Puzzle, type State,
} from '../src/engines/motscroises';

/**
 * Oracle of the crossword game, written before its engine. It reads every grid again from its solution alone (runs of
 * letters in rows and columns, numbering, connection), without asking the engine whether its own grid is right.
 */
type Run = { row: number; col: number; direction: 'across' | 'down'; length: number };
function runs(p: Puzzle): Run[] {
    const out: Run[] = [];
    for (let row = 0; row < p.rows; row++) for (let col = 0; col < p.cols; col++) {
        const here = p.solution[row]![col] !== null;
        if (!here) continue;
        const left = col > 0 && p.solution[row]![col - 1] !== null;
        const up = row > 0 && p.solution[row - 1]![col] !== null;
        let length = 0;
        if (!left) { while (col + length < p.cols && p.solution[row]![col + length] !== null) length++; if (length > 1) out.push({ row, col, direction: 'across', length }); }
        length = 0;
        if (!up) { while (row + length < p.rows && p.solution[row + length]![col] !== null) length++; if (length > 1) out.push({ row, col, direction: 'down', length }); }
    }
    return out;
}
const key = (r: { start?: Coord; row?: number; col?: number; direction: string; length: number }): string =>
    `${r.start?.row ?? r.row},${r.start?.col ?? r.col},${r.direction},${r.length}`;
const cellsOf = (e: Entry): Coord[] => Array.from({ length: e.length }, (_, i) =>
    e.direction === 'across' ? { row: e.start.row, col: e.start.col + i } : { row: e.start.row + i, col: e.start.col });
const wordOf = (p: Puzzle, e: Entry): string => cellsOf(e).map(c => p.solution[c.row]![c.col]).join('');

/** Everything a grid of `levelId` must be, checked without the engine. */
function independentProblems(p: Puzzle, levelId: number, step: number, language: 'fr' | 'en' = 'fr'): string[] {
    const l = levelOf(levelId), out: string[] = [];
    const words = new Map(dictionaryOf(language).map(w => [w.id, w]));
    if (p.rows < 1 || p.cols < 1 || p.rows > l.maxSize || p.cols > l.maxSize) out.push(`size ${p.rows}×${p.cols}`);
    if (p.solution.length !== p.rows || p.solution.some(r => r.length !== p.cols)) out.push('solution shape');
    const count = l.steps ? l.steps[step]! : p.entries.length;
    if (p.entries.length !== count || p.entries.length < (l.steps ? 1 : l.minWords) || p.entries.length > l.maxWords) out.push(`word count ${p.entries.length}`);
    for (const row of p.solution) for (const x of row) if (x !== null && (Array.from(x).length !== 1 || x !== x.normalize('NFC') || x !== x.toUpperCase() || !/^\p{L}$/u.test(x))) out.push(`letter ${x}`);
    // Every run of two letters or more is a declared entry, and every entry is exactly one run: no lateral contact,
    // no accidental extension, no parallel overlap.
    const declared = new Set(p.entries.map(key)), found = new Set(runs(p).map(key));
    for (const r of found) if (!declared.has(r)) out.push(`undeclared run ${r}`);
    for (const e of declared) if (!found.has(e)) out.push(`entry is not a run ${e}`);
    if (new Set(p.entries.map(e => e.id)).size !== p.entries.length) out.push('duplicate entry id');
    if (new Set(p.entries.map(e => e.wordId)).size !== p.entries.length) out.push('a word twice');
    for (const e of p.entries) {
        const w = words.get(e.wordId);
        if (!w) { out.push(`${e.wordId}: not in the dictionary`); continue; }
        if (wordOf(p, e) !== w.word) out.push(`${e.wordId}: reads ${wordOf(p, e)}`);
        if (!w.image) out.push(`${e.wordId}: no picture`);
    }
    // Numbering: start cells in row then column order get 1, 2, 3…; two entries starting on one cell share it.
    const starts = [...new Set(p.entries.map(e => `${e.start.row},${e.start.col}`))]
        .map(s => s.split(',').map(Number) as [number, number]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    for (const e of p.entries) {
        const expected = starts.findIndex(([r, c]) => r === e.start.row && c === e.start.col) + 1;
        if (e.number !== expected) out.push(`${e.wordId}: number ${e.number}, expected ${expected}`);
    }
    // Connected: one component through shared cells.
    if (p.entries.length > 1) {
        const seen = new Set([0]), queue = [0];
        while (queue.length) {
            const a = queue.pop()!, cells = new Set(cellsOf(p.entries[a]!).map(c => `${c.row},${c.col}`));
            p.entries.forEach((e, b) => { if (!seen.has(b) && cellsOf(e).some(c => cells.has(`${c.row},${c.col}`))) { seen.add(b); queue.push(b); } });
        }
        if (seen.size !== p.entries.length) out.push('not connected');
    }
    // Nothing outside the words, nothing empty inside a word.
    const covered = new Set(p.entries.flatMap(e => cellsOf(e).map(c => `${c.row},${c.col}`)));
    p.solution.forEach((row, r) => row.forEach((x, c) => { if ((x !== null) !== covered.has(`${r},${c}`)) out.push(`cell ${r},${c}`); }));
    return out;
}
const SEEDS = 10_000;
const solved = (s: State, coord: Coord): string => s.puzzle.solution[coord.row]![coord.col]!;
const typeEntry = (s: State, id: string): State => {
    let state = selectEntry(s, id);
    const entry = state.puzzle.entries.find(e => e.id === id)!;
    for (const c of getEntryCells(entry)) {
        if (state.cells[c.row]![c.col]!.locked) continue;
        state = applyLetter(selectCell(selectEntry(state, id), c), solved(state, c)).state;
    }
    return state;
};

describe('levels (spec § 2: the first three)', () => {
    it('Découverte, Apprenti, Explorateur: grids of 4, 5 and 6 at most, 1–2, 2–3 and 3–5 words, all open', () => {
        expect(levels.map(l => [l.id, l.maxSize, l.minWords, l.maxWords, l.help])).toEqual([
            [1, 4, 1, 2, 'letters'], [2, 5, 2, 3, 'letters'], [3, 6, 3, 5, 'alphabet']]);
        expect(levels.map(l => l.name.fr)).toEqual(['Découverte', 'Apprenti', 'Explorateur']);
        expect(new Set(levels.map(l => l.name.en)).size).toBe(3);
        // § 2: one word, then two crossing words, for the tutorial of level 1.
        expect(levelOf(1).steps).toEqual([1, 2]);
        // Picture and voice for the two first levels, picture and alphabet for the third.
        expect(levels.map(l => l.audio)).toEqual([true, true, false]);
        // Common letters filled in for beginners (§ 2 and § 4).
        expect(levels.map(l => l.prefill)).toEqual([true, true, false]);
        for (const l of levels) expect(isUnlocked({}, l.id)).toBe(true);
        expect(() => levelOf(0)).toThrow(RangeError);
        expect(() => levelOf(4)).toThrow(RangeError);
    });
    it('records keep only finished levels and survive a broken save', () => {
        expect(complete({}, 2)).toEqual({ 2: 1 });
        expect(complete({ 1: 1 }, 9)).toEqual({ 1: 1 });
        expect(parseRecords('{"1":1,"3":1,"9":1,"2":5}')).toEqual({ 1: 1, 3: 1 });
        for (const raw of [null, '', 'x', '[1]', '"1"', 'null']) expect(parseRecords(raw)).toEqual({});
    });
});

describe('dictionary (spec § 7)', () => {
    it('every word is upper case NFC, with no space, apostrophe or hyphen, and its own picture cut from the sheet', () => {
        for (const language of ['fr', 'en'] as const) {
            const words = dictionaryOf(language);
            expect(new Set(words.map(w => w.id)).size).toBe(words.length);
            expect(new Set(words.map(w => w.word)).size).toBe(words.length);
            for (const w of words) {
                expect(w.word).toBe(w.word.normalize('NFC').toUpperCase());
                expect(w.word).toMatch(/^\p{Lu}+$/u);
                // Pictures of the game, or the short words shared with the word search; each file exists.
                expect(w.image).toMatch(/^(motscroises-mot|motscourts)-[a-z]+\.webp$/);
                const folder = w.image.startsWith('motscourts-') ? 'motscourts' : 'motscroises';
                expect(existsSync(new URL(`../src/games/${folder}/${w.image}`, import.meta.url)), w.image).toBe(true);
            }
        }
        // The French and English words share their pictures.
        expect(dictionaryOf('en').map(w => w.image).sort()).toEqual(dictionary.map(w => w.image).sort());
    });
    it('each level has enough words that fit its grid, in both languages', () => {
        for (const language of ['fr', 'en'] as const) for (const l of levels) {
            const fit = dictionaryOf(language).filter(w => graphemes(w.word).length <= l.maxSize);
            expect(fit.length, `${language} ${l.id}`).toBeGreaterThanOrEqual(l.maxWords);
        }
    });
    it('the first level has the short words drawn for it: sixteen in French, fourteen in English', () => {
        const first = levels[0]!;
        const short = (language: 'fr' | 'en') => dictionaryOf(language).filter(w => graphemes(w.word).length <= first.maxSize);
        expect(short('fr').map(w => w.word)).toEqual(expect.arrayContaining(['LIT', 'BUS', 'NID', 'ROI', 'OURS', 'LUNE', 'LION', 'VÉLO',
            'BOL', 'ÂNE', 'CLÉ', 'OIE', 'RAT', 'LOUP', 'SAC', 'PIED']));
        expect(short('en').map(w => w.word)).toEqual(expect.arrayContaining(['BED', 'BUS', 'NEST', 'KING', 'BEAR', 'MOON', 'LION', 'BIKE',
            'BOWL', 'KEY', 'RAT', 'WOLF', 'BAG', 'FOOT']));
    });
    it('every word drawn on the shared sheets is in the dictionary, with its picture: 16 short words and 117 of the atlas', () => {
        for (const language of ['fr', 'en'] as const) {
            const shared = dictionaryOf(language).filter(w => w.image.startsWith('motscourts-'));
            expect(shared.length, language).toBe(133);
        }
        expect(dictionaryOf('fr').map(w => w.word)).toEqual(expect.arrayContaining(['COQ', 'VACHE', 'ŒUF', 'TÊTE', 'PIZZA', 'TRACTEUR']));
    });
    it('FR 01: É, Ç, Œ and decomposed Unicode count one cell each', () => {
        expect(graphemes('FUSÉE')).toEqual(['F', 'U', 'S', 'É', 'E']);
        expect(graphemes('FUSÉE')).toEqual(['F', 'U', 'S', 'É', 'E']);
        expect(graphemes('ŒIL')).toHaveLength(3);
        expect(graphemes('GARÇON')).toHaveLength(6);
        expect(graphemes('fusée')).toEqual(['F', 'U', 'S', 'É', 'E']);
    });
});

describe('generator (spec § 8 and § 18 GEN 01 … GEN 07)', () => {
    it(`GEN 01: ${SEEDS} seeds per level and step give valid grids, rarely the fallback`, () => {
        for (const language of ['fr', 'en'] as const) for (const l of levels) for (let step = 0; step < (l.steps?.length ?? 1); step++) {
            let fallbacks = 0;
            const seeds = language === 'fr' ? SEEDS : SEEDS / 10;
            for (let seed = 0; seed < seeds; seed++) {
                const p = generatePuzzle(l.id, seed, language, step);
                const issues = independentProblems(p, l.id, step, language);
                if (issues.length) throw new Error(`${language} level ${l.id} step ${step} seed ${seed}: ${issues.join('; ')}`);
                expect(validatePuzzle(p, { maxSize: l.maxSize })).toEqual([]);
                if (p.fallback) fallbacks++;
            }
            expect(fallbacks / seeds, `${language} ${l.id}/${step}`).toBeLessThan(0.01);
        }
    }, 120_000);
    it('the grids vary: many different word sets at levels 2 and 3', () => {
        for (const id of [2, 3]) {
            const sets = new Set(Array.from({ length: 200 }, (_, seed) => generatePuzzle(id, seed).entries.map(e => e.wordId).sort().join(',')));
            expect(sets.size, `level ${id}`).toBeGreaterThan(50);
        }
        const counts = new Set(Array.from({ length: 200 }, (_, seed) => generatePuzzle(3, seed).entries.length));
        expect([...counts].sort()).toEqual([3, 4, 5]);
        // Both directions are used.
        const directions = new Set(Array.from({ length: 50 }, (_, seed) => generatePuzzle(2, seed).entries.map(e => e.direction)).flat());
        expect(directions).toEqual(new Set(['across', 'down']));
    });
    it('GEN 02: same seed, level, step and version give the same grid', () => {
        for (const l of levels) for (const seed of [0, 1, 77, 2 ** 31 + 5]) {
            expect(generatePuzzle(l.id, seed, 'fr', 0)).toEqual(generatePuzzle(l.id, seed, 'fr', 0));
        }
        const p = generatePuzzle(3, 12);
        expect(p.generatorVersion).toMatch(/^\d+$/);
        expect(p.dictionaryVersion).toMatch(/^\d+$/);
        expect(p.seed).toBe('12');
    });
    it('level 1: one word alone, then two crossing words', () => {
        for (let seed = 0; seed < 200; seed++) {
            expect(generatePuzzle(1, seed, 'fr', 0).entries).toHaveLength(1);
            const two = generatePuzzle(1, seed, 'fr', 1);
            expect(two.entries).toHaveLength(2);
            expect(new Set(two.entries.map(e => e.direction))).toEqual(new Set(['across', 'down']));
        }
    });
    it('GEN 03: letters that disagree at a crossing are refused', () => {
        // CHAT and LIVRE share no letter: they can never cross.
        expect(layout(['CHAT', 'LIVRE'], 6, makeRng(1))).toBeNull();
        const bad = toPuzzle([
            { word: 'CHAT', row: 0, col: 0, direction: 'across' },
            { word: 'LIVRE', row: 0, col: 1, direction: 'down' },
        ], { id: 'x', seed: '0' });
        expect(validatePuzzle(bad).join(' ')).toMatch(/conflict/);
    });
    it('GEN 04: a lateral contact that makes an undeclared word is refused', () => {
        // NOTE under CHAT, one row lower and side by side: CN, HO, AT, TE would be read down.
        const touching = toPuzzle([
            { word: 'CHAT', row: 0, col: 0, direction: 'across' },
            { word: 'NOTE', row: 1, col: 0, direction: 'across' },
        ], { id: 'x', seed: '0' });
        expect(validatePuzzle(touching).join(' ')).toMatch(/undeclared/);
        // A word that runs on into another one without a crossing: CHATNOTE.
        const extended = toPuzzle([
            { word: 'CHAT', row: 0, col: 0, direction: 'across' },
            { word: 'NOTE', row: 0, col: 4, direction: 'across' },
        ], { id: 'x', seed: '0' });
        expect(validatePuzzle(extended).join(' ')).toMatch(/undeclared/);
        for (let seed = 0; seed < 300; seed++) {
            const placed = layout(['CHAT', 'CHIEN', 'NOTE', 'MAISON', 'POMME'], 6, makeRng(seed));
            if (placed) expect(independentProblems(toPuzzle(placed, { id: 'x', seed: String(seed) }), 3, 0).filter(i => !/dictionary|picture|reads|word count/.test(i))).toEqual([]);
        }
    });
    it('GEN 05: a list that cannot cross becomes several small grids, never a word left out', () => {
        const grids = puzzlesForList(['CHAT', 'LIVRE'], 6, 3);
        expect(grids.length).toBe(2);
        expect(grids.flatMap(p => p.entries.map(e => wordOf(p, e))).sort()).toEqual(['CHAT', 'LIVRE']);
        for (const p of grids) expect(validatePuzzle(p)).toEqual([]);
        // LOUP shares no letter with CHAT nor CHIEN, which cross each other.
        const crossing = puzzlesForList(['CHAT', 'CHIEN', 'LOUP'], 6, 3);
        expect(crossing.flatMap(p => p.entries.map(e => wordOf(p, e))).sort()).toEqual(['CHAT', 'CHIEN', 'LOUP']);
        expect(crossing.length).toBe(2);
    });
    it('GEN 06: a grid out of bounds or not connected is rejected', () => {
        const wide = toPuzzle([{ word: 'MAISON', row: 0, col: 0, direction: 'across' }], { id: 'x', seed: '0' });
        expect(validatePuzzle(wide, { maxSize: 5 }).join(' ')).toMatch(/size/);
        expect(validatePuzzle(wide, { maxSize: 6 })).toEqual([]);
        const apart = toPuzzle([
            { word: 'CHAT', row: 0, col: 0, direction: 'across' },
            { word: 'NOTE', row: 2, col: 0, direction: 'across' },
        ], { id: 'x', seed: '0' });
        expect(validatePuzzle(apart).join(' ')).toMatch(/connected/);
        const broken: Puzzle = { ...apart, entries: [{ ...apart.entries[0]!, length: 9 }, apart.entries[1]!] };
        expect(validatePuzzle(broken).join(' ')).toMatch(/bounds/);
    });
    it('GEN 07: two words starting on the same cell share one number, numbers follow rows then columns', () => {
        const p = toPuzzle([
            { word: 'CHIEN', row: 0, col: 0, direction: 'down' },
            { word: 'CHAT', row: 0, col: 0, direction: 'across' },
            { word: 'NOTE', row: 4, col: 0, direction: 'across' },
        ], { id: 'x', seed: '0' });
        const byWord = Object.fromEntries(p.entries.map(e => [wordOf(p, e), e.number]));
        expect(byWord).toEqual({ CHAT: 1, CHIEN: 1, NOTE: 2 });
        expect(validatePuzzle(p)).toEqual([]);
        // The validator refuses a wrong number.
        const wrong: Puzzle = { ...p, entries: p.entries.map(e => wordOf(p, e) === 'NOTE' ? { ...e, number: 3 } : e) };
        expect(validatePuzzle(wrong).join(' ')).toMatch(/number/);
    });
    it('the spec example (§ 4) is a valid grid: CHAT, CHIEN, NID with C and N in common', () => {
        const p = toPuzzle([
            { word: 'CHAT', row: 0, col: 0, direction: 'across' },
            { word: 'CHIEN', row: 0, col: 0, direction: 'down' },
            { word: 'NID', row: 4, col: 0, direction: 'across' },
        ], { id: 'x', seed: '0' });
        expect(p.solution.map(r => r.map(x => x ?? '#').join(''))).toEqual(['CHAT', 'H###', 'I###', 'E###', 'NID#']);
        expect(validatePuzzle(p)).toEqual([]);
    });
    it('each fallback grid is valid, in both languages', () => {
        for (const language of ['fr', 'en'] as const) for (const l of levels) for (let step = 0; step < (l.steps?.length ?? 1); step++) {
            const p = fallbackPuzzle(l.id, step, 5, language);
            expect(p.fallback).toBe(true);
            expect(independentProblems(p, l.id, step, language), `${language} ${l.id}/${step}`).toEqual([]);
        }
    });
});

describe('playing (spec § 5, § 9 and § 18 UX 01 … PED 02)', () => {
    const intersection = (s: State): Coord => {
        const [a, b] = s.puzzle.entries.map(e => new Set(getEntryCells(e).map(c => `${c.row},${c.col}`)));
        const [row, col] = [...a!].find(c => b!.has(c))!.split(',').map(Number);
        return { row: row!, col: col! };
    };
    it('a new grid: given letters at the crossings for beginners, an entry selected on its first empty cell', () => {
        const s = start(2, 4);
        expect(s.status).toBe('playing');
        expect(s.activeEntryId).toBe(s.puzzle.entries[0]!.id);
        const crossings = s.puzzle.entries.flatMap(getEntryCells).map(c => `${c.row},${c.col}`)
            .filter((c, i, all) => all.indexOf(c) !== i);
        for (const c of crossings) {
            const [row, col] = c.split(',').map(Number);
            expect(s.cells[row!]![col!]).toEqual({ value: s.puzzle.solution[row!]![col!], given: true, revealed: false, locked: true });
        }
        expect(s.cells[s.activeCell!.row]![s.activeCell!.col]!.value).toBe('');
        // Level 3: nothing given.
        const hard = start(3, 4);
        expect(hard.cells.flat().filter(c => c?.given)).toHaveLength(0);
        // Inactive cells are null.
        s.puzzle.solution.forEach((row, r) => row.forEach((x, c) => expect(s.cells[r]![c] === null).toBe(x === null)));
    });
    it('UX 01: a second touch on a crossing switches across and down', () => {
        const s = start(1, 9, 'fr', 1), x = intersection(s);
        // The crossing is given on level 1, it can still be touched.
        const first = selectCell(s, x);
        const second = selectCell(first, x);
        expect(second.activeEntryId).not.toBe(first.activeEntryId);
        expect(selectCell(second, x).activeEntryId).toBe(first.activeEntryId);
        // A touch on an inactive cell changes nothing.
        const empties = s.puzzle.solution.flatMap((row, r) => row.flatMap((v, c) => v === null ? [{ row: r, col: c }] : []));
        expect(empties.length).toBeGreaterThan(0);
        expect(selectCell(s, empties[0]!)).toBe(s);
    });
    it('UX 02: typing advances in the active word, a crossing letter is shared, erasing comes back', () => {
        let s = start(3, 21);
        const e = s.puzzle.entries[0]!, cells = getEntryCells(e);
        s = selectEntry(s, e.id);
        s = applyLetter(s, 'z').state;
        expect(s.cells[cells[0]!.row]![cells[0]!.col]!.value).toBe('Z');
        expect(s.activeCell).toEqual(cells[1]);
        s = applyLetter(s, 'É').state;
        expect(s.cells[cells[1]!.row]![cells[1]!.col]!.value).toBe('É');
        s = eraseLetter(s);
        expect(s.cells[cells[1]!.row]![cells[1]!.col]!.value).toBe('');
        expect(s.activeCell).toEqual(cells[1]);
        s = eraseLetter(s);
        expect(s.cells[cells[0]!.row]![cells[0]!.col]!.value).toBe('');
        expect(s.activeCell).toEqual(cells[0]);
        // Not a letter: refused, nothing changes.
        const refused = applyLetter(s, '7');
        expect(refused.state).toBe(s);
        expect(refused.events).toEqual([{ kind: 'refus' }]);
        // A letter at a crossing is seen by both words.
        const other = s.puzzle.entries.find(o => o.id !== e.id && getEntryCells(o).some(c => cells.some(d => d.row === c.row && d.col === c.col)))!;
        const shared = getEntryCells(other).find(c => cells.some(d => d.row === c.row && d.col === c.col))!;
        s = applyLetter(selectCell(selectEntry(s, e.id), shared), 'Q').state;
        s = selectEntry(s, other.id);
        expect(s.cells[shared.row]![shared.col]!.value).toBe('Q');
    });
    it('typing after a touch on a given letter fills the first empty cell of the word, even when the given letter ends it', () => {
        for (let seed = 0; seed < 200; seed++) {
            const s = start(1, seed, 'fr', 1);
            const given = s.puzzle.entries.flatMap(getEntryCells).find(c => s.cells[c.row]![c.col]!.given)!;
            for (const touched of [selectCell(s, given), selectCell(selectCell(s, given), given)]) {
                const entry = s.puzzle.entries.find(e => e.id === touched.activeEntryId)!;
                const firstEmpty = getEntryCells(entry).find(c => !touched.cells[c.row]![c.col]!.locked)!;
                const typed = applyLetter(touched, solved(s, firstEmpty));
                expect(typed.events[0], `seed ${seed}`).toEqual({ kind: 'lettre', cell: firstEmpty });
            }
        }
    });
    it('level 1 shows its lone word across, as it is read', () => {
        for (let seed = 0; seed < 200; seed++) expect(generatePuzzle(1, seed, 'fr', 0).entries[0]!.direction).toBe('across');
    });
    it('a full word is checked by itself: found, then locked (UX 03), and the next word is selected', () => {
        let s = start(3, 5);
        const e = s.puzzle.entries[0]!;
        s = typeEntry(s, e.id);
        expect(s.completedEntryIds).toContain(e.id);
        for (const c of getEntryCells(e)) expect(s.cells[c.row]![c.col]!.locked).toBe(true);
        expect(s.activeEntryId).not.toBe(e.id);
        // UX 03: a locked letter cannot be changed nor erased.
        const c0 = getEntryCells(e)[0]!;
        const tried = applyLetter(selectCell(selectEntry(s, e.id), c0), 'W').state;
        expect(tried.cells[c0.row]![c0.col]!.value).toBe(solved(s, c0));
        const erased = eraseLetter(selectCell(selectEntry(s, e.id), c0));
        expect(erased.cells[c0.row]![c0.col]!.value).toBe(solved(s, c0));
    });
    it('UX 04: a wrong word gets a neutral help, nothing is lost and the wrong letter is never locked', () => {
        let s = start(3, 8);
        const e = s.puzzle.entries[0]!, cells = getEntryCells(e);
        s = selectEntry(s, e.id);
        let events: ReturnType<typeof applyLetter>['events'] = [];
        for (const c of cells) {
            const right = solved(s, c), wrong = right === 'A' ? 'B' : 'A';
            ({ state: s, events } = applyLetter(selectCell(selectEntry(s, e.id), c), c === cells.at(-1) ? wrong : right));
        }
        expect(events.map(x => x.kind)).toContain('erreur');
        const last = cells.at(-1)!;
        expect(s.errorCells).toEqual([last]);
        expect(s.cells[last.row]![last.col]!.locked).toBe(false);
        expect(s.completedEntryIds).not.toContain(e.id);
        expect(computeProgress(s).completed).toBe(0);
        // Correcting the letter finds the word and clears the error.
        s = applyLetter(selectCell(selectEntry(s, e.id), last), solved(s, last)).state;
        expect(s.completedEntryIds).toContain(e.id);
        expect(s.errorCells).toEqual([]);
    });
    it('UX 05: validating a found word again gives no second reward', () => {
        let s = start(2, 3);
        const e = s.puzzle.entries[0]!;
        s = typeEntry(s, e.id);
        const again = validateEntry(s, e.id);
        expect(again.events).toEqual([{ kind: 'deja', entryId: e.id }]);
        expect(again.state.completedEntryIds.filter(id => id === e.id)).toHaveLength(1);
    });
    it('finishing every word completes the grid, once', () => {
        let s = start(2, 11);
        let events: { kind: string }[] = [];
        for (const e of s.puzzle.entries) {
            if (s.completedEntryIds.includes(e.id)) continue;
            s = selectEntry(s, e.id);
            for (const c of getEntryCells(e)) if (!s.cells[c.row]![c.col]!.locked) ({ state: s, events } = applyLetter(selectCell(selectEntry(s, e.id), c), solved(s, c)));
        }
        expect(events.filter(x => x.kind === 'fini')).toHaveLength(1);
        expect(s.status).toBe('completed');
        expect(computeProgress(s)).toMatchObject({ completed: s.puzzle.entries.length, total: s.puzzle.entries.length, ratio: 1 });
        expect(applyLetter(s, 'A').state).toBe(s);
    });
    it('PED 02: the hint reveals one missing letter, locks it, and play can go on to the end', () => {
        let s = start(3, 31);
        const before = computeProgress(s);
        const { state, events } = revealHint(s);
        expect(state.hintsUsed).toBe(1);
        const revealed = state.cells.flat().filter(c => c?.revealed);
        expect(revealed).toHaveLength(1);
        expect(revealed[0]!.locked).toBe(true);
        expect(events[0]).toMatchObject({ kind: 'indice' });
        expect(computeProgress(state).filled).toBe(before.filled + 1);
        // All hints in a row finish the grid.
        s = state;
        for (let i = 0; i < 60 && s.status !== 'completed'; i++) s = revealHint(s).state;
        expect(s.status).toBe('completed');
        expect(revealHint(s).state).toBe(s);
    });
    it('the progress is idempotent and counts only correct words', () => {
        const s = start(3, 2);
        expect(computeProgress(s)).toEqual(computeProgress(s));
        expect(computeProgress(s).completed).toBe(0);
    });
    it('Tab goes to the next unfinished word, then back to the first', () => {
        const s = start(3, 40);
        const ids = s.puzzle.entries.map(e => e.id);
        expect(nextEntry(s).activeEntryId).toBe(ids[1]);
        expect(nextEntry(selectEntry(s, ids.at(-1)!)).activeEntryId).toBe(ids[0]);
        expect(nextEntry(s, -1).activeEntryId).toBe(ids.at(-1));
    });
    it('the letters offered on levels 1 and 2: every missing letter of the word plus a few others', () => {
        for (let seed = 0; seed < 100; seed++) for (const id of [1, 2]) {
            const s = start(id, seed);
            const entry = s.puzzle.entries.find(e => e.id === s.activeEntryId)!;
            const missing = new Set(getEntryCells(entry).filter(c => !s.cells[c.row]![c.col]!.locked).map(c => solved(s, c)));
            const offered = letterChoices(s);
            for (const letter of missing) expect(offered).toContain(letter);
            expect(new Set(offered).size).toBe(offered.length);
            expect(offered.length).toBe(missing.size + levelOf(id).distractors);
            expect(letterChoices(s)).toEqual(offered);
        }
    });
    it('the alphabet of level 3 has every letter its words need', () => {
        for (const language of ['fr', 'en'] as const) {
            const keys = keyboardLetters(3, language);
            expect(keys.slice(0, 26).join('')).toBe('ABCDEFGHIJKLMNOPQRSTUVWXYZ');
            const needed = new Set(wordsOfLevel(3, language).flatMap(w => graphemes(w.word)));
            for (const letter of needed) expect(keys).toContain(letter);
            // Four rows of seven keys with the eraser: the grid keeps its room on a 360 × 569 phone.
            expect(keys.length).toBeLessThanOrEqual(27);
            // The alphabet keyboard has A to Z and É: a word with another accent (ÂNE, ZÈBRE, ÎLE) stays on the levels
            // that offer its letters; the pictured words of the shared sheets that fit play on level 3 too.
            for (const w of wordsOfLevel(3, language)) expect(graphemes(w.word).every(l => /^[A-ZÉ]$/u.test(l)), w.word).toBe(true);
            expect(wordsOfLevel(3, language).filter(w => w.image.startsWith('motscourts-')).length).toBeGreaterThanOrEqual(40);
            expect(wordsOfLevel(1, language).some(w => w.image.startsWith('motscourts-'))).toBe(true);
        }
    });
});

describe('save (spec § 9 and § 18 DB 01)', () => {
    it('a saved game comes back as it was, grid snapshot included', () => {
        let s = start(3, 14);
        s = applyLetter(selectEntry(s, s.puzzle.entries[1]!.id), 'A').state;
        s = revealHint(s).state;
        expect(parseSaved(JSON.stringify(s))).toEqual(s);
    });
    it('a broken or forged save is refused', () => {
        const s = start(2, 14);
        for (const raw of [null, '', '{', '[]', '{"level":2}',
            JSON.stringify({ ...s, level: 9 }),
            JSON.stringify({ ...s, cells: s.cells.slice(1) }),
            JSON.stringify({ ...s, puzzle: { ...s.puzzle, entries: [] } }),
            JSON.stringify({ ...s, cells: s.cells.map(r => r.map(c => c && { ...c, value: '<img>' })) }),
            JSON.stringify({ ...s, activeEntryId: 'nope' })]) {
            expect(parseSaved(raw), String(raw).slice(0, 40)).toBeNull();
        }
    });
});
