import { makeRng } from '../rng';

/**
 * Rules of Go for the Go teacher: area scoring, suicide forbidden, positional superko, Atari Go as a separate goal.
 * Pure: no DOM, no clock, no randomness outside `rng.ts`. Coordinates are zero-based, `x` the column, `y` the row.
 */
export type Color = 'black' | 'white';
export type Stone = Color | null;
export type BoardSize = 3 | 5 | 7 | 9 | 13 | 19;
export interface Position { x: number; y: number }
export interface Group { color: Color; stones: Position[]; liberties: Position[] }
export type Move = { type: 'place'; player: Color; position: Position } | { type: 'pass' | 'resign'; player: Color };
/** `captureGoal`: Atari Go, the first player to capture that many stones wins (a variant distinct from Go). */
export interface Ruleset { scoring: 'area'; ko: 'positional-superko'; allowSuicide: false; komi: number; handicap: number; captureGoal?: number }
export interface Setup { black: Position[]; white: Position[]; player: Color }
export interface GameState {
    boardSize: BoardSize; board: Stone[][]; currentPlayer: Color; history: Move[]; positionHashes: string[];
    captures: Record<Color, number>; consecutivePasses: number; rules: Ruleset; status: 'playing' | 'scoring' | 'finished';
    setup: Setup; winner: Color | 'draw' | null;
}
export type MoveError = 'occupied' | 'bounds' | 'suicide' | 'repetition' | 'wrongTurn' | 'finished';
export type MoveResult = { ok: true; state: GameState; captured: Position[] } | { ok: false; error: MoveError };

const SIZES: readonly BoardSize[] = [3, 5, 7, 9, 13, 19];
export const other = (color: Color): Color => color === 'black' ? 'white' : 'black';
const same = (a: Position, b: Position): boolean => a.x === b.x && a.y === b.y;
const inside = (size: number, q: Position): boolean => Number.isInteger(q.x) && Number.isInteger(q.y) && q.x >= 0 && q.y >= 0 && q.x < size && q.y < size;
function neighbours(size: number, q: Position): Position[] {
    return [{ x: q.x + 1, y: q.y }, { x: q.x - 1, y: q.y }, { x: q.x, y: q.y + 1 }, { x: q.x, y: q.y - 1 }].filter(n => inside(size, n));
}
/** The exact board, one character per intersection: two different boards never share a key. */
export const positionKey = (board: Stone[][]): string => board.map(row => row.map(v => v === 'black' ? 'b' : v === 'white' ? 'w' : '.').join('')).join('/');

/** Handicap points of the standard boards, in the order they are given. Small boards have none. */
function handicapPoints(size: BoardSize, count: number): Position[] {
    const edge = size === 9 ? 2 : 3, far = size - 1 - edge, mid = (size - 1) / 2;
    // Corners first, then the sides, the centre added on an odd count from five stones.
    const sides: Position[] = [{ x: far, y: edge }, { x: edge, y: far }, { x: far, y: far }, { x: edge, y: edge },
        { x: edge, y: mid }, { x: far, y: mid }, { x: mid, y: edge }, { x: mid, y: far }];
    if (count < 2 || count > (size === 9 ? 5 : 9)) throw new Error(`Handicap ${count} not supported on ${size}`);
    const centre = count >= 5 && count % 2 === 1;
    return [...sides.slice(0, centre ? count - 1 : count), ...(centre ? [{ x: mid, y: mid }] : [])];
}

export function createGame(size: BoardSize, options: { black?: Position[]; white?: Position[]; player?: Color; rules?: Partial<Ruleset> } = {}): GameState {
    if (!SIZES.includes(size)) throw new Error(`Board size ${size} not supported`);
    const rules: Ruleset = { scoring: 'area', ko: 'positional-superko', allowSuicide: false, komi: 0, handicap: 0, ...options.rules };
    let black = [...(options.black ?? [])], player = options.player ?? 'black';
    if (rules.handicap > 0) {
        if (size < 9) throw new Error('Handicap stones are for the standard boards only');
        black = [...black, ...handicapPoints(size, rules.handicap)];
        player = 'white';
    }
    const white = [...(options.white ?? [])];
    const board: Stone[][] = Array.from({ length: size }, () => Array<Stone>(size).fill(null));
    for (const [color, list] of [['black', black], ['white', white]] as const) for (const q of list) {
        if (!inside(size, q) || board[q.y]![q.x]) throw new Error(`Bad setup stone ${q.x},${q.y}`);
        board[q.y]![q.x] = color;
    }
    return {
        boardSize: size, board, currentPlayer: player, history: [], positionHashes: [positionKey(board)],
        captures: { black: 0, white: 0 }, consecutivePasses: 0, rules, status: 'playing', setup: { black, white, player }, winner: null,
    };
}

