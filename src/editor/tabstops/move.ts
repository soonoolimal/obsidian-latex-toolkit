/** Tab: puts the limits on a `\sum`, or goes to the next hole (docs/features.md 4). */
import { isolateHistory } from '@codemirror/commands';
import type { EditorState, TransactionSpec } from '@codemirror/state';
import { fillTemplate } from '../../core/engine/template';
import type { NameTables } from '../../core/snippets/table';
import { tokenize } from '../../core/tex/tokens';
import { getCursorContext } from '../context';
import { type Edit, replaceTexts } from '../edit';
import { getSession } from '../session';
import { selectionAt } from './stops';

export function moveToHole(state: EditorState, direction: 1 | -1): TransactionSpec | null {
	const selection = selectionAt(getSession(state).stops, state.selection, direction);
	return selection && { selection, userEvent: 'select', scrollIntoView: true };
}

/** Replaces the command before the cursor by its template in `expand`. */
export function expandCommand(state: EditorState, tables: NameTables): TransactionSpec | null {
	const { list, current } = getSession(state).stops;
	const edits: Edit[] = [];
	for (const { empty, head } of state.selection.ranges) {
		const { formula, tex } = getCursorContext(state, head);
		if (!empty || !formula || tex?.mode !== 'math') return null;
		// In `\int‸\,dx` the template is there already.
		if (list[current]?.ranges.some((range) => range.from === head)) return null;

		const lineStart = Math.max(state.doc.lineAt(head).from, formula.from);
		const text = tokenize(state.sliceDoc(lineStart, head)).pop() ?? '';
		const parts = tables[formula.kind].expansionOf(text);
		if (!parts) return null;
		const filled = fillTemplate(parts);
		const first = filled.stops[0]?.ranges[0] ?? { from: filled.text.length, to: filled.text.length };
		edits.push({
			text,
			from: head - text.length,
			to: head,
			rendered: { ...filled, anchor: first.from, cursor: first.to },
			run: null,
		});
	}
	return {
		...replaceTexts(state, edits, { userEvent: 'input.complete', continues: false }),
		// One undo takes away the template and nothing else.
		annotations: isolateHistory.of('full'),
	};
}
