import { complete, hint, nameOf, nextDream, parseRecords, possible, put, shelf, start, take, type Records, type State } from '../../engines/chaudron';
import { bindAction, recordActivation } from '../../shell/activation';
import { bindDragEnd, type DragHandle } from '../../shell/drag';
import type { Locale } from '../../shell/i18n';
import { chime } from '../../shell/sound';
import type { StoragePort } from '../../shell/storage';
import { bookView, gameView, labels, type Mix } from './view';

export const RECORDS_KEY = 'opencadkid.chaudron.v1';
// Keep only unsaved discoveries when a readable book changes in another tab.
const noStorage = {};
const books = new WeakMap<object, { found: string[]; pending: string[] }>();
function load(storage?: StoragePort) {
    const key = storage ?? noStorage;
    const memory = books.get(key) ?? { found: [], pending: [] };
    if (storage) {
        try {
            const saved = parseRecords(storage.getItem(RECORDS_KEY));
            const pending = memory.pending.filter(id => !saved.found.includes(id));
            const book = { found: [...saved.found, ...pending], pending };
            books.set(key, book);
            return { ...book, readable: true };
        } catch { /* Never overwrite a book we could not read. */ }
    }
    return { ...memory, readable: false };
}
export function readRecords(storage?: StoragePort): Records {
    return { found: [...load(storage).found] };
}
function save(storage: StoragePort | undefined, records: Records, pending: string[], readable: boolean): void {
    if (storage && readable) {
        try {
            storage.setItem(RECORDS_KEY, JSON.stringify({ found: records.found }));
            pending = [];
        } catch { /* Retry unsaved discoveries with the next dish. */ }
    }
    books.set(storage ?? noStorage, { found: [...records.found], pending });
}
export function writeRecords(storage: StoragePort | undefined, records: Records): void {
    save(storage, records, [...records.found], true);
}
export interface Session { screen: 'play' | 'book'; state: State; selected: string | null }
export function newSession(storage: StoragePort | undefined, seed: number): Session {
    return { screen: 'play', state: start(readRecords(storage).found, seed), selected: null };
}
function refresh(session: Session, { found }: Records): void {
    const state = session.state;
    if (found.length === state.found.length && found.every((id, i) => id === state.found[i])) return;
    const items = shelf(found);
    const updated = { ...state, found, pot: state.pot.filter(id => items.includes(id)) };
    session.state = possible(found).some(r => r.dish === state.dream) ? updated : nextDream(updated);
    if (session.selected && !found.includes(session.selected)) session.selected = null;
}
export function snapshot(session: Session, root: ParentNode): object {
    return { ...session, busy: !!root.querySelector('[data-result], [data-reaction]'), hint: hint(session.state) };
}