function groupOn(board: Stone[][], size: number, start: Position): Group | null {
    const color = board[start.y]?.[start.x];
    if (!color) return null;
    const seen = new Set<string>(), free = new Map<string, Position>(), stones: Position[] = [], stack = [start];
    while (stack.length) {
        const q = stack.pop()!, k = `${q.x},${q.y}`;
        if (seen.has(k)) continue;
        seen.add(k);
        stones.push(q);
        for (const n of neighbours(size, q)) {
            const v = board[n.y]![n.x];
            if (v === null) free.set(`${n.x},${n.y}`, n);
            else if (v === color && !seen.has(`${n.x},${n.y}`)) stack.push(n);
        }
    }
    return { color, stones, liberties: [...free.values()] };
}
export function getGroup(state: GameState, q: Position): Group | null {
    return inside(state.boardSize, q) ? groupOn(state.board, state.boardSize, q) : null;
}

export function applyMove(state: GameState, move: Move): MoveResult {
    if (state.status !== 'playing') return { ok: false, error: 'finished' };
    if (move.player !== state.currentPlayer) return { ok: false, error: 'wrongTurn' };
    const base = { ...state, history: [...state.history, move] };
    if (move.type === 'resign') return { ok: true, captured: [], state: { ...base, status: 'finished', winner: other(move.player) } };
    if (move.type !== 'place') {
        // Passes are exempt from superko; two in a row open the counting (or end Atari Go, the most captures winning).
        const passes = state.consecutivePasses + 1, done = passes >= 2;
        const atari = state.rules.captureGoal !== undefined;
        const winner = done && atari ? (state.captures.black === state.captures.white ? 'draw' : state.captures.black > state.captures.white ? 'black' : 'white') : null;
        return { ok: true, captured: [], state: { ...base, currentPlayer: other(move.player), consecutivePasses: passes, status: done ? (atari ? 'finished' : 'scoring') : 'playing', winner } };
    }
    const { position: q, player } = move, size = state.boardSize;
    if (!inside(size, q)) return { ok: false, error: 'bounds' };
    if (state.board[q.y]![q.x] !== null) return { ok: false, error: 'occupied' };
    // Place on a copy, take the adjacent enemy groups left without liberty, all at once, then check the stone played.
    const board = state.board.map(row => [...row]);
    board[q.y]![q.x] = player;
    const captured: Position[] = [];
    for (const n of neighbours(size, q)) {
        if (board[n.y]![n.x] !== other(player)) continue;
        const group = groupOn(board, size, n)!;
        if (group.liberties.length === 0) for (const s of group.stones) { board[s.y]![s.x] = null; captured.push(s); }
    }
    if (groupOn(board, size, q)!.liberties.length === 0) return { ok: false, error: 'suicide' };
    const key = positionKey(board);
    if (state.positionHashes.includes(key)) return { ok: false, error: 'repetition' };
    const captures = { ...state.captures, [player]: state.captures[player] + captured.length };
    const goal = state.rules.captureGoal, won = goal !== undefined && captures[player] >= goal;
    return {
        ok: true, captured,
        state: { ...base, board, captures, currentPlayer: other(player), positionHashes: [...state.positionHashes, key], consecutivePasses: 0, status: won ? 'finished' : 'playing', winner: won ? player : null },
    };
}

/** Every intersection where the player to move may place a stone (occupied, suicide and repetition excluded). */
export function getLegalMoves(state: GameState): Position[] {
    const out: Position[] = [];
    if (state.status !== 'playing') return out;
    for (let y = 0; y < state.boardSize; y++) for (let x = 0; x < state.boardSize; x++) {
        if (applyMove(state, { type: 'place', player: state.currentPlayer, position: { x, y } }).ok) out.push({ x, y });
    }
    return out;
}

/** Replays the history from the setup: the state, its captures, passes and handicap come back exactly. */
function replay(initial: GameState, moves: readonly Move[]): GameState | null {
    let s = initial;
    for (const move of moves) {
        const r = applyMove(s, move);
        if (!r.ok) return null;
        s = r.state;
    }
    return s;
}
const initialOf = (state: GameState): GameState => createGame(state.boardSize, {
    black: state.rules.handicap ? state.setup.black.slice(0, state.setup.black.length - state.rules.handicap) : state.setup.black,
    white: state.setup.white, player: state.rules.handicap ? 'black' : state.setup.player, rules: state.rules,
});
export function undo(state: GameState, plies = 1): GameState {
    return replay(initialOf(state), state.history.slice(0, Math.max(0, state.history.length - plies)))!;
}
/** After a disagreement on the counting, play goes on with the same history. */
export function resume(state: GameState): GameState {
    return state.status === 'scoring' ? { ...state, status: 'playing', consecutivePasses: 0 } : state;
}

export interface Side { stones: number; territory: number; komi: number; total: number }
export interface Score { black: Side; white: Side; difference: number; winner: Color | 'draw' }
/**
 * Area score: living stones plus the empty points surrounded by one colour only. Dead stones agreed upon are removed
 * on a copy. Regions touching both colours, or none, are neutral. The komi goes to white; captures do not count.
 */
