import { characters } from '../../characters/model';
import { build, fetch, give, HELP_AFTER, isDish, move, nameOf, restyle, serve, store, take, tidy, welcomes, type Event, type State } from '../../engines/chaudron';
import { recordActivation } from '../../shell/activation';
import { bindDragEnd, type DragHandle } from '../../shell/drag';
import type { Locale } from '../../shell/i18n';
import { chime } from '../../shell/sound';
import type { StoragePort } from '../../shell/storage';
import { image } from './art';
import { acknowledge, BOARD_KEY, commit, readGame, RECORDS_KEY } from './storage';
import { bookView, clue, gameView, guidance, labels, request, restaurantView, type Controls, type Drawer } from './view';
export { readRecords, writeRecords, RECORDS_KEY } from './storage';

export interface Session {
    screen: 'play' | 'book' | 'restaurant';
    state: State;
    raw: string | null;
    selected: string | null;
}
export function newSession(storage: StoragePort | undefined, seed: number): Session {
    return { screen: 'play', ...readGame(storage, seed), selected: null };
}
export function snapshot({ screen, state, selected }: Session, root: ParentNode): object {
    return { screen, state, selected, busy: !!root.querySelector('[data-result], [data-reaction]') };
}
interface Drag extends DragHandle {
    x: number; y: number; moved: boolean; from?: number; over?: HTMLElement;
}
const cell = (i: number) => `[data-cell="${i}"]`;
function selector(el: HTMLElement): string {
    if (el.id) return '#' + el.id;
    const attr = el.getAttributeNames().find(k => k.startsWith('data-'))!;
    return `[${attr}="${el.getAttribute(attr)}"]`;
}