interface Drag extends DragHandle { x: number; y: number; moved: boolean; book?: Records }
export function mount(root: HTMLElement, session: Session, locale: Locale, storage: StoragePort | undefined,
    speak: (parts: string[], rate?: number) => void, sound: () => boolean, home: () => void): () => void {
    const t = labels[locale];
    let drag: Drag | undefined, busy: Mix | undefined, timer: number | undefined, endAt = 0;
    let disposed = false;
    const updateBook = (book: Records) => {
        const previous = session.state;
        refresh(session, book);
        if (!disposed && !busy && previous !== session.state) draw();
    };
    const gestures = bindDragEnd(root.ownerDocument, () => drag, () => {
        const book = drag?.book;
        drag = undefined;
        if (book) updateBook(book);
    }, reason => {
        if (drag) recordActivation(`chaudron:item:${drag.element.dataset.item}`, reason, false, 'cancelled');
    });
    const button = (selector: string) => root.querySelector<HTMLButtonElement>(selector);
    const bind = (selector: string, action: () => void, key = selector) => {
        const el = button(selector);
        if (el) bindAction(el, action, `chaudron:${session.screen}:${key}`, () => !!busy || !!drag);
    };
    const finish = () => { busy = undefined; draw(); };
    // A skip consumes the gesture, including the tail of a burst of taps.
    const shorten = () => {
        if (!busy || busy.kind === 'miss' || performance.now() + 400 >= endAt) return;
        clearTimeout(timer);
        endAt = performance.now() + 400;
        timer = window.setTimeout(finish, 400);
    };
    const add = (id: string, type: string, reason: string, spoken = false) => {
        const key = `chaudron:item:${id}`;
        if (busy || drag || session.screen !== 'play') return recordActivation(key, type, false, busy ? 'busy' : 'inactive');
        const book = load(storage);
        refresh(session, book);
        const before = session.state, { state, event } = put(before, id);
        if (event.kind === 'refused') {
            recordActivation(key, type, false, 'unavailable');
            draw();
            return;
        }
        recordActivation(key, type, true, reason);
        session.state = state;
        if (event.kind === 'new') save(storage, state, [...book.pending, event.dish], book.readable);
        const words = spoken ? [] : [nameOf(id, locale)];
        if (event.kind !== 'posed') {
            busy = event;
            if (event.kind !== 'miss') words.push(nameOf(event.dish, locale));
            const duration = event.kind === 'miss' ? 1000 : event.kind === 'known' ? 850 : complete(state.found) ? 3000 : 1550;
            endAt = performance.now() + duration;
            timer = window.setTimeout(finish, duration);
        }
        draw(undefined, [...before.pot, id]);
        if (words.length) speak(words, 1);
        if (event.kind === 'new') chime(sound());
    };
    function bindItem(el: HTMLButtonElement): void {
        const id = el.dataset.item!, key = `chaudron:item:${id}`;
        el.onpointerdown = e => {
            if (busy) return recordActivation(key, e.type, false, 'busy');
            if (drag || !e.isPrimary || e.button !== 0) return recordActivation(key, e.type, false, 'secondary-pointer');
            e.preventDefault();
            el.setPointerCapture(e.pointerId);
            drag = { element: el, pointer: e.pointerId, x: e.clientX, y: e.clientY, moved: false };
            gestures.watch();
        };
        el.onpointermove = e => {
            if (!drag || drag.pointer !== e.pointerId) return;
            const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
            if (!drag.moved) {
                if (Math.hypot(dx, dy) < 12) return;
                drag.moved = true;
                el.classList.add('dragging');
                speak([nameOf(id, locale)], 1);
            }
            el.style.transform = `translate(${dx}px,${dy}px)`;
        };
        el.onpointerup = e => {
            if (!drag || drag.pointer !== e.pointerId) return;
            const tap = !drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 12;
            const target = tap ? el : root.querySelector('[data-pot]')!;
            const rect = target.getBoundingClientRect(), spoken = drag.moved;
            gestures.finish();
            if (e.clientX >= rect.left && e.clientX <= rect.right && e.clientY >= rect.top && e.clientY <= rect.bottom) {
                add(id, e.type, tap ? 'tap' : 'primary-drag', spoken);
            } else recordActivation(key, e.type, false, 'outside');
        };
        // Pointer release is the only commit for a finger or mouse. Keyboard and assistive clicks have no click count.
        el.onclick = e => {
            if (e.detail === 0) add(id, e.type, 'keyboard');
            else recordActivation(key, e.type, false, 'compatibility-click');
        };
    }
    function draw(focus?: string, pair?: string[]): void {
        const active = root.ownerDocument.activeElement;
        const restore = focus ?? (active instanceof HTMLButtonElement && active.dataset.item ? `[data-item="${active.dataset.item}"]` : undefined);
        if (session.screen === 'book') {
            const scroll = root.querySelector('.chaudron-pages')?.scrollTop;
            root.innerHTML = bookView(session.state, locale, session.selected);
            if (scroll) root.querySelector('.chaudron-pages')!.scrollTop = scroll;
            bind('#back', () => { session.screen = 'play'; draw('[data-book]'); });
            for (const el of root.querySelectorAll<HTMLButtonElement>('[data-dish]:enabled')) {
                const id = el.dataset.dish!;
                bind(`[data-dish="${id}"]`, () => {
                    session.selected = id;
                    draw(`[data-dish="${id}"]`);
                    speak([nameOf(id, locale)]);
                });
            }
        } else {
            root.innerHTML = gameView(session.state, locale, busy, pair);
            bindAction(button('#back')!, home, 'chaudron:home');
            bind('#listen', () => speak([hint(session.state) ? t.help : t.instruction]));
            bind('[data-take]', () => { const id = session.state.pot[0]!; session.state = take(session.state); draw(`[data-item="${id}"]`); }, `take:${session.state.pot[0]}`);
            bind('[data-book]', () => {
                refresh(session, readRecords(storage));
                session.screen = 'book';
                draw('#back');
            });
            bind('[data-dream]', () => {
                session.state = nextDream(session.state);
                draw('[data-dream]');
                speak([nameOf(session.state.dream!, locale)]);
            });
            root.querySelectorAll<HTMLButtonElement>('[data-item]').forEach(bindItem);
        }
        if (restore) button(restore)?.focus({ preventScroll: true });
    }
    refresh(session, readRecords(storage));
    const onStorage = (event: StorageEvent) => {
        if (event.key !== RECORDS_KEY) return;
        // The live book may already have been erased when a save notification arrives.
        const memory = storage && books.get(storage);
        if (memory?.pending.length && event.newValue) {
            const saved = parseRecords(event.newValue);
            memory.pending = memory.pending.filter(id => !saved.found.includes(id));
        }
        const book = readRecords(storage);
        if (drag) drag.book = book;
        else updateBook(book);
    };
    window.addEventListener('storage', onStorage);
    root.addEventListener('pointerdown', shorten, true);
    draw();
    return () => {
        window.removeEventListener('storage', onStorage);
        root.removeEventListener('pointerdown', shorten, true);
        disposed = true;
        gestures.dispose();
        clearTimeout(timer);
    };
}
