/** Writes out the pieces of a run: names become commands, and spaces go where they are needed. */
import type { NameTable } from '../snippets/table';
import type { Piece } from './cut';
import { attach } from './scripts';
import { needsSpace, type Cells } from './space';
import { opensScript } from './symbol';
import { fillTemplate, hasHole, shiftStops, textBeforeContent, type Stop, type TemplatePart } from './template';
import { wrap } from './wrappers';

export interface Surroundings {
	/** The line up to the run, without `lead`. */
	before: string;
	/**
	 * What stands right before the typed letters and may change with them: the scripts of the
	 * symbol there, and a space.
	 */
	lead: string;
	/** What follows the cursor. */
	after: string;
	cells: Cells;
	/** The first `literal` letters were already in the note. No spaces go between them. */
	literal: number;
}

export interface Rendered {
	/** Replaces the lead and the letters of the run. */
	text: string;
	/** Where the cursor goes. Something may follow it, such as the rest of a template. */
	cursor: number;
	/** Differs from `cursor` when the placeholder of a hole is selected. */
	anchor: number;
	/** Holes of the templates in the run, in the order that Tab visits them. */
	stops: Stop[];
	/** The last pieces that turned into something else, from `index` up to `end`. */
	conversion: { index: number; end: number; isTemplate: boolean } | null;
}

/** What a piece adds to the text. */
interface Addition {
	parts: TemplatePart[];
	/** Number of pieces that it stands for. */
	length: number;
	isConverted: boolean;
	/** The part of the text that it replaces. Without it, it goes to the end. */
	replaces?: { from: number; to: number };
}

/** A template whose hole 0 is being written. */
interface OpenTemplate {
	parts: TemplatePart[];
	/** Where the template starts, and where its hole 0 starts. */
	start: number;
	contentStart: number;
}

export function render(pieces: Piece[], table: NameTable, around: Surroundings): Rendered {
	let text = around.lead;
	let typed = 0;
	let conversion: Rendered['conversion'] = null;
	const open: OpenTemplate[] = [];

	for (let index = 0; index < pieces.length; ) {
		const left = around.before + text;
		const floor = open[open.length - 1]?.contentStart ?? 0;
		const isNew = typed + (pieces[index]?.typed.length ?? 0) > around.literal;
		const { parts, length, isConverted, replaces } = add(pieces, index, table, left, around.before.length + floor, isNew);
		const letters = pieces.slice(index, index + length).map((piece) => piece.typed);
		const first = typeof parts[0] === 'string' ? parts[0] : '';
		let rest = '';
		if (replaces) {
			rest = left.slice(replaces.to).replace(/ $/, '');
			text = left.slice(around.before.length, replaces.from);
		} else if (isNew && needsSpace(left, first, open.length > 0 ? null : around.cells)) {
			text = `${index === 0 ? text.replace(/ $/, '') : text} `;
		} else if (index === 0 && !first.startsWith(letters.join(''))) {
			// Only a name that turns into something else takes away the space before it.
			text = text.replace(/ $/, '');
		}

		const isTemplate = hasHole(parts);
		if (isConverted) conversion = { index, end: index + length, isTemplate };
		if (isTemplate) {
			const start = text.length;
			text += textBeforeContent(parts);
			open.push({ parts: [...parts, rest], start, contentStart: text.length });
		} else {
			text += parts.join('') + rest;
		}
		typed += letters.join('').length;
		index += length;
	}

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
	return { text, cursor, anchor, stops, conversion };
}

/** Keeps a piece as the letters that were typed. */
export function asTyped(piece: Piece): Piece {
	return { typed: piece.typed, kind: 'literal' };
}

/**
 * @param left Everything up to the piece.
 * @param floor What stands before this position in `left` is out of reach.
 */
function add(pieces: Piece[], index: number, table: NameTable, left: string, floor: number, isNew: boolean): Addition {
	const piece = pieces[index] ?? { typed: '', kind: 'literal' };
	const plain: Addition = { parts: [piece.typed], length: 1, isConverted: false };
	if (piece.kind === 'letter' && isNew && /^[0-9]$/.test(piece.typed)) {
		const place = attach(left, '_', [piece.typed], floor);
		return place?.isLetter && !place.hasScripts ? { ...plain, ...place, isConverted: true } : plain;
	}

	const output = piece.kind === 'name' ? table.outputOf(piece.typed) : null;
	switch (output?.kind) {
		case 'text':
			return { ...plain, parts: [output.text], isConverted: true };
		case 'template':
			return { ...plain, parts: output.parts, isConverted: true };
		case 'wrapper': {
			const wrapped = wrap(pieces, index, table);
			return wrapped ? { ...wrapped, isConverted: true } : plain;
		}
		case 'script': {
			if (opensScript(left)) return output.isLetters ? plain : { ...plain, parts: [output.content], isConverted: true };
			const place = attach(left.replace(/ $/, ''), output.mark, [output.content], floor);
			return place ? { ...plain, ...place, isConverted: true } : plain;
		}
		case 'openScript': {
			const hole = { number: 0, placeholder: '' };
			const place = attach(left, output.mark, [hole], floor);
			return { ...plain, ...(place ?? { parts: [`${output.mark}{`, hole, '}'] }), isConverted: true };
		}
		default:
			return plain;
	}
}
