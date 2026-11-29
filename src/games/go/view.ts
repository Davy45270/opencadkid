import { exerciseOf, exercisesOf, getGroup, hintTargets, levelOf, levels, type Exercise, type LessonState, type MoveError, type Position, type Records } from '../../engines/go';
import { characterSvg } from '../../characters/svg';
import type { Locale } from '../../shell/i18n';
import { icon, svg } from '../../ui/svg';

/** The board is drawn from its size: lines through the centres of the intersections, as the spec asks. */
export const pictogram = svg('<rect x="6" y="6" width="52" height="52" rx="6" fill="#e9c27d"/><path d="M14 14H50M14 26H50M14 38H50M14 50H50M14 14V50M26 14V50M38 14V50M50 14V50" stroke="#6b4a1f" stroke-width="2"/><circle cx="26" cy="26" r="6" fill="#222"/><circle cx="38" cy="26" r="6" fill="#fafafa" stroke="#555"/><circle cx="38" cy="38" r="6" fill="#222"/>');

export const labels = {
    fr: {
        title: 'Petit Maître Go', levels: 'Choisis une leçon.', back: 'Retour', guide: 'Pestouille', panda: 'Le panda',
        resume: 'Reprendre', listen: 'Écouter', hint: 'Indice', undo: 'Annuler', pass: 'Passer', board: 'Goban', completed: 'Terminé',
        step: (n: number, of: number) => `Exercice ${n} sur ${of}`,
        point: (row: number, col: number, what: string) => `Ligne ${row}, colonne ${col}, ${what}`,
        black: 'pierre noire', white: 'pierre blanche', empty: 'libre', star: 'étoile', found: 'liberté trouvée',
        instruction: {
            place: 'Pose ta pierre sur l’étoile. On joue sur les croisements des lignes.',
            liberties: 'Touche toutes les libertés : les croisements libres juste à côté de la pierre.',
            capture: 'Capture la pierre blanche : occupe sa dernière liberté.',
            group: 'Capture les pierres blanches : occupe leur dernière liberté.',
            atari: 'Tu joues les noires. Le premier qui capture une pierre gagne.',
            atari3: 'Tu joues les noires. Le premier qui capture trois pierres gagne.',
            goal: {
                atari: 'Mets la pierre blanche en atari : laisse-lui une seule liberté.',
                escape: 'Ta pierre noire n’a plus qu’une liberté. Sauve-la : donne-lui plus de libertés.',
                connect: 'Relie les deux pierres noires pour en faire un seul groupe.',
                cut: 'Coupe les deux pierres blanches : empêche-les de se relier.',
            },
        },
        reminder: {
            place: 'L’étoile est sur un croisement.',
            liberties: 'Une liberté est en haut, en bas, à gauche ou à droite, jamais en diagonale.',
            capture: 'Une pierre sans liberté est capturée.',
            atari: 'Cherche une pierre blanche qui n’a plus qu’une liberté.',
            goal: {
                atari: 'Compte ses libertés, puis occupe-en une.',
                escape: 'Pose ta pierre sur sa dernière liberté pour l’allonger.',
                connect: 'Deux pierres sont reliées quand elles se touchent par un côté, pas en diagonale.',
                cut: 'Occupe le croisement qui les relierait.',
            },
        },
        tryPlace: 'Cherche l’étoile.', tryLiberty: 'Ce croisement ne touche pas la pierre.', already: 'Déjà trouvée !',
        tryCapture: 'Presque ! Il leur reste une liberté.',
        tryGoal: { atari: 'Elle a encore plus d’une liberté.', escape: 'Ta pierre n’a toujours qu’une liberté.', connect: 'Les deux pierres ne se touchent pas encore.', cut: 'Le blanc pourrait encore se relier.' },
        won3: 'Bravo, tu as capturé trois pierres !', pandaWon3: 'Le panda a pris trois pierres. On rejoue ?', libertyCount: (n: number) => `${n}`,
        refused: { suicide: 'Ici, ta pierre n’aurait aucune liberté : c’est interdit.', occupied: 'Il y a déjà une pierre ici.', repetition: 'Ce coup referait la même position : joue ailleurs d’abord.', bounds: '', wrongTurn: 'Attends le panda.', finished: '' } satisfies Record<MoveError, string>,
        yourTurn: 'À toi !', bravo: 'Bravo !', won: 'Bravo, tu as capturé une pierre !', pandaWon: 'Le panda a pris une pierre. On rejoue ?',
        again: 'Rejouer', next: 'Exercice suivant', nextLevel: 'Leçon suivante', captures: 'Pierres capturées',
    },
    en: {
        title: 'Little Go Master', levels: 'Choose a lesson.', back: 'Back', guide: 'Pestouille', panda: 'The panda',
        resume: 'Resume', listen: 'Listen', hint: 'Hint', undo: 'Undo', pass: 'Pass', board: 'Go board', completed: 'Completed',
        step: (n: number, of: number) => `Exercise ${n} of ${of}`,
        point: (row: number, col: number, what: string) => `Row ${row}, column ${col}, ${what}`,
        black: 'black stone', white: 'white stone', empty: 'free', star: 'star', found: 'liberty found',
        instruction: {
            place: 'Put your stone on the star. We play on the crossings of the lines.',
            liberties: 'Touch every liberty: the free crossings right next to the stone.',
            capture: 'Capture the white stone: take its last liberty.',
            group: 'Capture the white stones: take their last liberty.',
            atari: 'You play black. The first to capture a stone wins.',
            atari3: 'You play black. The first to capture three stones wins.',
            goal: {
                atari: 'Put the white stone in atari: leave it a single liberty.',
                escape: 'Your black stone has only one liberty left. Save it: give it more liberties.',
                connect: 'Connect the two black stones into a single group.',
                cut: 'Cut the two white stones: stop them from connecting.',
            },
        },
        reminder: {
            place: 'The star sits on a crossing.',
            liberties: 'A liberty is above, below, left or right, never on a diagonal.',
            capture: 'A stone without liberty is captured.',
            atari: 'Look for a white stone with only one liberty left.',
            goal: {
                atari: 'Count its liberties, then take one.',
                escape: 'Put your stone on its last liberty to extend it.',
                connect: 'Two stones are connected when they touch by a side, not on a diagonal.',
                cut: 'Take the crossing that would connect them.',
            },
        },
        tryPlace: 'Look for the star.', tryLiberty: 'This crossing does not touch the stone.', already: 'Already found!',
        tryCapture: 'Nearly! They still have a liberty.',
        tryGoal: { atari: 'It still has more than one liberty.', escape: 'Your stone still has only one liberty.', connect: 'The two stones do not touch yet.', cut: 'White could still connect.' },
        won3: 'Well done, you captured three stones!', pandaWon3: 'The panda took three stones. Play again?', libertyCount: (n: number) => `${n}`,
        refused: { suicide: 'Here your stone would have no liberty: it is not allowed.', occupied: 'There is a stone here already.', repetition: 'This move would bring back the same position: play elsewhere first.', bounds: '', wrongTurn: 'Wait for the panda.', finished: '' } satisfies Record<MoveError, string>,
        yourTurn: 'Your turn!', bravo: 'Well done!', won: 'Well done, you captured a stone!', pandaWon: 'The panda took a stone. Play again?',
        again: 'Play again', next: 'Next exercise', nextLevel: 'Next lesson', captures: 'Captured stones',
    },
};