export function score(state: GameState, dead: Position[] = []): Score {
    const size = state.boardSize, board = state.board.map(row => [...row]);
    for (const q of dead) if (inside(size, q)) board[q.y]![q.x] = null;
    const sides: Record<Color, Side> = { black: { stones: 0, territory: 0, komi: 0, total: 0 }, white: { stones: 0, territory: 0, komi: state.rules.komi, total: 0 } };
    const seen = new Set<string>();
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
        const v = board[y]![x];
        if (v) { sides[v].stones++; continue; }
        if (seen.has(`${x},${y}`)) continue;
        const borders = new Set<Color>(), stack = [{ x, y }];
        let count = 0;
        while (stack.length) {
            const q = stack.pop()!, k = `${q.x},${q.y}`;
            if (seen.has(k)) continue;
            seen.add(k);
            count++;
            for (const n of neighbours(size, q)) {
                const c = board[n.y]![n.x];
                if (c) borders.add(c);
                else if (!seen.has(`${n.x},${n.y}`)) stack.push(n);
            }
        }
        if (borders.size === 1) sides[[...borders][0]!].territory += count;
    }
    for (const side of Object.values(sides)) side.total = side.stones + side.territory + side.komi;
    const difference = Math.abs(sides.black.total - sides.white.total);
    return { ...sides, difference, winner: difference === 0 ? 'draw' : sides.black.total > sides.white.total ? 'black' : 'white' };
}

export const serialize = (state: GameState): string => JSON.stringify(state);
/** A saved game is trusted only once its history replays legally from its setup to the same state. */
export function deserialize(raw: string | null): GameState | null {
    if (!raw) return null;
    try {
        const data = JSON.parse(raw) as Partial<GameState> | null;
        if (!data?.boardSize || !SIZES.includes(data.boardSize) || !Array.isArray(data.history) || !data.setup || !data.rules) return null;
        const { rules, setup } = data;
        const initial = createGame(data.boardSize, {
            black: rules.handicap ? setup.black.slice(0, setup.black.length - rules.handicap) : setup.black,
            white: setup.white, player: rules.handicap ? 'black' : setup.player,
            rules: { komi: rules.komi, handicap: rules.handicap, ...(rules.captureGoal !== undefined ? { captureGoal: rules.captureGoal } : {}) },
        });
        let state = replay(initial, data.history);
        if (!state) return null;
        if (data.status === 'playing' && state.status === 'scoring') state = resume(state);
        return JSON.stringify(state) === JSON.stringify(data) ? state : null;
    } catch { return null; }
}

/**
 * The panda's levels (decision of 29/11, real gentle capture Go): at its base level it takes a stone whenever it can;
 * each defeat of the child takes it one step down, to a floor where it still takes one now and then.
 */
export const PANDA_BASE = 2, PANDA_FLOOR = 0;
const CAPTURE_CHANCE = [0.25, 0.6, 1] as const;
/** The level of the next round: one step down after the panda won, one step up after the child won. */
export function pandaAfter(strength: number, winner: GameState['winner']): number {
    return winner === 'black' ? Math.min(PANDA_BASE, strength + 1) : Math.max(PANDA_FLOOR, strength - 1);
}
export function parsePanda(raw: string | null): number {
    const n = Number(raw);
    return raw !== null && Number.isInteger(n) && n >= PANDA_FLOOR && n <= PANDA_BASE ? n : PANDA_BASE;
}

/**
 * The panda, first opponent: weak moves. It takes a stone when it sees one (always at its base level, less often
 * lower), never defends its own stones, keeps away from putting them in atari, and stays near the stones played. Seeded.
 */
export function chooseMove(state: GameState, seed: number, strength: number = PANDA_BASE): Move {
    const player = state.currentPlayer, legal = getLegalMoves(state);
    if (legal.length === 0) return { type: 'pass', player };
    const rng = makeRng(seed);
    const takes = rng() < CAPTURE_CHANCE[Math.min(PANDA_BASE, Math.max(PANDA_FLOOR, strength))]!;
    const scored = legal.map(q => {
        const r = applyMove(state, { type: 'place', player, position: q });
        if (!r.ok) return { q, cost: Infinity };
        const libs = getGroup(r.state, q)!.liberties.length;
        const near = neighbours(state.boardSize, q).some(n => state.board[n.y]![n.x] !== null) ? 0 : 1;
        // A capture is first when the panda sees it this turn, last otherwise; then self-atari, then playing far.
        const capture = r.captured.length ? (takes ? -100 : 100) : 0;
        return { q, cost: capture + (libs <= 1 && !r.captured.length ? 10 : 0) + near + rng() * 0.5 };
    });
    scored.sort((a, b) => a.cost - b.cost);
    return { type: 'place', player, position: scored[0]!.q };
}

// ——— Lessons ———

export type Exercise =
    | { kind: 'place'; size: BoardSize; target: Position; black: Position[]; white: Position[] }
    | { kind: 'liberties'; size: BoardSize; focus: Position; black: Position[]; white: Position[] }
    | { kind: 'capture'; size: BoardSize; player: Color; black: Position[]; white: Position[]; targets: Position[]; solutions: Position[] }
    | { kind: 'atari'; size: BoardSize; goal: number }
    /** Black plays one move that puts the focus stones in atari, saves the focus stone, joins the two focus stones,
     * or cuts the two white focus stones apart for good. The solutions are checked against the goal by a test. */
    | { kind: 'goal'; goal: Goal; size: BoardSize; black: Position[]; white: Position[]; focus: Position[]; solutions: Position[] };
