import { pictureOf, pictureWords } from '../motscourts';
import { makeRng, shuffle } from '../rng';

const directions = {
    E: [0, 1], W: [0, -1], N: [-1, 0], S: [1, 0],
    NE: [-1, 1], NW: [-1, -1], SE: [1, 1], SW: [1, -1],
} as const;
export type Dir = keyof typeof directions;
type Language = 'fr' | 'en';
const allDirections = Object.keys(directions) as Dir[];

interface Level {
    id: number;
    name: Record<Language, string>;
    size: number;
    minWords: number;
    maxWords: number;
    dirs: readonly Dir[];
    crossing: boolean;
}

export const levels: readonly Level[] = [
    { id: 1, name: { fr: 'Découverte', en: 'Discovery' }, size: 4, minWords: 1, maxWords: 2, dirs: ['E'], crossing: false },
    { id: 2, name: { fr: 'Apprenti', en: 'Apprentice' }, size: 5, minWords: 2, maxWords: 3, dirs: ['E', 'S'], crossing: false },
    { id: 3, name: { fr: 'Explorateur', en: 'Explorer' }, size: 6, minWords: 3, maxWords: 4, dirs: ['E', 'S'], crossing: false },
    { id: 4, name: { fr: 'Aventurier', en: 'Adventurer' }, size: 8, minWords: 5, maxWords: 6, dirs: ['E', 'S', 'SE'], crossing: false },
    { id: 5, name: { fr: 'Détective', en: 'Detective' }, size: 10, minWords: 6, maxWords: 8, dirs: ['E', 'S', 'SE', 'SW'], crossing: false },
    { id: 6, name: { fr: 'Expert', en: 'Expert' }, size: 12, minWords: 8, maxWords: 10, dirs: allDirections, crossing: true },
    { id: 7, name: { fr: 'Champion', en: 'Champion' }, size: 15, minWords: 10, maxWords: 15, dirs: allDirections, crossing: true },
];
export function levelOf(id: number): Level {
    const level = levels.find(item => item.id === id);
    if (!level) throw new RangeError(`Unknown level ${id}`);
    return level;
}

const instructionText = {
    fr: [
        'Glisse ton doigt sur un mot, de gauche à droite.',
        'Glisse ton doigt sur un mot, vers la droite ou vers le bas.',
        'Cherche à droite, vers le bas ou en diagonale vers le bas à droite.',
        'Cherche à droite, vers le bas ou en diagonale vers le bas.',
        'Glisse ton doigt sur un mot, dans tous les sens.',
    ],
    en: [
        'Slide across a word from left to right.',
        'Slide across a word to the right or down.',
        'Look to the right, down or diagonally down to the right.',
        'Look to the right, down or diagonally down.',
        'Look for words in every direction.',
    ],
};

export function instructionOf(levelId: number, language: Language): string {
    const { dirs } = levelOf(levelId);
    const index = dirs.length === 8 ? 4 : dirs.length - 1;
    return instructionText[language][index]!;
}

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

