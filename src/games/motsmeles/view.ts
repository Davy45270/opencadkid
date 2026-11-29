import { dictionaryOf, instructionOf, levelOf, levels, placementCells, type Records, type State } from '../../engines/motsmeles';
import type { Locale } from '../../shell/i18n';
import { icon } from '../../ui/svg';
import { owl, wordPicture } from './art';

export { pictogram } from './art';
export const labels = {
    fr: {
        title: 'Mystère des mots', levels: 'Choisis un niveau.', back: 'Retour', owl: 'La chouette',
        listen: 'Écouter', hint: 'Indice', grid: 'Grille de lettres', words: 'Mots à trouver', found: 'Trouvé',
        magnifier: 'Loupe', zoomPrompt: 'Touche une case pour agrandir la zone.', pan: 'Déplacer la loupe',
        directions: ['Vers la gauche', 'Vers le haut', 'Vers le bas', 'Vers la droite'],
        bravo: 'Bravo !', again: 'Rejouer', next: 'Niveau suivant', completed: 'Terminé',
    },
    en: {
        title: 'Word mystery', levels: 'Choose a level.', back: 'Back', owl: 'The owl',
        listen: 'Listen', hint: 'Hint', grid: 'Letter grid', words: 'Words to find', found: 'Found',
        magnifier: 'Magnifier', zoomPrompt: 'Tap a square to zoom in around it.', pan: 'Move the magnifier',
        directions: ['Move left', 'Move up', 'Move down', 'Move right'],
        bravo: 'Well done!', again: 'Play again', next: 'Next level', completed: 'Completed',
    },
};

export const panDirections = [
    { row: 0, col: -1, angle: 180 },
    { row: -1, col: 0, angle: -90 },
    { row: 1, col: 0, angle: 90 },
    { row: 0, col: 1, angle: 0 },
] as const;

const backButton = (label: string): string => `<button id="back" class="round" aria-label="${label}">${icon('arrow')}</button>`;

export function levelView(records: Records, locale: Locale): string {
    const t = labels[locale];
    return `<section class="motsmeles-levels">
        <header>${backButton(t.back)}<h1>${t.title}</h1></header>
        <div class="motsmeles-level-guide">${owl(t.owl)}<p>${t.levels}</p></div>
        <div class="motsmeles-level-list">${levels.map(level => `<button data-motsmeles-level="${level.id}">
            <strong>${level.name[locale]}</strong><span>${level.size} × ${level.size}</span>
            ${records[level.id] ? `<span aria-label="${t.completed}">★</span>` : ''}
        </button>`).join('')}</div>
    </section>`;
}

export function gameView(state: State, locale: Locale): string {
    const t = labels[locale], { grid } = state;
    // The pictures of the shared sheets show on the first level (4 × 4) only.
    const images = new Map(dictionaryOf(locale).map(({ word, image, firstLevelImage }) => [word, image ?? (grid.size === 4 ? firstLevelImage : null)]));
    const large = grid.size > 6;
    const actions = `<div class="motsmeles-actions"${state.finished ? '' : ' hidden'}>
        <button type="button" data-motsmeles-again>${t.again}</button>
        <button type="button" data-motsmeles-next${state.level === levels.length ? ' hidden' : ''}>${t.next}</button>
    </div>`;
    const found = new Set(grid.placements.filter(p => state.found.includes(p.word)).flatMap(p => placementCells(grid.size, p)));
    return `<section class="motsmeles-play${large ? ' motsmeles-large' : ''}${grid.size > 10 ? ' motsmeles-dense' : ''}${state.finished ? ' motsmeles-won' : ''}" data-level="${state.level}">
        <header class="motsmeles-header">
            ${backButton(t.back)}<h1>${levelOf(state.level).name[locale]}</h1>
            <button type="button" class="motsmeles-hint" data-motsmeles-hint${state.finished ? ' hidden' : ''}>${t.hint}</button>
            <button type="button" class="motsmeles-magnifier" data-motsmeles-magnifier aria-pressed="false" hidden>${t.magnifier}</button>
            ${large ? actions : ''}
        </header>
        <div class="motsmeles-guide">
            <div class="motsmeles-owl-frame">${owl(t.owl)}</div>
            <div class="motsmeles-bubble">
                <p id="motsmeles-message" role="status">${state.finished ? t.bravo : instructionOf(state.level, locale)}</p>
                <button type="button" class="motsmeles-listen" data-motsmeles-instruction aria-label="${t.listen}">${icon('ear')}</button>
            </div>
            <div class="motsmeles-pan" role="group" aria-label="${t.pan}" hidden>
                ${panDirections.map(({ angle }, i) => `<button type="button" data-motsmeles-pan="${i}" aria-label="${t.directions[i]}" style="--arrow-angle:${angle}deg">${icon('arrow')}</button>`).join('')}
            </div>
        </div>
        <div class="motsmeles-board">
            <div class="motsmeles-grid" role="group" aria-label="${t.grid}" style="--size:${grid.size}">
                ${grid.letters.map((letter, i) => `<button type="button" class="motsmeles-cell" data-motsmeles-cell="${i}"
                    aria-pressed="false" tabindex="${i === 0 ? 0 : -1}"${found.has(i) ? ' data-found' : ''}>${letter}</button>`).join('')}
            </div>
        </div>
        <div class="motsmeles-words">
            <ul aria-label="${t.words}">${grid.placements.map(({ word }) => `<li class="motsmeles-word" data-motsmeles-word="${word}"${state.found.includes(word) ? ' data-found' : ''}>
                ${wordPicture(images.get(word) ?? null)}<strong>${word}</strong><span class="motsmeles-check" aria-label="${t.found}">✓</span>
                <button type="button" class="motsmeles-listen motsmeles-word-listen" data-motsmeles-listen="${word}" aria-label="${t.listen} ${word}">${icon('ear')}</button>
            </li>`).join('')}</ul>
            ${large ? '' : actions}
        </div>
    </section>`;
}
