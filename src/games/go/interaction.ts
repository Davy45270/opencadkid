import {
    applyMove, complete, exerciseOf, pandaAfter, parsePanda, exercisesOf, hint, isUnlocked, levelOf, levels, parseRecords, parseSaved, respond,
    start, touch, undoTurn, type LessonEvent, type LessonResult, type LessonState, type Records,
} from '../../engines/go';
import { bindAction } from '../../shell/activation';
import type { Locale } from '../../shell/i18n';
import { stopSpeech } from '../../shell/speech';
import type { StoragePort } from '../../shell/storage';
import { capturesView, gameView, instructionOf, labels, levelView, pointLabel, pointMarks } from './view';

export const RECORDS_KEY = 'opencadkid.go.v1';
export const GAME_KEY = 'opencadkid.go.partie.v1';
/** The panda's level in capture Go, kept between rounds: down after a defeat, up after a win (decision of 29/11). */
export const PANDA_KEY = 'opencadkid.go.panda.v1';
export function readPanda(storage?: StoragePort): number {
    try { return parsePanda(storage?.getItem(PANDA_KEY) ?? null); } catch { return parsePanda(null); }
}
function writePanda(storage: StoragePort | undefined, strength: number): void {
    try { storage?.setItem(PANDA_KEY, String(strength)); } catch { /* Play continues without storage. */ }
}
export function readRecords(storage?: StoragePort): Records {
    try { return parseRecords(storage?.getItem(RECORDS_KEY) ?? null); } catch { return {}; }
}
export function writeRecords(storage: StoragePort | undefined, records: Records): void {
    try { storage?.setItem(RECORDS_KEY, JSON.stringify(records)); } catch { /* Play continues without storage. */ }
}
/** The lesson in progress, saved after every action (an empty value when there is none). */
export function readGame(storage?: StoragePort): LessonState | null {
    try { return parseSaved(storage?.getItem(GAME_KEY) ?? null); } catch { return null; }
}
export function writeGame(storage: StoragePort | undefined, state: LessonState | null): void {
    try { storage?.setItem(GAME_KEY, state && state.status === 'playing' && state.game.status === 'playing' ? JSON.stringify(state) : ''); } catch { /* Play continues without storage. */ }
}

export interface Session { screen: 'levels' | 'play'; state: LessonState | null; records: Records }
export function snapshot(session: Session): object { return structuredClone(session); }

/** The panda thinks a moment before it answers, so the child sees its own stone first. */
const PANDA_DELAY = 650;

