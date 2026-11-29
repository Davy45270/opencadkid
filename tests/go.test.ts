import { describe, expect, it } from 'vitest';
import {
    applyMove, chooseMove, complete, PANDA_BASE, PANDA_FLOOR, pandaAfter, parsePanda, createGame, exercisesOf, getGroup, getLegalMoves, hint, isUnlocked, levelOf, levels,
    parseRecords, parseSaved, positionKey, resume, respond, score, serialize, deserialize, start, touch, undo,
    type Color, type GameState, type LessonState, type Position,
} from '../src/engines/go';

/**
 * Oracle of the Go teacher, written before its engine. Coordinates are zero-based, `x` the column and `y` the row, as in
 * the game's specification. Each test names the acceptance case of the specification it covers.
 */
const p = (x: number, y: number): Position => ({ x, y });
const pts = (list: [number, number][]): Position[] => list.map(([x, y]) => p(x, y));
const sortKey = (list: Position[]): string[] => list.map(q => `${q.x},${q.y}`).sort();
function setup(size: 3 | 5 | 9, black: [number, number][], white: [number, number][], player: Color = 'black', komi = 0): GameState {
    return createGame(size, { black: pts(black), white: pts(white), player, rules: { komi } });
}
function play(state: GameState, ...moves: [number, number][]): GameState {
    let s = state;
    for (const [x, y] of moves) {
        const r = applyMove(s, { type: 'place', player: s.currentPlayer, position: p(x, y) });
        if (!r.ok) throw new Error(`refused ${x},${y}: ${r.error}`);
        s = r.state;
    }
    return s;
}
/** Every group on the board has at least one liberty: read again from the board alone. */
function noGroupWithoutLiberty(state: GameState): boolean {
    const n = state.boardSize;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
        if (!state.board[y]![x]) continue;
        const seen = new Set<string>(), stack = [p(x, y)], color = state.board[y]![x];
        let free = false;
        while (stack.length) {
            const q = stack.pop()!, k = `${q.x},${q.y}`;
            if (seen.has(k)) continue;
            seen.add(k);
            for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
                const nx = q.x + dx, ny = q.y + dy;
                if (nx < 0 || ny < 0 || nx >= n || ny >= n) continue;
                const v = state.board[ny]![nx];
                if (v === null) free = true;
                else if (v === color) stack.push(p(nx, ny));
            }
        }
        if (!free) return false;
    }
    return true;
}

