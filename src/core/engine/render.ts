/** Writes out the pieces of a run: names become commands, and spaces go where they are needed. */
import type { NameTable } from '../snippets/table';
import type { Piece } from './cut';
import { needsSpace, type Cells } from './space';

export interface Surroundings {
	/** The line up to the run, without the space right before it. */
	before: string;
	/** The space right before the run, if there is one. */
	space: '' | ' ';
	/** What follows the cursor. */
	after: string;
	cells: Cells;
}

export interface Rendered {
	/** Replaces the space before the run, and the run. */
	text: string;
	/** Where the cursor goes. A space may follow it, to keep `\alpha` apart from the next letter. */
	cursor: number;
	/** Index of the last piece that turned into something else, or -1. */
	lastConverted: number;
}

/** @param literal The first `literal` letters were already in the note. No spaces go between them. */
export function render(pieces: Piece[], table: NameTable, around: Surroundings, literal = 0): Rendered {
	let text = '';
	let typed = 0;
	let lastConverted = -1;
	pieces.forEach((piece, index) => {
		typed += piece.typed.length;
		const result = piece.kind === 'name' ? table.resultOf(piece.typed) : null;
		const output = result ?? piece.typed;
		if (result !== null) lastConverted = index;

		const left = index === 0 ? around.before + around.space : around.before + text;
		if (typed > literal && needsSpace(left, output, around.cells)) {
			text += ' ';
		} else if (index === 0 && result === null) {
			// Only a name that turns into something takes away the space before it.
			text = around.space;
		}
		text += output;
	});
	if (pieces.length === 0) text = around.space;

	const cursor = text.length;
	if (/\\[A-Za-z]+$/.test(text) && /^[A-Za-z]/.test(around.after)) text += ' ';
	return { text, cursor, lastConverted };
}

/** Turns a name back into the letters that were typed. */
export function asTyped(piece: Piece): Piece {
	return piece.kind === 'name' ? { typed: piece.typed, kind: 'letter' } : piece;
}
