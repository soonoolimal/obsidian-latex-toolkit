/** Tab: puts the limits on a `\sum`, or goes to the next hole (docs/features.md 2.5). */
import { isolateHistory } from '@codemirror/commands';
import type { EditorState, TransactionSpec } from '@codemirror/state';
import { fillTemplate } from '../../core/engine/template';
import type { NameTables } from '../../core/snippets/table';
import { tokenize } from '../../core/tex/tokens';
import { getCursorContext } from '../context';
import { atFirstHole, type Edit, replaceTexts } from '../edit';
import { getSession, SELECT_HOLE } from '../session';
import { leaveBlock } from '../tabout';
import { selectionAt } from './stops';

/** @param within Holes outside of this range are left out. */
export function moveToHole(
	state: EditorState,
	direction: 1 | -1,
	within: { from: number; to: number } | null = null,
): TransactionSpec | null {
	const selection = selectionAt(getSession(state).stops, state.selection, direction, within);
	if (!selection) return null;
	const change = direction > 0 ? leaveBlock(state, selection) : null;
	return change ?? { selection, userEvent: SELECT_HOLE, scrollIntoView: true };
}

/** Replaces the command before the cursor by its template in `expand`. */
export function expandCommand(state: EditorState, tables: NameTables): TransactionSpec | null {
	const { list, current } = getSession(state).stops;
	const edits: Edit[] = [];
	for (const { empty, head } of state.selection.ranges) {
		const { formula, tex } = getCursorContext(state, head);
		if (!empty || !formula || tex?.mode !== 'math') return null;
		// In `\int‸\,dx` the template is there already, and in `\sum‸_{i=1}^{n}` the limits are.
		if (list[current]?.ranges.some((range) => range.from === head)) return null;
		if (/^[_^]/.test(state.sliceDoc(head, head + 1))) return null;

		const lineStart = Math.max(state.doc.lineAt(head).from, formula.from);
		const text = tokenize(state.sliceDoc(lineStart, head)).pop() ?? '';
		const parts = tables[formula.kind].expansionOf(text);
		if (!parts) return null;
		edits.push({
			text,
			from: head - text.length,
			to: head,
			rendered: atFirstHole(fillTemplate(parts)),
			run: null,
		});
	}
	return {
		...replaceTexts(state, edits, { userEvent: 'input.complete', continues: false }),
		// One undo takes away the template and nothing else.
		annotations: isolateHistory.of('full'),
	};
}
