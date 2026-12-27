/**
 * Remembers what was typed without a space, and keeps the note equal to the result of it.
 *
 * The letters are cut and written out again after each key (docs/plugin-design.md 2.1), so
 * `e\xi st` turns into `\exists` without any rule that repairs it.
 *
 * Everything here works on the editor state only. `input.ts` connects it to the keys.
 */
import { type EditorState, StateEffect, StateField, type Transaction, type TransactionSpec } from '@codemirror/state';
import { cut, type Piece } from '../core/engine/cut';
import { asTyped, render, type Rendered, type Surroundings } from '../core/engine/render';
import { cellsOf, type Cells } from '../core/engine/space';
import type { NameTable, NameTables } from '../core/snippets/table';
import { operatorClass } from '../core/tex/classes';
import { quotePrefixLength } from '../core/tex/scan';
import { takesBracket, tokenize } from '../core/tex/tokens';
import { getCursorContext } from './context';

interface Run {
	/** The letters as typed. */
	typed: string;
	/** How many of them were already in the note. They have been left alone, so they stay. */
	literal: number;
	/** The space that was before the letters. A command may have taken it away. */
	space: '' | ' ';
	/** What stands in the note for the space and the letters, from this position. */
	text: string;
	from: number;
	/** Position of the cursor in `text`. */
	cursor: number;
	/** Whether the last key added a letter, and did not erase one. */
	growing: boolean;
}

const setRun = StateEffect.define<Run | null>();

/** The run being typed. Moving the cursor or changing anything else ends it. */
export const runField = StateField.define<Run | null>({
	create: () => null,
	update(run, transaction) {
		for (const effect of transaction.effects) {
			if (effect.is(setRun)) return effect.value;
		}
		if (!run) return null;
		if (transaction.docChanged) return extend(run, transaction);
		return isAtCursor(run, transaction.state) ? run : null;
	},
});

/**
 * The change that a typed character makes, or `null` to let the editor insert it.
 * `from` and `to` differ when the character replaces a selection.
 */
export function typeCharacter(
	state: EditorState,
	from: number,
	to: number,
	char: string,
	tables: NameTables,
): TransactionSpec | null {
	if (state.selection.ranges.length > 1 || !/^[ -~]$/.test(char)) return null;
	const place = getPlace(state, from, tables);
	if (!place) return null;

	const current = from === to ? currentRun(state, place) : null;
	// A name that ends with a space is complete.
	const known = current?.typed.endsWith(' ') ? null : current;
	const run = char === ' ' ? startSpacedRun(place, from) : (known ?? startRun(place, from, char));
	if (!run) return null;

	const typed = run.typed + char;
	const rendered = renderRun({ ...run, typed }, place, state, Math.max(to, run.from + run.text.length));
	const isPlain = rendered.text === insertAt(run.text, run.cursor, char);
	// Brackets and other signs may mean more to the editor, such as closing a pair.
	if (isPlain && !/[A-Za-z0-9\\]/.test(char)) return null;

	const joins = known !== null && known.growing && hasFreshConversion(known, place);
	return replaceRun(run, { ...run, typed, growing: true }, rendered, to, joins ? JOIN : 'input.type');
}

/** Backspace right after typing takes back the last typed letter: `\alpha` becomes `alph`. */
export function eraseCharacter(state: EditorState, tables: NameTables): TransactionSpec | null {
	const place = getPlace(state, state.selection.main.head, tables);
	const run = place && currentRun(state, place);
	if (!place || !run) return null;
	const shorter = { ...run, typed: run.typed.slice(0, -1), growing: false };
	const rendered = renderRun(shorter, place, state, run.from + run.text.length);
	const next = shorter.typed.length > run.literal ? shorter : null;
	return replaceRun(run, next, rendered, 0, 'delete.backward');
}

/**
 * Undo right after a conversion gives back the letters: `\xi` becomes `xi`.
 * The run ends with it, so the letters stay as they are when typing goes on.
 */
export function revertConversion(state: EditorState, tables: NameTables): TransactionSpec | null {
	const place = getPlace(state, state.selection.main.head, tables);
	const run = place && currentRun(state, place);
	if (!place || !run?.growing || !hasFreshConversion(run, place)) return null;
	const after = run.from + run.text.length;
	const last = renderRun(run, place, state, after).lastConverted;
	const pieces = cut(run.typed, place.table, run.literal).map((piece, index) => (index < last ? piece : asTyped(piece)));
	return replaceRun(run, null, renderPieces(pieces, run, place, state, after), 0, JOIN);
}

/**
 * Tells the undo history to join this change to the previous one, however long ago that was.
 * It is made for input methods, which also replace what is being typed. Without it, undo would
 * stop at `e\xi st` on the way back from `\exists`.
 */
const JOIN = 'input.type.compose';

/** What the engine needs to know about the place of the cursor in a formula. */
interface Place {
	table: NameTable;
	/** Where the current line starts, after the `> ` marks of a callout. */
	lineStart: number;
	/** The current line up to the cursor. */
	line: string;
	cells: Cells;
}