const vocabulary = {
    fr: {
        animals: 'CHAT LION OURS LOUP LAPIN CHIEN ZÈBRE GIRAFE POULE CANARD',
        sky: 'LUNE MARS ÉTOILE SOLEIL CIEL COMÈTE',
        fruit: 'KIWI POIRE POMME FRAISE CITRON FIGUE',
        home: 'LIT BOL VERRE TABLE LAMPE PORTE CHAISE PAPA MAMAN MAISON BALLON',
        travel: 'BUS VÉLO TAXI TRAIN AVION BATEAU FUSÉE VOITURE',
        nature: 'ÎLE ÉTÉ NEIGE GANT LUGE FLEUR ARBRE ROSE HERBE PLAGE TERRE FORÊT VAGUE MONTAGNE FEUILLE GRAINE SAPIN',
        ocean: 'BALEINE CRABE',
        dinosaurs: 'FOSSILE DIPLODOCUS',
        kitchen: 'CAROTTE CHOU FARINE SUCRE',
        school: 'LIVRE LOUPE CRAYON GOMME',
        jobs: 'POMPIER MÉDECIN',
        music: 'PIANO FLÛTE',
        adventure: 'CHÂTEAU COURONNE PIÈCE TRÉSOR CHEVALIER POTION BAGUETTE',
        winter: 'RENNE',
        technology: 'MOTEUR CAPTEUR AMPOULE',
        insects: 'FOURMI ABEILLE',
    },
    en: {
        animals: 'CAT DOG BEAR WOLF LION TIGER ZEBRA RABBIT HEN DUCK',
        sky: 'MOON MARS STAR SUN SKY COMET',
        fruit: 'KIWI PEAR APPLE LEMON PLUM PEACH',
        home: 'BED BOWL CUP TABLE LAMP DOOR CHAIR MUM DAD HOUSE BALLOON',
        travel: 'BUS BIKE TAXI TRAIN PLANE BOAT ROCKET CAR',
        nature: 'ISLAND SUMMER SNOW GLOVE SLED FLOWER TREE ROSE LEAF BEACH EARTH FOREST WAVE MOUNTAIN SEED FIR',
        ocean: 'WHALE CRAB',
        dinosaurs: 'FOSSIL DIPLODOCUS',
        kitchen: 'CARROT CABBAGE FLOUR SUGAR',
        school: 'BOOK MAGNIFIER PENCIL ERASER',
        jobs: 'FIREFIGHTER DOCTOR',
        music: 'PIANO FLUTE',
        adventure: 'CASTLE CROWN COIN TREASURE KNIGHT POTION WAND',
        winter: 'REINDEER',
        technology: 'MOTOR SENSOR BULB',
        insects: 'ANT BEE',
    },
};
const illustrations = [
    ['POMME', 'APPLE', 'pomme'], ['TERRE', 'EARTH', 'terre'], ['FUSÉE', 'ROCKET', 'fusee'],
    ['FORÊT', 'FOREST', 'foret'], ['BALLON', 'BALLOON', 'ballon'], ['LIVRE', 'BOOK', 'livre'],
    ['CHÂTEAU', 'CASTLE', 'chateau'], ['MAISON', 'HOUSE', 'maison'], ['VOITURE', 'CAR', 'voiture'],
    ['POTION', 'POTION', 'potion'], ['SOLEIL', 'SUN', 'soleil'], ['VAGUE', 'WAVE', 'vague'],
    ['MONTAGNE', 'MOUNTAIN', 'montagne'], ['COURONNE', 'CROWN', 'couronne'], ['PIÈCE', 'COIN', 'piece'],
    ['TRÉSOR', 'TREASURE', 'tresor'], ['LOUPE', 'MAGNIFIER', 'loupe'], ['CRAYON', 'PENCIL', 'crayon'],
    ['AMPOULE', 'BULB', 'ampoule'], ['PLAGE', 'BEACH', 'plage'], ['ÉTOILE', 'STAR', 'etoile'],
];

/** The grid of the first level: the pictured words of the shared sheets that the vocabulary lacks play there only. */
const firstSize = 4;
const blocked = ['CON', 'CUL', 'PUTE', 'MERDE', 'CONNE', 'PÈTE', 'ZIZI', 'ASS', 'FUCK', 'SHIT', 'DICK'] as const;
function entries(language: Language) {
    const images = new Map(illustrations.map(([fr, en, id]) => [language === 'fr' ? fr : en, `motsmeles-mot-${id}.webp`]));
    // The words drawn on the shared sheets bring their picture to the first level (firstLevelImage: the cards of the
    // larger grids keep their layout); the short ones the vocabulary lacks (four letters at most) join that level,
    // under « pictures », unless a blocked word hides in them.
    const shared = new Map(pictureWords.map(item => [item[language === 'fr' ? 1 : 2], pictureOf(item[0])]));
    const listed = Object.entries(vocabulary[language]).flatMap(([theme, words]) =>
        words.split(' ').map(word => ({ id: word.toLowerCase(), word, theme, image: images.get(word) ?? null, firstLevelImage: shared.get(word) ?? null })));
    const known = new Set(listed.map(entry => entry.word));
    const added = [...shared].filter(([word]) => !known.has(word) && Array.from(word).length <= firstSize && !blocked.some(b => word.includes(b)))
        .map(([word, image]) => ({ id: word.toLowerCase(), word, theme: 'pictures', image: image as string | null, firstLevelImage: null as string | null }));
    return [...listed, ...added];
}
export const dictionary = entries('fr');
const english = entries('en');
export const dictionaryOf = (language: Language): typeof dictionary => language === 'fr' ? dictionary : english;
export const BLOCKED = blocked;

export interface Placement { word: string; row: number; col: number; dir: Dir }
export interface Grid {
    size: number;
    letters: readonly string[];
    placements: readonly Placement[];
    seed: number;
    fallback: boolean;
    version: string;
}

