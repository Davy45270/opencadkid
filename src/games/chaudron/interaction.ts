import { complete, hint, nameOf, nextDream, parseRecords, put, start, take, type Records, type State } from '../../engines/chaudron';
import { bindAction } from '../../shell/activation';
import { bindDragEnd, type DragHandle } from '../../shell/drag';
import type { Locale } from '../../shell/i18n';
import { chime } from '../../shell/sound';
import type { StoragePort } from '../../shell/storage';
import { bookView, gameView, labels, type Mix } from './view';

export const RECORDS_KEY = 'opencadkid.chaudron.v1';
export function readRecords(storage?: StoragePort): Records {
    try { return parseRecords(storage?.getItem(RECORDS_KEY) ?? null); } catch { return { found: [] }; }
}
export function writeRecords(storage: StoragePort | undefined, records: Records): void {
    try { storage?.setItem(RECORDS_KEY, JSON.stringify({ found: records.found })); } catch { /* Play continues in memory. */ }
}
export interface Session { screen: 'play' | 'book'; state: State; selected: string | null }
export function newSession(storage: StoragePort | undefined, seed: number): Session {
    return { screen: 'play', state: start(readRecords(storage).found, seed), selected: null };
}
export function snapshot(session: Session, root: ParentNode): object {
    return { ...session, busy: !!root.querySelector('[data-result], [data-reaction]'), hint: hint(session.state) };
}

interface Drag extends DragHandle { x: number; y: number; moved: boolean }
export function mount(root: HTMLElement, session: Session, locale: Locale, storage: StoragePort | undefined,
    speak: (parts: string[], rate?: number) => void, sound: () => boolean, home: () => void): () => void {
    const t = labels[locale];
    let drag: Drag | undefined, busy: Mix | undefined, timer: number | undefined, endAt = 0;
    const gestures = bindDragEnd(root.ownerDocument, () => drag, () => { drag = undefined; });
    const button = (selector: string) => root.querySelector<HTMLButtonElement>(selector);
    const bind = (selector: string, action: () => void) => {
        const el = button(selector);
        if (el) bindAction(el, () => { if (!drag && !busy) action(); }, `chaudron:${session.screen}:${selector}`);
    };
    const finish = () => { busy = undefined; draw(); };
    // A skip consumes the gesture, including the tail of a burst of taps.
    const shorten = () => {
        if (!busy || busy.kind === 'miss' || performance.now() + 400 >= endAt) return;
        clearTimeout(timer);
        endAt = performance.now() + 400;
        timer = window.setTimeout(finish, 400);
    };
    const add = (id: string, spoken = false) => {
        if (busy || drag || session.screen !== 'play') return;
        const before = session.state, { state, event } = put(before, id);
        if (event.kind === 'refused') return;
        session.state = state;
        if (event.kind === 'new') writeRecords(storage, state);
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
        const id = el.dataset.item!;
        el.onpointerdown = e => {
            if (busy || drag || !e.isPrimary || e.button !== 0) return;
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
            if (e.clientX >= rect.left && e.clientX <= rect.right && e.clientY >= rect.top && e.clientY <= rect.bottom) add(id, spoken);
        };
        // Pointer release is the only commit for a finger or mouse. Keyboard and assistive clicks have no click count.
        el.onclick = e => { if (e.detail === 0) add(id); };
    }
    function draw(focus?: string, pair?: string[]): void {
        const active = root.ownerDocument.activeElement;
        const restore = focus ?? (active instanceof HTMLButtonElement && active.dataset.item ? `[data-item="${active.dataset.item}"]` : undefined);
        if (session.screen === 'book') {
            root.innerHTML = bookView(session.state, locale, session.selected);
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
            bind('[data-take]', () => { const id = session.state.pot[0]!; session.state = take(session.state); draw(`[data-item="${id}"]`); });
            bind('[data-book]', () => { session.screen = 'book'; draw('#back'); });
            bind('[data-dream]', () => {
                session.state = nextDream(session.state);
                draw('[data-dream]');
                speak([nameOf(session.state.dream!, locale)]);
            });
            root.querySelectorAll<HTMLButtonElement>('[data-item]').forEach(bindItem);
        }
        if (restore) button(restore)?.focus({ preventScroll: true });
    }
    root.addEventListener('pointerdown', shorten, true);
    draw();
    return () => {
        root.removeEventListener('pointerdown', shorten, true);
        gestures.dispose();
        clearTimeout(timer);
    };
}