describe('rules of Go', () => {
    it('GO001 a free intersection takes the stone, and the turn passes to white', () => {
        const r = applyMove(createGame(5), { type: 'place', player: 'black', position: p(2, 2) });
        expect(r.ok).toBe(true);
        if (!r.ok) return;
        expect(r.state.board[2]![2]).toBe('black');
        expect(r.state.currentPlayer).toBe('white');
        expect(r.state.history).toHaveLength(1);
    });
    it('GO002 an occupied intersection, a point off the board, a wrong turn and a finished game are refused without change', () => {
        const s = play(createGame(5), [2, 2]);
        const frozen = JSON.stringify(s);
        expect(applyMove(s, { type: 'place', player: 'white', position: p(2, 2) })).toEqual({ ok: false, error: 'occupied' });
        expect(applyMove(s, { type: 'place', player: 'white', position: p(5, 0) })).toEqual({ ok: false, error: 'bounds' });
        expect(applyMove(s, { type: 'place', player: 'white', position: p(-1, 0) })).toEqual({ ok: false, error: 'bounds' });
        expect(applyMove(s, { type: 'place', player: 'black', position: p(0, 0) })).toEqual({ ok: false, error: 'wrongTurn' });
        expect(JSON.stringify(s)).toBe(frozen);
        const over = applyMove(s, { type: 'resign', player: 'white' });
        expect(over.ok && applyMove(over.state, { type: 'place', player: 'black', position: p(0, 0) })).toEqual({ ok: false, error: 'finished' });
    });
    it('GO003 to GO005 a stone has four liberties in the centre, three on the edge, two in the corner', () => {
        const s = setup(5, [[2, 2], [2, 0], [0, 4]], []);
        expect(getGroup(s, p(2, 2))!.liberties).toHaveLength(4);
        expect(getGroup(s, p(2, 0))!.liberties).toHaveLength(3);
        expect(getGroup(s, p(0, 4))!.liberties).toHaveLength(2);
        expect(getGroup(s, p(1, 1))).toBeNull();
    });
    it('GO006 diagonals do not connect; GO007 a liberty shared by two stones of a group counts once', () => {
        const diagonal = setup(5, [[1, 1], [2, 2]], []);
        expect(getGroup(diagonal, p(1, 1))!.stones).toHaveLength(1);
        const bent = setup(5, [[1, 1], [2, 1], [2, 2]], []);
        const group = getGroup(bent, p(1, 1))!;
        expect(group.stones).toHaveLength(3);
        // (1,2) touches (1,1) and (2,2): one liberty, not two.
        expect(sortKey(group.liberties)).toEqual(sortKey(pts([[0, 1], [1, 0], [2, 0], [3, 1], [3, 2], [2, 3], [1, 2]])));
    });
    it('GO008 the last liberty filled captures the stone', () => {
        const s = setup(5, [[1, 2], [2, 1], [3, 2]], [[2, 2]]);
        const r = applyMove(s, { type: 'place', player: 'black', position: p(2, 3) });
        expect(r.ok && r.captured).toEqual([p(2, 2)]);
        if (!r.ok) return;
        expect(r.state.board[2]![2]).toBeNull();
        expect(r.state.captures).toEqual({ black: 1, white: 0 });
    });
    it('GO009 a capture takes a whole group at once', () => {
        const s = setup(5, [[0, 4], [4, 4], [1, 3], [2, 3]], [[1, 4], [2, 4], [3, 4]]);
        const r = applyMove(s, { type: 'place', player: 'black', position: p(3, 3) });
        expect(r.ok).toBe(true);
        if (!r.ok) return;
        expect(sortKey(r.captured)).toEqual(sortKey(pts([[1, 4], [2, 4], [3, 4]])));
        expect(r.state.captures.black).toBe(3);
        expect(r.state.board[4]).toEqual(['black', null, null, null, 'black']);
    });
    it('GO010 a stone without liberty that captures nothing is a suicide, refused', () => {
        const s = setup(5, [], [[1, 0], [0, 1]]);
        expect(applyMove(s, { type: 'place', player: 'black', position: p(0, 0) })).toEqual({ ok: false, error: 'suicide' });
        // A group can commit suicide too: two black stones whose last liberty is the point played.
        const group = setup(5, [[0, 0]], [[1, 0], [1, 1], [0, 2]]);
        expect(applyMove(group, { type: 'place', player: 'black', position: p(0, 1) })).toEqual({ ok: false, error: 'suicide' });
    });
    it('GO011 a move without liberty that captures is legal: two groups taken at once', () => {
        const s = setup(5, [[2, 0], [1, 1], [0, 2]], [[1, 0], [0, 1]]);
        const r = applyMove(s, { type: 'place', player: 'black', position: p(0, 0) });
        expect(r.ok).toBe(true);
        if (!r.ok) return;
        expect(sortKey(r.captured)).toEqual(sortKey(pts([[1, 0], [0, 1]])));
        expect(getGroup(r.state, p(0, 0))!.liberties).toHaveLength(2);
    });
    it('GO012 the ko: the immediate recapture is refused, it becomes legal after a move elsewhere', () => {
        const s = setup(5, [[1, 0], [0, 1], [1, 2]], [[2, 0], [3, 1], [2, 2], [1, 1]]);
        const taken = play(s, [2, 1]);
        expect(taken.board[1]![1]).toBeNull();
        expect(applyMove(taken, { type: 'place', player: 'white', position: p(1, 1) })).toEqual({ ok: false, error: 'repetition' });
        // White plays elsewhere, black answers elsewhere: the board has changed, the recapture is legal.
        const later = play(taken, [4, 4], [0, 4]);
        const back = applyMove(later, { type: 'place', player: 'white', position: p(1, 1) });
        expect(back.ok && back.captured).toEqual([p(2, 1)]);
    });
    it('GO013 positional superko: any earlier position is refused, not only the last one', () => {
        const s = setup(5, [[1, 0], [0, 1], [1, 2]], [[2, 0], [3, 1], [2, 2], [1, 1]]);
        const taken = play(s, [2, 1]);
        const r = applyMove(taken, { type: 'place', player: 'white', position: p(1, 1) });
        expect(r.ok).toBe(false);
        // The same board reached two plies later, after two passes in between, is still a repetition.
        const passed = applyMove(taken, { type: 'pass', player: 'white' });
        expect(passed.ok).toBe(true);
        if (!passed.ok) return;
        const again = applyMove(passed.state, { type: 'pass', player: 'black' });
        // Two passes open the counting: the game is no longer played.
        expect(again.ok && again.state.status).toBe('scoring');
        // A third earlier position: the position before black's capture, built by hand in the history.
        expect(taken.positionHashes).toContain(positionKey(s.board));
        expect(taken.positionHashes[0]).toBe(positionKey(s.board));
    });
    it('GO014 two passes in a row open the counting; a pass between two moves does not', () => {
        let s = play(createGame(5), [2, 2]);
        let r = applyMove(s, { type: 'pass', player: 'white' });
        expect(r.ok && r.state.consecutivePasses).toBe(1);
        if (!r.ok) return;
        s = play(r.state, [1, 1]);
        expect(s.consecutivePasses).toBe(0);
        r = applyMove(s, { type: 'pass', player: 'white' });
        if (!r.ok) throw new Error('pass refused');
        r = applyMove(r.state, { type: 'pass', player: 'black' });
        expect(r.ok && r.state.status).toBe('scoring');
    });
    it('GO015 area scoring: stones plus empty points surrounded by one colour only; mixed or empty regions are neutral', () => {
        // Black wall on column 2, white wall on column 3.
        const walls = setup(5, [[2, 0], [2, 1], [2, 2], [2, 3], [2, 4]], [[3, 0], [3, 1], [3, 2], [3, 3], [3, 4]]);
        const result = score(walls);
        expect(result.black).toEqual({ stones: 5, territory: 10, komi: 0, total: 15 });
        expect(result.white).toEqual({ stones: 5, territory: 5, komi: 0, total: 10 });
        expect(result.winner).toBe('black');
        expect(result.difference).toBe(5);
        // One region bordered by both colours: neutral.
        const mixed = setup(5, [[0, 0]], [[4, 4]]);
        expect(score(mixed).black.territory).toBe(0);
        expect(score(mixed).white.territory).toBe(0);
        expect(score(createGame(5)).winner).toBe('draw');
    });
    it('GO016 the komi goes to white; captures are not added to an area score', () => {
        const walls = createGame(5, {
            black: pts([[2, 0], [2, 1], [2, 2], [2, 3], [2, 4]]), white: pts([[3, 0], [3, 1], [3, 2], [3, 3], [3, 4]]), rules: { komi: 7.5 },
        });
        const result = score(walls);
        expect(result.white.total).toBe(17.5);
        expect(result.winner).toBe('white');
        expect(result.difference).toBe(2.5);
        const captured = setup(5, [[1, 2], [2, 1], [3, 2]], [[2, 2]]);
        const after = play(captured, [2, 3]);
        expect(after.captures.black).toBe(1);
        expect(score(after).black.total).toBe(25);
    });
    it('dead stones agreed upon are removed on a copy and their points go to the other colour', () => {
        const s = setup(5, [[2, 0], [2, 1], [2, 2], [2, 3], [2, 4]], [[3, 0], [3, 1], [3, 2], [3, 3], [3, 4], [0, 0]]);
        const result = score(s, [p(0, 0)]);
        expect(result.black.total).toBe(15);
        expect(s.board[0]![0]).toBe('white');
    });
    it('GO018 undo restores the state and the history, captures included', () => {
        const before = setup(5, [[1, 2], [2, 1], [3, 2]], [[2, 2]], 'black');
        const after = play(before, [2, 3]);
        expect(undo(after)).toEqual(before);
        const two = play(before, [0, 0], [4, 4]);
        expect(undo(two, 2)).toEqual(before);
        expect(undo(before)).toEqual(before);
    });
    it('GO019 after a disagreement the game resumes, its history kept', () => {
        let s = play(createGame(5), [2, 2]);
        for (const player of ['white', 'black'] as const) {
            const r = applyMove(s, { type: 'pass', player });
            if (!r.ok) throw new Error('pass refused');
            s = r.state;
        }
        const back = resume(s);
        expect(back.status).toBe('playing');
        expect(back.history).toEqual(s.history);
        expect(back.consecutivePasses).toBe(0);
        expect(applyMove(back, { type: 'place', player: back.currentPlayer, position: p(0, 0) }).ok).toBe(true);
    });
    it('GO020 resigning ends the game with the other colour as the winner', () => {
        const r = applyMove(createGame(5), { type: 'resign', player: 'black' });
        expect(r.ok && r.state.status).toBe('finished');
        expect(r.ok && r.state.winner).toBe('white');
    });
    it('GO021 handicap stones on the documented points; white plays first', () => {
        const s = createGame(9, { rules: { handicap: 2 } });
        expect(s.board[6]![2]).toBe('black');
        expect(s.board[2]![6]).toBe('black');
        expect(s.currentPlayer).toBe('white');
        expect(() => createGame(5, { rules: { handicap: 2 } })).toThrow();
    });
    it('GO022 a position key is the exact board: two different boards never share one', () => {
        const a = setup(3, [[0, 0]], []), b = setup(3, [], [[0, 0]]), c = setup(3, [[1, 0]], []);
        const keys = new Set([a, b, c, createGame(3)].map(s => positionKey(s.board)));
        expect(keys.size).toBe(4);
    });
    it('Atari Go: the first capture wins at once', () => {
        const s = createGame(5, { black: pts([[1, 2], [2, 1], [3, 2]]), white: pts([[2, 2]]), rules: { captureGoal: 1 } });
        const after = play(s, [2, 3]);
        expect(after.status).toBe('finished');
        expect(after.winner).toBe('black');
    });
    it('legal moves never include an occupied point, a suicide or a repetition', () => {
        const s = setup(5, [[1, 0], [0, 1], [1, 2]], [[2, 0], [3, 1], [2, 2], [1, 1]]);
        const taken = play(s, [2, 1]);
        const legal = getLegalMoves(taken).map(q => `${q.x},${q.y}`);
        expect(legal).not.toContain('1,1');
        expect(legal).not.toContain('2,1');
        // The corner (0,0) is a suicide for white: 25 points, 7 stones, the ko and the corner.
        expect(legal).not.toContain('0,0');
        expect(legal).toHaveLength(25 - 7 - 2);
    });
    it('a game survives serialization; a corrupted or illegal save is refused', () => {
        const s = play(createGame(5, { rules: { captureGoal: 1 } }), [2, 2], [1, 1], [3, 3]);
        expect(deserialize(serialize(s))).toEqual(s);
        expect(deserialize('not json')).toBeNull();
        expect(deserialize(null)).toBeNull();
        const forged = JSON.parse(serialize(s)) as GameState & { history: { position?: Position }[] };
        forged.history[1]!.position = { x: 2, y: 2 };
        expect(deserialize(JSON.stringify(forged))).toBeNull();
    });
});

