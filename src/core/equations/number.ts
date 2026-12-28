// Derived from friedparrot/obsidian-equation-citator@1.3.12 (src/utils/core/auto_number_core.tsx,
// src/utils/parsers/heading_parser.tsx), Apache-2.0, Copyright 2025 FriedParrot.
// Modified for LaTeX Toolkit.

/** Numbers the block formulas of a note, by its headings or from its start to its end. */
import { quoteDepth, quotePrefixLength } from '../tex/lines';
import { type BlockFormula, readNote } from './note';
import { numberTags } from './tags';

/** Replaces `from..to` of the note. */
export interface Change {
	from: number;
	to: number;
	insert: string;
}

export interface Numbering {
	/** What to change in the formulas, in the order of the note. */
	changes: Change[];
	/** The label that each tag had and its number now. Of two tags with one label, the first counts. */
	renamed: Map<string, string>;
	/** Labels that more than one tag had. */
	repeated: string[];
	/** Number of formulas that have a number. */
	count: number;
	/** Lines, from 1, of the formulas that got no number because text stands on their lines. */
	shared: number[];
}

/** The line, from 1, of a `$$` that nothing closes. */
export interface Unclosed {
	unclosed: number;
}

/** A number has four parts at most: three headings and the count below them, as in `1.2.3.4`. */
const DEPTH = 4;

/**
 * Nothing is numbered in a note with a `$$` that nothing closes.
 *
 * @param byHeadings Whether a number starts with those of the headings above, as in `1.2.3`.
 *   Without them the formulas count through the note: 1, 2, 3.
 */
export function numberNote(text: string, byHeadings = true): Numbering | Unclosed {
	const { lines, parts, unclosed } = readNote(text);
	if (unclosed !== null) return { unclosed: unclosed + 1 };

	const offsets: number[] = [];
	let offset = 0;
	for (const line of lines) {
		offsets.push(offset);
		offset += line.length + 1;
	}

	const sections = new Sections();
	const numbering: Numbering = { changes: [], renamed: new Map(), repeated: [], count: 0, shared: [] };
	for (const part of parts) {
		if (part.kind === 'heading') {
			// Without headings, all formulas stand above the first one.
			if (byHeadings) sections.enter(part.level);
		} else if (!part.isAlone) {
			numbering.shared.push(part.firstLine + 1);
		} else {
			const before = lines.slice(part.firstLine, part.lastLine + 1).join('\n');
			const numbered = rewrite(lines, part, () => sections.next());
			if (!numbered) continue;
			numbering.count++;
			for (const [label, number] of numbered.renamed) {
				if (!numbering.renamed.has(label)) numbering.renamed.set(label, number);
				else if (!numbering.repeated.includes(label)) numbering.repeated.push(label);
			}
			numbering.changes.push(...differences(before, numbered.text, offsets[part.firstLine] ?? 0));
		}
	}
	return numbering;
}

export function applyChanges(text: string, changes: readonly Change[]): string {
	let result = '';
	let start = 0;
	for (const { from, to, insert } of changes) {
		result += text.slice(start, from) + insert;
		start = to;
	}
	return result + text.slice(start);
}

/** Counts the headings and the formulas below them. */
class Sections {
	/** Levels of the headings around the current place, outermost first. */
	private readonly open: number[] = [];
	/** How many headings there were at each depth, below the heading above. */
	private readonly counts = new Array<number>(DEPTH).fill(0);
	private depth = 0;
	private formulas = 0;
	/** Formulas above the first heading are counted apart: 1, 2, and so on. */
	private formulasAbove = 0;

	/** The depth of a heading is the number of headings around it, so `###` right below `#` is at depth 2. */
	enter(level: number): void {
		while ((this.open[this.open.length - 1] ?? 0) >= level) this.open.pop();
		this.open.push(level);
		const depth = this.open.length;
		this.depth = Math.min(depth, DEPTH);
		// A heading that is too deep does not start a section of its own.
		if (depth > DEPTH) return;
		this.counts[depth - 1] = (this.counts[depth - 1] ?? 0) + 1;
		this.counts.fill(0, depth);
		if (depth < DEPTH) this.formulas = 0;
	}

	next(): string {
		if (this.depth === 0) return String(++this.formulasAbove);
		return [...this.counts.slice(0, Math.min(this.depth, DEPTH - 1)), ++this.formulas].join('.');
	}
}

interface Line {
	/** The marks of a callout and the indentation of a list item. */
	start: string;
	text: string;
}