export function mount(root: HTMLElement, session: Session, locale: Locale, storage: StoragePort | undefined,
    speak: (parts: string[]) => void, seed: () => number, home: () => void): () => void {
    const t = labels[locale];
    let disposeBoard: (() => void) | undefined;
    function showLevels(): void {
        disposeBoard?.();
        disposeBoard = undefined;
        stopSpeech();
        session.screen = 'levels';
        session.state = null;
        const saved = readGame(storage);
        root.innerHTML = levelView(session.records, locale, saved);
        bindAction(root.querySelector<HTMLElement>('#back')!, home, 'go:home');
        const resume = root.querySelector<HTMLElement>('[data-go-resume]');
        if (resume && saved) bindAction(resume, () => { session.screen = 'play'; session.state = saved; draw(saved); speak([instructionOf(exerciseOf(saved), locale)]); }, 'go:resume');
        for (const button of root.querySelectorAll<HTMLButtonElement>('[data-go-level]')) {
            const id = Number(button.dataset.goLevel);
            bindAction(button, () => begin(id, 0), `go:level:${id}`);
        }
    }
    function begin(id: number, step: number): void {
        if (!isUnlocked(session.records, id)) return;
        const state = start(id, step, seed(), readPanda(storage));
        session.screen = 'play';
        session.state = state;
        writeGame(storage, state);
        draw(state);
        speak([instructionOf(exerciseOf(state), locale)]);
    }

    function draw(initial: LessonState): void {
        disposeBoard?.();
        root.innerHTML = gameView(initial, locale);
        const play = root.querySelector<HTMLElement>('.go-play')!;
        const board = play.querySelector<HTMLElement>('.go-board')!;
        const message = play.querySelector<HTMLElement>('#go-message')!;
        const end = play.querySelector<HTMLElement>('[data-go-end]')!;
        const endText = play.querySelector<HTMLElement>('[data-go-end-text]')!;
        const hintButton = play.querySelector<HTMLButtonElement>('[data-go-hint]')!;
        const captures = play.querySelector<HTMLElement>('[data-go-captures]');
        const points = new Map([...board.querySelectorAll<HTMLButtonElement>('[data-go-point]')].map(b => [b.dataset.goPoint!, b]));
        const exercise = exerciseOf(initial);
        let revision = 0, timer: ReturnType<typeof setTimeout> | undefined, flash: ReturnType<typeof setTimeout> | undefined;

        function fit(): void {
            // The board is the largest square the screen allows; the guide takes whatever height is left, so no band
            // stays empty. In landscape the board takes the height and the guide and buttons stand beside it.
            const style = getComputedStyle(play), landscape = innerWidth > innerHeight;
            const padX = parseFloat(style.paddingLeft) + parseFloat(style.paddingRight), padY = parseFloat(style.paddingTop) + parseFloat(style.paddingBottom);
            const gap = parseFloat(style.rowGap) || 0, width = play.clientWidth - padX, height = play.clientHeight - padY;
            const header = play.querySelector('.go-header')!.getBoundingClientRect().height;
            const actions = play.querySelector('.go-actions')!.getBoundingClientRect().height;
            const side = landscape
                ? Math.min(height, width - 300 - gap)
                : Math.min(width, height - header - actions - 3 * gap - 72);
            play.style.setProperty('--go-board', `${Math.max(44 * initial.game.boardSize, Math.floor(side))}px`);
            // A guide card taller than 150 px has room for the characters above the instruction.
            const guideHeight = play.querySelector('.go-guide')!.getBoundingClientRect().height;
            if (landscape || guideHeight <= 150) { play.removeAttribute('data-tall-guide'); fitText(); }
            else {
                // Both dispositions are tried, characters beside or above the instruction: the larger Pestouille wins.
                const drawn = (tall: boolean): number => {
                    play.toggleAttribute('data-tall-guide', tall);
                    fitText();
                    return Math.min(...[...play.querySelectorAll('.go-character svg')].map(el => { const b = el.getBoundingClientRect(); return Math.min(b.width, b.height); }));
                };
                // Beside counts only when Pestouille then spans the card height (else the card keeps an empty band).
                const inner = play.querySelector('.go-guide')!.clientHeight - 12;
                const beside = drawn(false);
                if (drawn(true) < beside && beside >= inner * .8) drawn(false);
            }
        }
        /** The instruction grows to the largest size that its box (and the guide card) still holds, so the card is filled. */
        function fitText(): void {
            const guide = play.querySelector<HTMLElement>('.go-guide')!;
            // Stacked under the characters, the instruction keeps 38 % of the card at most, so Pestouille stays large.
            // With two characters stacked in a column (capture Go in landscape), the text keeps a third so each character keeps a third.
            const share = play.dataset.kind === 'atari' && getComputedStyle(guide).flexDirection === 'column' ? .34 : .38;
            const stacked = getComputedStyle(guide).display === 'grid' || getComputedStyle(guide).flexDirection === 'column';
            const fits = (): boolean => message.scrollHeight <= message.clientHeight + 1 && message.scrollWidth <= message.clientWidth + 1 && guide.scrollHeight <= guide.clientHeight + 1
                && (!stacked || message.getBoundingClientRect().height <= guide.clientHeight * share);
            let low = 14, high = 56;
            while (high - low > 1) {
                const middle = (low + high) >> 1;
                play.style.setProperty('--go-text', `${middle}px`);
                if (fits()) low = middle; else high = middle;
            }
            play.style.setProperty('--go-text', `${low}px`);
        }
        function paint(state: LessonState): void {
            const marks = pointMarks(state);
            for (const [id, button] of points) {
                const [x, y] = id.split(',').map(Number) as [number, number];
                const v = state.game.board[y]![x];
                const mark = button.querySelector<HTMLElement>('.go-mark')!;
                if (v) mark.dataset.stone = v; else delete mark.dataset.stone;
                button.dataset.marks = (marks.get(id) ?? []).join(' ');
                button.setAttribute('aria-label', pointLabel(state, { x, y }, locale));
            }
            if (captures) captures.innerHTML = capturesView(state, locale);
            const done = state.status === 'success' || state.game.status === 'finished';
            play.classList.toggle('go-won', done);
            end.hidden = !done;
            hintButton.disabled = done;
            play.querySelector<HTMLButtonElement>('[data-go-undo]')?.toggleAttribute('disabled', done || state.game.history.length === 0);
            play.querySelector<HTMLButtonElement>('[data-go-pass]')?.toggleAttribute('disabled', done || state.game.currentPlayer !== 'black');
        }
        function say(text: string): void { message.textContent = text; fitText(); if (text) speak([text]); }
        /** A wrong try shows the stone a moment, then takes it back: nothing is lost. */
        function shake(id: string, kind: 'essai' | 'interdit'): void {
            const button = points.get(id);
            if (!button) return;
            clearTimeout(flash);
            for (const b of points.values()) b.removeAttribute('data-try');
            button.dataset.try = kind;
            flash = setTimeout(() => button.removeAttribute('data-try'), 700);
        }
        function apply(result: LessonResult): void {
            revision++;
            const state = result.state;
            session.state = state;
            narrate(result.events, state);
            if (exercise.kind === 'atari' && result.events.some(e => e.kind === 'perdu' || e.kind === 'reussi')) writePanda(storage, pandaAfter(state.panda, state.game.winner));
            if (state.status === 'success') {
                const level = levelOf(state.level);
                if (state.step === exercisesOf(level).length - 1) {
                    session.records = complete(session.records, state.level);
                    writeRecords(storage, session.records);
                }
            }
            writeGame(storage, state);
            paint(state);
            if (state.status === 'playing' && state.game.status === 'playing' && exercise.kind === 'atari' && state.game.currentPlayer === 'white') {
                clearTimeout(timer);
                timer = setTimeout(() => apply(respond(session.state!)), PANDA_DELAY);
            }
        }
        function narrate(events: LessonEvent[], state: LessonState): void {
            for (const event of events) {
                if (event.kind === 'essai') {
                    shake(`${event.at.x},${event.at.y}`, 'essai');
                    say(exercise.kind === 'place' ? t.tryPlace : exercise.kind === 'liberties' ? t.tryLiberty : t.tryCapture);
                }
                if (event.kind === 'interdit') { shake(`${event.at.x},${event.at.y}`, 'interdit'); say(t.refused[event.reason]); }
                if (event.kind === 'deja') say(t.already);
                if (event.kind === 'liberte') say(t.libertyCount(state.found.length));
                if (event.kind === 'panda') say(t.yourTurn);
                if (event.kind === 'reussi') { const text = exercise.kind === 'atari' ? t.won : t.bravo; endText.textContent = text; say(text); }
                if (event.kind === 'perdu') { endText.textContent = t.pandaWon; say(t.pandaWon); }
            }
        }
        for (const [id, button] of points) {
            const [x, y] = id.split(',').map(Number) as [number, number];
            bindAction(button, () => apply(touch(session.state!, { x, y })), () => `go:point:${id}:${revision}`);
        }
        bindAction(hintButton, () => {
            const next = hint(session.state!);
            apply({ state: next, events: [] });
            const r = labels[locale].reminder;
            say(exercise.kind === 'capture' ? r.capture : r[exercise.kind]);
        }, () => `go:hint:${revision}`);
        bindAction(play.querySelector<HTMLElement>('[data-go-listen]')!, () => say(instructionOf(exercise, locale)), 'go:listen');
        const undoButton = play.querySelector<HTMLElement>('[data-go-undo]');
        if (undoButton) bindAction(undoButton, () => { clearTimeout(timer); apply({ state: undoTurn(session.state!), events: [] }); }, () => `go:undo:${revision}`);
        const passButton = play.querySelector<HTMLElement>('[data-go-pass]');
        if (passButton) bindAction(passButton, () => {
            const state = session.state!, r = applyMove(state.game, { type: 'pass', player: 'black' });
            if (!r.ok) return;
            const finished = r.state.status === 'finished';
            apply({ state: { ...state, game: r.state, last: null, status: finished && r.state.winner === 'black' ? 'success' : 'playing' }, events: finished ? [{ kind: r.state.winner === 'black' ? 'reussi' : 'perdu' }] : [] });
        }, () => `go:pass:${revision}`);

        function onKey(event: KeyboardEvent): void {
            // Arrows move between the intersections; Enter and Space press the focused one, as any button.
            const arrows: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
            const move = arrows[event.key], current = (document.activeElement as HTMLElement | null)?.dataset.goPoint;
            if (!move) return;
            event.preventDefault();
            const n = session.state!.game.boardSize;
            const [x, y] = current ? current.split(',').map(Number) as [number, number] : [Math.floor(n / 2), Math.floor(n / 2)];
            const nx = Math.min(n - 1, Math.max(0, x + (current ? move[0] : 0))), ny = Math.min(n - 1, Math.max(0, y + (current ? move[1] : 0)));
            points.get(`${nx},${ny}`)?.focus();
        }
        document.addEventListener('keydown', onKey);
        const observer = new ResizeObserver(fit);
        observer.observe(play);
        fit();
        // A font that arrives after the first fit changes the line breaks: the instruction is sized again.
        void document.fonts.ready.then(() => { if (play.isConnected) fitText(); });
        paint(initial);
        if (initial.status === 'playing' && exercise.kind === 'atari' && initial.game.currentPlayer === 'white') timer = setTimeout(() => apply(respond(session.state!)), PANDA_DELAY);
        disposeBoard = () => {
            clearTimeout(timer);
            clearTimeout(flash);
            observer.disconnect();
            document.removeEventListener('keydown', onKey);
        };

        bindAction(root.querySelector<HTMLElement>('#back')!, () => {
            showLevels();
            root.querySelector<HTMLElement>(`[data-go-level="${initial.level}"]`)?.focus({ preventScroll: true });
        }, 'go:levels');
        bindAction(play.querySelector<HTMLElement>('[data-go-again]')!, () => begin(initial.level, initial.step), `go:again:${initial.level}:${initial.step}`);
        bindAction(play.querySelector<HTMLElement>('[data-go-next]')!, () => {
            if (initial.step < exercisesOf(levelOf(initial.level)).length - 1) begin(initial.level, initial.step + 1);
            else if (initial.level < levels.length) begin(initial.level + 1, 0);
        }, `go:next:${initial.level}:${initial.step}`);
    }

    if (session.screen === 'play' && session.state) draw(session.state);
    else showLevels();
    return () => disposeBoard?.();
}