function getPlace(state: EditorState, pos: number, tables: NameTables): Place | null {
	const { formula, tex } = getCursorContext(state, pos);
	if (!formula || tex?.mode !== 'math') return null;
	const line = state.doc.lineAt(pos);
	const lineStart = Math.max(line.from + quotePrefixLength(line.text, formula.quoteDepth), formula.from);
	const environment = tex.environments[tex.environments.length - 1] ?? null;
	return {
		table: tables[formula.kind],
		lineStart,
		line: state.sliceDoc(lineStart, pos),
		cells: tex.braceDepth === 0 ? cellsOf(environment) : null,
	};
}

function currentRun(state: EditorState, place: Place): Run | null {
	const run = state.field(runField, false);
	return run && run.from >= place.lineStart && isAtCursor(run, state) ? run : null;
}

/** A run that begins with what already stands right before the cursor. */
function startRun(place: Place, pos: number, char: string): Run {
	const tokens = tokenize(place.line);
	const last = tokens[tokens.length - 1] ?? '';
	if (isUnfinished(last, char, place.table)) return createRun(place, pos, last);
	let letters = '';
	for (let index = tokens.length - 1; index >= 0 && letters.length < place.table.longest - 1; index--) {
		const token = tokens[index] ?? '';
		if (!/^[!-[\]-~]$/.test(token)) break;
		letters = token + letters;
	}
	return createRun(place, pos, letters);
}

/** Only a few names hold a space. They have to match as a whole. */
function startSpacedRun(place: Place, pos: number): Run | null {
	const name = place.table.withSpace.find((item) => item.endsWith(' ') && `${place.line} `.endsWith(item));
	return name === undefined ? null : createRun(place, pos, name.slice(0, -1));
}

function createRun(place: Place, pos: number, typed: string): Run {
	const before = place.line.slice(0, place.line.length - typed.length);
	// Spaces at the start of a line may be the indentation of a list, which is not part of the formula.
	const space = before.endsWith(' ') && before.trim() !== '' ? ' ' : '';
	const text = space + typed;
	return { typed, literal: typed.length, space, text, from: pos - text.length, cursor: text.length, growing: false };
}

/** Whether the character still belongs to a command that was typed with its `\`. */
function isUnfinished(token: string, char: string, table: NameTable): boolean {
	if (token === '\\') return true;
	if (!/^\\[A-Za-z]/.test(token)) return false;
	if (!/[A-Za-z]/.test(char)) return takesBracket(token);
	return !table.commands.has(token) && operatorClass(token) === null;
}

function renderRun(run: Run, place: Place, state: EditorState, after: number): Rendered {
	return renderPieces(cut(run.typed, place.table, run.literal), run, place, state, after);
}

function renderPieces(pieces: Piece[], run: Run, place: Place, state: EditorState, after: number): Rendered {
	const around: Surroundings = {
		before: place.line.slice(0, run.from - place.lineStart),
		space: run.space,
		after: state.sliceDoc(after, after + 1),
		cells: place.cells,
	};
	return render(pieces, place.table, around, run.literal);
}

/** Whether only letters and digits follow the last conversion. They may still change it. */
function hasFreshConversion(run: Run, place: Place): boolean {
	const pieces = cut(run.typed, place.table, run.literal);
	for (const piece of pieces.reverse()) {
		if (piece.kind === 'name' && place.table.resultOf(piece.typed) !== null) return true;
		if (!/^[A-Za-z0-9]+$/.test(piece.typed)) return false;
	}
	return false;
}

/** Replaces the text of a run. Touches only what differs. */
function replaceRun(
	run: Run,
	next: Run | null,
	rendered: Rendered,
	selectionEnd: number,
	userEvent: string,
): TransactionSpec {
	const { text, cursor } = rendered;
	const end = Math.max(selectionEnd, run.from + run.text.length);
	const selected = end - run.from - run.text.length;
	const shortest = Math.min(run.text.length, text.length);
	let head = 0;
	while (head < shortest && run.text[head] === text[head]) head++;
	let tail = 0;
	while (selected === 0 && tail < shortest - head && run.text[run.text.length - 1 - tail] === text[text.length - 1 - tail]) {
		tail++;
	}
	return {
		changes: { from: run.from + head, to: end - tail, insert: text.slice(head, text.length - tail) },
		selection: { anchor: run.from + cursor },
		effects: setRun.of(next && { ...next, text, cursor }),
		userEvent,
		scrollIntoView: true,
	};
}

/** Keeps the run when the editor itself inserted the typed character. */
function extend(run: Run, transaction: Transaction): Run | null {
	if (!transaction.isUserEvent('input.type') || transaction.isUserEvent('input.type.compose')) return null;
	const at = run.from + run.cursor;
	let char: string | null = null;
	let changes = 0;
	transaction.changes.iterChanges((from, to, _newFrom, _newTo, inserted) => {
		changes++;
		if (from === at && to === at && inserted.length === 1) char = inserted.toString();
	});
	if (changes !== 1 || char === null || !/^[!-~]$/.test(char)) return null;
	const longer = {
		...run,
		typed: run.typed + char,
		text: insertAt(run.text, run.cursor, char),
		cursor: run.cursor + 1,
		growing: true,
	};
	return isAtCursor(longer, transaction.state) ? longer : null;
}

function isAtCursor(run: Run, state: EditorState): boolean {
	const { ranges, main } = state.selection;
	return ranges.length === 1 && main.empty && main.head === run.from + run.cursor;
}

function insertAt(text: string, position: number, char: string): string {
	return text.slice(0, position) + char + text.slice(position);
}
