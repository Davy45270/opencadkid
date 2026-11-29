import { makeRng, shuffle } from '../rng';

/** Crossword for children: pure engine. Grids, numbering, selection, typing, checking, hints and save. */
export type Language = 'fr' | 'en';
export type Direction = 'across' | 'down';
export interface Coord { row: number; col: number }
export interface Entry { id: string; wordId: string; number: number; start: Coord; direction: Direction; length: number }
export interface Clue { word: string; image: string | null }
export interface Puzzle {
    id: string;
    seed: string;
    generatorVersion: string;
    dictionaryVersion: string;
    rows: number;
    cols: number;
    solution: (string | null)[][];
    entries: Entry[];
    /** Snapshot of the clues: a later dictionary never changes a saved grid. */
    clues: Record<string, Clue>;
    fallback: boolean;
}
export interface CellState { value: string; given: boolean; revealed: boolean; locked: boolean }

export interface Level {
    id: number;
    name: Record<Language, string>;
    maxSize: number;
    minWords: number;
    maxWords: number;
    /** Fixed word counts, one grid after the other (the tutorial of level 1), or null for one grid of min…max words. */
    steps: readonly number[] | null;
    help: 'letters' | 'alphabet';
    distractors: number;
    prefill: boolean;
    audio: boolean;
}

export const levels: readonly Level[] = [
    { id: 1, name: { fr: 'Découverte', en: 'Discovery' }, maxSize: 4, minWords: 1, maxWords: 2, steps: [1, 2], help: 'letters', distractors: 1, prefill: true, audio: true },
    { id: 2, name: { fr: 'Apprenti', en: 'Apprentice' }, maxSize: 5, minWords: 2, maxWords: 3, steps: null, help: 'letters', distractors: 2, prefill: true, audio: true },
    { id: 3, name: { fr: 'Explorateur', en: 'Explorer' }, maxSize: 6, minWords: 3, maxWords: 5, steps: null, help: 'alphabet', distractors: 0, prefill: false, audio: false },
];
export function levelOf(id: number): Level {
    const level = levels.find(item => item.id === id);
    if (!level) throw new RangeError(`Unknown level ${id}`);
    return level;
}
export const stepsOf = (level: Level): number => level.steps?.length ?? 1;

export type Records = Partial<Record<number, 1>>;
export const isUnlocked = (_records: Records, id: number): boolean => levels.some(level => level.id === id);
export function complete(records: Records, id: number): Records {
    return isUnlocked(records, id) ? { ...records, [id]: 1 } : records;
}
export function parseRecords(raw: string | null): Records {
    const records: Records = {};
    try {
        const saved: unknown = JSON.parse(raw ?? 'null');
        if (saved && typeof saved === 'object' && !Array.isArray(saved)) {
            for (const { id } of levels) if (Object.hasOwn(saved, id) && (saved as Records)[id] === 1) records[id] = 1;
        }
    } catch { /* An unreadable save starts fresh. */ }
    return records;
}

/** One cell per letter: NFC, upper case, code points (É, Ç and Œ are one code point each once composed). */
export function graphemes(word: string): string[] {
    return Array.from(word.normalize('NFC').toUpperCase());
}

// Every word has its picture, cut from the asset sheet of the game: id (= picture), French, English.
const words: readonly (readonly [string, string, string])[] = [
    ['chat', 'CHAT', 'CAT'], ['chien', 'CHIEN', 'DOG'], ['cheval', 'CHEVAL', 'HORSE'], ['pomme', 'POMME', 'APPLE'],
    ['fusee', 'FUSÉE', 'ROCKET'], ['arbre', 'ARBRE', 'TREE'], ['fleur', 'FLEUR', 'FLOWER'], ['casque', 'CASQUE', 'HELMET'],
    ['coffre', 'COFFRE', 'CHEST'], ['flocon', 'FLOCON', 'SNOWFLAKE'], ['sapin', 'SAPIN', 'FIR'], ['maison', 'MAISON', 'HOUSE'],
    ['avion', 'AVION', 'PLANE'], ['bateau', 'BATEAU', 'BOAT'], ['vague', 'VAGUE', 'WAVE'], ['volcan', 'VOLCAN', 'VOLCANO'],
    ['loupe', 'LOUPE', 'MAGNIFIER'], ['potion', 'POTION', 'POTION'], ['livre', 'LIVRE', 'BOOK'], ['note', 'NOTE', 'NOTE'],
    ['ballon', 'BALLON', 'BALL'],
];
// The short words of the first level, drawn on their own sheet and shared with the word search.
const shortWords: readonly (readonly [string, string, string])[] = [
    ['lit', 'LIT', 'BED'], ['bus', 'BUS', 'BUS'], ['nid', 'NID', 'NEST'], ['roi', 'ROI', 'KING'], ['ours', 'OURS', 'BEAR'],
    ['lune', 'LUNE', 'MOON'], ['lion', 'LION', 'LION'], ['velo', 'VÉLO', 'BIKE'], ['bol', 'BOL', 'BOWL'], ['ane', 'ÂNE', 'DONKEY'],
    ['cle', 'CLÉ', 'KEY'], ['oie', 'OIE', 'GOOSE'], ['rat', 'RAT', 'RAT'], ['loup', 'LOUP', 'WOLF'], ['sac', 'SAC', 'BAG'],
    ['pied', 'PIED', 'FOOT'],
];
export interface Word { id: string; word: string; image: string }
const entriesOf = (index: 1 | 2): Word[] => [
    ...words.map(item => ({ id: item[0], word: item[index], image: `motscroises-mot-${item[0]}.webp` })),
    ...shortWords.map(item => ({ id: item[0], word: item[index], image: `motscourts-${item[0]}.webp` })),
];
export const dictionary: readonly Word[] = entriesOf(1);
const english: readonly Word[] = entriesOf(2);
export const dictionaryOf = (language: Language): readonly Word[] => language === 'fr' ? dictionary : english;
/**
 * The words a level draws from: those that fit its grid. The short words of their own sheet stay on the levels that
 * offer their letters: on the alphabet keyboard an accent such as Â would add a fifth row of keys.
 */
