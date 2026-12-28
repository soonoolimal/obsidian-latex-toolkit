/** What an entry shows in the list that completes a number and in the preview of a citation. */
import { renderMath } from 'obsidian';
import type { Candidate } from '../../core/equations/candidates';
import { CITATION_WORD } from '../../core/equations/citations';

const LABEL_CLASS = 'latex-toolkit-suggestion-label';
/** For the title of the note that a formula of another note is in. */
const NOTE_CLASS = 'latex-toolkit-suggestion-note';
const FORMULA_CLASS = 'latex-toolkit-suggestion-formula';
/** For the rows of a formula that the number does not name. */
const DIM_CLASS = 'latex-toolkit-dim';

/**
 * The number in the font of the formulas, and below it the formula. A formula of another note
 * has the title of its note before the number, in the font of the text.
 *
 * @returns `null` while MathJax cannot draw it, which is the case as long as it loads a part of its font.
 */
export function drawEntry({ label, tex, row, rows, from }: Candidate): HTMLElement[] | null {
	const title = document.createElement('div');
	title.className = LABEL_CLASS;
	const formula = document.createElement('div');
	formula.className = FORMULA_CLASS;
	if (from) {
		const note = document.createElement('span');
		note.className = NOTE_CLASS;
		note.textContent = from.title;
		title.append(note);
	}
	try {
		title.append(renderMath(`\\text{${CITATION_WORD}${label}}`, false));
		formula.append(renderMath(tex, true));
	} catch {
		return null;
	}
	if (row !== null) setOff(formula, row, rows);
	return [title, formula];
}

/** Dims all rows of a drawn formula but one. Does nothing if MathJax drew other rows than expected. */
function setOff(formula: HTMLElement, row: number, rows: number): void {
	const table = formula.querySelector('mjx-mtable');
	const drawn = Array.from(table?.querySelectorAll('mjx-mtr') ?? []).filter((each) => each.closest('mjx-mtable') === table);
	if (drawn.length !== rows) return;
	for (const [index, each] of drawn.entries()) each.classList.toggle(DIM_CLASS, index !== row);
}