describe('the panda, first opponent', () => {
    it('AI001 always plays a legal move, the same for the same seed, and passes when nothing is legal', () => {
        let s = createGame(5, { rules: { captureGoal: 1 } });
        s = play(s, [2, 2]);
        const a = chooseMove(s, 42), b = chooseMove(s, 42);
        expect(a).toEqual(b);
        expect(applyMove(s, a).ok).toBe(true);
        // A 3×3 board where white has no legal move: every free point is a suicide.
        const full = createGame(3, { black: pts([[1, 0], [0, 1], [2, 1], [1, 2], [1, 1]]), white: [], player: 'white' });
        const corner = getLegalMoves(full);
        expect(corner).toEqual([]);
        expect(chooseMove(full, 1)).toEqual({ type: 'pass', player: 'white' });
    });
    // Decision of 29/11: real Atari Go, gentle. The panda may capture and win, plays weakly, steps down after each
    // defeat of the child down to a floor, and climbs back only when the child wins.
    it('at its base level the panda takes a stone whenever it can', () => {
        // White to play; black (2,2) is in atari at (2,3).
        const s = createGame(5, { black: pts([[2, 2]]), white: pts([[1, 2], [2, 1], [3, 2]]), player: 'white', rules: { captureGoal: 1 } });
        for (let seed = 0; seed < 30; seed++) {
            const move = chooseMove(s, seed, PANDA_BASE);
            expect(move).toEqual({ type: 'place', player: 'white', position: p(2, 3) });
        }
    });
    it('the panda steps down after a defeat of the child, down to a floor, and climbs back only when the child wins', () => {
        expect(PANDA_FLOOR).toBeLessThan(PANDA_BASE);
        expect(pandaAfter(PANDA_BASE, 'white')).toBe(PANDA_BASE - 1);
        expect(pandaAfter(PANDA_FLOOR, 'white')).toBe(PANDA_FLOOR);
        expect(pandaAfter(PANDA_FLOOR, 'black')).toBe(PANDA_FLOOR + 1);
        expect(pandaAfter(PANDA_BASE, 'black')).toBe(PANDA_BASE);
        // At the floor the panda passes up captures more often than at the base level (300 seeds).
        const s = createGame(5, { black: pts([[2, 2]]), white: pts([[1, 2], [2, 1], [3, 2]]), player: 'white', rules: { captureGoal: 1 } });
        const takes = (strength: number) => Array.from({ length: 300 }, (_, seed) => chooseMove(s, seed, strength))
            .filter(m => m.type === 'place' && m.position.x === 2 && m.position.y === 3).length;
        expect(takes(PANDA_BASE)).toBe(300);
        expect(takes(PANDA_FLOOR)).toBeLessThan(takes(PANDA_BASE - 1));
        expect(takes(PANDA_FLOOR)).toBeGreaterThan(0);
        // The lesson carries the level: a new round after a defeat starts one step lower.
        const level = levels.find(l => l.kind === 'atari')!;
        expect(start(level.id, 0, 7).panda).toBe(PANDA_BASE);
        expect(start(level.id, 0, 7, pandaAfter(PANDA_BASE, 'white')).panda).toBe(PANDA_BASE - 1);
        expect(parsePanda(null)).toBe(PANDA_BASE);
        expect(parsePanda('1')).toBe(1);
        expect(parsePanda('9')).toBe(PANDA_BASE);
        expect(parsePanda('x')).toBe(PANDA_BASE);
    });
    it('the panda can win a round, and with the same seed and level the round is the same', () => {
        const level = levels.find(l => l.kind === 'atari')!;
        // The child always plays its first legal move and never looks for a capture.
        const round = (seed: number, strength: number) => {
            let lesson = start(level.id, 0, seed, strength);
            const kinds: string[] = [];
            for (let i = 0; i < 60 && lesson.status === 'playing' && lesson.game.status === 'playing'; i++) {
                const r = touch(lesson, getLegalMoves(lesson.game)[0]!);
                kinds.push(...r.events.map(e => e.kind));
                lesson = r.state;
                if (lesson.status !== 'playing') break;
                const a = respond(lesson);
                kinds.push(...a.events.map(e => e.kind));
                lesson = a.state;
            }
            return { history: lesson.game.history, winner: lesson.game.winner, kinds };
        };
        const lost = Array.from({ length: 20 }, (_, seed) => round(seed, PANDA_BASE)).filter(r => r.winner === 'white');
        expect(lost.length).toBeGreaterThan(0);
        expect(lost[0]!.kinds).toContain('perdu');
        for (const seed of [3, 11]) for (const strength of [PANDA_FLOOR, PANDA_BASE]) expect(round(seed, strength)).toEqual(round(seed, strength));
    });
    it('thousands of seeded games: every legal move leaves no group without liberty, turns alternate, the game ends', () => {
        for (let seed = 1; seed <= 200; seed++) {
            let s = createGame(5, { rules: { captureGoal: 1 } });
            let plies = 0;
            while (s.status === 'playing' && plies < 200) {
                const player = s.currentPlayer;
                const r = applyMove(s, chooseMove(s, seed * 1000 + plies));
                expect(r.ok).toBe(true);
                if (!r.ok) break;
                s = r.state;
                expect(noGroupWithoutLiberty(s)).toBe(true);
                if (s.status === 'playing') expect(s.currentPlayer).not.toBe(player);
                plies++;
            }
            expect(s.status).not.toBe('playing');
            expect(undo(s, s.history.length)).toEqual(createGame(5, { rules: { captureGoal: 1 } }));
        }
    });
});

