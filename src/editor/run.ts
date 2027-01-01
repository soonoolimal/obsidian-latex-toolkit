/**
 * Keeps the note equal to the result of the letters typed without a space.
 *
 * The letters are cut and written out again after each key (docs/plugin-design.md 2.1), so
 * `e\xi st` turns into `\exists` without any rule that repairs it.
 *
 * Everything here works on the editor state only. `input.ts` connects it to the keys.
 */
import type { EditorState, SelectionRange, TransactionSpec } from '@codemirror/state';
import { cut, type Piece } from '../core/engine/cut';
import { asTyped, render, type Rendered } from '../core/engine/render';
import { symbolBefore } from '../core/engine/symbol';
import type { NameTable, NameTables } from '../core/snippets/table';
import { operatorClass } from '../core/tex/classes';
import { rowAbove } from '../core/tex/rows';
import { scanTex } from '../core/tex/scan';
import { dropSpace, takesBracket, tokenize } from '../core/tex/tokens';
import { dropQuoteMarks, quotePrefixLength } from '../core/text/lines';
import { beforeResizing, enlargeAround } from './brackets/resize';
import { getCursorContext, startOfNextLine } from './context';
import { type Around, type Edit, insertPlainly, replaceTexts } from './edit';
import { getSession, insertAt, type Place, type Run, runAt } from './session';

/**
 * The change that a typed character makes, or `null` to let the editor insert it.
 * `from` and `to` are those of the main selection, which the character replaces.
 */
export function typeCharacter(
	state: EditorState,
	from: number,
	to: number,
	char: string,
	tables: NameTables,
): TransactionSpec | null {
	const { main, ranges } = state.selection;
	if (!/^[ -~]$/.test(char) || from !== main.from || to !== main.to) return null;

	const { runs } = getSession(state);
	const edits: (TypedEdit | null)[] = [];
	for (const [index, range] of ranges.entries()) {
		const current = runAt(runs, range);
		const known = current?.kind === 'formula' ? current : null;
		edits.push(typeAt(state, range, known, ranges[index - 1]?.to ?? 0, char, tables));
	}
	if (edits.every((edit) => edit === null)) return null;
	const joins = edits.every((edit) => edit?.joins);
	const resized = enlargeAround(
		state,
		edits.map((edit, index) => edit ?? insertPlainly(ranges[index] ?? main, char)),
	);
	const around = [...resized.around, ...marksOf(edits)];
	// A sign may mean more to the editor, such as closing a pair. The editor types it where that comes to the same.
	const isLeft = (edit: TypedEdit | null, index: number): boolean =>
		edit === null || (edit.plain !== null && resized.edits[index]?.rendered.text === edit.plain);
	if (around.length === 0 && edits.every(isLeft)) return null;
	return replaceTexts(state, resized.edits, {
		userEvent: joins ? JOIN : 'input.type',
		continues: runs.some((run) => run.kind === 'formula' && !run.closed),
		around,
	});
}

/** Backspace right after typing takes back the last typed letter: `\alpha` becomes `alph`. */
export function eraseCharacter(state: EditorState): TransactionSpec | null {
	return rewriteRuns(state, 'delete.backward', (run) => {
		const shorter = { ...run, typed: run.typed.slice(0, -1), growing: false };
		return {
			pieces: cutRun(shorter),
			next: shorter.typed.length > run.literal ? shorter : null,
		};
	});
}

/**
 * Undo right after a conversion gives back the letters: `\xi` becomes `xi`.
 * The run ends with it, so the letters stay as they are when typing goes on.
 */
export function revertConversion(state: EditorState): TransactionSpec | null {
	return rewriteRuns(state, JOIN, (run) => {
		const pieces = cutRun(run);
		const last = lastConversion(run, pieces);
		if (!run.growing || !last || !(last.isAtEnd || isUnsettled(run))) return null;
		return { pieces: pieces.map((piece, index) => (index < last.index ? piece : asTyped(piece))), next: null };
	});
}

/**
 * Tells the undo history to join this change to the previous one, however long ago that was.
 * It is made for input methods, which also replace what is being typed. Without it, undo would
 * stop at `e\xi st` on the way back from `\exists`.
 */
const JOIN = 'input.type.compose';

interface TypedEdit extends Edit {
	joins: boolean;
	/** The `&` that the row above gets or loses with this edit. */
	mark: Around | null;
	/** For a sign that changes nothing in the run: what stands there once the sign is typed. */
	plain: string | null;
}

/** Two cursors may hang on the same row. */
function marksOf(edits: readonly ({ mark: Around | null } | null)[]): Around[] {
	const marks = new Map<number, Around>();
	for (const edit of edits) if (edit?.mark) marks.set(edit.mark.from, edit.mark);
	return [...marks.values()];
}