function path(size: number, row: number, col: number, dir: Dir, length: number): number[] | null {
    const [dr, dc] = directions[dir];
    const endRow = row + dr * (length - 1), endCol = col + dc * (length - 1);
    if ([row, col, endRow, endCol].some(n => n < 0 || n >= size)) return null;
    return Array.from({ length }, (_, i) => (row + i * dr) * size + col + i * dc);
}
export function placementCells(size: number, placement: Placement): number[] {
    return path(size, placement.row, placement.col, placement.dir, Array.from(placement.word).length) ?? [];
}

export function place(words: readonly string[], size: number, dirs: readonly Dir[], crossing: boolean, rng: () => number): Placement[] | null {
    const sorted = words.map(word => ({ word, letters: Array.from(word) })).sort((a, b) => b.letters.length - a.letters.length);
    if (sorted.some(item => item.letters.length > size)) throw new RangeError('Word longer than the grid');
    if (!crossing && sorted.reduce((sum, item) => sum + item.letters.length, 0) > size * size) return null;
    const board = Array<string | undefined>(size * size).fill(undefined);
    const placements: Placement[] = [];
    let remaining = 4096;
    function search(index: number): boolean {
        if (index === sorted.length) return true;
        const { word, letters } = sorted[index]!;
        const reach = letters.length - 1;
        const ranges = dirs.map(dir => {
            const [dr, dc] = directions[dir];
            const rows = size - Math.abs(dr) * reach, cols = size - Math.abs(dc) * reach;
            return { dir, rows, cols, row: Math.max(0, -dr * reach), col: Math.max(0, -dc * reach) };
        });
        const count = ranges.reduce((total, range) => total + range.rows * range.cols, 0);
        // Shuffle lazily: the first few positions usually suffice, even on a large grid.
        const swaps = new Map<number, number>();
        for (let last = count - 1; last >= 0; last--) {
            if (remaining-- <= 0) return false;
            const pick = Math.floor(rng() * (last + 1));
            let slot = swaps.get(pick) ?? pick;
            swaps.set(pick, swaps.get(last) ?? last);
            for (const range of ranges) {
                const positions = range.rows * range.cols;
                if (slot >= positions) { slot -= positions; continue; }
                const row = range.row + Math.floor(slot / range.cols), col = range.col + slot % range.cols;
                const cells = path(size, row, col, range.dir, letters.length)!;
                if (cells.some((cell, i) => board[cell] !== undefined && (!crossing || board[cell] !== letters[i]))) break;
                const before = cells.map(cell => board[cell]);
                cells.forEach((cell, i) => { board[cell] = letters[i]; });
                placements.push({ word, row, col, dir: range.dir });
                if (search(index + 1)) return true;
                placements.pop();
                cells.forEach((cell, i) => { board[cell] = before[i]; });
                break;
            }
        }
        return false;
    }
    return search(0) ? placements : null;
}

function occurrences(size: number, letters: readonly string[], word: string): number[][] {
    const target = Array.from(word), reach = target.length - 1, matches: number[][] = [];
    const palindrome = target.every((letter, i) => letter === target[reach - i]);
    for (let row = 0; row < size; row++) for (let col = 0; col < size; col++) {
        const start = row * size + col;
        if (letters[start] !== target[0]) continue;
        for (const dir of allDirections) {
            const [dr, dc] = directions[dir], step = dr * size + dc;
            if (palindrome && step < 0) continue;
            const endRow = row + dr * reach, endCol = col + dc * reach;
            if (endRow < 0 || endRow >= size || endCol < 0 || endCol >= size) continue;
            let i = 1;
            while (i <= reach && letters[start + i * step] === target[i]) i++;
            if (i > reach) matches.push(Array.from({ length: target.length }, (_, k) => start + k * step));
        }
    }
    return matches;
}

export function problems(grid: Grid, level: Level): string[] {
    const issues: string[] = [];
    if (grid.size !== level.size || grid.letters.length !== level.size ** 2) issues.push('size');
    if (grid.letters.some(letter => !/^\p{Lu}$/u.test(letter) || letter !== letter.normalize('NFC'))) issues.push('letters');
    if (grid.placements.length < level.minWords || grid.placements.length > level.maxWords) issues.push('word count');
    const words = new Set<string>(), used = new Set<number>();
    for (const placement of grid.placements) {
        const { word, dir } = placement;
        if (!level.dirs.includes(dir)) issues.push(`${word}: direction`);
        if (words.has(word)) issues.push(`${word}: duplicate`);
        words.add(word);
        const cells = placementCells(grid.size, placement), letters = Array.from(word);
        if (!cells.length || cells.some((cell, i) => grid.letters[cell] !== letters[i])) issues.push(`${word}: placement`);
        if (!level.crossing && cells.some(cell => used.has(cell))) issues.push(`${word}: crossing`);
        cells.forEach(cell => used.add(cell));
        if (occurrences(grid.size, grid.letters, word).length !== 1) issues.push(`${word}: occurrences`);
    }
    for (const word of BLOCKED) if (occurrences(grid.size, grid.letters, word).length) issues.push(`${word}: blocked`);
    return issues;
}