export function instructionOf(exercise: Exercise, locale: Locale): string {
    const t = labels[locale].instruction;
    if (exercise.kind === 'capture') return exercise.targets.length > 1 ? t.group : t.capture;
    if (exercise.kind === 'goal') return t.goal[exercise.goal];
    if (exercise.kind === 'atari') return exercise.goal > 1 ? t.atari3 : t.atari;
    return t[exercise.kind];
}
/** The spoken reminder of the first hint. */
export function reminderOf(exercise: Exercise, locale: Locale): string {
    const r = labels[locale].reminder;
    return exercise.kind === 'goal' ? r.goal[exercise.goal] : r[exercise.kind];
}
/** What is said after a gentle try. */
export function tryOf(exercise: Exercise, locale: Locale): string {
    const t = labels[locale];
    return exercise.kind === 'place' ? t.tryPlace : exercise.kind === 'liberties' ? t.tryLiberty : exercise.kind === 'goal' ? t.tryGoal[exercise.goal] : t.tryCapture;
}
/** The end of a round of capture Go, won or lost. */
export function roundEnd(exercise: Exercise, locale: Locale, won: boolean): string {
    const t = labels[locale], three = exercise.kind === 'atari' && exercise.goal > 1;
    return won ? (exercise.kind === 'atari' ? (three ? t.won3 : t.won) : t.bravo) : (three ? t.pandaWon3 : t.pandaWon);
}