export function wordsOfLevel(levelId: number, language: Language): readonly Word[] {
    const level = levelOf(levelId);
    return dictionaryOf(language).filter(item => graphemes(item.word).length <= level.maxSize &&
        (level.help === 'letters' || !item.image.startsWith('motscourts-')));
}
export const generatorVersion = '1';
export const dictionaryVersion = '2';

export interface Placement { word: string; row: number; col: number; direction: Direction }
const step = (direction: Direction): [number, number] => direction === 'across' ? [0, 1] : [1, 0];
export function getEntryCells(entry: Pick<Entry, 'start' | 'direction' | 'length'>): Coord[] {
    const [dr, dc] = step(entry.direction);
    return Array.from({ length: entry.length }, (_, i) => ({ row: entry.start.row + dr * i, col: entry.start.col + dc * i }));
}
const same = (a: Coord, b: Coord): boolean => a.row === b.row && a.col === b.col;

/** Runs of two letters or more, in rows then columns, read from a board alone. */
function runsOf(rows: number, cols: number, at: (row: number, col: number) => boolean): { row: number; col: number; direction: Direction; length: number }[] {
    const out: { row: number; col: number; direction: Direction; length: number }[] = [];
    for (let row = 0; row < rows; row++) for (let col = 0; col < cols; col++) {
        if (!at(row, col)) continue;
        for (const direction of ['across', 'down'] as const) {
            const [dr, dc] = step(direction);
            const r0 = row - dr, c0 = col - dc;
            if (r0 >= 0 && c0 >= 0 && at(r0, c0)) continue;
            let length = 0;
            while (row + dr * length < rows && col + dc * length < cols && at(row + dr * length, col + dc * length)) length++;
            if (length > 1) out.push({ row, col, direction, length });
        }
    }
    return out;
}

/**
 * Lays out every word on a square of `maxSize`, each one crossing a word already placed, by bounded backtracking.
 * Refuses a letter conflict, a parallel overlap, a lateral contact and an accidental extension: every run of letters
 * must be one of the words. Returns null when the words cannot all be placed within the budget.
 */
export function layout(list: readonly string[], maxSize: number, rng: () => number, budget = 6000): Placement[] | null {
    return search(list, list.length, maxSize, rng, budget);
}

/**
 * Picks `count` words of `pool` (in the order given) and lays them out, each crossing a word already placed: the
 * words that cannot cross are skipped for the next ones of the pool.
 */
export function layoutFrom(pool: readonly string[], count: number, maxSize: number, rng: () => number, budget = 1500): Placement[] | null {
    return search(pool, count, maxSize, rng, budget);
}

