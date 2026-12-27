/** Typing a closing bracket that is already there only moves over it. */
import { EditorSelection, type EditorState, type TransactionSpec } from '@codemirror/state';
import { tokenize } from '../../core/tex/tokens';
import { findFormula } from '../context';

const OPENING: Partial<Record<string, string>> = { ')': '(', ']': '[', '}': '{', '\\}': '\\{' };

/** A bracket with its size, such as `\right)`. */
const CLOSING = /^(?:\\(?:right|[bB]igg?r?))?(\\?[)\]}])/;

export function skipBracket(state: EditorState, char: string): TransactionSpec | null {
	if (!OPENING[char]) return null;
	const { ranges, mainIndex } = state.selection;
	const targets = ranges.map(({ empty, head }) => (empty ? behindBracket(state, head, char) : null));
	const cursors = targets.flatMap((target) => (target === null ? [] : [EditorSelection.cursor(target)]));
	if (cursors.length < ranges.length) return null;
	return {
		selection: EditorSelection.create(cursors, mainIndex),
		userEvent: 'select',
		scrollIntoView: true,
	};
}

/** The end of the bracket after the cursor, if it closes one before it. */
function behindBracket(state: EditorState, pos: number, char: string): number | null {
	const [text, closing = ''] = CLOSING.exec(state.sliceDoc(pos, pos + 10)) ?? [];
	if (text === undefined || !closing.endsWith(char)) return null;
	const formula = findFormula(state, pos);
	if (!formula) return null;
	let open = 0;
	for (const token of tokenize(state.sliceDoc(formula.from, pos))) {
		if (token === OPENING[closing]) open++;
		if (token === closing && open > 0) open--;
	}
	return open > 0 ? pos + text.length : null;
}
