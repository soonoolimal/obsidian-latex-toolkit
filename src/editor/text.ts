/**
 * Names in text, outside formulas. They are not cut: the longest name that ends at the cursor
 * acts (docs/features.md 6).
 */
import { isolateHistory } from '@codemirror/commands';
import type { EditorState, SelectionRange, Transaction, TransactionSpec } from '@codemirror/state';
import { type FilledTemplate, fillTemplate, indentLines } from '../core/engine/template';
import type { TextTable } from '../core/snippets/text-table';
import { nextLineStart } from '../core/tex/lines';
import { needsPeriod, nextLabel, spanEnd } from '../core/text/spans';
import { findFormula, isInCode } from './context';
import { atFirstHole, type Edit, insertPlainly, plain, replaceTexts } from './edit';
import { getSession, runAt, type TextRun } from './session';

/**
 * Types a character that completes a name, or returns `null` to let the editor insert it.
 * The name is written out before it is replaced, so that undo gives it back.
 */
export function typeInText(
	state: EditorState,
	from: number,
	to: number,
	char: string,
	table: TextTable,
): readonly Transaction[] | null {
	const { main, ranges } = state.selection;
	if (!/^[ -~]$/.test(char) || from !== main.from || to !== main.to) return null;

	const { runs } = getSession(state);
	const matches = ranges.map((range) => {
		const run = runAt(runs, range);
		return matchAt(state, range, run?.kind === 'text' ? run : null, char, table);
	});
	if (matches.every((match) => match === null)) return null;

	const typed = state.update(
		replaceTexts(
			state,
			ranges.map((range, index) => matches[index]?.typed ?? insertPlainly(range, char)),
			{ userEvent: 'input.type', continues: true },
		),
	);
	const replaced = typed.state.update({
		...replaceTexts(
			typed.state,
			typed.state.selection.ranges.map(({ head }, index) => {
				const match = matches[index];
				return match ? replaceName(match, head) : insertPlainly({ from: head, to: head }, '');
			}),
			{ userEvent: 'input.complete', continues: false },
		),
		annotations: isolateHistory.of('full'),
	});
	return [typed, replaced];
}

/** Backspace right after a name was replaced takes back its last letter: `$‸$` becomes `m`. */
export function eraseInText(state: EditorState): TransactionSpec | null {
	const edits: Edit[] = [];
	for (const run of getSession(state).runs) {
		if (run.kind !== 'text') return null;
		const { text, from } = run;
		edits.push({ from, to: from + text.length, text, rendered: plain(run.typed.slice(0, -1)), run: null });
	}
	return edits.length > 0 ? replaceTexts(state, edits, { userEvent: 'delete.backward', continues: true }) : null;
}

const LINE_BREAK = '<br>';
/** How far up a paragraph is read to find the span that the cursor is in. */
const MAX_PARAGRAPH_LINES = 200;

/** What Enter does in the spans of `exceptions.ITEM` (docs/features.md 6). */
export interface ItemOptions {
	/** Whether the new line starts with the next label, as `(b).` after `(a).`. */
	label: boolean;
	/** Whether the item that ends and the new one get a period. */
	period: boolean;
}

/**
 * Enter in a span of `exceptions.BR` or `exceptions.ITEM`, such as a caption: writes `<br>`, or
 * starts the next item. Backspace right after gives back what was there.
 */
export function enterInSpan(state: EditorState, table: TextTable, items: ItemOptions): TransactionSpec | null {
	const edits: Edit[] = [];
	for (const range of state.selection.ranges) {
		const edit = enterAt(state, range, table, items);
		if (!edit) return null;
		edits.push(edit);
	}
	return { ...replaceTexts(state, edits, { userEvent: 'input', continues: false }), annotations: isolateHistory.of('full') };
}