function search(list: readonly string[], count: number, maxSize: number, rng: () => number, budget: number): Placement[] | null {
    const all = list.length === count;
    const shuffled = list.map(word => ({ word, letters: graphemes(word) }));
    const items = all ? shuffle(shuffled, rng).sort((a, b) => b.letters.length - a.letters.length) : shuffled;
    if (!items.length || count > items.length || items.some(item => item.letters.length > maxSize || item.letters.length < 2)) return null;
    const used = new Set<number>();
    const board = new Map<number, string>();
    // Directions already running through a cell: 1 across, 2 down.
    const runs = new Map<number, number>();
    const placed: Placement[] = [];
    const inside = (row: number, col: number): boolean => row >= 0 && col >= 0 && row < maxSize && col < maxSize;
    const at = (row: number, col: number): boolean => inside(row, col) && board.has(row * maxSize + col);
    /**
     * The usual crossword rules, checked locally: the cells just before and after the word are empty; a shared cell
     * has the same letter and is not already crossed in this direction (no parallel overlap); a new cell has no
     * neighbour across the word (no lateral contact). The whole board is read again once every word is placed.
     */
    function fits(letters: readonly string[], row: number, col: number, direction: Direction, crossing: boolean): boolean {
        const [dr, dc] = step(direction), bit = direction === 'across' ? 1 : 2;
        const endRow = row + dr * (letters.length - 1), endCol = col + dc * (letters.length - 1);
        if (!inside(row, col) || !inside(endRow, endCol)) return false;
        if (at(row - dr, col - dc) || at(endRow + dr, endCol + dc)) return false;
        let crossed = 0;
        for (let i = 0; i < letters.length; i++) {
            const r = row + dr * i, c = col + dc * i, cell = r * maxSize + c;
            const existing = board.get(cell);
            if (existing === undefined) {
                if (at(r + dc, c + dr) || at(r - dc, c - dr)) return false;
                continue;
            }
            if (existing !== letters[i] || (runs.get(cell)! & bit)) return false;
            crossed++;
        }
        return crossed < letters.length && (!crossing || crossed > 0);
    }
    function consistent(): boolean {
        const declared = new Set(placed.map(p => `${p.row},${p.col},${p.direction},${graphemes(p.word).length}`));
        const found = runsOf(maxSize, maxSize, at);
        return found.length === declared.size && found.every(r => declared.has(`${r.row},${r.col},${r.direction},${r.length}`));
    }
    function place(index: number): boolean {
        if (index === count) return consistent();
        // A fixed list: the next word. A pool: any word not used yet, in the order of the pool.
        const choices = all ? [index] : items.map((_, i) => i).filter(i => !used.has(i));
        for (const choice of choices) {
            if (budget <= 0) return false;
            used.add(choice);
            if (placeWord(index, items[choice]!)) return true;
            used.delete(choice);
            if (all) return false;
        }
        return false;
    }
    function placeWord(index: number, { word, letters }: { word: string; letters: string[] }): boolean {
        // Looking for the places of a word costs one unit of the budget too.
        if (budget-- <= 0) return false;
        const candidates: [number, number, Direction][] = [];
        for (const direction of ['across', 'down'] as const) {
            for (let row = 0; row < maxSize; row++) for (let col = 0; col < maxSize; col++) {
                if (fits(letters, row, col, direction, index > 0)) candidates.push([row, col, direction]);
            }
        }
        for (const [row, col, direction] of shuffle(candidates, rng)) {
            if (budget-- <= 0) return false;
            const [dr, dc] = step(direction);
            const added: number[] = [], bit = direction === 'across' ? 1 : 2;
            letters.forEach((letter, i) => {
                const cell = (row + dr * i) * maxSize + col + dc * i;
                if (!board.has(cell)) { board.set(cell, letter); added.push(cell); }
                runs.set(cell, (runs.get(cell) ?? 0) | bit);
            });
            placed.push({ word, row, col, direction });
            if (place(index + 1)) return true;
            placed.pop();
            letters.forEach((_, i) => {
                const cell = (row + dr * i) * maxSize + col + dc * i;
                runs.set(cell, runs.get(cell)! & ~bit);
            });
            for (const cell of added) { board.delete(cell); runs.delete(cell); }
        }
        return false;
    }
    return place(0) ? placed : null;
}

const wordIdOf = (word: string): string =>
    [...dictionary, ...english].find(item => item.word === word)?.id ??
    word.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const clueOf = (word: string): Clue => ({ word, image: [...dictionary, ...english].find(item => item.word === word)?.image ?? null });

/** Crops the placements to their bounding box, then numbers the start cells in row then column order. */
export function toPuzzle(placements: readonly Placement[], meta: { id: string; seed: string; fallback?: boolean }): Puzzle {
    const spans = placements.map(p => {
        const length = graphemes(p.word).length, [dr, dc] = step(p.direction);
        return { ...p, length, endRow: p.row + dr * (length - 1), endCol: p.col + dc * (length - 1) };
    });
    const top = Math.min(...spans.map(p => p.row)), left = Math.min(...spans.map(p => p.col));
    const rows = Math.max(...spans.map(p => p.endRow)) - top + 1, cols = Math.max(...spans.map(p => p.endCol)) - left + 1;
    const solution: (string | null)[][] = Array.from({ length: rows }, () => Array<string | null>(cols).fill(null));
    for (const p of spans) {
        const [dr, dc] = step(p.direction);
        graphemes(p.word).forEach((letter, i) => { solution[p.row - top + dr * i]![p.col - left + dc * i] ??= letter; });
    }
    const starts = [...new Set(spans.map(p => (p.row - top) * cols + p.col - left))].sort((a, b) => a - b);
    const entries = spans.map((p): Entry => {
        const start = { row: p.row - top, col: p.col - left };
        const number = starts.indexOf(start.row * cols + start.col) + 1;
        return { id: `${p.direction === 'across' ? 'h' : 'v'}${number}`, wordId: wordIdOf(p.word), number, start, direction: p.direction, length: p.length };
    }).sort((a, b) => a.number - b.number || (a.direction === 'across' ? -1 : 1));
    const clues = Object.fromEntries(spans.map(p => [wordIdOf(p.word), clueOf(p.word)]));
    return { id: meta.id, seed: meta.seed, generatorVersion, dictionaryVersion, rows, cols, solution, entries, clues, fallback: meta.fallback ?? false };
}