const backButton = (label: string): string => `<button id="back" class="round" aria-label="${label}">${icon('arrow')}</button>`;

export function levelView(records: Records, locale: Locale, resume: LessonState | null): string {
    const t = labels[locale];
    return `<section class="go-levels">
        <header>${backButton(t.back)}<h1>${t.title}</h1></header>
        <div class="go-level-guide">${characterSvg('dragon', 'joie', 'repos', 'reduce')}<p>${t.levels}</p></div>
        <div class="go-level-list">${resume ? `<button class="go-resume" data-go-resume><strong>${t.resume}</strong><span>${levelOf(resume.level).name[locale]}</span></button>` : ''}${levels.map((level, index) => `<button data-go-level="${level.id}">
            <b class="go-level-number" aria-hidden="true">${index + 1}</b><span class="go-level-text"><strong>${level.name[locale]}</strong><span class="go-level-size">${exercisesOf(level)[0]!.size} × ${exercisesOf(level)[0]!.size}</span></span>
            ${records[level.id] ? `<span class="go-star" aria-label="${t.completed}">★</span>` : ''}
        </button>`).join('')}</div>
    </section>`;
}

const key = (q: Position): string => `${q.x},${q.y}`;
/** The lines of the board, in units of one intersection: each line runs through the centre of a row of points. */
export function boardLines(size: number): string {
    const end = size - .5, lines = Array.from({ length: size }, (_, i) => `M.5 ${i + .5}H${end}M${i + .5} .5V${end}`).join('');
    const star = size >= 5 ? `<circle cx="${size / 2}" cy="${size / 2}" r=".09" fill="#5a3d17"/>` : '';
    return `<svg class="go-lines" viewBox="0 0 ${size} ${size}" aria-hidden="true" focusable="false"><path d="${lines}" stroke="#5a3d17" stroke-width=".04" stroke-linecap="square" fill="none"/>${star}</svg>`;
}

export function pointLabel(state: LessonState, q: Position, locale: Locale): string {
    const t = labels[locale], v = state.game.board[q.y]![q.x], exercise = exerciseOf(state);
    const what = v === 'black' ? t.black : v === 'white' ? t.white
        : exercise.kind === 'place' && key(exercise.target) === key(q) ? t.star
            : state.found.some(f => key(f) === key(q)) ? t.found : t.empty;
    return t.point(q.y + 1, q.x + 1, what);
}