const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
// Relative letter frequencies (A–Z) in French and English.
const frequencies = {
    fr: [7.6, 0.9, 3.3, 3.7, 14.7, 1.1, 0.9, 0.7, 7.5, 0.6, 0.05, 5.5, 3, 7.1, 5.8, 2.5, 1.4, 6.7, 7.9, 7.2, 6.3, 1.8, 0.05, 0.3, 0.3, 0.3],
    en: [8.2, 1.5, 2.8, 4.3, 12.7, 2.2, 2, 6.1, 7, 0.15, 0.77, 4, 2.4, 6.7, 7.5, 1.9, 0.095, 6, 6.3, 9.1, 2.8, 0.98, 2.4, 0.15, 2, 0.074],
};
const weights = {
    fr: frequencies.fr.reduce((total, weight) => total + weight, 0),
    en: frequencies.en.reduce((total, weight) => total + weight, 0),
};
const version = '3';

function fillingLetter(language: Language, rng: () => number): string {
    let draw = rng() * weights[language];
    for (const [i, weight] of frequencies[language].entries()) {
        draw -= weight;
        if (draw < 0) return alphabet[i]!;
    }
    return 'Z';
}

function buildGrid(level: Level, seed: number, placements: Placement[], fill: () => string, fallback: boolean): Grid | null {
    const size = level.size;
    const letters = Array<string>(size ** 2);
    const occupied = new Set<number>();
    const targets = placements.map(placement => {
        const word = Array.from(placement.word);
        const cells = placementCells(size, placement);
        cells.forEach((cell, i) => { letters[cell] = word[i]!; occupied.add(cell); });
        return { word: placement.word, start: cells[0], end: cells.at(-1) };
    });
    for (let cell = 0; cell < letters.length; cell++) if (!occupied.has(cell)) letters[cell] = fill();
    for (let pass = 0; pass < 12; pass++) {
        const invalid = BLOCKED.flatMap(word => occurrences(size, letters, word));
        for (const { word, start, end } of targets) {
            for (const cells of occurrences(size, letters, word)) {
                const first = cells[0], last = cells.at(-1);
                if ((first === start && last === end) || (first === end && last === start)) continue;
                invalid.push(cells);
            }
        }
        if (!invalid.length) return { size, letters, placements, seed, fallback, version };
        const redraw = new Set<number>();
        for (const cells of invalid) {
            if (cells.some(cell => redraw.has(cell))) continue;
            const free = cells.filter(cell => !occupied.has(cell));
            if (!free.length || fallback) return null;
            redraw.add(free[pass % free.length]!);
        }
        for (const cell of redraw) letters[cell] = fill();
    }
    return null;
}

// Each prefix fits its level and is laid out in separate rows on a neutral background.
const backupWords = {
    fr: ['CHAT', 'LUNE', 'ROSE', 'GIRAFE', 'FLEUR', 'POMME', 'VÉLO', 'CHOU', 'GANT', 'LIVRE'],
    en: ['BEAR', 'MOON', 'TREE', 'PEACH', 'LION', 'KIWI', 'BOAT', 'CUP', 'SNOW', 'BULB'],
};

export function fallbackGrid(levelId: number, seed: number, language: Language = 'fr'): Grid {
    const level = levelOf(levelId);
    const placements = backupWords[language].slice(0, level.minWords)
        .map((word, row): Placement => ({ word, row, col: 0, dir: 'E' }));
    const grid = buildGrid(level, seed, placements, () => 'Z', true);
    if (!grid) throw new Error('Invalid word-search fallback');
    return grid;
}

export function generate(levelId: number, seed: number, language: Language = 'fr'): Grid {
    const level = levelOf(levelId);
    // The pictured words added for the first level stay there: the grids of the other levels keep their seeds.
    const pool = dictionaryOf(language).filter(entry => Array.from(entry.word).length <= level.size &&
        (level.id === 1 || entry.theme !== 'pictures'));
    for (let attempt = 0; attempt < 16; attempt++) {
        const rng = makeRng(seed + Math.imul(attempt, 0x9e3779b9));
        const count = level.minWords + Math.floor(rng() * (level.maxWords - level.minWords + 1));
        const words = shuffle(pool, rng).slice(0, count).map(entry => entry.word);
        const placements = place(words, level.size, level.dirs, level.crossing, rng);
        if (!placements) continue;
        const grid = buildGrid(level, seed, placements, () => fillingLetter(language, rng), false);
        if (grid) return grid;
    }
    return fallbackGrid(levelId, seed, language);
}