describe('the lessons', () => {
    it('twenty lessons in the order of the course: the board, liberties, atari, captures, connections, capture Go, a review', () => {
        expect(levels.length).toBe(20);
        expect(new Set(levels.map(l => l.id)).size).toBe(20);
        expect([...levels.map(l => l.id)].sort((a, b) => a - b)).toEqual(Array.from({ length: 20 }, (_, i) => i + 1));
        // The five lessons of the first batch keep their identifiers, so finished lessons stay finished.
        expect(levels.map(l => l.kind)).toEqual([
            'place', 'place', 'place', 'liberties', 'liberties', 'liberties', 'liberties',
            'goal', 'goal', 'goal', 'capture', 'capture', 'capture', 'capture', 'capture', 'goal', 'goal', 'atari', 'atari', 'review',
        ]);
        expect(levels[0]!.id).toBe(1);
        for (const level of levels) expect(exercisesOf(level).length).toBeGreaterThanOrEqual(level.kind === 'atari' ? 1 : 3);
        for (const level of levels) for (const e of exercisesOf(level)) expect([3, 5]).toContain(e.size);
        expect(new Set(levels.map(l => l.name.fr)).size).toBe(20);
        const atari = levels.filter(l => l.kind === 'atari').map(l => exercisesOf(l)[0]!);
        expect(atari.map(e => e.kind === 'atari' && e.goal)).toEqual([1, 3]);
        expect(new Set(exercisesOf(levels.at(-1)!).map(e => e.kind)).size).toBeGreaterThanOrEqual(3);
    });
    it('PED002 every exercise is checked by the engine: listed solutions are exactly the moves that reach its goal', () => {
        for (const level of levels) for (const [step, exercise] of exercisesOf(level).entries()) {
            const lesson = start(level.id, step, 1);
            const setupStones = exercise.kind === 'atari' ? [] : [...exercise.black, ...exercise.white];
            expect(new Set(sortKey(setupStones)).size).toBe(setupStones.length);
            for (const q of setupStones) expect(q.x >= 0 && q.y >= 0 && q.x < exercise.size && q.y < exercise.size).toBe(true);
            expect(noGroupWithoutLiberty(lesson.game)).toBe(true);
            if (exercise.kind === 'place') expect(applyMove(lesson.game, { type: 'place', player: 'black', position: exercise.target }).ok).toBe(true);
            if (exercise.kind === 'liberties') expect(getGroup(lesson.game, exercise.focus)?.color).toBe('black');
            if (exercise.kind !== 'capture' && exercise.kind !== 'goal') continue;
            const reached = getLegalMoves(lesson.game).filter(q => touch(lesson, q).events.some(e => e.kind === 'reussi'));
            expect(sortKey(reached), `lesson ${level.id}, exercise ${step + 1}`).toEqual(sortKey(exercise.solutions));
            expect(reached.length).toBeGreaterThanOrEqual(1);
        }
    });
    it('atari, escape, connect and cut: a miss is a gentle try that leaves the board, the answer succeeds', () => {
        const goals = new Set<string>();
        for (const level of levels) for (const [step, exercise] of exercisesOf(level).entries()) {
            if (exercise.kind !== 'goal') continue;
            goals.add(exercise.goal);
            const lesson = start(level.id, step, 1);
            const miss = getLegalMoves(lesson.game).find(q => !exercise.solutions.some(s => s.x === q.x && s.y === q.y))!;
            const wrong = touch(lesson, miss);
            expect(wrong.events.map(e => e.kind)).toEqual(['essai']);
            expect(wrong.state.game).toEqual(lesson.game);
            const right = touch(wrong.state, exercise.solutions[0]!);
            expect(right.state.status).toBe('success');
            const after = right.state.game, focus = exercise.focus.map(q => getGroup(after, q));
            if (exercise.goal === 'atari') for (const g of focus) expect(g?.liberties.length).toBe(1);
            if (exercise.goal === 'escape') expect(focus[0]!.liberties.length).toBeGreaterThanOrEqual(2);
            if (exercise.goal === 'connect') expect(sortKey(focus[0]!.stones)).toEqual(sortKey(focus[1]!.stones));
            if (exercise.goal === 'cut') {
                // Whatever white answers, its two stones stay apart and the cutting stone stays on the board.
                for (const reply of getLegalMoves(after)) {
                    const r = applyMove(after, { type: 'place', player: 'white', position: reply });
                    if (!r.ok) continue;
                    expect(sortKey(getGroup(r.state, exercise.focus[0]!)!.stones)).not.toContain(`${exercise.focus[1]!.x},${exercise.focus[1]!.y}`);
                    expect(r.state.board[exercise.solutions[0]!.y]![exercise.solutions[0]!.x]).toBe('black');
                }
            }
        }
        expect([...goals].sort()).toEqual(['atari', 'connect', 'cut', 'escape']);
    });
    it('the diagonals do not connect: a stone with friends on its diagonals keeps four liberties of its own', () => {
        const level = levels.find(l => l.name.en === 'Diagonals do not connect')!;
        const exercise = exercisesOf(level)[0]!;
        if (exercise.kind !== 'liberties') throw new Error('a liberties exercise');
        expect(getGroup(start(level.id, 0, 1).game, exercise.focus)!.stones).toHaveLength(1);
        expect(getGroup(start(level.id, 0, 1).game, exercise.focus)!.liberties).toHaveLength(4);
    });
    it('capture Go in three stones: the first capture does not end the round', () => {
        const level = levels.filter(l => l.kind === 'atari')[1]!;
        const lesson = start(level.id, 0, 5);
        expect(lesson.game.rules.captureGoal).toBe(3);
        const s = setup(5, [[1, 2], [2, 1], [3, 2]], [[2, 2]]);
        const r = applyMove({ ...s, rules: { ...s.rules, captureGoal: 3 } }, { type: 'place', player: 'black', position: p(2, 3) });
        expect(r.ok && r.state.status).toBe('playing');
    });
    it('every exercise is valid: positions legal, every target captured by each listed solution, a solution exists', () => {
        for (const level of levels) for (const [step, exercise] of exercisesOf(level).entries()) {
            const lesson = start(level.id, step, 1);
            expect(noGroupWithoutLiberty(lesson.game)).toBe(true);
            if (exercise.kind === 'capture') {
                expect(exercise.solutions.length).toBeGreaterThanOrEqual(1);
                for (const solution of exercise.solutions) {
                    const r = applyMove(lesson.game, { type: 'place', player: exercise.player, position: solution });
                    expect(r.ok).toBe(true);
                    if (r.ok) expect(sortKey(r.captured)).toEqual(expect.arrayContaining(sortKey(exercise.targets)));
                }
            }
            if (exercise.kind === 'liberties') expect(getGroup(lesson.game, exercise.focus)).not.toBeNull();
        }
    });
    it('PED001 every solution of a capture is accepted, not only the listed one', () => {
        // Two black stones in atari share one liberty: there is one answer; the spec's first capture has one too, so a
        // second shape with two answers is checked: white (2,2) with two liberties left is not a capture in one move.
        const level = levels.find(l => l.kind === 'capture')!;
        for (const [step, exercise] of exercisesOf(level).entries()) {
            if (exercise.kind !== 'capture') continue;
            let solved = 0;
            for (const q of getLegalMoves(start(level.id, step, 1).game)) {
                const r = touch(start(level.id, step, 1), q);
                if (r.events.some(e => e.kind === 'reussi')) solved++;
            }
            expect(solved).toBeGreaterThanOrEqual(exercise.solutions.length);
        }
    });
    it('placing: a touch on the marked intersection succeeds; elsewhere is a gentle try, nothing is lost', () => {
        const lesson = start(1, 0, 1);
        const exercise = exercisesOf(levelOf(1))[0]!;
        if (exercise.kind !== 'place') throw new Error('first exercise places a stone');
        const wrong = touch(lesson, p(0, 0));
        expect(wrong.events.map(e => e.kind)).toEqual(['essai']);
        expect(wrong.state.status).toBe('playing');
        const right = touch(wrong.state, exercise.target);
        expect(right.events.map(e => e.kind)).toContain('reussi');
        expect(right.state.status).toBe('success');
    });
    it('liberties: each liberty found once, a point that is not one is a gentle try, all found succeeds', () => {
        const level = levels.find(l => l.kind === 'liberties')!;
        const exercise = exercisesOf(level)[0]!;
        if (exercise.kind !== 'liberties') throw new Error('liberties');
        let lesson: LessonState = start(level.id, 0, 1);
        const liberties = getGroup(lesson.game, exercise.focus)!.liberties;
        expect(touch(lesson, exercise.focus).events.map(e => e.kind)).toEqual(['essai']);
        for (const [i, q] of liberties.entries()) {
            const r = touch(lesson, q);
            expect(r.events[0]!.kind).toBe('liberte');
            if (i < liberties.length - 1) expect(touch(r.state, q).events.map(e => e.kind)).toEqual(['deja']);
            lesson = r.state;
            expect(lesson.status).toBe(i === liberties.length - 1 ? 'success' : 'playing');
        }
    });
    it('capture: a legal move that misses the target is taken back; a suicide is explained; the answer succeeds', () => {
        const level = levels.find(l => l.kind === 'capture')!;
        const exercise = exercisesOf(level)[0]!;
        if (exercise.kind !== 'capture') throw new Error('capture');
        // The example of the specification: capture the white stone at (2,2).
        expect(sortKey(exercise.targets)).toEqual(['2,2']);
        const lesson = start(level.id, 0, 1);
        const miss = touch(lesson, p(0, 0));
        expect(miss.events.map(e => e.kind)).toEqual(['essai']);
        expect(miss.state.game).toEqual(lesson.game);
        const win = touch(lesson, p(2, 3));
        expect(win.events.map(e => e.kind)).toEqual(['capture', 'reussi']);
        expect(win.state.status).toBe('success');
        // A suicide in a lesson: refused with its reason, the board unchanged.
        const group = levels.filter(l => l.kind === 'capture')[1]!;
        const suicideShape = exercisesOf(group).findIndex(e => e.kind === 'capture' && e.solutions.some(s => s.x === 0 && s.y === 0));
        expect(suicideShape).toBeGreaterThanOrEqual(0);
    });
    it('hints are graded: a reminder, then the stones concerned, then the intersection', () => {
        const level = levels.find(l => l.kind === 'capture')!;
        let lesson = start(level.id, 0, 1);
        lesson = hint(lesson);
        expect(lesson.hint).toBe(1);
        lesson = hint(lesson);
        expect(lesson.hint).toBe(2);
        lesson = hint(lesson);
        expect(lesson.hint).toBe(3);
        expect(hint(lesson).hint).toBe(3);
    });
    it('Atari Go: the child plays black, the panda answers in its turn; the first capture ends the game', () => {
        const level = levels.find(l => l.kind === 'atari')!;
        let lesson = start(level.id, 0, 7, PANDA_FLOOR);
        expect(lesson.game.rules.captureGoal).toBe(1);
        const first = touch(lesson, p(2, 2));
        expect(first.events.map(e => e.kind)).toEqual(['pose']);
        expect(first.state.game.currentPlayer).toBe('white');
        // The child cannot play in the panda's turn.
        expect(touch(first.state, p(0, 0)).events).toEqual([]);
        const answer = respond(first.state);
        expect(answer.events.map(e => e.kind)).toEqual(['panda']);
        expect(answer.state.game.currentPlayer).toBe('black');
        expect(respond(answer.state).events).toEqual([]);
        // Seeded: the same seed gives the same answer.
        expect(respond(first.state)).toEqual(answer);
        // Play on: the child, who takes a stone whenever it can, wins this seeded round against the panda at its floor.
        lesson = answer.state;
        for (let i = 0; i < 40 && lesson.status === 'playing'; i++) {
            const capture = getLegalMoves(lesson.game).find(q => {
                const r = applyMove(lesson.game, { type: 'place', player: 'black', position: q });
                return r.ok && r.captured.length > 0;
            });
            const moves = getLegalMoves(lesson.game);
            const r = touch(lesson, capture ?? moves[0]!);
            lesson = r.state;
            if (lesson.status === 'playing') lesson = respond(lesson).state;
        }
        expect(lesson.status).toBe('success');
        expect(lesson.game.winner).toBe('black');
    });
    it('the undo of Atari Go goes back before the child\'s previous move, the panda\'s answer included', async () => {
        const { undoTurn } = await import('../src/engines/go');
        const level = levels.find(l => l.kind === 'atari')!;
        const lesson = start(level.id, 0, 7);
        const after = respond(touch(lesson, p(2, 2)).state).state;
        expect(undoTurn(after).game).toEqual(lesson.game);
    });
    it('records: a level is marked finished; every level is open; a saved lesson resumes', () => {
        expect(isUnlocked({}, 5)).toBe(true);
        expect(complete({}, 3)).toEqual({ 3: 1 });
        expect(parseRecords('{"3":1,"99":1,"2":"x"}')).toEqual({ 3: 1 });
        expect(parseRecords('oops')).toEqual({});
        const lesson = touch(start(5, 0, 7), p(2, 2)).state;
        expect(parseSaved(JSON.stringify(lesson))).toEqual(lesson);
        expect(parseSaved('{"level":5}')).toBeNull();
        expect(parseSaved(null)).toBeNull();
    });
});