/**
 * A row that hangs on the row above starts at the column, as `&\qquad\text{where }` does. The
 * row above has to start there as well, so it gets an `&` in front when it has none
 * (docs/features.md 5.3). The `&` goes away again when the run no longer needs it.
 */
function markRowAbove(state: EditorState, run: Run, hangs: boolean): { mark: Around | null; marksRowAbove: boolean } {
	const unchanged = { mark: null, marksRowAbove: hangs && run.marksRowAbove };
	if (!hangs && !run.marksRowAbove) return unchanged;
	const { formula } = getCursorContext(state, run.from);
	if (!formula) return unchanged;
	const source = state.sliceDoc(formula.from, run.from);
	const above = rowAbove(source, formula.quoteDepth);
	if (!above) return unchanged;
	const from = formula.from + above.start;
	if (hangs && above.cells === 0) return { mark: { from, to: from, insert: '&', was: null }, marksRowAbove: true };
	if (!hangs && above.cells === 1 && source[above.start] === '&') {
		return { mark: { from, to: from + 1, insert: '', was: null }, marksRowAbove: false };
	}
	return unchanged;
}

function typeAt(
	state: EditorState,
	range: SelectionRange,
	current: Run | null,
	limit: number,
	char: string,
	tables: NameTables,
): TypedEdit | null {
	// A space ends a run, and so does a place where names stay as typed. Only a name that ends with
	// a space, or a sign that needs a backslash, may still be read.
	const known = current?.closed || char === ' ' || current?.typed.endsWith(' ') ? null : current;
	// The editor may put brackets around a selection.
	if (!known && !range.empty && /[([{]/.test(char)) return null;

	const run = known ?? startRun(getPlace(state, range, limit, char, tables), range.from, char);
	if (!run) return null;

	const next = { ...run, typed: run.typed + char, growing: true };
	const end = Math.max(range.to, run.from + run.text.length);
	const rendered = renderRun(cutRun(next), run, state.sliceDoc(end, end + 1));
	const { text, cursor } = beforeResizing(run, getSession(state).resized);
	const isPlain = run.anchor === run.cursor && rendered.text === insertAt(text, cursor, char);
	// A `'` is a prime here, not half a pair.
	const isSign = isPlain && !/[A-Za-z0-9\\']/.test(char);

	const { mark, marksRowAbove } = markRowAbove(state, run, rendered.hangsOnRowAbove);
	return {
		from: run.from,
		to: end,
		text: run.text,
		...finishRun({ ...next, marksRowAbove }, rendered),
		joins: known !== null && known.growing && isUnsettled(known),
		mark,
		plain: isSign ? insertAt(run.text, run.cursor, char) : null,
	};
}

/** Writes the current runs out again. `null` from `change` leaves the key to the editor. */
function rewriteRuns(
	state: EditorState,
	userEvent: string,
	change: (run: Run) => { pieces: Piece[]; next: Run | null } | null,
): TransactionSpec | null {
	const { runs } = getSession(state);
	const edits: (Edit & { mark: Around | null })[] = [];
	for (const run of runs) {
		if (run.kind !== 'formula') return null;
		const changed = change(run);
		if (!changed) return null;
		const end = run.from + run.text.length;
		const rendered = renderRun(changed.pieces, run, state.sliceDoc(end, end + 1));
		const { mark, marksRowAbove } = markRowAbove(state, run, rendered.hangsOnRowAbove);
		const finished = finishRun({ ...(changed.next ?? run), marksRowAbove }, rendered);
		edits.push({ from: run.from, to: end, text: run.text, ...finished, run: changed.next && finished.run, mark });
	}
	if (edits.length === 0) return null;
	const resized = enlargeAround(state, edits);
	return replaceTexts(state, resized.edits, { userEvent, continues: true, around: [...resized.around, ...marksOf(edits)] });
}

/**
 * @param range What the character replaces.
 * @param char In the words of `\text{...}`, only a sign that needs a backslash is read.
 */
function getPlace(
	state: EditorState,
	{ from: pos, to }: SelectionRange,
	limit: number,
	char: string,
	tables: NameTables,
): Place | null {
	const { formula, tex } = getCursorContext(state, pos);
	if (!formula || !tex || tex.mode === 'name') return null;
	const table = tables[formula.kind];
	const inWords = tex.mode === 'text';
	if (inWords && !table.escapes.has(char)) return null;
	const line = state.doc.lineAt(pos);
	const tokens = tokenize(state.sliceDoc(Math.max(line.from, formula.from), pos));
	const last = tokens[tokens.length - 1] ?? '';
	// In the middle of a command, its name is being edited by hand.
	if (/^\\[A-Za-z]+$/.test(last) && /[A-Za-z]/.test(state.sliceDoc(to, to + 1))) return null;
	// The sign has its backslash already.
	if (inWords && last === '\\') return null;
	const formulaStart = line.from + quotePrefixLength(line.text, formula.quoteDepth);
	const row = state.sliceDoc(formula.from + tex.rowStart, pos);
	return {
		table,
		source: state.sliceDoc(formula.from, pos),
		// Words are not read, so the run begins at the sign.
		line: state.sliceDoc(inWords ? pos : Math.min(pos, Math.max(formulaStart, formula.from, limit)), pos),
		row: dropQuoteMarks(row, formula.quoteDepth),
		environment: tex.environments[tex.environments.length - 1] ?? null,
		lineStart: startOfNextLine(state, pos, formula),
	};
}

/** A run that begins with what already stands right before the cursor. */
function startRun(place: Place | null, pos: number, char: string): Run | null {
	if (!place) return null;
	if (char === ' ') {
		const name = place.table.withSpace.find((item) => item.endsWith(' ') && `${place.line} `.endsWith(item));
		return name === undefined ? null : createRun(place, pos, name.slice(0, -1));
	}
	const tokens = tokenize(place.line);
	const last = tokens[tokens.length - 1] ?? '';
	if (isUnfinished(last, char, place.table)) return createRun(place, pos, last);
	let letters = '';
	for (let index = tokens.length - 1; index >= 0 && letters.length < place.table.longest - 1; index--) {
		const token = tokens[index] ?? '';
		if (!/^[!-~]$/.test(token) || /[\\{}&]/.test(token)) break;
		letters = token + letters;
	}
	return createRun(place, pos, letters);
}

function createRun(place: Place, pos: number, typed: string): Run {
	const before = place.line.slice(0, place.line.length - typed.length);
	// Spaces at the start of a line may be the indentation of a list, which is not part of the formula.
	const formula = before.trim() === '' ? before : dropSpace(before);
	const lead = before.slice(symbolBefore(formula)?.end ?? formula.length);
	const text = lead + typed;
	return {
		kind: 'formula',
		typed,
		literal: typed.length,
		lead,
		text,
		place: {
			...place,
			source: place.source.slice(0, place.source.length - text.length),
			line: place.line.slice(0, place.line.length - text.length),
			row: place.row.slice(0, place.row.length - text.length),
		},
		from: pos - text.length,
		anchor: text.length,
		cursor: text.length,
		others: [],
		growing: false,
		closed: false,
		marksRowAbove: false,
	};
}

/** Whether the character still belongs to a command that was typed with its `\`. */
function isUnfinished(token: string, char: string, table: NameTable): boolean {
	if (token === '\\') return true;
	if (!/^\\[A-Za-z]/.test(token)) return false;
	if (!/[A-Za-z]/.test(char)) return takesBracket(token);
	return !table.commands.has(token) && operatorClass(token) === null;
}

function cutRun({ typed, place, literal }: Run): Piece[] {
	return cut(typed, place.table, literal);
}

/** @param after What follows the run. */
function renderRun(pieces: Piece[], { place, lead, literal }: Run, after: string): Rendered {
	const { table, line, row, environment, lineStart } = place;
	return render(pieces, table, { before: line, lead, after, row, environment, lineStart, literal });
}

/** Remembers what the letters of the run turned into. */
function finishRun(run: Run, rendered: Rendered): Pick<Edit, 'rendered'> & { run: Run } {
	const { text, anchor, cursor, stops } = rendered;
	const source = run.place.source + text.slice(0, anchor);
	const closed = stops.length > 0 && scanTex(source, source.length).mode !== 'math';
	// The engine writes the same into equal holes. Where it does not act, each of them needs a cursor.
	const others = closed ? (stops[0]?.ranges.slice(1) ?? []) : [];
	return { rendered: { ...rendered, others }, run: { ...run, text, anchor, cursor, others, closed } };
}

interface Conversion {
	/** Index of the first piece that it changed. */
	index: number;
	/** Whether nothing was typed after it. */
	isAtEnd: boolean;
	isTemplate: boolean;
}

function lastConversion(run: Run, pieces: Piece[]): Conversion | null {
	const { conversion } = renderRun(pieces, run, '');
	return conversion && { ...conversion, isAtEnd: conversion.end === pieces.length };
}

/**
 * Whether the last conversion may be a half-read name, such as `\xi` in `exis` or `\{\}` in `setm`.
 * What follows a template stands in its hole, unless it goes on to a longer name.
 */
function isUnsettled(run: Run): boolean {
	const pieces = cutRun(run);
	const last = lastConversion(run, pieces);
	if (!last) return false;
	let start = 0;
	for (const [index, piece] of pieces.entries()) {
		if (index > last.index) break;
		if (run.place.table.isBeginning(run.typed.slice(start))) return true;
		start += piece.typed.length;
	}
	return !last.isTemplate && /^[A-Za-z0-9]*$/.test(run.typed.slice(start));
}
