import { entryOf, getEntryCells, keyboardLetters, letterChoices, levelOf, levels, stepsOf, type Records, type State } from '../../engines/motscroises';
import type { Locale } from '../../shell/i18n';
import { icon } from '../../ui/svg';
import { erasePicture, hintPicture, owl, wordPictureUrl } from './art';

export { pictogram } from './art';
export const labels = {
    fr: {
        title: 'Les mots croisés de la chouette', levels: 'Choisis un niveau.', back: 'Retour', owl: 'La chouette',
        resume: 'Reprendre', listen: 'Écouter', hint: 'Indice', erase: 'Effacer', grid: 'Grille de mots croisés',
        keys: 'Lettres', across: 'Mot horizontal', down: 'Mot vertical', letters: (n: number) => `${n} lettres`,
        cell: (row: number, col: number) => `Ligne ${row}, colonne ${col}`, empty: 'vide', completed: 'Terminé',
        instruction: 'Regarde l’image et écris son nom dans la grille.',
        tryAgain: 'Presque ! Regarde bien l’image.', found: 'Bravo !', bravo: 'Bravo, la grille est finie !',
        again: 'Rejouer', next: 'Niveau suivant', go: 'Continuer', step: (n: number, of: number) => `Grille ${n} sur ${of}`,
    },
    en: {
        title: 'The owl’s crosswords', levels: 'Choose a level.', back: 'Back', owl: 'The owl',
        resume: 'Resume', listen: 'Listen', hint: 'Hint', erase: 'Erase', grid: 'Crossword grid',
        keys: 'Letters', across: 'Across word', down: 'Down word', letters: (n: number) => `${n} letters`,
        cell: (row: number, col: number) => `Row ${row}, column ${col}`, empty: 'empty', completed: 'Completed',
        instruction: 'Look at the picture and write its name in the grid.',
        tryAgain: 'Nearly! Look at the picture again.', found: 'Well done!', bravo: 'Well done, the grid is finished!',
        again: 'Play again', next: 'Next level', go: 'Go on', step: (n: number, of: number) => `Grid ${n} of ${of}`,
    },
};

const backButton = (label: string): string => `<button id="back" class="round" aria-label="${label}">${icon('arrow')}</button>`;

export function levelView(records: Records, locale: Locale, resume: State | null): string {
    const t = labels[locale];
    return `<section class="motscroises-levels">
        <header>${backButton(t.back)}<h1>${t.title}</h1></header>
        <div class="motscroises-level-guide">${owl(t.owl)}<p>${t.levels}</p></div>
        <div class="motscroises-level-list">${resume ? `<button class="motscroises-resume" data-motscroises-resume>
            <strong>${t.resume}</strong><span>${levelOf(resume.level).name[locale]}</span></button>` : ''}${levels.map(level => `<button data-motscroises-level="${level.id}">
            <strong>${level.name[locale]}</strong><span>${level.maxSize} × ${level.maxSize}</span>
            ${records[level.id] ? `<span class="motscroises-star" aria-label="${t.completed}">★</span>` : ''}
        </button>`).join('')}</div>
    </section>`;
}

/** The clue of the active word: its picture, the direction, one dot per letter and the voice. */
export function clueView(state: State, locale: Locale): string {
    const t = labels[locale], entry = entryOf(state, state.activeEntryId);
    if (!entry) return '';
    const clue = state.puzzle.clues[entry.wordId]!, url = wordPictureUrl(clue.image);
    const across = entry.direction === 'across';
    return `<span class="motscroises-arrow" data-direction="${entry.direction}" role="img" aria-label="${across ? t.across : t.down}">${icon('arrow')}</span>
        ${url ? `<img class="motscroises-picture" src="${url}" alt="" width="96" height="96">` : ''}
        <span class="motscroises-count" role="img" aria-label="${t.letters(entry.length)}">${'<i></i>'.repeat(entry.length)}</span>`;
}

/** Levels 1 and 2: big tiles with the useful letters; level 3: the whole alphabet. */
export function keysView(state: State, locale: Locale): string {
    const t = labels[locale], level = levelOf(state.level);
    const letters = level.help === 'letters' ? letterChoices(state) : keyboardLetters(state.level, state.language);
    return `${letters.map(letter => `<button type="button" class="motscroises-key" data-motscroises-key="${letter}">${letter}</button>`).join('')}
        <button type="button" class="motscroises-key motscroises-erase" data-motscroises-erase aria-label="${t.erase}">${erasePicture}</button>`;
}

export function cellLabel(state: State, row: number, col: number, locale: Locale): string {
    const t = labels[locale], cell = state.cells[row]![col]!;
    return `${t.cell(row + 1, col + 1)}, ${cell.value || t.empty}`;
}

export function gameView(state: State, locale: Locale): string {
    const t = labels[locale], level = levelOf(state.level), { puzzle } = state;
    const numbers = new Map(puzzle.entries.map(e => [`${e.start.row},${e.start.col}`, e.number]));
    const steps = stepsOf(level);
    const cells = puzzle.solution.map((row, r) => row.map((letter, c) => letter === null
        ? '<span class="motscroises-void" aria-hidden="true"></span>'
        : `<button type="button" class="motscroises-cell" data-motscroises-cell="${r},${c}" aria-label="${cellLabel(state, r, c, locale)}">${numbers.has(`${r},${c}`) ? `<span class="motscroises-number" aria-hidden="true">${numbers.get(`${r},${c}`)}</span>` : ''}<span class="motscroises-letter"></span></button>`).join('')).join('');
    const last = state.level === levels.length && state.step === steps - 1;
    return `<section class="motscroises-play" data-level="${state.level}" data-help="${level.help}">
        <header class="motscroises-header">
            ${backButton(t.back)}
            <h1>${level.name[locale]}${steps > 1 ? `<small>${t.step(state.step + 1, steps)}</small>` : ''}</h1>
            <button type="button" class="motscroises-hint" data-motscroises-hint>${hintPicture}<span>${t.hint}</span></button>
        </header>
        <div class="motscroises-clue" data-motscroises-clue>
            <div class="motscroises-clue-card" data-motscroises-clue-card>${clueView(state, locale)}</div>
            <button type="button" class="motscroises-listen" data-motscroises-listen aria-label="${t.listen}">${icon('ear')}</button>
            <p id="motscroises-message" class="motscroises-message" role="status">${t.instruction}</p>
        </div>
        <div class="motscroises-board">
            <div class="motscroises-grid" role="group" aria-label="${t.grid}" style="--rows:${puzzle.rows};--cols:${puzzle.cols}">${cells}</div>
        </div>
        <div class="motscroises-keys" role="group" aria-label="${t.keys}" data-motscroises-keys>${keysView(state, locale)}</div>
        <div class="motscroises-end" data-motscroises-end hidden>
            ${owl(t.owl)}
            <p>${t.bravo}</p>
            <div class="motscroises-actions">
                <button type="button" data-motscroises-again>${t.again}</button>
                <button type="button" data-motscroises-next${last ? ' hidden' : ''}>${state.step < steps - 1 ? t.go : t.next}</button>
            </div>
        </div>
    </section>`;
}

export const activeCells = (state: State): string[] => {
    const entry = entryOf(state, state.activeEntryId);
    return entry ? getEntryCells(entry).map(c => `${c.row},${c.col}`) : [];
};