/** Everything wrong with a grid, read again from its solution: an empty list for a valid grid. */
export function validatePuzzle(p: Puzzle, options: { maxSize?: number } = {}): string[] {
    const issues: string[] = [];
    const maxSize = options.maxSize ?? Infinity;
    if (!Number.isInteger(p.rows) || !Number.isInteger(p.cols) || p.rows < 1 || p.cols < 1 || p.rows > maxSize || p.cols > maxSize) issues.push(`size ${p.rows}×${p.cols}`);
    if (!Array.isArray(p.solution) || p.solution.length !== p.rows || p.solution.some(row => !Array.isArray(row) || row.length !== p.cols)) return [...issues, 'solution shape'];
    if (!Array.isArray(p.entries) || !p.entries.length) return [...issues, 'no entry'];
    for (const row of p.solution) for (const letter of row) {
        if (letter !== null && (typeof letter !== 'string' || graphemes(letter).length !== 1 || letter !== letter.normalize('NFC') || !/^\p{Lu}$/u.test(letter))) issues.push(`letter ${letter}`);
    }
    const letterAt = (c: Coord): string | null | undefined => p.solution[c.row]?.[c.col];
    const ids = new Set<string>(), covered = new Set<string>();
    for (const e of p.entries) {
        if (ids.has(e.id)) issues.push(`${e.id}: duplicate id`);
        ids.add(e.id);
        if (e.length < 2 || !(['across', 'down'] as unknown[]).includes(e.direction)) { issues.push(`${e.id}: shape`); continue; }
        const cells = getEntryCells(e);
        if (cells.some(c => c.row < 0 || c.col < 0 || c.row >= p.rows || c.col >= p.cols)) { issues.push(`${e.id}: out of bounds`); continue; }
        if (cells.some(c => letterAt(c) === null)) issues.push(`${e.id}: hole`);
        cells.forEach(c => covered.add(`${c.row},${c.col}`));
        const clue = p.clues[e.wordId];
        if (!clue) issues.push(`${e.id}: no clue`);
        else if (cells.map(letterAt).join('') !== clue.word) issues.push(`${e.id}: letter conflict, reads ${cells.map(c => letterAt(c) ?? '#').join('')} for ${clue.word}`);
    }
    if (new Set(p.entries.map(e => e.wordId)).size !== p.entries.length) issues.push('a word twice');
    p.solution.forEach((row, r) => row.forEach((letter, c) => { if (letter !== null && !covered.has(`${r},${c}`)) issues.push(`stray letter ${r},${c}`); }));
    const declared = new Set(p.entries.map(e => `${e.start.row},${e.start.col},${e.direction},${e.length}`));
    const runs = runsOf(p.rows, p.cols, (r, c) => p.solution[r]![c] !== null).map(r => `${r.row},${r.col},${r.direction},${r.length}`);
    for (const run of runs) if (!declared.has(run)) issues.push(`undeclared run ${run}`);
    for (const entry of declared) if (!runs.includes(entry)) issues.push(`entry is not a run ${entry}`);
    const starts = [...new Set(p.entries.map(e => e.start.row * p.cols + e.start.col))].sort((a, b) => a - b);
    for (const e of p.entries) if (e.number !== starts.indexOf(e.start.row * p.cols + e.start.col) + 1) issues.push(`${e.id}: number ${e.number}`);
    const seen = new Set([0]), queue = [0];
    while (queue.length) {
        const cells = getEntryCells(p.entries[queue.pop()!]!);
        p.entries.forEach((e, i) => {
            if (!seen.has(i) && getEntryCells(e).some(c => cells.some(d => same(c, d)))) { seen.add(i); queue.push(i); }
        });
    }
    if (seen.size !== p.entries.length) issues.push('not connected');
    return issues;
}