export function mount(root: HTMLElement, session: Session, locale: Locale, storage: StoragePort | undefined,
    speak: (parts: string[], rate?: number) => void, sound: () => boolean, home: () => void): () => void {
    const t = labels[locale], doc = root.ownerDocument;
    const find = (key: string) => root.querySelector<HTMLElement>(key);
    const name = (id: string) => nameOf(id, locale);
    let ui: Controls = {}, style = 1, drag: Drag | undefined, timer: number | undefined, pending = false;
    function refresh() {
        const latest = readGame(storage, session.state.seed);
        const changed = latest.raw !== session.raw;
        if (changed) {
            ui = {};
            style = 1;
            if (!latest.raw || latest.raw === 'null') session.screen = 'play';
        }
        Object.assign(session, latest);
        if (session.selected && !latest.state.found.includes(session.selected)) session.selected = null;
        return changed;
    }
    function sync() {
        if (drag) { pending = true; return; }
        refresh();
        draw();
    }
    const gestures = bindDragEnd(doc, () => drag, () => {
        drag?.over?.classList.remove('ch-over');
        find('.ch-orders')?.removeAttribute('data-offer');
        drag = undefined;
        if (pending) { pending = false; sync(); }
    }, reason => {
        if (drag) recordActivation('chaudron:' + selector(drag.capture!), reason, false, 'cancelled');
    });
    function fly(id: string, from: DOMRect, to: string) {
        const target = find(to)!.getBoundingClientRect();
        const dx = from.left + from.width / 2 - target.left - target.width / 2;
        const dy = from.top + from.height / 2 - target.top - target.height / 2;
        find('.chaudron')!.insertAdjacentHTML('beforeend', `<span class="ch-flight${id ? '' : ' ch-steam'}" style="left:${target.left}px;top:${target.top}px;width:${target.width}px;height:${target.height}px;--dx:${dx}px;--dy:${dy}px">${id ? image(id) : '<i></i><i></i><i></i>'}</span>`);
    }
    function play(result: ReturnType<typeof move>, source: HTMLElement, words: string[] = [], from?: number) {
        const { state, event } = result;
        if (event.kind === 'refused') { draw(); return; }
        if (event.kind === 'absent') {
            ui.guide = Number(source.dataset.order);
            draw();
            speak(instructions(ui.guide));
            return;
        }
        const fresh = event.kind === 'merged' && event.fresh;
        const saved = commit(storage, session.raw, state, fresh ? event.dish : undefined);
        if (!saved) { sync(); return; }
        const rect = (from === undefined ? source : find(cell(from))!).getBoundingClientRect();
        Object.assign(session, saved);
        if (event.kind === 'served' || event.kind === 'gifted') {
            ui = {};
            words.push(t.thanks, request(state, locale, Number(source.dataset.order)));
        } else if (event.kind === 'merged') {
            words.push(name(event.dish));
            for (const id of event.arrived) words.push(t.arrived + ' !', name(id));
            const guest = state.orders.find(o => o.dish === event.dish);
            if (guest) words.push(`${t.give} ${characters[guest.friend][locale]}.`);
        } else if (event.kind === 'miss' && state.misses === HELP_AFTER) {
            ui.guide ??= 0;
            words.push(...instructions(ui.guide));
        } else if (event.kind === 'built') style = 1;
        draw(event);
        if (event.kind === 'merged' || event.kind === 'miss') fly('', rect, cell(event.kind === 'merged' ? event.at : event.to));
        if (event.kind === 'placed') fly('aliment-' + event.item, rect, cell(event.at));
        if (event.kind === 'gifted') fly('aliment-' + event.dish, rect, selector(source) + ' .ch-guest');
        if (event.kind === 'served') fly('piece', rect, '[data-coins]');
        if (words.length) speak(words, 1);
        if (fresh) chime(sound());
    }
    function instructions(order: number) {
        const step = guidance(session.state, order);
        return step ? [request(session.state, locale, order), clue(session.state, locale, step).words] : [];
    }
    function activate(el: HTMLElement, drop?: number) {
        const d = el.dataset;
        if (el.id === 'back' && session.screen === 'play') { home(); return; }
        if (refresh()) { draw(); return; }
        const s = session.state, from = drop ?? ui.cell;
        ui.cell = undefined;
        if (!d.item && d.page === undefined && d.tidy === undefined && !d.bag) ui.drawer = undefined;
        if (el.id === 'back' || d.kitchen !== undefined) {
            const focus = session.screen === 'book' ? '[data-book]' : '[data-restaurant]';
            session.screen = 'play';
            draw(undefined, focus);
            return;
        }
        if (d.cell !== undefined) {
            const at = Number(d.cell), id = s.cells[at];
            if (from !== undefined && from !== at) return play(move(s, from, at), el, id && drop === undefined ? [name(id)] : [], from);
            if (id && from === undefined) { ui.cell = at; speak([name(id)], 1); }
        } else if (d.order !== undefined) {
            const order = Number(d.order);
            if (from !== undefined && isDish(s.cells[from])) return play(give(s, order, from), el, [], from);
            return play(serve(s, order, drop), el);
        } else if (d.bag) {
            if (d.bag === 'panier' && from !== undefined) {
                ui.drawer = undefined;
                return play(store(s, from), el);
            }
            ui.drawer = ui.drawer === d.bag ? undefined : d.bag as Drawer;
            ui.page = 0;
            if (ui.drawer) {
                speak([t[ui.drawer]]);
                if (doc.activeElement === el) { draw(undefined, '.ch-drawer button'); return; }
            }
        } else if (d.page !== undefined) ui.page = Number(d.page);
        else if (d.tidy !== undefined) return play(tidy(s), el);
        else if (d.item) return play(ui.drawer === 'panier' ? fetch(s, d.item) : take(s, d.item), el, [name(d.item)]);
        else if (el.id === 'listen') { ui.guide ??= 0; speak(instructions(ui.guide)); }
        else if (d.book !== undefined || d.restaurant !== undefined) {
            session.screen = d.book !== undefined ? 'book' : 'restaurant';
            draw(undefined, '#back');
            return;
        } else if (d.dish) { session.selected = d.dish; speak([name(d.dish)]); }
        else if (d.style) style = Number(d.style);
        else if (d.build !== undefined) return play(build(s, style), el);
        else if (d.work) return play(restyle(s, d.work, 3 - s.works.find(w => w.id === d.work)!.style), el);
        draw();
    }
    function target(e: PointerEvent) {
        return doc.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('.chaudron button:enabled') ?? undefined;
    }
    function bind(el: HTMLButtonElement) {
        const key = 'chaudron:' + selector(el);
        el.onpointerdown = e => {
            if (!e.isPrimary || e.button !== 0 || drag) return recordActivation(key, e.type, false, 'secondary-pointer');
            const i = Number(el.dataset.cell), from = session.state.cells[i] ? i : undefined;
            el.setPointerCapture(e.pointerId);
            drag = { pointer: e.pointerId, capture: el, element: from === undefined ? el : el.querySelector('img')!,
                x: e.clientX, y: e.clientY, moved: false, from };
            gestures.watch();
        };
        el.onpointermove = e => {
            if (!drag || drag.pointer !== e.pointerId) return;
            const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
            if (!drag.moved && Math.hypot(dx, dy) < 12) return;
            if (!drag.moved && drag.from !== undefined) speak([name(session.state.cells[drag.from]!)], 1);
            drag.moved = true;
            if (drag.from === undefined) return;
            drag.element.classList.add('dragging');
            const s = session.state, held = s.cells[drag.from];
            find('.ch-orders')?.setAttribute('data-offer', s.orders.flatMap((_, i) => welcomes(s, i, held) ? i : []).join(' '));
            drag.element.style.transform = `translate(${dx}px,${dy}px) scale(1.3)`;
            drag.over?.classList.remove('ch-over');
            drag.over = target(e);
            drag.over?.classList.add('ch-over');
        };
        el.onpointerup = e => {
            if (!drag || drag.pointer !== e.pointerId) return;
            const { from, moved, x, y } = drag;
            const tap = !moved && Math.hypot(e.clientX - x, e.clientY - y) < 12;
            const end = target(e);
            const valid = tap ? end === el : from !== undefined && end && end !== el &&
                end.matches('[data-cell],[data-order],[data-bag="panier"]');
            const stale = pending && readGame(storage, session.state.seed).raw !== session.raw;
            gestures.finish();
            if (!valid || stale) return recordActivation(key, e.type, false, 'outside');
            recordActivation(key, e.type, true, tap ? 'tap' : 'primary-drag');
            activate(end!, tap ? undefined : from);
        };
        el.onclick = e => {
            if (e.detail || drag) return recordActivation(key, e.type, false, e.detail ? 'compatibility-click' : 'busy');
            recordActivation(key, e.type, true, 'keyboard');
            activate(el);
        };
    }
    function draw(event?: Event, focus?: string) {
        clearTimeout(timer);
        const active = doc.activeElement;
        const restore = focus ?? (active instanceof HTMLButtonElement ? selector(active) : undefined);
        const scroll = find('.chaudron-pages')?.scrollTop;
        const s = session.state;
        root.innerHTML = session.screen === 'book' ? bookView(s, locale, session.selected)
            : session.screen === 'restaurant' ? restaurantView(s, locale, style, event) : gameView(s, locale, ui, event);
        root.querySelectorAll<HTMLButtonElement>('button:enabled').forEach(bind);
        if (restore) {
            // A new page or an emptied basket place: stay close by.
            const next = find(restore) ?? (restore.startsWith('[data-page') ? find('[data-page]') : null)
                ?? find('.ch-drawer button') ?? find('[data-kitchen],[data-bag="panier"]');
            next?.focus({ preventScroll: true });
        }
        if (scroll && session.screen === 'book') find('.chaudron-pages')!.scrollTop = scroll;
        if (event) timer = window.setTimeout(() => {
            root.querySelectorAll('.ch-party,.chaudron-fx,[data-thanks],[data-arrived],.ch-flight,[data-opening]').forEach(n => n.remove());
        }, find('[data-friends]') ? 2400 : 1200);
    }
    const onStorage = (e: StorageEvent) => {
        if (e.key !== null && e.key !== RECORDS_KEY && e.key !== BOARD_KEY) return;
        if (e.key === RECORDS_KEY) acknowledge(storage, e.newValue);
        if (e.key === null || (e.key === BOARD_KEY && (e.newValue === null || e.newValue === 'null'))) acknowledge(storage, null);
        sync();
    };
    const close = (e: PointerEvent) => {
        if (!e.isPrimary || drag) return;
        find('.ch-party')?.remove();
        if (ui.drawer && !(e.target as Element).closest('button')) { ui.drawer = undefined; draw(); }
    };
    window.addEventListener('resize', gestures.finish);
    window.addEventListener('storage', onStorage);
    root.addEventListener('pointerdown', close, true);
    sync();
    return () => {
        window.removeEventListener('resize', gestures.finish);
        window.removeEventListener('storage', onStorage);
        root.removeEventListener('pointerdown', close, true);
        gestures.dispose();
        clearTimeout(timer);
    };
}