/** The formula with its numbers, from the line of its opening `$$` to that of the closing one. */
function rewrite(
	lines: string[],
	{ firstLine, lastLine, from, to, lineStart }: BlockFormula,
	next: () => string,
): { text: string; renamed: [string, string][] } | null {
	const first = lines[firstLine] ?? '';
	const last = lines[lastLine] ?? '';
	const depth = quoteDepth(first);
	const split = (line: string): Line => {
		const length = line.startsWith(lineStart) ? lineStart.length : quotePrefixLength(line, depth);
		return { start: line.slice(0, length), text: line.slice(length) };
	};

	// A `$$` stands alone on its line. What shared the line with it gets a line of its own.
	const content: Line[] = [];
	let opening = `${first.slice(0, from)}$$`;
	let closing = `${lineStart}$$${last.slice(to)}`;
	if (firstLine === lastLine) {
		content.push({ start: lineStart, text: first.slice(from + 2, to - 2).trim() });
	} else {
		const head = first.slice(from + 2);
		if (head.trim() === '') opening += head;
		else content.push({ start: lineStart, text: head.trim() });
		for (let index = firstLine + 1; index < lastLine; index++) content.push(split(lines[index] ?? ''));
		const tail = split(last.slice(0, to - 2));
		if (tail.text.trim() === '') closing = last;
		else content.push({ start: tail.start, text: tail.text.trimEnd() });
	}

	const numbered = numberTags(content.map(({ text }) => text).join('\n'), next);
	if (!numbered) return null;
	const texts = numbered.tex.split('\n');
	const starts = startsOf(content, texts, lineStart);
	const body = texts.map((text, index) => (starts[index] ?? lineStart) + text);
	return { renamed: numbered.renamed, text: [opening, ...body, closing].join('\n') };
}

/** What each line starts with. A line that stood there before keeps its start; a new one gets `lineStart`. */
function startsOf(before: Line[], after: string[], lineStart: string): string[] {
	const starts: string[] = [];
	let index = 0;
	for (const [at, text] of after.entries()) {
		// A line went away.
		if (before[index]?.text !== text && before[index + 1]?.text === text) index++;
		const old = before[index];
		const isNew = old === undefined || (old.text !== text && old.text === after[at + 1]);
		starts.push(isNew ? lineStart : old.start);
		if (!isNew) index++;
	}
	return starts;
}

/**
 * The changes that turn one text into the other, as small as they can be: what stays is not
 * touched, so a cursor in it keeps its place.
 */
function differences(before: string, after: string, offset: number): Change[] {
	// A line goes with the line break before it, so a new line comes in at the end of the line above.
	const lines = before.split(/(?=\n)/);
	const others = after.split(/(?=\n)/);
	const changes: Change[] = [];
	for (const [from, to, otherFrom, otherTo] of stretches(lines, others)) {
		const old = lines.slice(from, to).join('');
		const text = others.slice(otherFrom, otherTo).join('');
		const start = offset + lines.slice(0, from).join('').length;
		for (const [oldFrom, oldTo, textFrom, textTo] of stretches(old.split(''), text.split(''))) {
			changes.push({ from: start + oldFrom, to: start + oldTo, insert: text.slice(textFrom, textTo) });
		}
	}
	return changes;
}

/** `[from, to)` of one list becomes `[otherFrom, otherTo)` of the other. */
type Stretch = [from: number, to: number, otherFrom: number, otherTo: number];

/** Longer lists than this, counted as pairs of items, are not compared item by item. */
const MOST_PAIRS = 1_000_000;

/** Where two lists differ. What they share is their longest common subsequence. */
function stretches(items: readonly string[], others: readonly string[]): Stretch[] {
	let start = 0;
	while (start < Math.min(items.length, others.length) && items[start] === others[start]) start++;
	let end = 0;
	while (end < Math.min(items.length, others.length) - start && items[items.length - 1 - end] === others[others.length - 1 - end]) end++;
	const height = items.length - start - end;
	const width = others.length - start - end;
	if (height === 0 && width === 0) return [];
	if (height === 0 || width === 0 || height * width > MOST_PAIRS) return [[start, start + height, start, start + width]];

	// How many items the rest of one list shares with the rest of the other, for every pair of places.
	const table = new Uint32Array((height + 1) * (width + 1));
	const shared = (row: number, column: number): number => table[row * (width + 1) + column] ?? 0;
	const isSame = (row: number, column: number): boolean => row < height && column < width && items[start + row] === others[start + column];
	for (let row = height - 1; row >= 0; row--) {
		for (let column = width - 1; column >= 0; column--) {
			table[row * (width + 1) + column] = isSame(row, column)
				? shared(row + 1, column + 1) + 1
				: Math.max(shared(row + 1, column), shared(row, column + 1));
		}
	}

	const result: Stretch[] = [];
	let row = 0;
	let column = 0;
	while (row < height || column < width) {
		const from = row;
		const otherFrom = column;
		while ((row < height || column < width) && !isSame(row, column)) {
			if (column < width && (row === height || shared(row, column + 1) >= shared(row + 1, column))) column++;
			else row++;
		}
		if (row > from || column > otherFrom) result.push([start + from, start + row, start + otherFrom, start + column]);
		while (isSame(row, column)) {
			row++;
			column++;
		}
	}
	return result;
}
