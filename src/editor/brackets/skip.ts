/** Typing a closing bracket that is already there only moves over it. */
import { EditorSelection, type EditorState, type TransactionSpec } from '@codemirror/state';
import { tokenize } from '../../core/tex/tokens';
import { findFormula } from '../context';

const OPENING: Partial<Record<string, string>> = { ')': '(', ']': '[', '}': '{' };

export function skipBracket(state: EditorState, char: string): TransactionSpec | null {
	const opening = OPENING[char];
	const { ranges, mainIndex } = state.selection;
	if (!opening || !ranges.every((range) => range.empty && closesHere(state, range.head, opening, char))) return null;
	return {
		selection: EditorSelection.create(ranges.map((range) => EditorSelection.cursor(range.head + 1)), mainIndex),
		userEvent: 'select',
		scrollIntoView: true,
	};
}

/** Whether the bracket after the cursor closes one before it. */
function closesHere(state: EditorState, pos: number, opening: string, closing: string): boolean {
	if (state.sliceDoc(pos, pos + 1) !== closing) return false;
	const formula = findFormula(state, pos);
	if (!formula) return false;
	let open = 0;
	for (const token of tokenize(state.sliceDoc(formula.from, pos))) {
		if (token === opening) open++;
		if (token === closing && open > 0) open--;
	}
	return open > 0;
}
