import assert from 'node:assert/strict';
import { statSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { URL } from 'node:url';

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');
const checks = read('../.woodpecker/checks.yml');
const e2e = read('../.woodpecker/e2e.yml');
const mirror = read('../.github/workflows/ci.yml');
const selector = read('../.woodpecker/usine/vitest-selection.sh');

test('les checks Woodpecker réutilisent le clone et la base du diff E2E', () => {
    const clone = source => source.match(/^clone:\n[\s\S]+?(?=^steps:)/m)?.[0]
        .replace(/^\s*#.*$/gm, '').replace(/\n+/g, '\n');
    assert.ok(clone(e2e));
    assert.equal(clone(checks), clone(e2e));
    const localFetch = e2e.match(/^ {8}CIBLE=.*\n[\s\S]+?^ {8}fi$/m)?.[0];
    assert.ok(localFetch);
    assert.ok(checks.includes(localFetch));
    for (const workflow of [checks, mirror]) {
        assert.match(workflow, /BASE="\$\(node \.woodpecker\/usine\/base-e2e\.mjs\)" \|\| exit 1/);
        assert.match(workflow, /sh \.woodpecker\/usine\/vitest-selection\.sh "\$\$?BASE"/);
    }
    assert.match(selector, /diff --name-only --no-renames "\$base" HEAD/);
});

test('la CI définit deux à quatre fichiers témoins distincts et existants', () => {
    const witnesses = source => source.match(/\bTEMOINS="([^"]+)"/)?.[1].split(' ');
    const files = witnesses(checks);
    assert.ok(files && files.length >= 2 && files.length <= 4);
    assert.equal(new Set(files).size, files.length);
    for (const file of files) {
        assert.match(file, /^tests\/[^/]+\.test\.[jt]s$/);
        assert.ok(statSync(new URL(`../${file}`, import.meta.url)).isFile());
    }
    assert.deepEqual(witnesses(mirror), files);
});

test('la garde examine les fichiers que Vitest related lancerait et refuse la suite entière', () => {
    const command = 'npx vitest related --run "$@"';
    for (const source of [checks, mirror, selector]) {
        assert.doesNotMatch(source, /\bnpm\s+test\b|\bvitest\s+run\b/);
    }
    assert.match(selector, /pas de base : la CI ne joue jamais tout/);
    assert.match(selector, /\['vitest', 'related', '--run', \.\.\.process\.argv\.slice\(2\)/);
    const listing = selector.indexOf('getRelevantTestSpecifications(filter)');
    const refusal = selector.indexOf('vitest jouerait la suite entière : refus');
    const run = selector.indexOf(command);
    assert.ok(listing >= 0 && listing < refusal && refusal < run);
    assert.match(selector.slice(listing, run), /for fichier in tests\/\*\.test\.\*[\s\S]+?grep -Fxq -- "\$fichier"[\s\S]+?vitest jouerait la suite entière : refus[^\n]*\n\s*exit 1/);
    assert.match(selector, /\[ "\$#" -eq 0 \][\s\S]+?aucun test vitest concerné[^\n]*\n\s*exit 0/);
});
