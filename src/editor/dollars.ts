/** Backspace in an empty `$‸$` takes both dollars away. */
import type { EditorState, TransactionSpec } from '@codemirror/state';
import { findFormula } from './context';

export function eraseDollars(state: EditorState): TransactionSpec | null {
	const { ranges, main } = state.selection;
	if (ranges.length > 1 || !main.empty) return null;
	const { open, close } = findFormula(state, main.head) ?? {};
	const isBetween = open?.to === main.head && close?.from === main.head;
	if (!isBetween || state.sliceDoc(open.from, close.to) !== '$$') return null;
	return { changes: { from: open.from, to: close.to }, userEvent: 'delete.backward', scrollIntoView: true };
}
