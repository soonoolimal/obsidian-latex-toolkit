/** Tab and Shift+Enter in environments: cells, rows, and the way out (docs/features.md 4). */
import { EditorSelection, type EditorState, type TransactionSpec } from '@codemirror/state';
import { isCases } from '../core/engine/annotation';
import { type Cells, cellsOf, needsSpace } from '../core/engine/space';
import { type Bracket, closingAfter, openBrackets } from '../core/tex/brackets';
import { dropQuoteMarks, quotePrefixLength } from '../core/tex/lines';
import { environmentEnd, type TexContext } from '../core/tex/scan';
import { type Formula, getCursorContext, startOfNextLine } from './context';
import { getSession } from './session';

/** A position in an environment. Positions are those in the note. */
interface Place {
	pos: number;
	formula: Formula;
	tex: TexContext;
	environment: string;
	cells: Cells;
	/** The current row up to the position, without the `> ` marks of a callout. */
	row: string;
	/** Where the row starts, after the `\\` before it. */
	rowStart: number;
	/** The current line up to the position, without the marks. */
	line: string;
	/** What follows in the environment, with the marks. */
	after: string;
	/** The `\begin` and `\end` around the position. */
	start: number;
	end: { from: number; to: number };
}

/** The matrix around the cursor, where Tab goes to the next cell and not to a hole outside. */
export function matrixAround(state: EditorState): { from: number; to: number } | null {
	const place = placeAtCursor(state);
	return place?.cells === 'matrix' ? { from: place.start, to: place.end.from } : null;
}

/** Tab in a matrix: out of the bracket around the cursor, or on to the next cell. */
export function goToNextCell(state: EditorState): TransactionSpec | null {
	const place = placeAtCursor(state);
	if (place?.cells !== 'matrix') return null;
	const depth = openBrackets(place.row).length;
	const length = depth > 0 ? closingAfter(place.row, place.after, (open) => open.length < depth) : null;
	if (length !== null) return moveTo(place.pos + length);
	if (place.tex.mode !== 'math' || place.tex.braceDepth > 0) return null;
	const gap = needsSpace(place.line, '&', 'matrix') ? ' ' : '';
	// The space in front of `&` and `\\` belongs to them.
	return replaceSpaces(place, `${gap}& `, /^[ \t]*(?:&|\\\\)/.test(place.after));
}

/** Tab at the end of any other environment. */
export function leaveEnvironment(state: EditorState): TransactionSpec | null {
	const place = placeAtCursor(state);
	return place && place.cells !== 'matrix' && isBlank(place) ? moveTo(place.end.to) : null;
}

/**
 * Shift+Enter: ends the row with `\\`, or leaves a matrix from an empty row.
 *
 * @param casesComma Whether a comma goes after the condition in `cases`.
 */
export function startNewRow(state: EditorState, casesComma: boolean): TransactionSpec | null {
	const cursor = placeAtCursor(state);
	if (!cursor || cursor.tex.mode === 'name') return null;
	const isInline = cursor.formula.kind === 'inline';
	const hasMark = cursor.line.trimEnd().endsWith('\\\\');
	if (cursor.cells === 'matrix' && cursor.row.trim() === '' && isBlank(cursor) && (isInline || !hasMark)) {
		return leaveFromEmptyRow(state, cursor);
	}

	const place = outOfBraces(state, cursor);
	if (!place) return null;
	const lineBreak = isInline ? ' ' : `\n${startOfNextLine(state, place.pos, place.formula)}`;
	if (hasMark) return replaceSpaces(place, lineBreak);
	const mark = /^[ \t]*\\\\\*?(?:[ \t]*\[[^\]\n]*\])?/.exec(place.after);
	if (mark) return insert(place.pos + mark[0].length, lineBreak);

	const comma = casesComma && needsComma(place) ? ',' : '';
	const gap = needsSpace(place.line, '\\\\', place.cells) ? ' ' : '';
	return replaceSpaces(place, `${comma}${gap}\\\\${lineBreak}`);
}

