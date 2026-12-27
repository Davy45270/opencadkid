import console from 'node:console';
import assert from 'node:assert/strict';
import { URL } from 'node:url';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { gzipSync } from 'node:zlib';

// Inspect the generated manifest only after the production build.
const root = new URL('../dist/', import.meta.url);
const worker = readFileSync(new URL('sw.js', root), 'utf8');
const entries = [...worker.matchAll(/\burl:\s*"([^"]+)"/g)].map(match => match[1]);
assert(entries.length > 5, 'Precache manifest is incomplete');
const urls = [...new Set(entries)];
assert(urls.includes('index.html'), 'Missing precached entry point');
assert(urls.some(url => /^assets\/.*\.js$/.test(url)), 'Missing precached JavaScript');
assert(urls.some(url => /^assets\/.*\.css$/.test(url)), 'Missing precached CSS');
let compressed = 0;
for (const url of urls) {
    assert(!/^(?:[a-z]+:|\/)|\.\./i.test(url), `Nonlocal precache asset: ${url}`);
    compressed += gzipSync(readFileSync(new URL(url, root)), { level: 9 }).byteLength;
}
// 400 kB until game 13 of 17 (Boubou's trip) took it to 407 kB; 480 kB covered the 17 games of the Kid programme
// (469 kB at 1.26.0). 550 kB covers the five Kid versions of Opencade's new puzzles at about 13 kB each
// (469 + 5 × 13 ≈ 535 kB). At 1.31.0 a fresh build measured 529 kB for 35 games, one or two games short of the
// ceiling. Raised to 800 kB rather than splitting the code: splitting alone would not shrink the precache (every
// game would still be precached for offline play), and each game adds about 13 kB, so this leaves room for about
// twenty more. The check still fails beyond.
// Raised to 900 kB for the crossword: with only its owl and logo precached the build measured 797,993 bytes, and
// precaching its 23 other pictures (word pictures, hint, eraser), so that a child offline never meets a word without
// its picture, measured 891,890 bytes. WebP pictures do not shrink by gzip.
// Then set to 1,000,000 bytes by the owner's decision of 29 November 2026, to leave room for the next game (a Go
// teacher) without raising it again; the build still measures 891,890 bytes.
// Raised to 2,410,000 bytes by the owner's decision of 29 November 2026 (« triple the ceiling if need be », within
// 3,000,000): every word picture of the word games is precached, offline from the first visit, at its best quality.
// The build measured 942,169 bytes before the 117 atlas pictures and the lossless short words, 2,403,688 bytes after;
// the ceiling is that measure rounded up to 10 kB, no more.
// Raised to 2,420,000 bytes for the Go teacher, by the owner's decision of 29 November 2026 (up to 3,000,000 allowed,
// raised to the strict need, rounded up to 10 kB): 2,403,883 bytes measured before the game, 2,412,118 bytes with it.
// Boubou's cauldron takes the precache from 2,415,862 to 2,427,470 bytes. Round up to the next 10 kB.
// The painted board and restaurant take the last playable build from 2,428,255 to 2,911,203 bytes.
console.log(`Precache: ${compressed} bytes gzip`);
assert(compressed < 2_920_000, `Precache exceeds 2,920,000 bytes gzip: ${compressed} bytes`);
// Paintings: six puzzle scenes and the path start sign, hashed WebP files, never precached, each within its 60 kB budget.
const webp = readdirSync(new URL('assets/', root)).filter(name => name.endsWith('.webp'));
const props = webp.filter(name => name.startsWith('cherche-'));
const wordSearch = webp.filter(name => name.startsWith('motsmeles-'));
const crossword = webp.filter(name => name.startsWith('motscroises-'));
const shortWords = webp.filter(name => name.startsWith('motscourts-'));
const kitchen = webp.filter(name => name.startsWith('chaudron-'));
assert.equal(kitchen.length, 83, 'Expected the complete kitchen and terrace');
for (const name of kitchen) {
    assert(urls.includes(`assets/${name}`), `Cooking image not precached: ${name}`);
    const limit = name.startsWith('chaudron-fond-') ? 54_414 : 9_976;
    assert(statSync(new URL(`assets/${name}`, root)).size <= limit, `Cooking image over budget: ${name}`);
}
const assets = webp.filter(name => !kitchen.includes(name) && !props.includes(name) && !wordSearch.includes(name) && !crossword.includes(name) && !shortWords.includes(name));
assert.equal(wordSearch.filter(name => /^motsmeles-(?:chouette|logo)-/.test(name)).length, 2, 'Expected the word-search owl and logo');
const wordPictures = wordSearch.filter(name => name.startsWith('motsmeles-mot-'));
assert.equal(wordPictures.length, 21, 'Expected 21 word illustrations');
for (const name of wordPictures) assert(statSync(new URL(`assets/${name}`, root)).size <= 8 * 1024, `Word illustration over 8 KiB: ${name}`);
for (const name of wordSearch) assert(urls.includes(`assets/${name}`), `Word-search image not precached: ${name}`);
// Crossword: every picture is precached (owl, logo, hint and eraser buttons, 21 word pictures), so that a child playing
// offline never meets a word without its picture.
assert.equal(crossword.filter(name => /^motscroises-(?:chouette|logo|indice|gomme)-/.test(name)).length, 4, 'Expected the crossword owl, logo, hint and eraser');
const crosswordPictures = crossword.filter(name => name.startsWith('motscroises-mot-'));
assert.equal(crosswordPictures.length, 21, 'Expected 21 crossword word pictures');
for (const name of crosswordPictures) assert(statSync(new URL(`assets/${name}`, root)).size <= 8 * 1024, `Crossword picture over 8 KiB: ${name}`);
for (const name of crossword) assert(urls.includes(`assets/${name}`), `Crossword image not precached: ${name}`);
// The pictures of the shared sheets (16 short words, 117 words of the atlas), shared by the word games, precached once
// for both, in lossless WebP: offline from the first visit.
assert.equal(shortWords.length, 133, 'Expected 133 shared word pictures');
for (const name of shortWords) assert(statSync(new URL(`assets/${name}`, root)).size <= 40 * 1024, `Shared word picture over 40 KiB: ${name}`);
for (const name of shortWords) assert(urls.includes(`assets/${name}`), `Shared word picture not precached: ${name}`);
assert.equal(assets.length, 7, `Expected six painted scenes and one start sign, found ${assets.length}`);
assert.equal(assets.filter(name => /^panneau-[\w-]+\.webp$/.test(name)).length, 1, 'Missing the path start sign');
assert(!urls.some(url => url.endsWith('.webp') && !/^assets\/(?:chaudron|cherche|motsmeles|motscroises|motscourts)-/.test(url)), 'Paintings must not be precached');
for (const name of assets) assert(statSync(new URL(`assets/${name}`, root)).size <= 60_000, `Painting over 60 kB: ${name}`);
// Hide-and-seek props: twenty small WebP files, all precached so a scene is never empty offline, each within 20 kB.
assert.equal(props.length, 20, `Expected twenty hide-and-seek props, found ${props.length}`);
for (const name of props) { assert(urls.includes(`assets/${name}`), `Prop not precached: ${name}`); assert(statSync(new URL(`assets/${name}`, root)).size <= 20_000, `Prop over 20 kB: ${name}`); }
assert(/assets\\\/\[\\w-\]\+\\\.webp/.test(worker), 'Missing runtime cache route for painted scenes');