export type Goal = 'atari' | 'escape' | 'connect' | 'cut';
export interface Level { id: number; kind: Exercise['kind'] | 'review'; name: { fr: string; en: string }; exercises: Exercise[] }

const at = (list: [number, number][]): Position[] => list.map(([x, y]) => ({ x, y }));
export const levels: readonly Level[] = [
    {
        id: 1, kind: 'place', name: { fr: 'Le goban', en: 'The board' }, exercises: [
            { kind: 'place', size: 3, target: { x: 1, y: 1 }, black: [], white: [] },
            { kind: 'place', size: 5, target: { x: 2, y: 2 }, black: [], white: [] },
            { kind: 'place', size: 5, target: { x: 4, y: 4 }, black: [], white: [] },
            { kind: 'place', size: 5, target: { x: 2, y: 0 }, black: [], white: [] },
        ],
    },
    {
        id: 6, kind: 'place', name: { fr: 'Les bords et les coins', en: 'Edges and corners' }, exercises: [
            { kind: 'place', size: 5, target: { x: 0, y: 2 }, black: [], white: [] },
            { kind: 'place', size: 5, target: { x: 4, y: 0 }, black: [], white: [] },
            { kind: 'place', size: 5, target: { x: 2, y: 4 }, black: [], white: [] },
            { kind: 'place', size: 5, target: { x: 0, y: 4 }, black: [], white: [] },
        ],
    },
    {
        id: 7, kind: 'place', name: { fr: 'Jouer entre les pierres', en: 'Play among the stones' }, exercises: [
            { kind: 'place', size: 5, target: { x: 2, y: 2 }, black: at([[1, 1]]), white: at([[3, 3]]) },
            { kind: 'place', size: 5, target: { x: 2, y: 2 }, black: at([[2, 1], [1, 2]]), white: at([[3, 2]]) },
            { kind: 'place', size: 5, target: { x: 4, y: 4 }, black: at([[3, 4]]), white: at([[4, 3]]) },
        ],
    },
    {
        id: 2, kind: 'liberties', name: { fr: 'Les libertés', en: 'Liberties' }, exercises: [
            { kind: 'liberties', size: 5, focus: { x: 2, y: 2 }, black: at([[2, 2]]), white: [] },
            { kind: 'liberties', size: 5, focus: { x: 2, y: 0 }, black: at([[2, 0]]), white: [] },
            { kind: 'liberties', size: 5, focus: { x: 0, y: 0 }, black: at([[0, 0]]), white: [] },
            { kind: 'liberties', size: 5, focus: { x: 1, y: 2 }, black: at([[1, 2], [2, 2]]), white: [] },
        ],
    },
    {
        id: 8, kind: 'liberties', name: { fr: 'Libertés au bord et au coin', en: 'Liberties on the edge and in the corner' }, exercises: [
            { kind: 'liberties', size: 5, focus: { x: 0, y: 2 }, black: at([[0, 2]]), white: [] },
            { kind: 'liberties', size: 5, focus: { x: 4, y: 4 }, black: at([[4, 4]]), white: [] },
            { kind: 'liberties', size: 5, focus: { x: 2, y: 2 }, black: at([[2, 2]]), white: at([[2, 1]]) },
            { kind: 'liberties', size: 5, focus: { x: 0, y: 0 }, black: at([[0, 0]]), white: at([[1, 0]]) },
        ],
    },
    {
        id: 9, kind: 'liberties', name: { fr: 'Les libertés d’un groupe', en: 'The liberties of a group' }, exercises: [
            { kind: 'liberties', size: 5, focus: { x: 1, y: 1 }, black: at([[1, 1], [2, 1]]), white: [] },
            { kind: 'liberties', size: 5, focus: { x: 0, y: 0 }, black: at([[0, 0], [0, 1], [0, 2]]), white: [] },
            { kind: 'liberties', size: 5, focus: { x: 2, y: 2 }, black: at([[2, 2], [2, 3], [3, 3]]), white: at([[1, 2]]) },
        ],
    },
    {
        id: 10, kind: 'liberties', name: { fr: 'Les diagonales ne relient pas', en: 'Diagonals do not connect' }, exercises: [
            { kind: 'liberties', size: 5, focus: { x: 2, y: 2 }, black: at([[2, 2], [1, 1], [3, 3]]), white: [] },
            { kind: 'liberties', size: 5, focus: { x: 1, y: 1 }, black: at([[1, 1], [2, 2]]), white: [] },
            { kind: 'liberties', size: 5, focus: { x: 0, y: 0 }, black: at([[0, 0], [1, 1]]), white: at([[0, 1]]) },
        ],
    },
    {
        id: 11, kind: 'goal', name: { fr: 'Mettre en atari', en: 'Put in atari' }, exercises: [
            { kind: 'goal', goal: 'atari', size: 5, black: at([[1, 2], [2, 1]]), white: at([[2, 2]]), focus: at([[2, 2]]), solutions: at([[3, 2], [2, 3]]) },
            { kind: 'goal', goal: 'atari', size: 5, black: at([[1, 0]]), white: at([[2, 0]]), focus: at([[2, 0]]), solutions: at([[3, 0], [2, 1]]) },
            { kind: 'goal', goal: 'atari', size: 5, black: [], white: at([[0, 0]]), focus: at([[0, 0]]), solutions: at([[1, 0], [0, 1]]) },
            { kind: 'goal', goal: 'atari', size: 5, black: at([[1, 2], [2, 1], [3, 1], [4, 2]]), white: at([[2, 2], [3, 2]]), focus: at([[2, 2]]), solutions: at([[2, 3], [3, 3]]) },
        ],
    },
    {
        id: 12, kind: 'goal', name: { fr: 'Sauver sa pierre', en: 'Save your stone' }, exercises: [
            { kind: 'goal', goal: 'escape', size: 5, black: at([[2, 2]]), white: at([[1, 2], [2, 1], [3, 2]]), focus: at([[2, 2]]), solutions: at([[2, 3]]) },
            { kind: 'goal', goal: 'escape', size: 5, black: at([[2, 0]]), white: at([[1, 0], [3, 0]]), focus: at([[2, 0]]), solutions: at([[2, 1]]) },
            { kind: 'goal', goal: 'escape', size: 5, black: at([[4, 2]]), white: at([[4, 1], [3, 2]]), focus: at([[4, 2]]), solutions: at([[4, 3]]) },
        ],
    },
    {
        id: 18, kind: 'goal', name: { fr: 'Se relier pour se sauver', en: 'Connect to escape' }, exercises: [
            { kind: 'goal', goal: 'escape', size: 5, black: at([[2, 2], [2, 4]]), white: at([[1, 2], [2, 1], [3, 2]]), focus: at([[2, 2]]), solutions: at([[2, 3]]) },
            { kind: 'goal', goal: 'escape', size: 5, black: at([[2, 0], [2, 2]]), white: at([[1, 0], [3, 0]]), focus: at([[2, 0]]), solutions: at([[2, 1]]) },
            { kind: 'goal', goal: 'escape', size: 5, black: at([[0, 2], [1, 3]]), white: at([[0, 1], [1, 2]]), focus: at([[0, 2]]), solutions: at([[0, 3]]) },
        ],
    },
    {
        id: 3, kind: 'capture', name: { fr: 'Capturer une pierre', en: 'Capture a stone' }, exercises: [
            // The first example of the specification.
            { kind: 'capture', size: 5, player: 'black', black: at([[1, 2], [2, 1], [3, 2]]), white: at([[2, 2]]), targets: at([[2, 2]]), solutions: at([[2, 3]]) },
            { kind: 'capture', size: 5, player: 'black', black: at([[1, 0], [3, 0]]), white: at([[2, 0]]), targets: at([[2, 0]]), solutions: at([[2, 1]]) },
            { kind: 'capture', size: 5, player: 'black', black: at([[1, 0]]), white: at([[0, 0]]), targets: at([[0, 0]]), solutions: at([[0, 1]]) },
            { kind: 'capture', size: 5, player: 'black', black: at([[2, 1], [1, 2], [2, 3]]), white: at([[2, 2]]), targets: at([[2, 2]]), solutions: at([[3, 2]]) },
        ],
    },
    {
        id: 4, kind: 'capture', name: { fr: 'Capturer un groupe', en: 'Capture a group' }, exercises: [
            { kind: 'capture', size: 5, player: 'black', black: at([[1, 0], [2, 0], [0, 1], [3, 1], [1, 2]]), white: at([[1, 1], [2, 1]]), targets: at([[1, 1], [2, 1]]), solutions: at([[2, 2]]) },
            { kind: 'capture', size: 5, player: 'black', black: at([[2, 0], [0, 1]]), white: at([[0, 0], [1, 0]]), targets: at([[0, 0], [1, 0]]), solutions: at([[1, 1]]) },
            // Looks like a suicide, but it takes two stones first.
            { kind: 'capture', size: 5, player: 'black', black: at([[2, 0], [1, 1], [0, 2]]), white: at([[1, 0], [0, 1]]), targets: at([[1, 0], [0, 1]]), solutions: at([[0, 0]]) },
            { kind: 'capture', size: 5, player: 'black', black: at([[0, 4], [4, 4], [1, 3], [2, 3]]), white: at([[1, 4], [2, 4], [3, 4]]), targets: at([[1, 4], [2, 4], [3, 4]]), solutions: at([[3, 3]]) },
        ],
    },
    {
        id: 13, kind: 'capture', name: { fr: 'Capturer au bord', en: 'Capture on the edge' }, exercises: [
            { kind: 'capture', size: 5, player: 'black', black: at([[1, 4], [3, 4]]), white: at([[2, 4]]), targets: at([[2, 4]]), solutions: at([[2, 3]]) },
            { kind: 'capture', size: 5, player: 'black', black: at([[4, 1], [3, 2]]), white: at([[4, 2]]), targets: at([[4, 2]]), solutions: at([[4, 3]]) },
            { kind: 'capture', size: 5, player: 'black', black: at([[0, 0], [3, 0], [1, 1]]), white: at([[1, 0], [2, 0]]), targets: at([[1, 0], [2, 0]]), solutions: at([[2, 1]]) },
        ],
    },
    {
        id: 14, kind: 'capture', name: { fr: 'Capturer dans le coin', en: 'Capture in the corner' }, exercises: [
            { kind: 'capture', size: 5, player: 'black', black: at([[3, 4]]), white: at([[4, 4]]), targets: at([[4, 4]]), solutions: at([[4, 3]]) },
            { kind: 'capture', size: 5, player: 'black', black: at([[0, 3]]), white: at([[0, 4]]), targets: at([[0, 4]]), solutions: at([[1, 4]]) },
            { kind: 'capture', size: 5, player: 'black', black: at([[3, 0], [3, 1]]), white: at([[4, 0], [4, 1]]), targets: at([[4, 0], [4, 1]]), solutions: at([[4, 2]]) },
        ],
    },
    {
        id: 15, kind: 'capture', name: { fr: 'Deux pierres d’un coup', en: 'Two stones at once' }, exercises: [
            { kind: 'capture', size: 5, player: 'black', black: at([[0, 2], [1, 1], [1, 3], [3, 1], [3, 3], [4, 2]]), white: at([[1, 2], [3, 2]]), targets: at([[1, 2], [3, 2]]), solutions: at([[2, 2]]) },
            { kind: 'capture', size: 5, player: 'black', black: at([[0, 0], [1, 1], [3, 1], [4, 0]]), white: at([[1, 0], [3, 0]]), targets: at([[1, 0], [3, 0]]), solutions: at([[2, 0]]) },
            { kind: 'capture', size: 5, player: 'black', black: at([[3, 1], [2, 0], [0, 2], [1, 3], [2, 2]]), white: at([[2, 1], [1, 2]]), targets: at([[2, 1], [1, 2]]), solutions: at([[1, 1]]) },
        ],
    },
    {
        id: 16, kind: 'goal', name: { fr: 'Relier ses pierres', en: 'Connect your stones' }, exercises: [
            { kind: 'goal', goal: 'connect', size: 5, black: at([[1, 2], [3, 2]]), white: [], focus: at([[1, 2], [3, 2]]), solutions: at([[2, 2]]) },
            { kind: 'goal', goal: 'connect', size: 5, black: at([[1, 1], [2, 2]]), white: [], focus: at([[1, 1], [2, 2]]), solutions: at([[2, 1], [1, 2]]) },
            { kind: 'goal', goal: 'connect', size: 5, black: at([[2, 1], [2, 3]]), white: at([[1, 2], [3, 2]]), focus: at([[2, 1], [2, 3]]), solutions: at([[2, 2]]) },
        ],
    },
    {
        id: 17, kind: 'goal', name: { fr: 'Couper', en: 'Cut' }, exercises: [
            { kind: 'goal', goal: 'cut', size: 5, black: [], white: at([[1, 2], [3, 2]]), focus: at([[1, 2], [3, 2]]), solutions: at([[2, 2]]) },
            { kind: 'goal', goal: 'cut', size: 5, black: at([[2, 1]]), white: at([[1, 1], [2, 2]]), focus: at([[1, 1], [2, 2]]), solutions: at([[1, 2]]) },
            { kind: 'goal', goal: 'cut', size: 5, black: at([[2, 1]]), white: at([[1, 0], [3, 0]]), focus: at([[1, 0], [3, 0]]), solutions: at([[2, 0]]) },
        ],
    },
    { id: 5, kind: 'atari', name: { fr: 'Atari Go avec le panda', en: 'Capture Go with the panda' }, exercises: [{ kind: 'atari', size: 5, goal: 1 }] },
    { id: 19, kind: 'atari', name: { fr: 'Atari Go en trois pierres', en: 'Capture Go to three stones' }, exercises: [{ kind: 'atari', size: 5, goal: 3 }] },
    {
        id: 20, kind: 'review', name: { fr: 'Révision', en: 'Review' }, exercises: [
            { kind: 'liberties', size: 5, focus: { x: 2, y: 2 }, black: at([[2, 2], [2, 3]]), white: at([[1, 2]]) },
            { kind: 'goal', goal: 'atari', size: 5, black: at([[1, 4]]), white: at([[2, 4]]), focus: at([[2, 4]]), solutions: at([[3, 4], [2, 3]]) },
            { kind: 'capture', size: 5, player: 'black', black: at([[0, 1], [1, 0], [2, 1]]), white: at([[1, 1]]), targets: at([[1, 1]]), solutions: at([[1, 2]]) },
            { kind: 'goal', goal: 'connect', size: 5, black: at([[0, 1], [1, 2]]), white: [], focus: at([[0, 1], [1, 2]]), solutions: at([[0, 2], [1, 1]]) },
        ],
    },
];
export function levelOf(id: number): Level {
    const level = levels.find(l => l.id === id);
    if (!level) throw new Error(`Unknown level ${id}`);
    return level;
}
export const exercisesOf = (level: Level): readonly Exercise[] => level.exercises;