const fallbackWords: Record<Language, Record<string, Placement[]>> = {
    fr: {
        '1/0': [{ word: 'CHAT', row: 0, col: 0, direction: 'across' }],
        '1/1': [{ word: 'CHAT', row: 2, col: 0, direction: 'across' }, { word: 'NOTE', row: 0, col: 3, direction: 'down' }],
        '2/0': [{ word: 'CHAT', row: 0, col: 0, direction: 'across' }, { word: 'CHIEN', row: 0, col: 0, direction: 'down' }, { word: 'NOTE', row: 4, col: 0, direction: 'across' }],
        '3/0': [{ word: 'CHEVAL', row: 0, col: 0, direction: 'across' }, { word: 'CHIEN', row: 0, col: 0, direction: 'down' }, { word: 'NOTE', row: 4, col: 0, direction: 'across' }],
    },
    en: {
        '1/0': [{ word: 'CAT', row: 0, col: 0, direction: 'across' }],
        '1/1': [{ word: 'CAT', row: 0, col: 0, direction: 'across' }, { word: 'TREE', row: 0, col: 2, direction: 'down' }],
        '2/0': [{ word: 'BOAT', row: 0, col: 0, direction: 'across' }, { word: 'BOOK', row: 0, col: 0, direction: 'down' }, { word: 'TREE', row: 0, col: 3, direction: 'down' }],
        '3/0': [{ word: 'HELMET', row: 0, col: 0, direction: 'across' }, { word: 'HOUSE', row: 0, col: 0, direction: 'down' }, { word: 'TREE', row: 0, col: 5, direction: 'down' }],
    },
};
const puzzleId = (levelId: number, step: number, seed: number, language: Language): string => `${language}-${levelId}-${step}-${seed}`;

export function fallbackPuzzle(levelId: number, step: number, seed: number, language: Language = 'fr'): Puzzle {
    levelOf(levelId);
    const placements = fallbackWords[language][`${levelId}/${step}`];
    if (!placements) throw new RangeError(`No fallback for level ${levelId} step ${step}`);
    return toPuzzle(placements, { id: puzzleId(levelId, step, seed, language), seed: String(seed), fallback: true });
}

export function generatePuzzle(levelId: number, seed: number, language: Language = 'fr', step = 0): Puzzle {
    const level = levelOf(levelId);
    if (!Number.isInteger(step) || step < 0 || step >= stepsOf(level)) throw new RangeError(`Unknown step ${step}`);
    const pool = wordsOfLevel(level.id, language);
    for (let attempt = 0; attempt < 16; attempt++) {
        const rng = makeRng(seed + Math.imul(attempt, 0x9e3779b9));
        const drawn = level.minWords + Math.floor(rng() * (level.maxWords - level.minWords + 1));
        // After a few failures, one word fewer, never under the minimum of the level.
        const count = level.steps ? level.steps[step]! : Math.max(level.minWords, drawn - Math.floor(attempt / 4));
        const chosen = shuffle(pool, rng).map(item => item.word);
        const placed = layoutFrom(chosen, count, level.maxSize, rng);
        if (!placed) continue;
        // A word alone is shown across, as it is read.
        if (placed.length === 1) placed[0] = { ...placed[0]!, row: 0, col: 0, direction: 'across' };
        const puzzle = toPuzzle(placed, { id: puzzleId(levelId, step, seed, language), seed: String(seed) });
        if (!validatePuzzle(puzzle, { maxSize: level.maxSize }).length) return puzzle;
    }
    return fallbackPuzzle(levelId, step, seed, language);
}

/** A list that cannot all cross becomes several small grids: no word is ever left out. */
export function puzzlesForList(list: readonly string[], maxSize: number, seed: number): Puzzle[] {
    const rng = makeRng(seed);
    const whole = layout(list, maxSize, rng);
    const groups: string[][] = [];
    if (whole) groups.push([...list]);
    else for (const word of list) {
        const group = groups.find(g => layout([...g, word], maxSize, makeRng(seed)));
        if (group) group.push(word); else groups.push([word]);
    }
    return groups.map((group, i) => {
        const placed = group.length > 1 ? layout(group, maxSize, makeRng(seed))! : [{ word: group[0]!, row: 0, col: 0, direction: 'across' as const }];
        return toPuzzle(placed, { id: `list-${seed}-${i}`, seed: String(seed) });
    });
}

export interface State {
    level: number;
    step: number;
    language: Language;
    puzzle: Puzzle;
    cells: (CellState | null)[][];
    activeEntryId: string | null;
    activeCell: Coord | null;
    completedEntryIds: string[];
    hintsUsed: number;
    errorCells: Coord[];
    status: 'playing' | 'completed';
}
export type Event = { kind: 'lettre'; cell: Coord }
    | { kind: 'refus' }
    | { kind: 'mot'; entryId: string; wordId: string }
    | { kind: 'erreur'; entryId: string; cells: Coord[] }
    | { kind: 'incomplet'; entryId: string }
    | { kind: 'deja'; entryId: string }
    | { kind: 'indice'; cell: Coord }
    | { kind: 'fini' };
type Result = { state: State; events: Event[] };

