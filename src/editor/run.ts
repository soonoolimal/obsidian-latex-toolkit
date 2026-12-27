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
import { cellsOf, type Cells } from '../core/engine/space';
import type { NameTable, NameTables } from '../core/snippets/table';
import { operatorClass } from '../core/tex/classes';
import { quotePrefixLength, scanTex } from '../core/tex/scan';
import { takesBracket, tokenize } from '../core/tex/tokens';
import { getCursorContext } from './context';
import { type Edit, replaceTexts } from './edit';
import { getSession, insertAt, type Run } from './session';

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
		edits.push(typeAt(state, range, runs[index] ?? null, ranges[index - 1]?.to ?? 0, char, tables));
	}
	if (edits.every((edit) => edit === null)) return null;
	const joins = edits.every((edit) => edit?.joins);
	return replaceTexts(
		state,
		edits.map((edit, index) => edit ?? insertPlainly(ranges[index] ?? main, char)),
		{ userEvent: joins ? JOIN : 'input.type', continues: runs.length > 0 },
	);
}

/** Backspace right after typing takes back the last typed letter: `\alpha` becomes `alph`. */
export function eraseCharacter(state: EditorState, tables: NameTables): TransactionSpec | null {
	return rewriteRuns(state, tables, 'delete.backward', (run, place) => {
		const shorter = { ...run, typed: run.typed.slice(0, -1), growing: false };
		return {
			pieces: cut(shorter.typed, place.table, run.literal),
			next: shorter.typed.length > run.literal ? shorter : null,
		};
	});
}

/**
 * Undo right after a conversion gives back the letters: `\xi` becomes `xi`.
 * The run ends with it, so the letters stay as they are when typing goes on.
 */
