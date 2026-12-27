/** Keys that put something around the selection, such as `U` for `\underbrace` (the `visual` groups). */
import { isolateHistory } from '@codemirror/commands';
import type { EditorState, SelectionRange, TransactionSpec } from '@codemirror/state';
import { fillSelection, isPerLine } from '../core/engine/selection';
import { fillTemplate, type TemplatePart } from '../core/engine/template';
import type { NameTables } from '../core/snippets/table';
import { fixAround } from './brackets/resize';
import { getCursorContext, isInCode } from './context';
import { type Around, atFirstHole, type Edit, replaceTexts } from './edit';
import { getSession } from './session';

export function wrapSelection(state: EditorState, key: string, tables: NameTables): TransactionSpec | null {
	// What the plugin selected, such as the `x` in `\,d«x»`, is there to be typed over.
	if (getSession(state).isAtHole) return null;

	const edits: Edit[] = [];
	let end = -1;
	for (const range of state.selection.ranges) {
		const edit = wrapAt(state, range, key, tables);
		// Two selections in one line would both take the whole line.
		if (!edit || edit.from <= end) return null;
		end = edit.to;
		edits.push(edit);
	}
	// `\left...\right` would also cover the label of the brace.
	const around = edits.filter(isBrace).flatMap((edit) => fixAround(state, edit));
	return {
		...replaceTexts(state, edits, { userEvent: 'input.complete', continues: false, around: unique(around) }),
		// One undo gives back the selection as it was.
		annotations: isolateHistory.of('full'),
	};
}

function isBrace({ rendered }: Edit): boolean {
	return /^\\(?:under|over)brace\b/.test(rendered.text);
}

/** Two braces may stand in the same brackets. */
function unique(around: Around[]): Around[] {
	return [...new Map(around.map((change) => [change.from, change])).values()];
}

/** `null` unless the whole selection is in one formula, or both ends are in text. */
function wrapAt(state: EditorState, range: SelectionRange, key: string, tables: NameTables): Edit | null {
	if (range.empty) return null;
	const start = getCursorContext(state, range.from);
	const end = getCursorContext(state, range.to);
	if (start.formula?.from !== end.formula?.from) return null;
	if (start.formula) {
		const isMath = start.tex?.mode === 'math' && end.tex?.mode === 'math';
		return isMath ? fill(state, range, tables[start.formula.kind].visualOf(key)) : null;
	}
	if (isInCode(state, range.from) || isInCode(state, range.to)) return null;
	const parts = tables.text.visualOf(key);
	return fill(state, parts && isPerLine(parts) ? wholeLines(state, range) : range, parts);
}

function fill(state: EditorState, { from, to }: Range, parts: TemplatePart[] | null): Edit | null {
	if (!parts) return null;
	const text = state.sliceDoc(from, to);
	return { from, to, text, rendered: atFirstHole(fillTemplate(fillSelection(parts, text))), run: null };
}

interface Range {
	from: number;
	to: number;
}

/** The lines that the selection touches. A selection that ends at the start of a line leaves that line out. */
function wholeLines(state: EditorState, { from, to }: Range): Range {
	const last = state.doc.lineAt(to);
	return { from: state.doc.lineAt(from).from, to: last.from === to ? to - 1 : last.to };
}
