#!/bin/sh
# Usage : VITEST_TEMOINS="tests/… tests/…" sh vitest-selection.sh <base> [--liste-seulement]
set -eu

if [ -z "${1:-}" ] || ! base=$(git rev-parse --verify --end-of-options "$1^{commit}"); then
    echo 'pas de base : la CI ne joue jamais tout' >&2
    exit 1
fi

mode=${2:-}
changes=$(git -c core.quotePath=false diff --name-only --no-renames "$base" HEAD --)
outillage=false
set --
while IFS= read -r fichier; do
    case "$fichier" in
        .woodpecker/*|.github/workflows/*|scripts/*|package.json|package-lock.json|vitest.config.*|vite.config.*|tsconfig*.json)
            outillage=true
            ;;
        \"*)
            echo "chemin Git échappé : $fichier" >&2
            exit 1
            ;;
        tests/e2e/*) ;;
        *.ts|*.tsx|*.mts|*.cts|*.js|*.jsx|*.mjs|*.cjs)
            if [ -f "$fichier" ]; then
                set -- "$@" "./$fichier"
            fi
            ;;
    esac
done <<PATHS
$changes
PATHS

if "$outillage"; then
    : "${VITEST_TEMOINS:?lot témoin absent}"
    # La variable contient des chemins littéraux séparés par des espaces.
    set -f
    for fichier in $VITEST_TEMOINS; do
        [ -f "$fichier" ] || { echo "témoin absent : $fichier" >&2; exit 1; }
        set -- "$@" "./$fichier"
    done
    set +f
fi

if [ "$#" -eq 0 ]; then
    echo 'aucun test vitest concerné'
    exit 0
fi

# Équivalent de « list --filesOnly » pour « related » : la CLI ne combine pas ces modes.
selection=$(node --input-type=module - "$@" <<'JS'
import { relative } from 'node:path';
import process from 'node:process';
import { createVitest, parseCLI } from 'vitest/node';

const { filter, options } = parseCLI(['vitest', 'related', '--run', ...process.argv.slice(2)]);
// Reprendre l’environnement de la CLI pour charger la même configuration.
process.env.TEST = 'true';
process.env.VITEST = 'true';
process.env.NODE_ENV ??= 'test';
const vitest = await createVitest({ ...options, watch: false });
try {
    for (const spec of await vitest.getRelevantTestSpecifications(filter)) {
        console.log(relative(process.cwd(), spec.moduleId));
    }
} finally {
    await vitest.close();
}
JS
)

if [ -z "$selection" ]; then
    echo 'aucun test vitest concerné'
    exit 0
fi

suite_entiere=true
for fichier in tests/*.test.*; do
    if [ -f "$fichier" ] && ! printf '%s\n' "$selection" | grep -Fxq -- "$fichier"; then
        suite_entiere=false
        break
    fi
done
if "$suite_entiere"; then
    echo 'vitest jouerait la suite entière : refus' >&2
    exit 1
fi

if [ "$mode" = --liste-seulement ]; then
    printf '%s\n' "$selection"
    exit 0
fi
npx vitest related --run "$@"
