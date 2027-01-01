/** Enter in a caption (docs/features.md 14.1). */
import { isolateHistory } from '@codemirror/commands';
import type { EditorState, SelectionRange, TransactionSpec } from '@codemirror/state';
import { BLANK_LINE, nextLabel } from '../core/captions/spans';
import type { TextTable } from '../core/snippets/text-table';
import { nextLineStart } from '../core/text/lines';
import { findFormula, isInCode } from './context';
import { type Edit, plain, replaceTexts } from './edit';

const LINE_BREAK = '<br>';
/** How far up a paragraph is read to find the span that the cursor is in. */
const MAX_PARAGRAPH_LINES = 200;

/**
 * Enter in a caption, a span of `exceptions.BR` or `exceptions.ITEM`: writes `<br>`, or starts a
 * new line with the next label. Backspace right after gives back what was there.
 */
export function enterInSpan(state: EditorState, table: TextTable): TransactionSpec | null {
	const edits: Edit[] = [];
	for (const range of state.selection.ranges) {
		const edit = enterAt(state, range, table);
		if (!edit) return null;
		edits.push(edit);
	}
	return { ...replaceTexts(state, edits, { userEvent: 'input', continues: false }), annotations: isolateHistory.of('full') };
}

function enterAt(state: EditorState, range: SelectionRange, table: TextTable): Edit | null {
	const line = state.doc.lineAt(range.from);
	if (range.to > line.to || findFormula(state, range.from) || isInCode(state, range.from)) return null;
	const before = state.sliceDoc(paragraphStart(state, line.number), range.from);
	const caption = table.captionAt(before);
	if (!caption) return null;

	const tail = state.sliceDoc(range.to, line.to);
	const from = range.from - trailingSpaces(state.sliceDoc(line.from, range.from));
	const to = range.to + (tail.length - tail.trimStart().length);
	if (caption.kind === 'break') return replaceBy(state, from, to, LINE_BREAK);
	const label = nextLabel(caption.content);
	return label === null ? null : replaceBy(state, from, to, `\n${nextLineStart(line.text)}${label} `);
}

/** Puts the cursor behind the new text. */
function replaceBy(state: EditorState, from: number, to: number, insert: string): Edit {
	const text = state.sliceDoc(from, to);
	const rendered = plain(insert);
	// The line end can never be part of a name, so the run only serves Backspace.
	return { from, to, text, rendered, run: { ...rendered, kind: 'text', typed: `${text}\n`, from } };
}

/** Where the paragraph of a line starts: after the last blank line above it. */
function paragraphStart(state: EditorState, lineNumber: number): number {
	let first = lineNumber;
	while (first > 1 && lineNumber - first < MAX_PARAGRAPH_LINES && !BLANK_LINE.test(state.doc.line(first - 1).text)) first--;
	return state.doc.line(first).from;
}

function trailingSpaces(text: string): number {
	return text.length - text.trimEnd().length;
}
