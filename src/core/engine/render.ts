/** Writes out the pieces of a run: names become commands, and spaces go where they are needed. */
import type { NameTable } from '../snippets/table';
import { scanTex, type TexMode } from '../tex/scan';
import { dropSpace, dropSpaces } from '../tex/tokens';
import { annotationPrefix, opensRow, ROW_INDENT, type Spot } from './annotation';
import type { Piece } from './cut';
import { attach } from './scripts';
import { cellsOf, needsSpace, type Cells } from './space';
import { opensScript } from './symbol';
import {
	fillTemplate,
	hasHole,
	indentLines,
	shiftStops,
	textBeforeContent,
	type Stop,
	type TemplatePart,
} from './template';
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
	/** The current row of the innermost environment up to the run, without `lead`. */
	row: string;
	/** `null` in a formula without environments. */
	environment: string | null;
	/** What a new line starts with, such as the `> ` of a callout. */
	lineStart: string;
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
	/**
	 * Whether the run opens a row that hangs on the row above, as `&\qquad\text{where }` and
	 * `\Leftrightarrow\;&` do. That row then has to start with `&` as well (docs/features.md 5.3).
	 */
	hangsOnRowAbove: boolean;
}

/** What a piece adds to the text. */
interface Addition {
	parts: TemplatePart[];
	/** Number of pieces that it stands for. */
	length: number;
	isConverted: boolean;
	/** The part of the text that it replaces. Without it, it goes to the end. */
	replaces?: { from: number; to: number };
	hangsOnRowAbove?: boolean;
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
	let hangsOnRowAbove = false;
	const open: OpenTemplate[] = [];

	for (let index = 0; index < pieces.length; ) {
		const left = around.before + text;
		const floor = open[open.length - 1]?.contentStart ?? 0;
		const isNew = typed + (pieces[index]?.typed.length ?? 0) > around.literal;
		const spot = spotAt(around, text);
		const isMath = spot.mode === 'math';
		const added = isMath
			? add(pieces, index, table, left, around.before.length + floor, isNew, spot)
			: written(pieces[index], spot.mode === 'text' ? table.escapes : null);
		const { length, isConverted, replaces } = added;
		if (added.hangsOnRowAbove) hangsOnRowAbove = true;
		const parts = onOwnLine(indentLines(added.parts, around.lineStart), currentLine(around, text), around.lineStart);
		const letters = pieces.slice(index, index + length).map((piece) => piece.typed);
		const first = typeof parts[0] === 'string' ? parts[0] : '';
		let rest = '';
		if (replaces) {
			rest = dropSpace(left.slice(replaces.to));
			text = left.slice(around.before.length, replaces.from);
		} else if (first.startsWith('\n')) {
			// Nothing stands between the formula and the end of its line.
			text = dropSpaces(text);
		} else if (isNew && isMath && needsSpace(currentLine(around, text), first, cellsAt(spot))) {
			text = `${index === 0 ? dropSpace(text) : text} `;
		} else if (index === 0 && !first.startsWith(letters.join(''))) {
			// Only a name that turns into something else takes away the space before it.
			text = dropSpace(text);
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
	return { text, cursor, anchor, stops, conversion, hangsOnRowAbove };
}

/**
 * A name such as `tag` starts with a line break, so that it stands on a line of its own.
 * Where the line is empty, it is on its own line already.
 */
function onOwnLine(parts: TemplatePart[], line: string, lineStart: string): TemplatePart[] {
	const [first, ...rest] = parts;
	const lineBreak = `\n${lineStart}`;
	const isAlone = typeof first === 'string' && first.startsWith(lineBreak) && line.trim() === '';
	return isAlone ? [first.slice(lineBreak.length), ...rest] : parts;
}

/**
 * Where the end of the text stands. The text may have opened an environment, or a place where
 * names stay as typed, such as a comment.
 */
function spotAt({ row, environment, lineStart }: Surroundings, text: string): Spot & { mode: TexMode } {
	const source = row + text.replaceAll(`\n${lineStart}`, '\n');
	const { environments, braceDepth, cellsBefore, rowStart, mode } = scanTex(source, source.length);
	return {
		environment: environments[environments.length - 1] ?? environment,
		braceDepth,
		cellsBefore,
		row: source.slice(rowStart),
		mode,
	};
}

/**
 * A piece as its letters, with nothing around it.
 * @param escapes The signs that get their backslash all the same, where words stand.
 */
function written(piece: Piece | undefined, escapes: ReadonlySet<string> | null): Addition {
	const typed = piece?.typed ?? '';
	const isEscaped = piece?.kind === 'name' && escapes?.has(typed) === true;
	return { parts: [isEscaped ? `\\${typed}` : typed], length: 1, isConverted: isEscaped };
}

/** In braces, `&` separates nothing. */
function cellsAt({ environment, braceDepth }: Spot): Cells {
	return braceDepth === 0 ? cellsOf(environment) : null;
}

/** The line that ends with the text. */
function currentLine({ before, lineStart }: Surroundings, text: string): string {
	const start = text.lastIndexOf('\n');
	return start < 0 ? before + text : text.slice(start + 1 + lineStart.length);
}

/** Keeps a piece as the letters that were typed. */
export function asTyped(piece: Piece): Piece {
	return { typed: piece.typed, kind: 'literal' };
}

/**
 * @param left Everything up to the piece.
 * @param floor What stands before this position in `left` is out of reach.
 */
function add(
	pieces: Piece[],
	index: number,
	table: NameTable,
	left: string,
	floor: number,
	isNew: boolean,
	spot: Spot,
): Addition {
	const piece = pieces[index] ?? { typed: '', kind: 'literal' };
	const plain: Addition = { parts: [piece.typed], length: 1, isConverted: false };
	if (piece.kind === 'letter' && isNew && /^[0-9]$/.test(piece.typed)) {
		const place = attach(left, '_', [piece.typed], floor);
		return place?.isLetter && !place.hasScripts ? { ...plain, ...place, isConverted: true } : plain;
	}

	const named = piece.kind === 'name' ? table.outputOf(piece.typed) : null;
	if (named?.kind === 'leading' && opensRow(spot)) {
		// `&` cuts the symbol off from what follows, so the gap of a relation is written out.
		return { ...plain, parts: [`${named.command}\\;&`], isConverted: true, hangsOnRowAbove: true };
	}
	const output = named?.kind === 'leading' ? named.otherwise : named;
	switch (output?.kind) {
		case 'text':
			return { ...plain, parts: [output.text], isConverted: true };
		case 'template':
			return { ...plain, parts: output.parts, isConverted: true };
		case 'annotation': {
			const prefix = annotationPrefix(spot);
			return { ...plain, parts: [prefix, ...output.parts], isConverted: true, hangsOnRowAbove: prefix === ROW_INDENT };
		}
		case 'wrapper': {
			const wrapped = wrap(pieces, index, table);
			return wrapped ? { ...wrapped, isConverted: true } : plain;
		}
		case 'script': {
			if (opensScript(left)) return output.isLetters ? plain : { ...plain, parts: [output.content], isConverted: true };
			const place = attach(dropSpace(left), output.mark, [output.content], floor);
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
