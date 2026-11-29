import {
    applyLetter, complete, entriesAt, entryOf, eraseLetter, isUnlocked, levelOf, nextEntry, parseRecords, parseSaved,
    revealHint, selectCell, start, stepsOf, validateEntry, type Coord, type Event, type Records, type State,
} from '../../engines/motscroises';
import { bindAction } from '../../shell/activation';
import type { Locale } from '../../shell/i18n';
import { stopSpeech } from '../../shell/speech';
import type { StoragePort } from '../../shell/storage';
import { activeCells, cellLabel, clueView, gameView, keysView, labels, levelView } from './view';

export const RECORDS_KEY = 'opencadkid.motscroises.v1';
export const GAME_KEY = 'opencadkid.motscroises.partie.v1';
export function readRecords(storage?: StoragePort): Records {
    try { return parseRecords(storage?.getItem(RECORDS_KEY) ?? null); } catch { return {}; }
}
export function writeRecords(storage: StoragePort | undefined, records: Records): void {
    try { storage?.setItem(RECORDS_KEY, JSON.stringify(records)); } catch { /* Play continues without storage. */ }
}
/** The game in progress, saved after every action (an empty value when there is none). */
export function readGame(storage?: StoragePort): State | null {
    try { return parseSaved(storage?.getItem(GAME_KEY) ?? null); } catch { return null; }
}
export function writeGame(storage: StoragePort | undefined, state: State | null): void {
    try { storage?.setItem(GAME_KEY, state && state.status === 'playing' ? JSON.stringify(state) : ''); } catch { /* Play continues without storage. */ }
}

export interface Session { screen: 'levels' | 'play'; state: State | null; records: Records }
export function snapshot(session: Session): object {
    return { ...session, puzzle: session.state?.puzzle ?? null };
}