export type Records = Partial<Record<number, 1>>;
export const isUnlocked = (_records: Records, id: number): boolean => levels.some(level => level.id === id);
export function complete(records: Records, id: number): Records {
    return isUnlocked(records, id) ? { ...records, [id]: 1 } : records;
}
export function parseRecords(raw: string | null): Records {
    const records: Records = {};
    try {
        const saved: unknown = JSON.parse(raw ?? '{}');
        if (saved && typeof saved === 'object') for (const { id } of levels) if ((saved as Records)[id] === 1) records[id] = 1;
    } catch { /* A broken save starts afresh. */ }
    return records;
}

export interface LessonState {
    level: number; step: number; seed: number; game: GameState; found: Position[]; hint: 0 | 1 | 2 | 3;
    status: 'playing' | 'success'; last: Position | null; panda: number;
}
export type LessonEvent =
    | { kind: 'pose'; at: Position } | { kind: 'essai'; at: Position } | { kind: 'liberte'; at: Position } | { kind: 'deja'; at: Position }
    | { kind: 'interdit'; at: Position; reason: MoveError } | { kind: 'capture'; stones: Position[] } | { kind: 'reussi' }
    | { kind: 'panda'; at: Position | null } | { kind: 'perdu' };
export interface LessonResult { state: LessonState; events: LessonEvent[] }

