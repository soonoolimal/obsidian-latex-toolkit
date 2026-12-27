/** Writes out the pieces of a run: names become commands, and spaces go where they are needed. */
import type { NameTable } from '../snippets/table';
import type { Piece } from './cut';
import { needsSpace, type Cells } from './space';
import { fillTemplate, shiftStops, textBeforeContent, type Stop, type TemplatePart } from './template';

export interface Surroundings {
	/** The line up to the run, without the space right before it. */
	before: string;
	/** The space right before the run, if there is one. */
	space: '' | ' ';
	/** What follows the cursor. */
	after: string;
	cells: Cells;
	/** The first `literal` letters were already in the note. No spaces go between them. */
	literal: number;
}

export interface Rendered {
	/** Replaces the space before the run, and the run. */
	text: string;
	/** Where the cursor goes. Something may follow it, such as the rest of a template. */
	cursor: number;
	/** Differs from `cursor` when the placeholder of a hole is selected. */
	anchor: number;
	/** Holes of the templates in the run, in the order that Tab visits them. */
	stops: Stop[];
}

/** A template whose hole 0 is being written. */
interface OpenTemplate {
	parts: TemplatePart[];
	/** Where the template starts, and where its hole 0 starts. */
	start: number;
	contentStart: number;
}

export function render(pieces: Piece[], table: NameTable, around: Surroundings): Rendered {
	let text = '';
	let typed = 0;
	const open: OpenTemplate[] = [];
	pieces.forEach((piece, index) => {
		const output = piece.kind === 'name' ? table.outputOf(piece.typed) : null;
		const result = output === null ? piece.typed : output.kind === 'text' ? output.text : textBeforeContent(output.parts);

		typed += piece.typed.length;
		const left = around.before + (index === 0 ? around.space : text);
		if (typed > around.literal && needsSpace(left, result, open.length > 0 ? null : around.cells)) {
			text += ' ';
		} else if (index === 0 && result.startsWith(piece.typed)) {
			// Only a name that turns into something else takes away the space before it.
			text = around.space;
		}
		const start = text.length;
		text += result;
		if (output?.kind === 'template') open.push({ parts: output.parts, start, contentStart: text.length });
	});
	if (pieces.length === 0) text = around.space;

	// Everything typed after a template went into its hole 0. Close the templates from the inside out.
	const anchor = text.length;
	let cursor = anchor;
	const stops: Stop[] = [];
	for (const { parts, start, contentStart } of open.reverse()) {
		const content = text.slice(contentStart);
		const filled = fillTemplate(parts, content === '' ? null : content);
		if (content === '') cursor = start + (filled.stops[0]?.ranges[0]?.to ?? 0);
		stops.push(...shiftStops(filled.stops, start));
		text = text.slice(0, start) + filled.text;
	}
	if (/\\[A-Za-z]+$/.test(text) && /^[A-Za-z]/.test(around.after)) text += ' ';
	return { text, cursor, anchor, stops };
}

/** Turns a name back into the letters that were typed. */
export function asTyped(piece: Piece): Piece {
	return piece.kind === 'name' ? { typed: piece.typed, kind: 'letter' } : piece;
}