export const entryOf = (state: State, id: string | null): Entry | undefined => state.puzzle.entries.find(e => e.id === id);
export const entriesAt = (puzzle: Puzzle, coord: Coord): Entry[] => puzzle.entries.filter(e => getEntryCells(e).some(c => same(c, coord)));
const cellAt = (state: State, c: Coord): CellState | null | undefined => state.cells[c.row]?.[c.col];
const editable = (state: State, c: Coord): boolean => cellAt(state, c)?.locked === false;
const solutionAt = (state: State, c: Coord): string => state.puzzle.solution[c.row]![c.col]!;
const withCell = (state: State, c: Coord, cell: CellState): (CellState | null)[][] =>
    state.cells.map((row, r) => r === c.row ? row.map((x, k) => k === c.col ? cell : x) : row);
const withoutError = (errors: Coord[], cells: Coord[]): Coord[] => errors.filter(e => !cells.some(c => same(c, e)));

function firstCell(state: State, entry: Entry): Coord {
    const cells = getEntryCells(entry);
    return cells.find(c => editable(state, c) && !cellAt(state, c)!.value) ?? cells.find(c => editable(state, c)) ?? cells[0]!;
}

export function start(levelId: number, seed: number, language: Language = 'fr', step = 0): State {
    return fromPuzzle(levelId, step, language, generatePuzzle(levelId, seed, language, step));
}
export function fromPuzzle(levelId: number, step: number, language: Language, puzzle: Puzzle): State {
    const level = levelOf(levelId);
    const counts = new Map<string, number>();
    for (const e of puzzle.entries) for (const c of getEntryCells(e)) counts.set(`${c.row},${c.col}`, (counts.get(`${c.row},${c.col}`) ?? 0) + 1);
    const cells = puzzle.solution.map((row, r) => row.map((letter, c): CellState | null => {
        if (letter === null) return null;
        const given = level.prefill && (counts.get(`${r},${c}`) ?? 0) > 1;
        return { value: given ? letter : '', given, revealed: false, locked: given };
    }));
    let state: State = { level: levelId, step, language, puzzle, cells, activeEntryId: null, activeCell: null, completedEntryIds: [], hintsUsed: 0, errorCells: [], status: 'playing' };
    state = { ...state, completedEntryIds: puzzle.entries.filter(e => getEntryCells(e).every(c => cells[c.row]![c.col]!.locked)).map(e => e.id) };
    const first = puzzle.entries.find(e => !state.completedEntryIds.includes(e.id)) ?? puzzle.entries[0]!;
    return selectEntry(state, first.id);
}

export function selectEntry(state: State, id: string): State {
    const entry = entryOf(state, id);
    if (!entry || state.status !== 'playing') return state;
    return { ...state, activeEntryId: entry.id, activeCell: firstCell(state, entry) };
}

/** A touch on a cell selects its word; a second touch on the same crossing switches across and down. */
export function selectCell(state: State, coord: Coord): State {
    if (state.status !== 'playing' || !cellAt(state, coord)) return state;
    const here = entriesAt(state.puzzle, coord);
    if (!here.length) return state;
    const active = entryOf(state, state.activeEntryId);
    if (state.activeCell && same(state.activeCell, coord) && here.length > 1) {
        const other = here.find(e => e.id !== active?.id) ?? here[0]!;
        return { ...state, activeEntryId: other.id, activeCell: coord };
    }
    const keep = here.find(e => e.direction === active?.direction) ?? here[0]!;
    return { ...state, activeEntryId: keep.id, activeCell: coord };
}

/** Tab: the next unfinished word (or the previous one with -1), round the grid. */
export function nextEntry(state: State, delta: 1 | -1 = 1): State {
    const list = state.puzzle.entries, from = Math.max(0, list.findIndex(e => e.id === state.activeEntryId));
    for (let i = 1; i <= list.length; i++) {
        const entry = list[(from + delta * i + list.length * 2) % list.length]!;
        if (!state.completedEntryIds.includes(entry.id)) return selectEntry(state, entry.id);
    }
    return state;
}

export function validateEntry(state: State, id: string): Result {
    const entry = entryOf(state, id);
    if (!entry || state.status !== 'playing') return { state, events: [] };
    if (state.completedEntryIds.includes(id)) return { state, events: [{ kind: 'deja', entryId: id }] };
    const cells = getEntryCells(entry);
    if (cells.some(c => !cellAt(state, c)!.value)) return { state, events: [{ kind: 'incomplet', entryId: id }] };
    const wrong = cells.filter(c => cellAt(state, c)!.value !== solutionAt(state, c));
    if (wrong.length) {
        return { state: { ...state, errorCells: [...withoutError(state.errorCells, wrong), ...wrong] }, events: [{ kind: 'erreur', entryId: id, cells: wrong }] };
    }
    let next: State = { ...state, cells: state.cells.map(row => row.map(cell => cell && { ...cell })), errorCells: withoutError(state.errorCells, cells) };
    for (const c of cells) next.cells[c.row]![c.col]!.locked = true;
    const events: Event[] = [];
    // A word may complete a crossing one whose last letters were all locked already.
    const done = state.puzzle.entries.filter(e => !state.completedEntryIds.includes(e.id) && getEntryCells(e).every(c => next.cells[c.row]![c.col]!.locked));
    for (const e of done) events.push({ kind: 'mot', entryId: e.id, wordId: e.wordId });
    next = { ...next, completedEntryIds: [...state.completedEntryIds, ...done.map(e => e.id)] };
    if (next.completedEntryIds.length === state.puzzle.entries.length) {
        events.push({ kind: 'fini' });
        return { state: { ...next, status: 'completed', activeEntryId: null, activeCell: null }, events };
    }
    if (next.completedEntryIds.includes(next.activeEntryId ?? '')) next = nextEntry(next);
    return { state: next, events };
}