export const exerciseOf = (state: Pick<LessonState, 'level' | 'step'>): Exercise => exercisesOf(levelOf(state.level))[state.step]!;
export function start(levelId: number, step: number, seed: number, panda: number = PANDA_BASE): LessonState {
    const exercise = exercisesOf(levelOf(levelId))[step];
    if (!exercise) throw new Error(`Unknown exercise ${levelId}/${step}`);
    const game = exercise.kind === 'atari'
        ? createGame(exercise.size, { rules: { captureGoal: exercise.goal } })
        : createGame(exercise.size, { black: exercise.black, white: exercise.white, player: exercise.kind === 'capture' ? exercise.player : 'black' });
    return { level: levelId, step, seed: seed >>> 0, game, found: [], hint: 0, status: 'playing', last: null, panda: parsePanda(String(panda)) };
}

/** A touch on an intersection. Nothing is lost: a wrong try leaves the board as it was. */
export function touch(state: LessonState, q: Position): LessonResult {
    if (state.status !== 'playing' || !inside(state.game.boardSize, q)) return { state, events: [] };
    const exercise = exerciseOf(state);
    if (exercise.kind === 'place') {
        if (!same(q, exercise.target)) return { state, events: [{ kind: 'essai', at: q }] };
        const r = applyMove(state.game, { type: 'place', player: 'black', position: q });
        return { state: { ...state, game: r.ok ? r.state : state.game, status: 'success', last: q }, events: [{ kind: 'pose', at: q }, { kind: 'reussi' }] };
    }
    if (exercise.kind === 'liberties') {
        const liberties = getGroup(state.game, exercise.focus)!.liberties;
        if (state.found.some(f => same(f, q))) return { state, events: [{ kind: 'deja', at: q }] };
        if (!liberties.some(l => same(l, q))) return { state, events: [{ kind: 'essai', at: q }] };
        const found = [...state.found, q], done = found.length === liberties.length;
        return { state: { ...state, found, status: done ? 'success' : 'playing' }, events: done ? [{ kind: 'liberte', at: q }, { kind: 'reussi' }] : [{ kind: 'liberte', at: q }] };
    }
    const player = exercise.kind === 'capture' ? exercise.player : 'black';
    if (state.game.currentPlayer !== player) return { state, events: [] };
    const r = applyMove(state.game, { type: 'place', player, position: q });
    if (!r.ok) return { state, events: [{ kind: 'interdit', at: q, reason: r.error }] };
    if (exercise.kind === 'goal') {
        if (!reaches(exercise, r.state, q)) return { state, events: [{ kind: 'essai', at: q }] };
        const events: LessonEvent[] = r.captured.length ? [{ kind: 'capture', stones: r.captured }, { kind: 'reussi' }] : [{ kind: 'pose', at: q }, { kind: 'reussi' }];
        return { state: { ...state, game: r.state, status: 'success', last: q }, events };
    }
    if (exercise.kind === 'capture') {
        // The objective decides, not a list of answers: every move that takes all the target stones succeeds.
        const all = exercise.targets.every(t => r.captured.some(c => same(c, t)));
        if (!all) return { state, events: [{ kind: 'essai', at: q }] };
        return { state: { ...state, game: r.state, status: 'success', last: q }, events: [{ kind: 'capture', stones: r.captured }, { kind: 'reussi' }] };
    }
    const events: LessonEvent[] = r.captured.length ? [{ kind: 'capture', stones: r.captured }] : [{ kind: 'pose', at: q }];
    const won = r.state.status === 'finished' && r.state.winner === player;
    return { state: { ...state, game: r.state, last: q, hint: 0, status: won ? 'success' : 'playing' }, events: won ? [...events, { kind: 'reussi' }] : events };
}

