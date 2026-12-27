import { parseRecords, parseSave, serialise, type Records, type State } from '../../engines/chaudron';
import type { StoragePort } from '../../shell/storage';

export const RECORDS_KEY = 'opencadkid.chaudron.v1';
// Keep only unsaved discoveries when a readable book changes in another tab.
const noStorage = {};
const books = new WeakMap<object, { found: string[]; pending: string[] }>();
function load(storage?: StoragePort) {
    const key = storage ?? noStorage;
    const memory = books.get(key) ?? { found: [], pending: [] };
    if (storage) {
        try {
            const raw = storage.getItem(RECORDS_KEY);
            if (raw !== null && !Array.isArray((JSON.parse(raw) as Partial<Records> | null)?.found)) return { ...memory, readable: false };
            const saved = parseRecords(raw);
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
    if (!records.found.length) writeBoard(storage, 'null', true);
}

export const BOARD_KEY = 'opencadkid.chaudron.v2';
// An unsaved board is usable only while the last observed disk version is unchanged.
// A newer board replaces it wholesale, including its orders and purse.
const boards = new WeakMap<object, { disk: string | null; raw: string | null }>();
function readBoard(storage?: StoragePort) {
    const key = storage ?? noStorage;
    let memory = boards.get(key) ?? { disk: null, raw: null };
    try {
        const disk = storage?.getItem(BOARD_KEY) ?? null;
        if (disk !== memory.disk) {
            memory = { disk, raw: disk };
            // A parent erased everything in another tab: what this tab could not save goes too.
            if (disk === 'null') acknowledge(storage, null);
        }
        boards.set(key, memory);
        return { raw: memory.raw, readable: true };
    } catch { return { raw: memory.raw, readable: false }; }
}
function writeBoard(storage: StoragePort | undefined, raw: string, readable: boolean) {
    const key = storage ?? noStorage;
    let disk = boards.get(key)?.disk ?? null;
    if (storage && readable) {
        try {
            storage.setItem(BOARD_KEY, raw);
            disk = raw;
        } catch { /* Continue in memory. */ }
    }
    boards.set(key, { raw, disk });
}
export function readGame(storage: StoragePort | undefined, seed: number) {
    const board = readBoard(storage), book = load(storage);
    return { state: parseSave(board.raw, book.found, seed), raw: board.raw };
}
export function acknowledge(storage: StoragePort | undefined, raw: string | null) {
    const memory = books.get(storage ?? noStorage);
    if (!memory?.pending.length) return;
    if (raw === null) { memory.pending = []; return; }
    const saved = parseRecords(raw);
    memory.pending = memory.pending.filter(id => !saved.found.includes(id));
}
export function commit(storage: StoragePort | undefined, previous: string | null, state: State, discovery?: string) {
    const board = readBoard(storage);
    if (previous !== board.raw) return null;
    if (discovery) {
        const book = load(storage);
        if (!book.found.includes(discovery)) {
            book.found.push(discovery);
            book.pending.push(discovery);
        }
        state = { ...state, found: book.found };
        save(storage, state, book.pending, book.readable);
    }
    const raw = serialise(state);
    writeBoard(storage, raw, board.readable);
    return { raw, state };
}