function checkFull(state: State, coord: Coord, events: Event[]): Result {
    let current = state;
    for (const e of entriesAt(state.puzzle, coord)) {
        if (current.status !== 'playing' || current.completedEntryIds.includes(e.id)) continue;
        if (getEntryCells(e).some(c => !cellAt(current, c)!.value)) continue;
        const result = validateEntry(current, e.id);
        current = result.state;
        events.push(...result.events);
    }
    return { state: current, events };
}

export function applyLetter(state: State, raw: string): Result {
    if (state.status !== 'playing') return { state, events: [] };
    const letters = graphemes(raw);
    if (letters.length !== 1 || !/^\p{Lu}$/u.test(letters[0]!)) return { state, events: [{ kind: 'refus' }] };
    const entry = entryOf(state, state.activeEntryId);
    if (!entry || !state.activeCell) return { state, events: [{ kind: 'refus' }] };
    const cells = getEntryCells(entry);
    const from = Math.max(0, cells.findIndex(c => same(c, state.activeCell!)));
    // On a given or found letter, the letter goes to the first empty cell of the word (or the next free one).
    const target = editable(state, cells[from]!) ? cells[from]
        : cells.find(c => editable(state, c) && !cellAt(state, c)!.value) ?? cells.slice(from).find(c => editable(state, c)) ?? cells.find(c => editable(state, c));
    if (!target) return { state, events: [{ kind: 'refus' }] };
    const cell = cellAt(state, target)!;
    const index = cells.findIndex(c => same(c, target));
    const after = cells.slice(index + 1).find(c => editable(state, c)) ?? target;
    const next: State = {
        ...state, cells: withCell(state, target, { ...cell, value: letters[0]! }),
        activeCell: after, errorCells: withoutError(state.errorCells, [target]),
    };
    return checkFull(next, target, [{ kind: 'lettre', cell: target }]);
}

export function eraseLetter(state: State): State {
    const entry = entryOf(state, state.activeEntryId);
    if (state.status !== 'playing' || !entry || !state.activeCell) return state;
    const here = state.activeCell;
    let target: Coord | undefined = editable(state, here) && cellAt(state, here)!.value ? here : undefined;
    if (!target) {
        const cells = getEntryCells(entry), index = cells.findIndex(c => same(c, here));
        target = cells.slice(0, Math.max(0, index)).reverse().find(c => editable(state, c));
    }
    if (!target) return state;
    return { ...state, cells: withCell(state, target, { ...cellAt(state, target)!, value: '' }), activeCell: target, errorCells: withoutError(state.errorCells, [target]) };
}

/** Reveals one missing (or wrong) letter of the active word, locked; never a penalty. */
export function revealHint(state: State): Result {
    if (state.status !== 'playing') return { state, events: [] };
    const active = entryOf(state, state.activeEntryId);
    const entry = active && !state.completedEntryIds.includes(active.id) ? active
        : state.puzzle.entries.find(e => !state.completedEntryIds.includes(e.id));
    if (!entry) return { state, events: [] };
    const cells = getEntryCells(entry);
    const target = cells.find(c => editable(state, c) && cellAt(state, c)!.value !== solutionAt(state, c));
    if (!target) return validateEntry(state, entry.id);
    const revealed: State = {
        ...state, hintsUsed: state.hintsUsed + 1, activeEntryId: entry.id,
        cells: withCell(state, target, { value: solutionAt(state, target), given: false, revealed: true, locked: true }),
        errorCells: withoutError(state.errorCells, [target]),
    };
    const next = { ...revealed, activeCell: firstCell(revealed, entry) };
    return checkFull(next, target, [{ kind: 'indice', cell: target }]);
}

export function computeProgress(state: State): { cells: number; filled: number; correct: number; completed: number; total: number; ratio: number } {
    const coords = state.puzzle.solution.flatMap((row, r) => row.flatMap((letter, c) => letter === null ? [] : [{ row: r, col: c }]));
    const total = state.puzzle.entries.length, completed = state.completedEntryIds.length;
    return {
        cells: coords.length,
        filled: coords.filter(c => cellAt(state, c)!.value).length,
        correct: coords.filter(c => cellAt(state, c)!.value === solutionAt(state, c)).length,
        completed, total, ratio: total ? completed / total : 0,
    };
}