/** Whether black's move `q`, leading to `after`, reaches the goal of the exercise: the goal decides, never a list. */
export function reaches(exercise: Extract<Exercise, { kind: 'goal' }>, after: GameState, q: Position): boolean {
    const groups = exercise.focus.map(f => getGroup(after, f));
    if (exercise.goal === 'atari') return groups.every(g => g !== null && g.color === 'white' && g.liberties.length === 1);
    if (exercise.goal === 'escape') return groups[0] !== null && groups[0]!.color === 'black' && groups[0]!.liberties.length >= 2;
    if (exercise.goal === 'connect') return groups.every(g => g !== null && g.stones.some(s => same(s, exercise.focus[0]!)) && g.stones.some(s => same(s, exercise.focus[1]!)));
    // Cut: whatever white answers, its two stones stay apart and the cutting stone stays on the board.
    const [a, b] = exercise.focus as [Position, Position];
    return getLegalMoves(after).every(reply => {
        const r = applyMove(after, { type: 'place', player: 'white', position: reply });
        if (!r.ok) return true;
        const g = getGroup(r.state, a);
        return r.state.board[q.y]![q.x] === 'black' && !(g?.stones.some(s => same(s, b)) ?? false);
    });
}

/** The panda's answer in Atari Go, seeded by the lesson and the move number, so a replay gives the same game. */
export function respond(state: LessonState): LessonResult {
    const exercise = exerciseOf(state);
    if (exercise.kind !== 'atari' || state.status !== 'playing' || state.game.status !== 'playing' || state.game.currentPlayer !== 'white') return { state, events: [] };
    const move = chooseMove(state.game, (state.seed + state.game.history.length * 2654435761) >>> 0, state.panda);
    const r = applyMove(state.game, move);
    if (!r.ok) return { state, events: [] };
    const at = move.type === 'place' ? move.position : null;
    const events: LessonEvent[] = r.captured.length ? [{ kind: 'panda', at }, { kind: 'capture', stones: r.captured }] : [{ kind: 'panda', at }];
    // The panda took a stone, or nobody can play: the round is lost, the screen offers another one (decision of 29/11).
    if (r.state.status === 'finished' && r.state.winner !== 'black') events.push({ kind: 'perdu' });
    return { state: { ...state, game: r.state, last: at }, events };
}
/** Back before the child's previous move, the panda's answer included. */
export function undoTurn(state: LessonState): LessonState {
    const g = state.game;
    if (g.history.length === 0 || state.status !== 'playing') return state;
    const plies = g.currentPlayer === 'black' ? Math.min(2, g.history.length) : 1;
    return { ...state, game: undo(g, plies), last: null, hint: 0 };
}