export function revertConversion(state: EditorState, tables: NameTables): TransactionSpec | null {
	return rewriteRuns(state, tables, JOIN, (run, { table }) => {
		const pieces = cut(run.typed, table, run.literal);
		const last = lastConversion(pieces, table);
		const isLast = last >= 0 && last === pieces.length - 1;
		if (!run.growing || !(isLast || isUnsettled(run, table))) return null;
		return { pieces: pieces.map((piece, index) => (index < last ? piece : asTyped(piece))), next: null };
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
}

function typeAt(
	state: EditorState,
	range: SelectionRange,
	current: Run | null,
	limit: number,
	char: string,
	tables: NameTables,
): TypedEdit | null {
	if (current?.closed) return null;
	// A space ends a run. Only a name that ends with a space may still match.
	const known = char === ' ' || current?.typed.endsWith(' ') ? null : current;
	// The editor may put brackets around a selection.
	if (!known && !range.empty && /[([{]/.test(char)) return null;

	const place = getPlace(state, known ? known.from : range.from, limit, tables);
	if (!place) return null;
	const run = known ?? startRun(place, range.from, char);
	if (!run) return null;
	const before = known ? place : placeBefore(place, run.text.length);

	const typed = run.typed + char;
	const end = Math.max(range.to, run.from + run.text.length);
	const rendered = renderRun(cut(typed, before.table, run.literal), run, before, state, end);
	const isPlain = run.anchor === run.cursor && rendered.text === insertAt(run.text, run.cursor, char);
	// Signs may mean more to the editor, such as closing a pair.
	if (isPlain && !/[A-Za-z0-9\\]/.test(char)) return null;

	return {
		from: run.from,
		to: end,
		text: run.text,
		rendered,
		run: finishRun({ ...run, typed, growing: true }, rendered, before),
		joins: known !== null && known.growing && isUnsettled(known, before.table),
	};
}

function insertPlainly({ from, to }: SelectionRange, char: string): Edit {
	return { from, to, text: '', rendered: { text: char, anchor: 1, cursor: 1, stops: [] }, run: null };
}

/** Writes the current runs out again. `null` from `change` leaves the key to the editor. */
function rewriteRuns(
	state: EditorState,
	tables: NameTables,
	userEvent: string,
	change: (run: Run, place: Place) => { pieces: Piece[]; next: Run | null } | null,
): TransactionSpec | null {
	const { runs } = getSession(state);
	const edits: Edit[] = [];
	for (const run of runs) {
		const place = getPlace(state, run.from, 0, tables);
		const changed = place && change(run, place);
		if (!changed) return null;
		const end = run.from + run.text.length;
		const rendered = renderRun(changed.pieces, run, place, state, end);
		const next = changed.next && finishRun(changed.next, rendered, place);
		edits.push({ from: run.from, to: end, text: run.text, rendered, run: next });
	}
	return edits.length > 0 ? replaceTexts(state, edits, { userEvent, continues: true }) : null;
}

/** What the engine needs to know about a position in a formula. */
interface Place {
	table: NameTable;
	/** The formula up to the position. */
	source: string;
	/** The current line up to the position, after the `> ` marks of a callout. */
	line: string;
	cells: Cells;
}

function getPlace(state: EditorState, pos: number, limit: number, tables: NameTables): Place | null {
	const { formula, tex } = getCursorContext(state, pos);
	if (!formula || tex?.mode !== 'math') return null;
	const line = state.doc.lineAt(pos);
	const lineStart = line.from + quotePrefixLength(line.text, formula.quoteDepth);
	const environment = tex.environments[tex.environments.length - 1] ?? null;
	return {
		table: tables[formula.kind],
		source: state.sliceDoc(formula.from, pos),
		line: state.sliceDoc(Math.min(pos, Math.max(lineStart, formula.from, limit)), pos),
		cells: tex.braceDepth === 0 ? cellsOf(environment) : null,
	};
}

/** The same place, but some characters earlier. */
function placeBefore(place: Place, length: number): Place {
	const { source, line } = place;
	return { ...place, source: source.slice(0, source.length - length), line: line.slice(0, line.length - length) };
}

/** A run that begins with what already stands right before the cursor. */
function startRun(place: Place, pos: number, char: string): Run | null {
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
	const space = before.endsWith(' ') && before.trim() !== '' ? ' ' : '';
	const text = space + typed;
	return {
		typed,
		literal: typed.length,
		space,
		text,
		from: pos - text.length,
		anchor: text.length,
		cursor: text.length,
		growing: false,
		closed: false,
	};
}

/** Whether the character still belongs to a command that was typed with its `\`. */
function isUnfinished(token: string, char: string, table: NameTable): boolean {
	if (token === '\\') return true;
	if (!/^\\[A-Za-z]/.test(token)) return false;
	if (!/[A-Za-z]/.test(char)) return takesBracket(token);
	return !table.commands.has(token) && operatorClass(token) === null;
}

/** @param place The place where the run starts. */
function renderRun(pieces: Piece[], run: Run, place: Place, state: EditorState, end: number): Rendered {
	return render(pieces, place.table, {
		before: place.line,
		space: run.space,
		after: state.sliceDoc(end, end + 1),
		cells: place.cells,
		literal: run.literal,
	});
}

function finishRun(run: Run, { text, anchor, cursor, stops }: Rendered, place: Place): Run {
	const source = place.source + text.slice(0, anchor);
	const closed = stops.length > 0 && scanTex(source, source.length).mode !== 'math';
	return { ...run, text, anchor, cursor, closed };
}

function lastConversion(pieces: Piece[], table: NameTable): number {
	for (let index = pieces.length - 1; index >= 0; index--) {
		const piece = pieces[index];
		if (piece?.kind === 'name' && table.outputOf(piece.typed)) return index;
	}
	return -1;
}

/**
 * Whether the last conversion may be a half-read name, such as `\xi` in `exis` or `\{\}` in `setm`.
 * What follows a template stands in its hole, unless it goes on to a longer name.
 */
function isUnsettled(run: Run, table: NameTable): boolean {
	const pieces = cut(run.typed, table, run.literal);
	const last = lastConversion(pieces, table);
	if (last < 0) return false;
	let start = 0;
	for (const [index, piece] of pieces.entries()) {
		if (index > last) break;
		if (table.isBeginning(run.typed.slice(start))) return true;
		start += piece.typed.length;
	}
	return table.outputOf(pieces[last]?.typed ?? '')?.kind === 'text' && /^[A-Za-z0-9]*$/.test(run.typed.slice(start));
}