const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
/** Levels 1 and 2: the letters still missing in the active word, plus a few others, in a stable order. */
export function letterChoices(state: State): string[] {
    const entry = entryOf(state, state.activeEntryId);
    if (!entry || state.status !== 'playing') return [];
    const missing = [...new Set(getEntryCells(entry).filter(c => editable(state, c)).map(c => solutionAt(state, c)))];
    let hash = 2166136261;
    for (const char of `${state.puzzle.id}/${entry.id}`) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619);
    const rng = makeRng(hash >>> 0);
    const others = shuffle(alphabet.filter(letter => !missing.includes(letter)), rng).slice(0, levelOf(state.level).distractors);
    return shuffle([...missing, ...others], rng);
}

/** Level 3: the whole alphabet, then the accented letters that its words use. */
export function keyboardLetters(levelId: number, language: Language): string[] {
    const level = levelOf(levelId);
    const accents = new Set(wordsOfLevel(level.id, language).flatMap(item => graphemes(item.word)).filter(letter => !alphabet.includes(letter)));
    return [...alphabet, ...[...accents].sort((a, b) => a.localeCompare(b, 'fr'))];
}

type Raw = Record<string, unknown>;
const isObject = (value: unknown): value is Raw => !!value && typeof value === 'object' && !Array.isArray(value);
const isCoord = (value: unknown, solution: (string | null)[][]): value is Coord =>
    isObject(value) && Number.isInteger(value.row) && Number.isInteger(value.col) &&
    typeof solution[value.row as number]?.[value.col as number] === 'string';
const isCell = (value: unknown, letter: string | null): boolean => {
    if (letter === null) return value === null;
    return isObject(value) && typeof value.value === 'string' && (value.value === '' || /^\p{Lu}$/u.test(value.value)) &&
        typeof value.given === 'boolean' && typeof value.revealed === 'boolean' && typeof value.locked === 'boolean' &&
        (!value.locked || value.value === letter);
};
/** A saved game, checked field by field; anything broken or forged gives null. */
export function parseSaved(raw: string | null): State | null {
    try {
        const s: unknown = JSON.parse(raw ?? 'null');
        if (!isObject(s) || typeof s.level !== 'number') return null;
        const level = levelOf(s.level);
        const { step, language, puzzle: p, cells, activeEntryId, activeCell, completedEntryIds, hintsUsed, errorCells, status } = s;
        if (typeof step !== 'number' || !Number.isInteger(step) || step < 0 || step >= stepsOf(level)) return null;
        if (language !== 'fr' && language !== 'en') return null;
        if (!isObject(p) || typeof p.id !== 'string' || typeof p.seed !== 'string' || typeof p.fallback !== 'boolean' ||
            typeof p.generatorVersion !== 'string' || typeof p.dictionaryVersion !== 'string' || !isObject(p.clues) ||
            !Array.isArray(p.solution) || !Array.isArray(p.entries)) return null;
        const puzzle = p as unknown as Puzzle;
        if (validatePuzzle(puzzle, { maxSize: level.maxSize }).length) return null;
        const known = new Map(dictionaryOf(language).map(item => [item.id, item]));
        for (const e of puzzle.entries) {
            const clue = puzzle.clues[e.wordId], word = known.get(e.wordId);
            if (!clue || !word || clue.word !== word.word || clue.image !== word.image) return null;
        }
        if (!Array.isArray(cells) || cells.length !== puzzle.rows) return null;
        for (let r = 0; r < puzzle.rows; r++) {
            const row: unknown = cells[r];
            if (!Array.isArray(row) || row.length !== puzzle.cols) return null;
            for (let c = 0; c < puzzle.cols; c++) if (!isCell(row[c], puzzle.solution[r]![c]!)) return null;
        }
        const ids: unknown[] = puzzle.entries.map(e => e.id);
        if (activeEntryId !== null && !ids.includes(activeEntryId)) return null;
        if (activeCell !== null && !isCoord(activeCell, puzzle.solution)) return null;
        if (!Array.isArray(completedEntryIds) || completedEntryIds.some(id => !ids.includes(id))) return null;
        if (typeof hintsUsed !== 'number' || !Number.isInteger(hintsUsed) || hintsUsed < 0) return null;
        if (!Array.isArray(errorCells) || errorCells.some(c => !isCoord(c, puzzle.solution))) return null;
        if (status !== 'playing' && status !== 'completed') return null;
        return {
            level: level.id, step, language, puzzle, cells: cells as State['cells'],
            activeEntryId: activeEntryId as string | null, activeCell,
            completedEntryIds: completedEntryIds as string[], hintsUsed, errorCells: errorCells as Coord[], status,
        };
    } catch {
        return null;
    }
}