/** Graded hints: a spoken reminder, then the stones concerned, then the intersection to touch. */
export function hint(state: LessonState): LessonState {
    return state.status === 'playing' ? { ...state, hint: Math.min(3, state.hint + 1) as LessonState['hint'] } : state;
}
/** What the hint shows: the stones concerned (level 2) and the intersections to touch (level 3). */
export function hintTargets(state: LessonState): { stones: Position[]; points: Position[] } {
    const exercise = exerciseOf(state);
    if (state.hint < 2) return { stones: [], points: [] };
    let stones: Position[] = [], points: Position[] = [];
    if (exercise.kind === 'place') points = [exercise.target];
    if (exercise.kind === 'liberties') { stones = getGroup(state.game, exercise.focus)!.stones; points = getGroup(state.game, exercise.focus)!.liberties.filter(l => !state.found.some(f => same(f, l))); }
    if (exercise.kind === 'capture') { stones = exercise.targets; points = exercise.solutions; }
    if (exercise.kind === 'goal') { stones = exercise.focus; points = exercise.solutions; }
    if (exercise.kind === 'atari') {
        const take = getLegalMoves(state.game).filter(q => { const r = applyMove(state.game, { type: 'place', player: 'black', position: q }); return r.ok && r.captured.length > 0; });
        points = take;
    }
    return { stones, points: state.hint >= 3 ? points : [] };
}

export function parseSaved(raw: string | null): LessonState | null {
    if (!raw) return null;
    try {
        const data = JSON.parse(raw) as LessonState | null;
        if (!data || !levels.some(l => l.id === data.level) || !exercisesOf(levelOf(data.level))[data.step] || typeof data.seed !== 'number') return null;
        const fresh = start(data.level, data.step, data.seed, typeof data.panda === 'number' ? data.panda : PANDA_BASE);
        const game = deserialize(JSON.stringify(data.game));
        if (!game || JSON.stringify(createGame(game.boardSize, { black: game.setup.black, white: game.setup.white, player: game.setup.player, rules: game.rules })) !== JSON.stringify(fresh.game)) return null;
        const state: LessonState = { ...fresh, game, found: Array.isArray(data.found) ? data.found.filter(q => inside(game.boardSize, q)) : [], hint: ([0, 1, 2, 3] as const).find(h => h === data.hint) ?? 0, status: data.status === 'success' ? 'success' : 'playing', last: data.last && inside(game.boardSize, data.last) ? { x: data.last.x, y: data.last.y } : null };
        return JSON.stringify(state) === JSON.stringify(data) ? state : null;
    } catch { return null; }
}