function enterAt(state: EditorState, range: SelectionRange, table: TextTable, items: ItemOptions): Edit | null {
	const line = state.doc.lineAt(range.from);
	if (range.to > line.to || findFormula(state, range.from) || isInCode(state, range.from)) return null;
	const before = state.sliceDoc(paragraphStart(state, line.number), range.from);
	const span = table.spanAt(before);
	if (!span) return null;

	const tail = state.sliceDoc(range.to, line.to);
	const from = range.from - trailingSpaces(state.sliceDoc(line.from, range.from));
	const to = range.to + (tail.length - tail.trimStart().length);
	if (span.kind === 'break') return replaceBy(state, from, to, LINE_BREAK, '');

	const item = before.slice(span.start);
	const label = items.label ? nextLabel(item) : null;
	if (label === null && !items.period) return null;
	// The period of the new item waits behind the cursor, so that every item ends in one.
	const rest = state.sliceDoc(to, range.to + spanEnd(tail)).trimEnd();
	const hasNewPeriod = items.period && needsPeriod(rest);
	const period = items.period && item.trim() !== '' && needsPeriod(item) ? '.' : '';
	const start = `${period}\n${nextLineStart(line.text)}${label === null ? '' : `${label} `}`;
	return hasNewPeriod ? replaceBy(state, from, to + rest.length, start, `${rest}.`) : replaceBy(state, from, to, start, '');
}

/** Puts the cursor between the two texts. */
function replaceBy(state: EditorState, from: number, to: number, before: string, after: string): Edit {
	const text = state.sliceDoc(from, to);
	const rendered = { ...plain(before + after), anchor: before.length, cursor: before.length };
	// The line end can never be part of a name, so the run only serves Backspace.
	return { from, to, text, rendered, run: { ...rendered, kind: 'text', typed: `${text}\n`, from } };
}

/** Where the paragraph of a line starts: after the last empty line above it. */
function paragraphStart(state: EditorState, lineNumber: number): number {
	let first = lineNumber;
	while (first > 1 && lineNumber - first < MAX_PARAGRAPH_LINES && !/^[\s>]*$/.test(state.doc.line(first - 1).text)) first--;
	return state.doc.line(first).from;
}

function trailingSpaces(text: string): number {
	return text.length - text.trimEnd().length;
}

interface Match {
	name: string;
	/** Writes the whole name. */
	typed: Edit;
	/** What stands for the name. */
	filled: FilledTemplate;
}

/** @param last The name that was replaced just now. It may go on to a longer one. */
function matchAt(
	state: EditorState,
	range: SelectionRange,
	last: TextRun | null,
	char: string,
	table: TextTable,
): Match | null {
	const line = state.doc.lineAt(range.from);
	const end = last ? last.from + last.text.length : range.to;
	const before = state.sliceDoc(line.from, last?.from ?? range.from) + (last?.typed ?? '');
	const after = state.sliceDoc(end, state.doc.lineAt(end).to);

	const found = table.find(before + char, after);
	if (!found || (last && found.name.length <= last.typed.length)) return null;
	if (findFormula(state, range.from) || isInCode(state, range.from)) return null;

	const start = before.length + char.length - found.name.length;
	const parts = indentLines(found.parts, nextLineStart(before.slice(0, start)));
	const from = line.from + start;
	return {
		name: found.name,
		typed: { from, to: end, text: state.sliceDoc(from, end), rendered: plain(found.name), run: null },
		filled: leaveParentheses(fillTemplate(parts), after),
	};
}

function replaceName({ name, filled }: Match, end: number): Edit {
	const rendered = atFirstHole(filled);
	const from = end - name.length;
	return { from, to: end, text: name, rendered, run: { ...rendered, kind: 'text', typed: name, from } };
}

/** After a reference in parentheses, Tab also leaves the parentheses: `($\ref{eq:1}$)‸`. */
function leaveParentheses(filled: FilledTemplate, after: string): FilledTemplate {
	const last = filled.stops[filled.stops.length - 1];
	if (!last || !filled.text.includes('\\ref{') || !after.startsWith(')')) return filled;
	const ranges = last.ranges.map(({ from, to }) => ({ from: from + 1, to: to + 1 }));
	return { ...filled, stops: [...filled.stops.slice(0, -1), { ...last, ranges }] };
}
