/** Typing in a citation: `$\ref{eq:1.1, 1.3}$`. */
import type { EditorState, TransactionSpec } from '@codemirror/state';
import { type OpenCitation, openCitation } from '../../core/equations/citations';
import { findFormula } from '../context';

/**
 * The number of a citation that the cursor is in. Places are those in the note.
 *
 * @returns `null` outside an inline formula, and with more than one cursor or a selection.
 */
export function citationAt(state: EditorState): OpenCitation | null {
	const { main, ranges } = state.selection;
	if (ranges.length > 1 || !main.empty) return null;
	const formula = findFormula(state, main.head);
	if (formula?.kind !== 'inline') return null;
	const line = state.doc.lineAt(main.head);
	const start = Math.max(formula.from, line.from);
	const citation = openCitation(state.sliceDoc(start, line.to), main.head - start);
	return citation && { ...citation, from: start + citation.from, to: start + citation.to };
}

/**
 * A comma behind a number starts the next one, with the space that belongs behind it. A space
 * typed there then is one too many.
 *
 * @returns `null` to let the editor insert the character.
 */
export function typeInCitation(state: EditorState, from: number, to: number, char: string): TransactionSpec | null {
	const { head } = state.selection.main;
	if ((char !== ',' && char !== ' ') || from !== head || to !== head) return null;
	const citation = citationAt(state);
	if (!citation) return null;
	if (char === ' ') return citation.typed === '' && state.sliceDoc(head - 2, head) === ', ' ? {} : null;
	if (citation.typed.trim() === '') return null;
	return { changes: { from: head, insert: ', ' }, selection: { anchor: head + 2 }, userEvent: 'input.type' };
}