function placeAtCursor(state: EditorState): Place | null {
	const { main, ranges } = state.selection;
	// What Tab selected stays, as if the cursor were behind it.
	const isCursor = main.empty || getSession(state).isAtHole;
	return ranges.length === 1 && isCursor ? placeAt(state, main.to) : null;
}

function placeAt(state: EditorState, pos: number): Place | null {
	const { formula, tex } = getCursorContext(state, pos);
	const environment = tex?.environments[tex.environments.length - 1];
	if (!formula || !tex || environment === undefined) return null;
	const end = environmentEnd(state.sliceDoc(pos, formula.to), 0);
	if (!end) return null;

	const line = state.doc.lineAt(pos);
	const lineStart = Math.max(formula.from, line.from + quotePrefixLength(line.text, formula.quoteDepth));
	const rowStart = formula.from + tex.rowStart;
	return {
		pos,
		formula,
		tex,
		environment,
		cells: cellsOf(environment),
		row: dropQuoteMarks(state.sliceDoc(rowStart, pos), formula.quoteDepth),
		rowStart,
		line: state.sliceDoc(Math.min(pos, lineStart), pos),
		after: state.sliceDoc(pos, pos + end.from),
		start: formula.from + tex.environmentStart,
		end: { from: pos + end.from, to: pos + end.to },
	};
}

/** Whether nothing follows in the environment. */
function isBlank({ after, formula }: Place): boolean {
	return dropQuoteMarks(after, formula.quoteDepth).trim() === '';
}

/** `\\` inside `{}` or `\left...\right` breaks the formula, so it goes behind them. */
function outOfBraces(state: EditorState, place: Place): Place | null {
	const isOut = (open: Bracket[]): boolean => !open.includes('brace') && !open.includes('left');
	if (isOut(openBrackets(place.row))) return place;
	// More arguments or scripts may follow, as in `\frac{a}{b}` and `x_{i}^{2}`.
	const length = closingAfter(place.row, place.after, (open, next) => isOut(open) && !/^[{_^]$/.test(next));
	return length === null ? null : placeAt(state, place.pos + length);
}

/** Takes the empty row away together with the `\\` before it. */
function leaveFromEmptyRow(state: EditorState, { pos, formula, rowStart, after, end }: Place): TransactionSpec {
	const before = state.sliceDoc(formula.from, rowStart);
	const mark = /[ \t]*\\\\\*?(?:\s*\[[^\]]*\])?$/.exec(before);
	if (!mark) return moveTo(end.to);
	const from = formula.from + mark.index;
	const to = pos + (/^[ \t]*/.exec(after)?.[0].length ?? 0);
	return { ...moveTo(end.to - (to - from)), changes: { from, to }, userEvent: 'input' };
}

/** Whether the condition in a row of `cases` has no comma yet (docs/features.md 5.1). */
function needsComma({ environment, tex, row, after }: Place): boolean {
	// It stands behind `&`, or alone in the row, as in `\text{otherwise}`.
	const hasCondition = tex.cellsBefore > 0 || /^\s*\\text\s*\{/.test(row);
	if (!isCases(environment) || !hasCondition || !/^[ \t]*(?:\n|$)/.test(after)) return false;
	return !/(?:[,;.]\s*\}*|&)\s*$/.test(row);
}

/** Puts text at the position in place of the spaces around it. The indentation of a line stays. */
function replaceSpaces({ pos, line, after }: Place, text: string, keepsNext = false): TransactionSpec {
	const left = line.trim() === '' ? 0 : line.length - line.trimEnd().length;
	const right = keepsNext ? 0 : (/^[ \t]*/.exec(after)?.[0].length ?? 0);
	return insert(pos - left, text, pos + right);
}

function insert(from: number, text: string, to = from): TransactionSpec {
	return { ...moveTo(from + text.length), changes: { from, to, insert: text }, userEvent: 'input' };
}

function moveTo(pos: number): TransactionSpec {
	return { selection: EditorSelection.cursor(pos), userEvent: 'select', scrollIntoView: true };
}