const key = (c: Coord): string => `${c.row},${c.col}`;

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
        root.innerHTML = levelView(session.records, locale, saved?.language === locale ? saved : null);
        bindAction(root.querySelector<HTMLElement>('#back')!, home, 'motscroises:home');
        const resume = root.querySelector<HTMLElement>('[data-motscroises-resume]');
        if (resume && saved) bindAction(resume, () => { session.screen = 'play'; session.state = saved; draw(saved); speak([t.instruction]); }, 'motscroises:resume');
        for (const button of root.querySelectorAll<HTMLButtonElement>('[data-motscroises-level]')) {
            const id = Number(button.dataset.motscroisesLevel);
            bindAction(button, () => begin(id, 0), `motscroises:level:${id}`);
        }
    }
    function begin(id: number, step: number): void {
        if (!isUnlocked(session.records, id)) return;
        const previous = session.state?.puzzle.seed;
        let next = seed();
        if (String(next) === previous) next = (next + 1) >>> 0;
        const state = start(id, next, locale, step);
        session.screen = 'play';
        session.state = state;
        writeGame(storage, state);
        draw(state);
        speak([t.instruction]);
    }

    function draw(initial: State): void {
        disposeBoard?.();
        root.innerHTML = gameView(initial, locale);
        const play = root.querySelector<HTMLElement>('.motscroises-play')!;
        const grid = play.querySelector<HTMLElement>('.motscroises-grid')!;
        const board = play.querySelector<HTMLElement>('.motscroises-board')!;
        const card = play.querySelector<HTMLElement>('[data-motscroises-clue-card]')!;
        const keys = play.querySelector<HTMLElement>('[data-motscroises-keys]')!;
        const message = play.querySelector<HTMLElement>('#motscroises-message')!;
        const end = play.querySelector<HTMLElement>('[data-motscroises-end]')!;
        const hintButton = play.querySelector<HTMLButtonElement>('[data-motscroises-hint]')!;
        const cells = new Map([...grid.querySelectorAll<HTMLButtonElement>('[data-motscroises-cell]')].map(cell => [cell.dataset.motscroisesCell!, cell]));
        let revision = 0, shownEntry: string | null = null, shownKeys = '';

        function fit(): void {
            // The grid takes square cells as large as the screen allows; whatever height it leaves free goes to the clue
            // card (its picture is the clue of a child who does not read yet) and to the keys, so no empty band remains.
            const { rows, cols } = session.state?.puzzle ?? initial.puzzle;
            const gap = 4, landscape = innerWidth > innerHeight;
            const cellFor = (width: number, height: number) => Math.floor(Math.min((width - gap * (cols - 1)) / cols, (height - gap * (rows - 1)) / rows));
            for (const name of ['data-fit', 'data-layout']) play.removeAttribute(name);
            for (const name of ['--mc-board-h', '--mc-board-w', '--mc-pic']) play.style.removeProperty(name);
            keys.style.removeProperty('grid-template-columns');
            keys.style.removeProperty('--mc-key-size');
            keys.lastElementChild?.removeAttribute('style');
            let frame = board.getBoundingClientRect();
            if (landscape) {
                // A grid that its column holds by the width (few rows) gets the width its height allows, so that it fills
                // the height instead of leaving a band above and below; the clue and the keys keep 280 px at least.
                const style = getComputedStyle(play);
                const inner = play.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight) - parseFloat(style.columnGap);
                const tall = Math.floor((frame.height - gap * (rows - 1)) / rows);
                const wide = Math.min(tall * cols + gap * (cols - 1), inner - 280);
                if (wide > frame.width + 8) {
                    play.style.setProperty('--mc-board-w', `${Math.floor(wide)}px`);
                    frame = board.getBoundingClientRect();
                }
            }
            let size = cellFor(frame.width, frame.height), room = frame.height;
            if (landscape) {
                // A wide grid (one word of the first level) is larger across the whole width, above the clue and the keys.
                const style = getComputedStyle(play), header = play.querySelector('.motscroises-header')!.getBoundingClientRect().height;
                const width = play.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
                const height = play.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom) - header - 2 * parseFloat(style.rowGap) - 180;
                const stacked = cellFor(width, height);
                if (stacked > size) {
                    play.setAttribute('data-layout', 'stacked');
                    size = stacked;
                    room = Infinity;
                }
            }
            size = Math.max(24, size);
            grid.style.setProperty('--cell', `${size}px`);
            const used = size * rows + gap * (rows - 1);
            if (play.hasAttribute('data-layout') || (!landscape && room - used > 8)) {
                play.setAttribute('data-fit', '');
                play.style.setProperty('--mc-board-h', `${used}px`);
            }
            if (landscape || play.hasAttribute('data-fit')) {
                // Keys as square as their area allows, never under 44 px; measured twice, the row may grow with its keys.
                for (let pass = 0; pass < 2; pass++) {
                    const area = keys.getBoundingClientRect(), count = keys.children.length;
                    let best = 0, score = Infinity, side = 46;
                    for (let c = 1; c <= count; c++) {
                        const r = Math.ceil(count / c), w = (area.width - gap * (c - 1)) / c, h = (area.height - gap * (r - 1)) / r;
                        // The eraser, last key, spans the empty slots of the last row: no hole; a hole of more than one
                        // key still costs, or the eraser would grow wider than every letter.
                        const cost = Math.abs(Math.log(w / h)) + Math.max(0, r * c - count - 1);
                        if (w >= 44 && h >= 44 && cost < score) { best = c; score = cost; side = Math.min(w, h); }
                    }
                    if (best) {
                        keys.style.setProperty('grid-template-columns', `repeat(${best},minmax(0,1fr))`);
                        keys.style.setProperty('--mc-key-size', `${Math.floor(side)}px`);
                        const empty = Math.ceil(count / best) * best - count;
                        if (empty) (keys.lastElementChild as HTMLElement).style.gridColumn = `span ${empty + 1}`;
                        else keys.lastElementChild?.removeAttribute('style');
                    }
                }
            }
            // The picture takes the height of its card, within the width its arrow and dots leave.
            const inner = card.getBoundingClientRect(), style = getComputedStyle(card);
            const others = [...card.children].filter(child => !child.classList.contains('motscroises-picture'))
                .reduce((sum, child) => sum + child.getBoundingClientRect().width, 0) + parseFloat(style.columnGap) * (card.children.length - 1);
            const pad = (side: 'Left' | 'Right' | 'Top' | 'Bottom') => parseFloat(style[`padding${side}`]) + parseFloat(style[`border${side}Width`]);
            const fitPicture = Math.floor(Math.min(inner.height - pad('Top') - pad('Bottom') - 4, inner.width - pad('Left') - pad('Right') - others - 2, innerHeight * .4));
            if (fitPicture > 52) play.style.setProperty('--mc-pic', `${fitPicture}px`);
        }
        function paint(state: State): void {
            const active = new Set(activeCells(state)), errors = new Set(state.errorCells.map(key));
            for (const [id, button] of cells) {
                const [row, col] = id.split(',').map(Number) as [number, number];
                const cell = state.cells[row]![col]!;
                button.querySelector('.motscroises-letter')!.textContent = cell.value;
                const done = entriesAt(state.puzzle, { row, col }).some(e => state.completedEntryIds.includes(e.id));
                button.toggleAttribute('data-word', active.has(id));
                button.toggleAttribute('data-active', !!state.activeCell && key(state.activeCell) === id);
                button.toggleAttribute('data-given', cell.given);
                button.toggleAttribute('data-revealed', cell.revealed);
                button.toggleAttribute('data-done', done && cell.locked && !cell.given);
                button.toggleAttribute('data-error', errors.has(id));
                button.setAttribute('aria-label', cellLabel(state, row, col, locale));
                button.setAttribute('aria-current', String(!!state.activeCell && key(state.activeCell) === id));
            }
            if (state.activeEntryId !== shownEntry) {
                shownEntry = state.activeEntryId;
                card.innerHTML = clueView(state, locale);
            }
            const keyList = state.status === 'playing' ? keysView(state, locale) : '';
            if (keyList !== shownKeys) {
                shownKeys = keyList;
                keys.innerHTML = keyList;
                bindKeys();
            }
            const finished = state.status === 'completed';
            play.classList.toggle('motscroises-won', finished);
            end.hidden = !finished;
            hintButton.disabled = finished;
            keys.hidden = finished;
        }
        function update(state: State, events: Event[] = []): void {
            revision++;
            const before = session.state!;
            session.state = state;
            for (const event of events) {
                if (event.kind === 'erreur') { message.textContent = t.tryAgain; speak([t.tryAgain]); }
                if (event.kind === 'mot') {
                    message.textContent = t.found;
                    speak([state.puzzle.clues[event.wordId]!.word.toLowerCase(), t.found]);
                }
                if (event.kind === 'fini') {
                    const level = levelOf(state.level);
                    if (state.step === stepsOf(level) - 1) {
                        session.records = complete(session.records, state.level);
                        writeRecords(storage, session.records);
                    }
                    message.textContent = t.bravo;
                    speak([t.bravo]);
                }
            }
            if (!events.some(e => e.kind === 'erreur' || e.kind === 'mot' || e.kind === 'fini') && before.activeEntryId !== state.activeEntryId) {
                message.textContent = t.instruction;
            }
            writeGame(storage, state);
            paint(state);
        }
        const type = (letter: string): void => { const r = applyLetter(session.state!, letter); update(r.state, r.events); };
        const erase = (): void => update(eraseLetter(session.state!));
        function bindKeys(): void {
            for (const button of keys.querySelectorAll<HTMLButtonElement>('[data-motscroises-key]')) {
                const letter = button.dataset.motscroisesKey!;
                bindAction(button, () => type(letter), () => `motscroises:key:${letter}:${revision}`);
            }
            const eraser = keys.querySelector<HTMLButtonElement>('[data-motscroises-erase]');
            if (eraser) bindAction(eraser, erase, () => `motscroises:erase:${revision}`);
        }
        for (const [id, button] of cells) {
            const [row, col] = id.split(',').map(Number) as [number, number];
            bindAction(button, () => update(selectCell(session.state!, { row, col })), () => `motscroises:cell:${id}:${revision}`);
        }
        bindAction(hintButton, () => { const r = revealHint(session.state!); update(r.state, r.events); }, () => `motscroises:hint:${revision}`);
        bindAction(play.querySelector<HTMLElement>('[data-motscroises-listen]')!, () => {
            const state = session.state!, entry = entryOf(state, state.activeEntryId);
            const audio = levelOf(state.level).audio && entry;
            speak(audio ? [state.puzzle.clues[entry.wordId]!.word.toLowerCase()] : [t.instruction]);
        }, 'motscroises:listen');

        function onKey(event: KeyboardEvent): void {
            const state = session.state!;
            if (event.ctrlKey || event.metaKey || event.altKey || state.status !== 'playing') return;
            if (event.key === 'Backspace' || event.key === 'Delete') { event.preventDefault(); erase(); return; }
            if (event.key === 'Tab') { event.preventDefault(); update(nextEntry(state, event.shiftKey ? -1 : 1)); return; }
            if (event.key === 'Enter' && state.activeEntryId && !(event.target instanceof HTMLButtonElement)) {
                event.preventDefault();
                const r = validateEntry(state, state.activeEntryId);
                update(r.state, r.events);
                return;
            }
            if (event.key === 'Escape') { update({ ...state, activeEntryId: null, activeCell: null }); return; }
            const arrows: Record<string, [number, number]> = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [-1, 0], ArrowDown: [1, 0] };
            const move = arrows[event.key];
            if (move && state.activeCell) {
                event.preventDefault();
                const target = { row: state.activeCell.row + move[0], col: state.activeCell.col + move[1] };
                if (!state.cells[target.row]?.[target.col]) return;
                let next = selectCell(state, target);
                const wanted = move[0] === 0 ? 'across' : 'down';
                if (entryOf(next, next.activeEntryId)?.direction !== wanted) next = selectCell(next, target);
                update(next);
                return;
            }
            if (event.key.length <= 2 && /^\p{L}$/u.test(event.key.normalize('NFC'))) { event.preventDefault(); type(event.key); }
        }
        document.addEventListener('keydown', onKey);
        const observer = new ResizeObserver(fit);
        observer.observe(play);
        fit();
        paint(initial);
        disposeBoard = () => {
            observer.disconnect();
            document.removeEventListener('keydown', onKey);
        };

        bindAction(root.querySelector<HTMLElement>('#back')!, () => {
            showLevels();
            root.querySelector<HTMLElement>(`[data-motscroises-level="${initial.level}"]`)?.focus({ preventScroll: true });
        }, 'motscroises:levels');
        bindAction(play.querySelector<HTMLElement>('[data-motscroises-again]')!, () => begin(initial.level, initial.step), `motscroises:again:${initial.puzzle.id}`);
        bindAction(play.querySelector<HTMLElement>('[data-motscroises-next]')!, () => {
            if (initial.step < stepsOf(levelOf(initial.level)) - 1) begin(initial.level, initial.step + 1);
            else begin(initial.level + 1, 0);
        }, `motscroises:next:${initial.puzzle.id}`);
    }

    if (session.screen === 'play' && session.state) draw(session.state);
    else showLevels();
    return () => disposeBoard?.();
}