/** Marks drawn on each point from the state: stones, the star, liberties found, hints, the last move. */
export function pointMarks(state: LessonState): Map<string, string[]> {
    const marks = new Map<string, string[]>(), add = (q: Position, mark: string) => marks.set(key(q), [...(marks.get(key(q)) ?? []), mark]);
    const exercise = exerciseOf(state), hints = hintTargets(state);
    if (exercise.kind === 'place' && state.status === 'playing') add(exercise.target, 'star');
    if (exercise.kind === 'liberties' && state.status === 'playing') add(exercise.focus, 'focus');
    if (exercise.kind === 'goal' && state.status === 'playing') for (const q of exercise.focus) add(q, 'focus');
    for (const q of state.found) add(q, 'found');
    for (const q of hints.stones) add(q, 'hint-stone');
    for (const q of hints.points) add(q, 'hint-point');
    if (state.last) add(state.last, 'last');
    return marks;
}

export function capturesView(state: LessonState, locale: Locale): string {
    const t = labels[locale];
    return `<span class="go-count" role="img" aria-label="${t.captures} : ${t.black} ${state.game.captures.black}, ${t.white} ${state.game.captures.white}">
        <i class="go-stone" data-color="black"></i><b>${state.game.captures.black}</b><i class="go-stone" data-color="white"></i><b>${state.game.captures.white}</b></span>`;
}

export function gameView(state: LessonState, locale: Locale): string {
    const t = labels[locale], level = levelOf(state.level), exercise = exerciseOf(state), steps = exercisesOf(level).length;
    const n = state.game.boardSize, atari = exercise.kind === 'atari';
    const points = Array.from({ length: n * n }, (_, i) => {
        const q = { x: i % n, y: Math.floor(i / n) };
        return `<button type="button" class="go-point" data-go-point="${key(q)}" aria-label="${pointLabel(state, q, locale)}"><span class="go-mark"></span></button>`;
    }).join('');
    const last = state.level === levels.length && state.step === steps - 1;
    return `<section class="go-play" data-kind="${exercise.kind}" data-size="${n}">
        <header class="go-header">
            ${backButton(t.back)}
            <h1>${level.name[locale]}${steps > 1 ? `<small>${t.step(state.step + 1, steps)}</small>` : ''}</h1>
            <button type="button" class="go-hint" data-go-hint aria-label="${t.hint}">${icon('eye')}<span>${t.hint}</span></button>
        </header>
        <div class="go-guide">
            <span class="go-character">${characterSvg('dragon', 'joie', 'repos', 'reduce')}</span>
            ${atari ? `<span class="go-character go-opponent" role="img" aria-label="${t.panda}">${characterSvg('panda', 'joie', 'repos', 'reduce')}</span>` : ''}
            <p id="go-message" class="go-message" role="status">${instructionOf(exercise, locale)}</p>
        </div>
        <div class="go-board" role="group" aria-label="${t.board}" style="--n:${n}">${boardLines(n)}<div class="go-points">${points}</div></div>
        <div class="go-actions">
            <button type="button" class="go-action" data-go-listen aria-label="${t.listen}">${icon('ear')}${atari ? '' : `<span>${t.listen}</span>`}</button>
            ${atari ? `<span class="go-captures" data-go-captures>${capturesView(state, locale)}</span>
            <button type="button" class="go-action" data-go-undo aria-label="${t.undo}">${icon('replay')}</button>
            <button type="button" class="go-action go-pass" data-go-pass>${t.pass}</button>` : ''}
        </div>
        <div class="go-end" data-go-end hidden>
            ${characterSvg('dragon', 'celebration', 'celebration', 'reduce')}
            <p data-go-end-text>${t.bravo}</p>
            <div class="go-end-actions">
                <button type="button" data-go-again>${t.again}</button>
                <button type="button" data-go-next${last ? ' hidden' : ''}>${state.step < steps - 1 ? t.next : t.nextLevel}</button>
            </div>
        </div>
    </section>`;
}

/** The liberties of the stone shown, for the spoken count. */
export const libertiesOf = (state: LessonState): number => {
    const exercise = exerciseOf(state);
    return exercise.kind === 'liberties' ? getGroup(state.game, exercise.focus)!.liberties.length : 0;
};
