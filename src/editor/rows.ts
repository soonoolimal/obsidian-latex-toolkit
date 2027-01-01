/** Tab and Shift+Enter in environments: cells, rows, and the way out (docs/features.md 4). */
import { EditorSelection, type EditorState, type TransactionSpec } from '@codemirror/state';
import { isCases } from '../core/engine/annotation';
import { type Cells, cellsOf, needsSpace } from '../core/engine/space';
import { type Bracket, closingAfter, openBrackets } from '../core/tex/brackets';
import { environmentEnd, type TexContext } from '../core/tex/scan';
import { dropSpaces, endsFormula, rowBreakAtEnd, rowBreakAtStart, spacesAtEnd } from '../core/tex/tokens';
import { dropQuoteMarks, quotePrefixLength } from '../core/text/lines';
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
	/** The current line up to the position, without the marks. */
	line: string;
	/** What follows in the environment, with the marks. */
	after: string;
	/** The `\begin` and `\end` around the position. */
	start: number;
	end: { from: number; to: number };
}

/** What an argument or a script starts with. */
const ATTACHED = /^[{_^]/;

/** The matrix around the cursor, where Tab goes to the next cell and not to a hole outside. */
export function matrixAround(state: EditorState): { from: number; to: number } | null {
	const place = placeAtCursor(state);
	return place?.cells === 'matrix' ? { from: place.start, to: place.end.from } : null;
}

/**
 * Tab in a matrix: out of the bracket around the cursor, behind what belongs to the symbol before
 * the cursor, or on to the next cell.
 */
export function goToNextCell(state: EditorState): TransactionSpec | null {
	const place = placeAtCursor(state);
	if (place?.cells !== 'matrix') return null;
	const depth = openBrackets(place.row).length;
	const isBound = isBeforeAttached(place);
	const pass = (isDone: (open: Bracket[], next: string) => boolean): number | null =>
		closingAfter(place.row, place.after, isDone);
	const length =
		(depth > 0 ? pass((open) => open.length < depth) : null) ??
		(isBound ? pass((open, next) => open.length <= depth && !ATTACHED.test(next)) : null);
	if (length !== null) return moveTo(place.pos + length);
	if (isBound || place.tex.mode !== 'math' || place.tex.braceDepth > 0) return null;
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
 * Shift+Enter: ends the row with `\\`.
 *
 * @param casesComma Whether a row of `cases` gets a comma.
 */
export function startNewRow(state: EditorState, casesComma: boolean): TransactionSpec | null {
	const cursor = placeAtCursor(state);
	if (!cursor || cursor.tex.mode === 'name') return null;
	const place = rowEndFrom(state, cursor);
	if (!place) return null;
	const hasMark = rowBreakAtEnd(dropSpaces(cursor.line)) >= 0;
	const lineBreak = cursor.formula.kind === 'inline' ? ' ' : `\n${startOfNextLine(state, place.pos, place.formula)}`;
	if (hasMark) return replaceSpaces(place, lineBreak);
	// The `\\` of this row may come behind the cursor.
	const spaces = spacesAtStart(place.after);
	const mark = rowBreakAtStart(place.after.slice(spaces));
	if (mark > 0) {
		const from = place.pos + spaces + mark;
		// What follows on the line is the next row, and the line break stands for the spaces in front of it.
		return insert(from, lineBreak, from + spacesAtStart(place.after.slice(spaces + mark)));
	}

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
	return {
		pos,
		formula,
		tex,
		environment,
		cells: cellsOf(environment),
		row: dropQuoteMarks(state.sliceDoc(formula.from + tex.rowStart, pos), formula.quoteDepth),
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

/**
 * Whether the position is between a symbol and its argument or script, as in `\frac{a}|{b}`
 * and `x|_{i}`. A `&` or `\\` there breaks the formula.
 */
function isBeforeAttached({ tex, line, after }: Place): boolean {
	return tex.mode === 'math' && ATTACHED.test(after) && !/\s$/.test(line) && endsFormula(line);
}

/**
 * The next place where a row can end: `\\` inside `{}` or `\left...\right` breaks the formula,
 * so it goes behind them, and behind the arguments and scripts that follow.
 */
function rowEndFrom(state: EditorState, place: Place): Place | null {
	const isOut = (open: Bracket[]): boolean => !open.includes('brace') && !open.includes('left');
	if (isOut(openBrackets(place.row)) && !isBeforeAttached(place)) return place;
	const length = closingAfter(place.row, place.after, (open, next) => isOut(open) && !ATTACHED.test(next));
	return length === null ? null : placeAt(state, place.pos + length);
}

/** Whether a row of `cases` still needs its comma (docs/features.md 5.1). */
function needsComma({ environment, row }: Place): boolean {
	return isCases(environment) && !/(?:^|[,;.&])[\s}]*$/.test(row);
}

/** Puts text at the position in place of the spaces around it. The indentation of a line stays. */
function replaceSpaces({ pos, line, after }: Place, text: string, keepsNext = false): TransactionSpec {
	const left = line.trim() === '' ? 0 : spacesAtEnd(line);
	const right = keepsNext ? 0 : spacesAtStart(after);
	return insert(pos - left, text, pos + right);
}

function insert(from: number, text: string, to = from): TransactionSpec {
	return { ...moveTo(from + text.length), changes: { from, to, insert: text }, userEvent: 'input' };
}

function moveTo(pos: number): TransactionSpec {
	return { selection: EditorSelection.cursor(pos), userEvent: 'select', scrollIntoView: true };
}

function spacesAtStart(text: string): number {
	return /^[ \t]*/.exec(text)?.[0].length ?? 0;
}