export function line(size: number, from: number, to: number): number[] | null {
    if (![from, to].every(cell => Number.isInteger(cell) && cell >= 0 && cell < size * size)) return null;
    if (from === to) return [from];
    const row = Math.floor(from / size), col = from % size;
    const dr = Math.floor(to / size) - row, dc = to % size - col;
    const dir = allDirections.find(d => directions[d][0] === Math.sign(dr) && directions[d][1] === Math.sign(dc));
    if (!dir || (dr && dc && Math.abs(dr) !== Math.abs(dc))) return null;
    return path(size, row, col, dir, Math.max(Math.abs(dr), Math.abs(dc)) + 1);
}

export function trace(size: number, points: readonly (readonly [number, number])[]): number[] | null {
    const first = points[0], last = points.at(-1);
    if (!first || !last || points.some(point => point.some(n => !Number.isFinite(n)))) return null;
    const row = Math.floor(first[0]), col = Math.floor(first[1]);
    if (row < 0 || row >= size || col < 0 || col >= size) return null;
    const centerRow = row + 0.5, centerCol = col + 0.5;
    const dr = last[0] - centerRow, dc = last[1] - centerCol;
    const distance = Math.hypot(dr, dc);
    if (points.length === 1) return [row * size + col];

    // Maximize the projection on the unit ray, which minimizes distance to that ray.
    let dir: Dir = 'E', projection = -Infinity;
    for (const candidate of allDirections) {
        const [r, c] = directions[candidate], length = Math.hypot(r, c);
        const along = (dr * r + dc * c) / length;
        if (along > projection) { dir = candidate; projection = along; }
    }
    const [r, c] = directions[dir], length = Math.hypot(r, c);
    for (const [pointRow, pointCol] of points) {
        const y = pointRow - centerRow, x = pointCol - centerCol;
        if (Math.abs(y * c - x * r) / length > 1 + 1e-9 || (y * r + x * c) / length < -0.5 - 1e-9) return null;
    }
    const rowLimit = r > 0 ? size - 1 - row : r < 0 ? row : Infinity;
    const colLimit = c > 0 ? size - 1 - col : c < 0 ? col : Infinity;
    const steps = distance < 0.5 ? 0 : Math.min(Math.round(projection / length), rowLimit, colLimit);
    return path(size, row, col, dir, steps + 1);
}

export interface State { level: number; grid: Grid; found: readonly string[]; finished: boolean }
type Event = { kind: 'trouve'; word: string; cells: number[] }
    | { kind: 'deja'; word: string }
    | { kind: 'rate'; cells: number[] | null }
    | { kind: 'fini' };

export function start(level: number, seed: number, language: Language = 'fr'): State {
    return { level, grid: generate(level, seed, language), found: [], finished: false };
}
export function hint(state: State, preferredWord?: string): { word: string; cell: number } | null {
    if (state.finished) return null;
    const unfound = state.grid.placements.filter(({ word }) => !state.found.includes(word));
    const placement = unfound.find(({ word }) => word === preferredWord) ?? unfound[0];
    return placement ? { word: placement.word, cell: placement.row * state.grid.size + placement.col } : null;
}

export function select(state: State, from: number, to: number): { state: State; events: Event[] } {
    if (state.finished) return { state, events: [] };
    const cells = line(state.grid.size, from, to);
    const placement = cells && state.grid.placements.find(p => {
        const expected = placementCells(state.grid.size, p);
        return expected.length === cells.length &&
            ((expected[0] === from && expected.at(-1) === to) || (expected[0] === to && expected.at(-1) === from));
    });
    if (!placement) return { state, events: [{ kind: 'rate', cells }] };
    const { word } = placement;
    if (state.found.includes(word)) return { state, events: [{ kind: 'deja', word }] };
    const found = [...state.found, word], finished = found.length === state.grid.placements.length;
    const events: Event[] = [{ kind: 'trouve', word, cells: placementCells(state.grid.size, placement) }];
    if (finished) events.push({ kind: 'fini' });
    return { state: { ...state, found, finished }, events };
}
